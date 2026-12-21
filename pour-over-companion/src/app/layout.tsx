import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { ServiceWorker } from "@/components/ServiceWorker";

export const metadata: Metadata = {
  title: "Pour-Over Brew Companion",
  description:
    "Your daily pour-over ritual: recipes, a guided brew timer, bean inventory and a tasting log.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Pour-Over", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#1c1410",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-stone-950 text-stone-100 antialiased">
        <ServiceWorker />
        <main className="mx-auto w-full max-w-lg px-4 pt-6 pb-28">{children}</main>
        <Nav />
      </body>
    </html>
  );
}
