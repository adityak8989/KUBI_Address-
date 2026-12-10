"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/shelter", label: "Shelter" },
  { href: "/partner", label: "Partner" },
  { href: "/verify", label: "Verifier" },
  { href: "/mail", label: "Mail" },
];

export function TopNav() {
  const pathname = usePathname();
  if (pathname === "/") {
    return null;
  }

  return (
    <header className="topbar no-print">
      <div className="topbar-inner">
        <Link href="/" className="brand">
          Civic Contact Network
        </Link>
        <nav className="nav-links">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? "nav-link nav-link-active" : "nav-link"}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
