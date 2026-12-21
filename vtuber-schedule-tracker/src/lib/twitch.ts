import { cacheGet, cacheSet } from "@/lib/cache";
import type { Channel, ScheduleItem } from "@/lib/types";

/**
 * Twitch Helix provider.
 *
 * All reads below work with an *app access token* (client-credentials flow,
 * no user login needed) — confirmed against dev.twitch.tv/docs/api/schedule.
 * Token lives ~58 days; we cache it until 5 minutes before expiry.
 * Helix is rate-limited per app (~800 req/min) rather than quota-billed,
 * so caching here is about politeness, not budget.
 */

const HELIX = "https://api.twitch.tv/helix";
const TTL_MS = 5 * 60 * 1000;

interface Token {
  access_token: string;
  expires_at: number;
}

export function hasTwitchCreds(): boolean {
  return Boolean(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET);
}

async function getToken(): Promise<string> {
  const cached = cacheGet<Token>("twitch-token");
  if (cached && cached.value.expires_at > Date.now()) return cached.value.access_token;

  const url = new URL("https://id.twitch.tv/oauth2/token");
  url.searchParams.set("client_id", process.env.TWITCH_CLIENT_ID!);
  url.searchParams.set("client_secret", process.env.TWITCH_CLIENT_SECRET!);
  url.searchParams.set("grant_type", "client_credentials");
  const res = await fetch(url, { method: "POST" });
  if (!res.ok) throw new Error(`Twitch token: ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  const token: Token = {
    access_token: data.access_token,
    // Refresh a bit early to avoid edge-of-expiry 401s.
    expires_at: Date.now() + (data.expires_in - 300) * 1000,
  };
  cacheSet("twitch-token", token, (data.expires_in - 240) * 1000);
  return token.access_token;
}

async function helix(path: string, params: Record<string, string>): Promise<unknown> {
  const token = await getToken();
  const url = new URL(`${HELIX}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: {
      "Client-Id": process.env.TWITCH_CLIENT_ID!,
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Twitch ${path}: ${res.status}`);
  return res.json();
}

/** Resolve a Twitch login (or full URL) to a Channel. */
export async function resolveTwitch(input: string): Promise<Channel | null> {
  const trimmed = input.trim();
  const key = `tw-resolve:${trimmed.toLowerCase()}`;
  const cached = cacheGet<Channel>(key);
  if (cached) return cached.value;

  const login =
    trimmed.match(/twitch\.tv\/([\w]+)/i)?.[1] ?? (trimmed.match(/^[\w]+$/) ? trimmed : undefined);
  if (!login) return null;

  const data = (await helix("users", { login })) as {
    data?: Array<{ id: string; display_name: string; profile_image_url: string }>;
  };
  const user = data.data?.[0];
  if (!user) return null;

  const channel: Channel = {
    id: user.id,
    platform: "twitch",
    handle: login,
    name: user.display_name,
    url: `https://www.twitch.tv/${login}`,
    avatar: user.profile_image_url,
  };
  cacheSet(key, channel, 24 * 60 * 60 * 1000);
  return channel;
}

/** Fetch live status + upcoming schedule segments for a broadcaster. Cached 5 min. */
export async function fetchTwitchSchedule(channelId: string): Promise<ScheduleItem[]> {
  const key = `tw-sched:${channelId}`;
  const cached = cacheGet<ScheduleItem[]>(key);
  if (cached) return cached.value;

  const items: ScheduleItem[] = [];

  // 1) Currently live?
  const streams = (await helix("streams", { user_id: channelId, first: "1" })) as {
    data?: Array<{
      id: string;
      title: string;
      started_at: string;
      viewer_count: number;
      thumbnail_url: string;
      user_login: string;
    }>;
  };
  const live = streams.data?.[0];
  if (live) {
    items.push({
      id: `live-${live.id}`,
      channelId,
      platform: "twitch",
      title: live.title,
      url: `https://www.twitch.tv/${live.user_login}`,
      start: live.started_at,
      status: "live",
      viewers: live.viewer_count,
      thumbnail: live.thumbnail_url
        .replace("{width}", "440")
        .replace("{height}", "248"),
    });
  }

  // 2) Upcoming schedule segments. 404 = channel simply has no schedule → not an error.
  try {
    const sched = (await helix("schedule", { broadcaster_id: channelId, first: "10" })) as {
      segments?: Array<{
        id: string;
        title: string;
        start_time: string;
        end_time: string;
      }>;
    };
    const now = Date.now();
    for (const seg of sched.segments ?? []) {
      if (new Date(seg.start_time).getTime() < now) continue; // skip started/past
      items.push({
        id: `seg-${seg.id}`,
        channelId,
        platform: "twitch",
        title: seg.title,
        url: `https://www.twitch.tv/`,
        start: seg.start_time,
        end: seg.end_time,
        status: "upcoming",
      });
    }
  } catch (err) {
    if (!(err instanceof Error && err.message.includes(": 404"))) throw err;
  }

  cacheSet(key, items, TTL_MS);
  return items;
}
