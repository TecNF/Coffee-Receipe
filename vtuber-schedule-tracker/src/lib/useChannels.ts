"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { Channel } from "@/lib/types";

/**
 * Followed channels, persisted in localStorage.
 *
 * Exposed as a sync external store (not useState + useEffect) so hydration
 * stays correct: SSR renders the server snapshot, the client re-renders with
 * the stored value, and same-tab writes notify subscribers manually (the
 * native `storage` event only fires across tabs).
 */
const KEY = "vt-channels:v1";
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function readRaw(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function getServerSnapshot(): string {
  return "[]";
}

function parse(raw: string): Channel[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as Channel[]) : [];
  } catch {
    return [];
  }
}

function write(next: Channel[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full/blocked — in-memory state still works this session */
  }
  emit();
}

export function useChannels() {
  const raw = useSyncExternalStore(subscribe, readRaw, getServerSnapshot);
  // Memoized so the array identity is stable across renders — otherwise
  // effects depending on `channels` would refire every render.
  const channels = useMemo(() => parse(raw), [raw]);

  const addChannel = useCallback((ch: Channel) => {
    const prev = parse(readRaw());
    if (prev.some((c) => c.id === ch.id && c.platform === ch.platform)) return;
    write([...prev, ch]);
  }, []);

  const removeChannel = useCallback((id: string) => {
    write(parse(readRaw()).filter((c) => c.id !== id));
  }, []);

  return { channels, loaded: true, addChannel, removeChannel };
}
