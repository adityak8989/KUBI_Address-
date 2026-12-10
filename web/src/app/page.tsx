import Link from "next/link";

export default function HomePage() {
  return (
    <div className="home-wrapper">
      <h1 className="home-title">Civic Contact Network</h1>

      <div className="home-square-grid">
        <Link href="/shelter" className="home-tile">
          <div className="home-tile-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 10.5L12 3l9 7.5" />
              <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              <path d="M9 21v-6a3 3 0 0 1 6 0v6" />
            </svg>
          </div>
          <h2>Shelter</h2>
          <span className="home-tile-cta">Open →</span>
        </Link>

        <Link href="/partner" className="home-tile">
          <div className="home-tile-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <h2>Community Partner</h2>
          <span className="home-tile-cta">Open →</span>
        </Link>

        <Link href="/verify" className="home-tile">
          <div className="home-tile-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <path d="M14 14h3v3h-3z" />
              <path d="M18 18h3v3h-3z" />
              <path d="M21 14v1" />
              <path d="M14 21h1" />
            </svg>
          </div>
          <h2>Check a Card</h2>
          <span className="home-tile-cta">Open →</span>
        </Link>

        <Link href="/mail" className="home-tile">
          <div className="home-tile-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </div>
          <h2>Mail Pickup</h2>
          <span className="home-tile-cta">Open →</span>
        </Link>
      </div>
    </div>
  );
}
