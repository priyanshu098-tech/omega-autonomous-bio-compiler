import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OMEGA-4 · Autonomous Bio-Compiler Command Center",
  description:
    "Closed-loop, simulation-gated, provenance-tracked autonomous bio-discovery workflow engine. Concept + prototype demonstration for GITAM AI Challenge 2026 — not a clinically validated therapeutic system.",
  keywords: ["OMEGA-4", "bio-compiler", "autonomous AI", "GITAM AI Challenge 2026", "biosecurity", "provenance"],
};

export const viewport: Viewport = {
  themeColor: "#010604",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#010604] font-sans text-emerald-50 antialiased">{children}</body>
    </html>
  );
}
