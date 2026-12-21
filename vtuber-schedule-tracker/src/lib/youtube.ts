import { addQuota, cacheGet, cacheSet } from "@/lib/cache";
import type { Channel, ScheduleItem } from "@/lib/types";

/**
 * YouTube Data API v3 provider.
 *
 * Quota notes (the reason this whole layer is aggressively cached):
 * - search.list costs 100 units — used to find live/upcoming broadcasts
 * - videos.list costs 1 unit — used to read liveStreamingDetails
 * Free tier = 10,000 units/day, so we cache per channel for 5 minutes
 * and surface the running total via getQuota().
 */

const YT = "https://www.googleapis.com/youtube/v3";
const TTL_MS = 5 * 60 * 1000;

export function hasYouTubeKey(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY);
}

async function ytFetch(path: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(`${YT}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("key", process.env.YOUTUBE_API_KEY!);

  // search.list = 100 units, everything else we call = 1 unit.
  const cost = path === "search" ? 100 : 1;
  addQuota(cost);

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`YouTube ${path}: ${res.status} ${body.slice(0, 200)}`);
  }
  return res.json();
}

/**
 * Resolve a YouTube handle (@name) or full URL/channelId to a Channel.
 * search.list for channels = 100 units, so callers should cache this too.
 */
export async function resolveYouTube(input: string): Promise<Channel | null> {
  const trimmed = input.trim();
  const key = `yt-resolve:${trimmed.toLowerCase()}`;
  const cached = cacheGet<Channel>(key);
  if (cached) return cached.value;

  // Extract channelId (UC…) or @handle from URLs.
  let channelId: string | undefined;
  let handle: string | undefined;
  const idMatch = trimmed.match(/(?:channel\/|yt\/channel\/)(UC[\w-]{20,})/i);
  const handleMatch = trimmed.match(/@([\w.\-]+)/);
  if (idMatch) channelId = idMatch[1];
  else if (trimmed.startsWith("UC") && /^UC[\w-]{20,}$/.test(trimmed)) channelId = trimmed;
  else if (handleMatch || trimmed.startsWith("@")) handle = (handleMatch?.[1] ?? trimmed.slice(1));

  interface YtChannelItem {
    id?: { channelId?: string; kind?: string };
    snippet?: {
      title?: string;
      customUrl?: string;
      thumbnails?: { default?: { url?: string } };
    };
  }
  interface YtListResponse {
    items?: YtChannelItem[];
  }
  let data: YtListResponse | null = null;

  if (channelId) {
    data = (await ytFetch("channels", { part: "snippet", id: channelId })) as YtListResponse;
  } else if (handle) {
    // channels.list supports forHandle directly — 1 unit, no search needed.
    data = (await ytFetch("channels", { part: "snippet", forHandle: `@${handle}` })) as YtListResponse;
  } else {
    // Last resort: search by text.
    data = (await ytFetch("search", {
      part: "snippet",
      q: trimmed,
      type: "channel",
      maxResults: "1",
    })) as YtListResponse;
  }

  const item = data?.items?.[0];
  if (!item) return null;
  // Both channels.list and search return id.channelId for channel resources.
  const id = item.id?.channelId;
  const sn = item.snippet;
  if (!id || !sn?.title) return null;

  const channel: Channel = {
    id,
    platform: "youtube",
    handle: sn.customUrl ?? (handle ? `@${handle}` : `@${sn.title}`),
    name: sn.title,
    url: `https://www.youtube.com/channel/${id}`,
    avatar: sn.thumbnails?.default?.url,
  };
  cacheSet(key, channel, 24 * 60 * 60 * 1000);
  return channel;
}

interface YtVideo {
  id: string;
  snippet: {
    title: string;
    channelId: string;
    liveBroadcastContent: "none" | "live" | "upcoming";
    publishedAt: string;
    thumbnails?: Record<string, { url: string }>;
  };
  liveStreamingDetails?: {
    actualStartTime?: string;
    scheduledStartTime?: string;
    concurrentViewers?: string;
  };
}

/** Fetch live + upcoming broadcasts for a channel. Cached 5 min per channel. */
export async function fetchYouTubeSchedule(channelId: string): Promise<ScheduleItem[]> {
  const key = `yt-sched:${channelId}`;
  const cached = cacheGet<ScheduleItem[]>(key);
  if (cached) return cached.value;

  // Find broadcasts: one search call covers live + upcoming (liveBroadcastContent).
  const search = (await ytFetch("search", {
    part: "snippet",
    channelId,
    type: "video",
    eventType: "upcoming", // upcoming scheduled streams
    order: "date",
    maxResults: "5",
  })) as { items?: Array<{ id: { videoId: string } }> };

  const searchLive = (await ytFetch("search", {
    part: "snippet",
    channelId,
    type: "video",
    eventType: "live",
    maxResults: "1",
  })) as { items?: Array<{ id: { videoId: string } }> };

  const ids = [
    ...(search.items ?? []).map((i) => i.id.videoId),
    ...(searchLive.items ?? []).map((i) => i.id.videoId),
  ];
  const unique = [...new Set(ids)];

  let videos: YtVideo[] = [];
  if (unique.length > 0) {
    const detail = (await ytFetch("videos", {
      part: "snippet,liveStreamingDetails",
      id: unique.join(","),
    })) as { items?: YtVideo[] };
    videos = detail.items ?? [];
  }

  const items: ScheduleItem[] = [];
  for (const v of videos) {
    const isLive = v.snippet.liveBroadcastContent === "live";
    const start =
      v.liveStreamingDetails?.actualStartTime ??
      v.liveStreamingDetails?.scheduledStartTime ??
      v.snippet.publishedAt;
    if (!start) continue;
    items.push({
      id: v.id,
      channelId,
      platform: "youtube",
      title: v.snippet.title,
      url: `https://www.youtube.com/watch?v=${v.id}`,
      start,
      status: isLive ? "live" : "upcoming",
      viewers: v.liveStreamingDetails?.concurrentViewers
        ? Number(v.liveStreamingDetails.concurrentViewers)
        : undefined,
      thumbnail: v.snippet.thumbnails?.medium?.url ?? v.snippet.thumbnails?.default?.url,
    });
  }

  cacheSet(key, items, TTL_MS);
  return items;
}
