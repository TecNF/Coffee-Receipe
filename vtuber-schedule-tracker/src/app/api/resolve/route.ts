import { NextResponse } from "next/server";
import { hasYouTubeKey, resolveYouTube } from "@/lib/youtube";
import { hasTwitchCreds, resolveTwitch } from "@/lib/twitch";
import type { ResolveResult } from "@/lib/types";

/** POST { input: "@handle or url" } → resolved Channel (YouTube or Twitch). */
export async function POST(req: Request): Promise<NextResponse<ResolveResult>> {
  const { input } = (await req.json().catch(() => ({}))) as { input?: string };
  if (!input?.trim()) {
    return NextResponse.json({ error: "Empty input" }, { status: 400 });
  }

  const looksTwitch = /twitch\.tv/i.test(input) || (!input.includes("@") && !input.includes("youtu"));
  const looksYouTube = /youtu|@|^UC/i.test(input);

  try {
    if ((looksTwitch || !looksYouTube) && hasTwitchCreds() && looksTwitch) {
      const ch = await resolveTwitch(input);
      if (ch) return NextResponse.json({ channel: ch });
    }
    if (hasYouTubeKey()) {
      const ch = await resolveYouTube(input);
      if (ch) return NextResponse.json({ channel: ch });
    }
    // Try the other provider as fallback.
    if (hasTwitchCreds()) {
      const ch = await resolveTwitch(input);
      if (ch) return NextResponse.json({ channel: ch });
    }

    return NextResponse.json(
      { error: "Could not resolve channel (no matching API key, or unknown handle)" },
      { status: 404 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Resolve failed" },
      { status: 502 }
    );
  }
}
