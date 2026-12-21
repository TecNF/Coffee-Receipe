"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { setBreachFlag } from "@/lib/breachFlag";
import { LanguageSwitcher } from "@/components/TopBar";

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.status === 401) {
        setError(t("login.errorInvalid"));
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json().catch(() => ({}))) as { weak?: boolean };
      setBreachFlag(Boolean(data.weak));
      router.push("/");
      router.refresh();
    } catch {
      setError(t("login.errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6">
      <div className="mb-4 flex justify-end">
        <LanguageSwitcher />
      </div>
      <div className="rounded-2xl border border-stone-800 bg-stone-900 p-6 shadow-xl">
        <div className="text-center">
          <p className="text-4xl">☕</p>
          <h1 className="mt-3 text-xl font-semibold">{t("login.title")}</h1>
          <p className="mt-1 text-sm text-stone-400">{t("login.sub")}</p>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-stone-500">
              {t("login.username")}
            </span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
              className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-amber-600"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-stone-500">
              {t("login.password")}
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-amber-600"
            />
          </label>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-amber-500 py-3 font-semibold text-stone-950 transition active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? t("common.loading") : t("login.submit")}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-stone-600">{t("login.hint")}</p>
      </div>
    </div>
  );
}
