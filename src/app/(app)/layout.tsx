import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserByToken, SESSION_COOKIE } from "@/lib/auth";
import { Nav } from "@/components/Nav";
import { TopBar } from "@/components/TopBar";

// Auth reads cookies() per request — allow blocking (non-prerendered) routes.
export const instant = false;

/** Auth gate for every app page: no session → /login. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = getUserByToken(token);
  if (!user) redirect("/login");

  return (
    <>
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-lg px-4 pt-4 pb-28">{children}</main>
      <Nav />
    </>
  );
}
