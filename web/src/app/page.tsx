import Link from "next/link";
import { getContractAddress } from "@/lib/chain";

export default function HomePage() {
  const contractAddress = getContractAddress();

  return (
    <div>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Address Card</h1>
        <p className="muted">
          A simple address card for people with no home address. Only the card
          ID, status, expiry date, and approvers are stored on Sepolia. Names,
          mailing addresses, and PINs stay private.
        </p>
        <p className="muted" style={{ marginBottom: 0, wordBreak: "break-all" }}>
          Sepolia Contract: <code>{contractAddress}</code>
        </p>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>1. Shelter</h2>
          <p className="muted">
            Sign in, make a new card, show the PIN one time, approve new
            requests, or renew a card.
          </p>
          <Link href="/shelter" className="btn">
            Open Shelter
          </Link>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>2. Community Partner</h2>
          <p className="muted">
            Sign in (library or partner), turn Pending cards Active for 90 days,
            print the QR card, or renew a card.
          </p>
          <Link href="/partner" className="btn">
            Open Partner
          </Link>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>3. Check a Card</h2>
          <p className="muted">
            Scan the QR code, enter the PIN, and check if the card is Active and
            see contact info.
          </p>
          <Link href="/verify" className="btn">
            Check a Card
          </Link>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>4. Mail Pickup</h2>
          <p className="muted">
            Look up a card, log letters, mark ready for pickup, and mark picked
            up (Active cards only).
          </p>
          <Link href="/mail" className="btn">
            Open Mail Desk
          </Link>
        </div>
      </div>
    </div>
  );
}
