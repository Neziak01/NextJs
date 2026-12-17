import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bureau des agents",
  description: "Une équipe d'agents IA qui gère une boutique e-commerce, sous ton contrôle.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
