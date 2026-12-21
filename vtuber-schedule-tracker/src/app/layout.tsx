import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: "vTuber Schedule Tracker",
  description:
    "One dashboard for every oshi: live status and upcoming streams across YouTube and Twitch.",
};

export const viewport: Viewport = {
  themeColor: "#0c0a09",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-stone-950 text-stone-100 antialiased">
        <main className="mx-auto w-full max-w-lg px-4 pt-6 pb-28">{children}</main>
        <Nav />
      </body>
    </html>
  );
}
