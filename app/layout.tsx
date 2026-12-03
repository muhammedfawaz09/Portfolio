import type { Metadata, Viewport } from "next";
import "./globals.css";
import Header from "@/components/Header";
import { TransitionProvider } from "@/components/Transition";
import { profile } from "@/lib/data";

export const metadata: Metadata = {
  title: profile.name,
  description: `Portfolio of ${profile.name} — ${profile.role}.`,
  openGraph: {
    title: profile.name,
    description: `Portfolio of ${profile.name} — ${profile.role}.`,
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TransitionProvider>
          <Header />
          <main>{children}</main>
        </TransitionProvider>
      </body>
    </html>
  );
}
