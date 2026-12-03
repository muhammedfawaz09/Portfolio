"use client";

import { usePathname } from "next/navigation";
import { TLink } from "./Transition";

const links = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export default function Header() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <header className="site-header">
      <div className="back-slot">
        {!isHome && (
          <TLink href="/" className="back-btn" aria-label="Back to home">
            <svg viewBox="0 0 10 10" fill="none" aria-hidden>
              <path d="M6.5 1.5L3 5l3.5 3.5" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </TLink>
        )}
      </div>
      <nav className="nav" aria-label="Main">
        {links.map((l) => (
          <TLink
            key={l.href}
            href={l.href}
            className={pathname === l.href ? "is-active" : undefined}
            aria-current={pathname === l.href ? "page" : undefined}
          >
            {l.label}
          </TLink>
        ))}
      </nav>
    </header>
  );
}
