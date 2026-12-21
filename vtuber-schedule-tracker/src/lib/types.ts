export type Platform = "youtube" | "twitch";

export interface Channel {
  /** Stable id: YouTube channelId (UC…) or Twitch broadcaster id. */
  id: string;
  platform: Platform;
  /** Handle as the user typed it (for YouTube: @handle; Twitch: login). */
  handle: string;
  name: string;
  url: string;
  avatar?: string;
}

export interface ScheduleItem {
  id: string;
  channelId: string;
  platform: Platform;
  title: string;
  url: string;
  /** ISO timestamp */
  start: string;
  /** ISO timestamp, if known */
  end?: string;
  status: "live" | "upcoming";
  viewers?: number;
  thumbnail?: string;
}

export interface ScheduleResult {
  items: ScheduleItem[];
  /** Per-channel failures (quota, 404 no-schedule, etc.) */
  errors: { channelId: string; message: string }[];
  meta: {
    mode: "live-api" | "demo";
    cachedAt: string | null;
    /** Approximate YouTube quota units consumed by this response */
    quotaCost: number;
  };
}

export interface ResolveResult {
  channel?: Channel;
  error?: string;
}
