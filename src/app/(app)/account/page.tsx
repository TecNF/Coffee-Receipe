"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { getBreachFlag, getServerBreachFlag, setBreachFlag, subscribeBreach } from "@/lib/breachFlag";

/**
 * Account page: shows the signed-in user and lets them change their
 * password. If the last login used a breached password (flagged by the
 * server and kept in sessionStorage), a warning banner is shown until
 * the password is changed.
 */
export default function AccountPage() {
  const { t } = useI18n();
  const router = useRouter();
  const breached = useSyncExternalStore(subscribeBreach, getBreachFlag, getServerBreachFlag);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => {
        if (!r.ok) {
          router.push("/login");
          return null;
        }
        return r.json();
      })
      .then((d: { user?: { username: string; role: string } } | null) => {
        if (d?.user) {
          setUsername(d.user.username);
          setRole(d.user.role);
        }
      })
      .catch(() => {});
  }, [router]);

  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (next !== confirm) {
      setMsg({ kind: "err", text: t("account.errMatch") });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current, next }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 401 && data.error === "wrong_current") {
        setMsg({ kind: "err", text: t("account.errWrong") });
      } else if (res.status === 400 && data.error === "too_short") {
        setMsg({ kind: "err", text: t("account.errShort") });
      } else if (!res.ok) {
        setMsg({ kind: "err", text: t("error.generic") });
      } else {
        setMsg({ kind: "ok", text: t("account.pwChanged") });
        setBreachFlag(false);
        setCurrent("");
        setNext("");
        setConfirm("");
      }
    } catch {
      setMsg({ kind: "err", text: t("error.network") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">🔐 {t("account.title")}</h1>

      {breached && (
        <div className="rounded-2xl border border-red-700 bg-red-950/50 p-4">
          <p className="text-sm font-semibold text-red-300">⚠️ {t("account.breach")}</p>
          <p className="mt-1 text-xs leading-relaxed text-red-200/90">{t("account.breachBody")}</p>
        </div>
      )}

      <div className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
        <p className="text-xs uppercase tracking-wider text-stone-500">{t("account.username")}</p>
        <p className="mt-1 text-lg font-semibold">{username}</p>
        <p className="text-xs text-stone-500">
          · {role === "admin" ? t("topbar.role.admin") : t("topbar.role.member")}
        </p>
      </div>

      <form onSubmit={change} className="space-y-3 rounded-2xl border border-stone-800 bg-stone-900 p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-400">
          {t("account.changePw")}
        </h2>
        <label className="block">
          <span className="mb-1 block text-xs text-stone-500">{t("account.currentPw")}</span>
          <input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            required
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-stone-500">{t("account.newPw")}</span>
          <input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            required
            minLength={8}
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-stone-500">{t("account.confirmPw")}</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
            minLength={8}
            className={inputCls}
          />
        </label>

        {msg && (
          <p className={`text-sm ${msg.kind === "ok" ? "text-emerald-400" : "text-red-400"}`}>
            {msg.text}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-stone-950 disabled:opacity-50"
        >
          {busy ? t("common.saving") : t("account.submit")}
        </button>
        <p className="text-[11px] leading-relaxed text-stone-600">{t("account.sessionNote")}</p>
      </form>
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-amber-600";
