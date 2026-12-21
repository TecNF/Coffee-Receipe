"use client";

import { useState } from "react";
import { useChannels } from "@/lib/useChannels";
import type { Channel } from "@/lib/types";

export default function ChannelsPage() {
  const { channels, loaded, addChannel, removeChannel } = useChannels();
  const [input, setInput] = useState("");
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || resolving) return;
    setResolving(true);
    setError(null);
    try {
      const res = await fetch("/api/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      const data = (await res.json()) as { channel?: Channel; error?: string };
      if (!res.ok || !data.channel) {
        setError(data.error ?? "Could not resolve that channel");
        return;
      }
      addChannel(data.channel);
      setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resolve failed");
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">Channels</h1>

      <form onSubmit={submit} className="space-y-2">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="@handle, channel URL, or Twitch login"
            className="min-w-0 flex-1 rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-fuchsia-600"
          />
          <button
            type="submit"
            disabled={resolving || !input.trim()}
            className="rounded-xl bg-fuchsia-500 px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {resolving ? "…" : "Add"}
          </button>
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <p className="text-xs text-stone-500">
          Examples: <code className="text-stone-400">@gawrgura</code>,{" "}
          <code className="text-stone-400">youtube.com/channel/UC…</code>,{" "}
          <code className="text-stone-400">twitch.tv/somebody</code>
        </p>
      </form>

      {loaded && channels.length === 0 && (
        <p className="mt-10 text-center text-sm text-stone-400">
          No channels yet — add your favorites above.
        </p>
      )}

      <ul className="space-y-3">
        {channels.map((ch) => (
          <li
            key={`${ch.platform}:${ch.id}`}
            className="flex items-center gap-3 rounded-2xl border border-stone-800 bg-stone-900 p-3"
          >
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-stone-800">
              {ch.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ch.avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-lg">
                  {ch.platform === "youtube" ? "▶️" : "🟣"}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{ch.name}</p>
              <p className="truncate text-xs text-stone-500">
                {ch.handle} · {ch.platform === "youtube" ? "YouTube" : "Twitch"}
              </p>
            </div>
            <button
              onClick={() => removeChannel(ch.id)}
              className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs text-stone-400 hover:bg-stone-800 hover:text-red-400"
              aria-label={`Remove ${ch.name}`}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
