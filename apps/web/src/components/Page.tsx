import type { ReactNode } from "react";
import Link from "next/link";
import { button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** Continues the dark green of the header, across the whole window. */
function Band({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate mb-6 pt-2 pb-6 text-white before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:bg-table-dark sm:mb-8 sm:pt-4 sm:pb-8 [&_a]:outline-white">
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
}: {
  title: ReactNode;
  description?: ReactNode;
  breadcrumbs?: ReactNode;
}) {
  return (
    <Band>
      {breadcrumbs}
      <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance wrap-break-word hyphens-auto sm:text-4xl">
        {title}
      </h1>
      {description && <p className="mt-2 text-on-table-muted">{description}</p>}
    </Band>
  );
}

export function LinkList({
  items,
  reload,
}: {
  items: { href: string; label: ReactNode; meta?: ReactNode }[];
  reload?: boolean;
}) {
  const Anchor = reload ? "a" : Link;
  return (
    <ul className="divide-y overflow-hidden rounded-xl border shadow-xs">
      {items.map((item) => (
        <li key={item.href}>
          <Anchor
            href={item.href}
            className="flex flex-wrap items-center justify-between gap-x-4 px-4 py-3 -outline-offset-2 transition-colors hover:bg-muted/50"
          >
            <span className="font-medium">{item.label}</span>
            <span className="ml-auto text-right text-sm text-muted-foreground">{item.meta}</span>
          </Anchor>
        </li>
      ))}
    </ul>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed px-6 py-12 text-center">
      <p className="font-heading text-lg font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function NotFound() {
  return (
    <>
      <PageHeader title="Nichts gefunden" description="Diese Seite gibt es nicht (mehr)." />
      <Link href="/" className={button({ variant: "outline" })}>
        Zur Startseite
      </Link>
    </>
  );
}

/** `page`: the title is still to come too, or only the title without a line below it. */
export function Loading({ rows = 4, page }: { rows?: number; page?: boolean | "title" }) {
  return (
    <div aria-busy="true">
      {page && (
        <Band>
          <Skeleton className="mt-1 mb-2 h-5 w-28 bg-white/15" />
          <Skeleton className="h-9 w-64 bg-white/15 sm:h-10" />
          {page !== "title" && <Skeleton className="mt-2 h-6 w-40 bg-white/15" />}
        </Band>
      )}
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
