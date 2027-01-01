import type { Metadata, Viewport } from "next";
import "./globals.css";
import ReactQueryProvider from "@/providers/ReactQueryProvider";
import Footer from "@/components/Footer";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Turnier-TT Live",
  description:
    "Live-Ergebnisse von Tischtennis-Turnieren, die mit Turnier-TT gespielt werden: Gruppen, KO-Baum und Teilnehmer.",
  icons: { icon: { url: "/favicon.ico", sizes: "any" }, apple: "/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#0c3d22" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body>
        <ReactQueryProvider>
          <Header />
          <main className="mx-auto w-full max-w-5xl px-4 pb-16">{children}</main>
        </ReactQueryProvider>
        <Footer />
      </body>
    </html>
  );
}
