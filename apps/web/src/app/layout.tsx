import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import ReactQueryProvider from "@/providers/ReactQueryProvider";
import Header from "@/components/Header";
import Websocket from "@/providers/WebsocketProvider";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "TurnierTT-Live",
  description:
    "TurnierTT-Live ist eine Plattform zur Anzeige von laufenden Tischtennis-Turnieren. Für den Einsatz wird die Turnier-TT-Software benötigt.",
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
    <html lang="de" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="bg-gray-50 text-black antialiased">
        <Header />
        <ReactQueryProvider>
          <Websocket />
          {children}
        </ReactQueryProvider>
      </body>
    </html>
  );
}
