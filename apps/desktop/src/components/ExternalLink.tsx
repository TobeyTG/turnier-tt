import type { ReactNode } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";

/** Opens in the browser; which addresses may is in src-tauri/capabilities/main.json. */
export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="underline underline-offset-2 hover:text-foreground"
      onClick={(event) => {
        event.preventDefault();
        void openUrl(href);
      }}
    >
      {children}
    </a>
  );
}
