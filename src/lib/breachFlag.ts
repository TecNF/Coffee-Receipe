/**
 * Session flag: "the password used at login appears in breach lists".
 * Kept in sessionStorage (per-tab, cleared on logout) and exposed as a
 * sync external store so components read it without effect-driven setState.
 */
const KEY = "pw-breach";
const EVENT = "pw-breach-changed";

export function getBreachFlag(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function getServerBreachFlag(): boolean {
  return false;
}

export function setBreachFlag(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(KEY, "1");
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeBreach(cb: () => void): () => void {
  const handler = () => cb();
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
