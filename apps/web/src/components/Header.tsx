import Link from "next/link";

export default function Header() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" aria-label="Startseite">
          <img src="/logo-live.svg" alt="Turnier-TT Live" className="h-7" />
        </Link>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="size-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />
          Ergebnisse live
        </span>
      </div>
    </header>
  );
}
