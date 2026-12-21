"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { SessionUser } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

interface AdminUser extends SessionUser {
  created_at: string;
  sessions: number;
}

export default function UsersPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetch("/api/users")
      .then(async (r) => {
        if (r.status === 403) {
          setError(t("users.forbidden"));
          return [];
        }
        if (r.status === 401) {
          router.push("/login");
          return [];
        }
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d: AdminUser[]) => setUsers(d))
      .catch(() => setError(t("error.network")));
  }, [t, router]);

  useEffect(() => {
    load();
  }, [load]);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, role }),
      });
      if (res.status === 409) setError(t("users.errorTaken"));
      else if (res.status === 400) setError(t("users.errorWeak"));
      else if (!res.ok) throw new Error();
      else {
        setUsername("");
        setPassword("");
        load();
      }
    } catch {
      setError(t("error.generic"));
    } finally {
      setBusy(false);
    }
  };

  const setRoleFor = async (u: AdminUser, nextRole: "admin" | "member") => {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    }).catch(() => null);
    if (res && !res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error === "cannot_demote_self" ? t("users.selfNote") : t("error.generic"));
    }
    load();
  };

  const removeUser = async (u: AdminUser) => {
    if (!confirm(t("users.confirmDelete", { name: u.username }))) return;
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" }).catch(() => null);
    if (res && !res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error === "cannot_delete_self" ? t("users.selfNote") : t("error.generic"));
    }
    load();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">👥 {t("users.title")}</h1>
      <p className="-mt-3 text-xs text-stone-500">{t("users.selfNote")}</p>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <form onSubmit={createUser} className="space-y-2 rounded-2xl border border-stone-800 bg-stone-900 p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-400">
          {t("users.add")}
        </h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={t("users.username")}
            required
            className="min-w-0 flex-1 rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-amber-600"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("users.password")}
            required
            minLength={6}
            className="min-w-0 flex-1 rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-amber-600"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "admin" | "member")}
            className="rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm outline-none focus:border-amber-600"
          >
            <option value="member">{t("users.roleMember")}</option>
            <option value="admin">{t("users.roleAdmin")}</option>
          </select>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 disabled:opacity-50"
          >
            {t("users.create")}
          </button>
        </div>
      </form>

      <ul className="space-y-3">
        {users.map((u) => (
          <li key={u.id} className="rounded-2xl border border-stone-800 bg-stone-900 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {u.username}
                  <span
                    className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      u.role === "admin" ? "bg-amber-500/20 text-amber-400" : "bg-stone-800 text-stone-400"
                    }`}
                  >
                    {u.role === "admin" ? t("users.roleAdmin") : t("users.roleMember")}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                  {t("users.created")}:{" "}
                  {new Date(u.created_at + "Z").toLocaleDateString(locale, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}{" "}
                  · {t("users.sessions")}: {u.sessions}
                </p>
              </div>
              <div className="flex shrink-0 gap-2 text-xs">
                <button
                  onClick={() => setRoleFor(u, u.role === "admin" ? "member" : "admin")}
                  className="text-amber-400 hover:text-amber-300"
                >
                  {u.role === "admin" ? t("users.roleMember") : t("users.roleAdmin")}
                </button>
                <button
                  onClick={() => removeUser(u)}
                  className="text-stone-600 hover:text-red-400"
                >
                  ✕
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
