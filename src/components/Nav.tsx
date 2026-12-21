"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n, type DictKey } from "@/lib/i18n";

const tabs: { href: string; labelKey: DictKey; icon: string }[] = [
  { href: "/", labelKey: "nav.brew", icon: "☕" },
  { href: "/recipes", labelKey: "nav.recipes", icon: "📋" },
  { href: "/beans", labelKey: "nav.beans", icon: "🫘" },
  { href: "/log", labelKey: "nav.log", icon: "📓" },
  { href: "/analysis", labelKey: "nav.analysis", icon: "📊" },
];

export function Nav() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-800 bg-stone-950/95 backdrop-blur">
      <ul className="mx-auto flex max-w-lg">
        {tabs.map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] transition-colors ${
                  active ? "text-amber-400" : "text-stone-400 hover:text-stone-200"
                }`}
              >
                <span className="text-lg" aria-hidden>
                  {tab.icon}
                </span>
                {t(tab.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
