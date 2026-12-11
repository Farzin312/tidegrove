import type { Metadata } from "next";
import { Fraunces, Fredoka, JetBrains_Mono, Nunito } from "next/font/google";
import { GardenShell } from "@/components/shell/GardenShell";
import "./globals.css";

/* Storybook display serif — SOFT keeps the terminals round and warm. */
const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
  variable: "--font-fraunces",
  display: "swap",
});
/* Rounded, playful labels: buttons, room links, pills. */
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", display: "swap" });
/* Calm, legible body copy. */
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });
/* MCP trace pills and tokens only — not worth a preload. */
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Tidegrove — Living Fairy-Tale Sanctuary & Idea Branch",
  description:
    "Grow ideas across branching gardens, balance body tide, map learning constellations, and connect your own AI agents over MCP.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "Tidegrove",
    statusBarStyle: "default",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${fredoka.variable} ${nunito.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <GardenShell>{children}</GardenShell>
      </body>
    </html>
  );
}
