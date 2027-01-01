const links = [
  { text: "Was ist Turnier-TT?", href: "https://turnier-tt.de/" },
  { text: "Download", href: "https://turnier-tt.de/download/" },
  { text: "GitHub", href: "https://github.com/TobeyTG/turnier-tt" },
];

export default function Footer() {
  return (
    <footer className="mt-auto bg-table-dark text-sm text-on-table-muted [&_a]:outline-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-10 gap-y-4 px-4 py-8">
        <p>Turnier-TT</p>
        <nav aria-label="Fußzeile" className="flex flex-wrap gap-x-6">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="py-2 font-medium hover:text-white hover:underline">
              {link.text}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
