import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Address Card",
  description: "Privacy-preserving Address Card on Sepolia testnet",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <header className="topbar no-print">
          <div className="topbar-inner">
            <Link href="/" className="brand">
              Address Card (Sepolia)
            </Link>
            <nav className="nav-links">
              <Link href="/shelter" className="nav-link">
                Shelter
              </Link>
              <Link href="/partner" className="nav-link">
                Partner
              </Link>
              <Link href="/verify" className="nav-link">
                Verifier
              </Link>
              <Link href="/mail" className="nav-link">
                Mail Site
              </Link>
            </nav>
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
