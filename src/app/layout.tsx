import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Idea Branch — Your Living Cartoon Idea Garden",
  description:
    "Capture fleeting thoughts, branch them into adventures, stress-test with pre-mortems, resurface forgotten seeds, and grow writing with full provenance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
