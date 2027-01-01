import Link from "next/link";
import LiveUpdates from "@/providers/LiveUpdates";

export default function Header() {
  return (
    <header className="bg-table-dark text-on-table-muted [&_a]:outline-white">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:h-20">
        <Link href="/" aria-label="Startseite">
          <img src="/logo-live-dark.svg" alt="Turnier-TT Live" className="h-9" />
        </Link>
        <LiveUpdates />
      </div>
    </header>
  );
}
