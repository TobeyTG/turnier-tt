import type { Metadata } from "next";
import "./globals.css";
import ReactQueryProvider from "@/providers/ReactQueryProvider";
import Header from "@/components/Header";
import Websocket from "@/providers/WebsocketProvider";

export const metadata: Metadata = {
  title: "Turnier-TT Live",
  description:
    "Live-Ergebnisse von Tischtennis-Turnieren, die mit Turnier-TT gespielt werden: Gruppen, KO-Baum und Teilnehmer.",
  icons: [
    {
      url: "/favicon.ico",
      sizes: "any",
    },
  ],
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
          <Websocket />
          <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
