"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useI18n, LANG_LABELS, type Lang } from "@/lib/i18n";
import { getBreachFlag, getServerBreachFlag, setBreachFlag, subscribeBreach } from "@/lib/breachFlag";
import type { SessionUser } from "@/lib/types";

const LANGS: Lang[] = ["en", "zh", "ja"];

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div
      className="flex overflow-hidden rounded-lg border border-stone-700"
      role="group"
      aria-label={t("topbar.language")}
    >
      {LANGS.map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`px-2 py-1 text-[11px] transition ${
            lang === l ? "bg-amber-500 font-semibold text-stone-950" : "text-stone-400 hover:text-stone-200"
          }`}
        >
          {LANG_LABELS[l]}
        </button>
      ))}
    </div>
  );
}

export function TopBar({ user }: { user: SessionUser }) {
  const { t } = useI18n();
  const router = useRouter();
  const breached = useSyncExternalStore(subscribeBreach, getBreachFlag, getServerBreachFlag);

  const logout = async () => {
    setBreachFlag(false);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-stone-800 bg-stone-950/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-4 py-2.5">
        <Link href="/" className="text-lg" aria-label="Pour-Over Brew Companion">
          ☕
        </Link>
        <Link href="/account" className="min-w-0 flex-1 truncate text-sm hover:opacity-80">
          <span className="font-semibold">
            {breached && (
              <span title={t("account.breach")} className="mr-1 text-amber-400">
                ⚠️
              </span>
            )}
            {user.username}
          </span>{" "}
          <span className="text-xs text-stone-500">
            · {user.role === "admin" ? t("topbar.role.admin") : t("topbar.role.member")}
          </span>
        </Link>
        {user.role === "admin" && (
          <Link
            href="/users"
            className="rounded-lg px-2 py-1 text-xs text-stone-400 hover:bg-stone-800 hover:text-stone-200"
          >
            👥 {t("topbar.users")}
          </Link>
        )}
        <LanguageSwitcher />
        <button
          onClick={logout}
          className="rounded-lg px-2 py-1 text-xs text-stone-400 hover:bg-stone-800 hover:text-stone-200"
        >
          {t("topbar.logout")}
        </button>
      </div>
    </header>
  );
}
