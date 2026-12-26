import type { Metadata } from "next";
import "./globals.css";
import ReactQueryProvider from "@/providers/ReactQueryProvider";
import Header from "@/components/Header";
import LiveUpdates from "@/providers/LiveUpdates";

export const metadata: Metadata = {
  title: "Turnier-TT Live",
  description:
    "Live-Ergebnisse von Tischtennis-Turnieren, die mit Turnier-TT gespielt werden: Gruppen, KO-Baum und Teilnehmer.",
  icons: { icon: { url: "/favicon.ico", sizes: "any" }, apple: "/icon-192.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body>
        <Header />
        <ReactQueryProvider>
          <LiveUpdates />
          <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
