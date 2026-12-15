import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "mini-claude-code",
  description: "ChatGPT-style web UI for the mini coding agent",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
