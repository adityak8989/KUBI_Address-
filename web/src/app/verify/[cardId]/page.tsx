"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { QrCard } from "@/components/QrCard";
import type { ChainCardInfo } from "@/lib/chain";

interface VerifiedContact {
  id: number;
  name: string;
  proxy_address: string;
  contact_info: string;
}

interface ReadyMailItem {
  id: string;
  date: string;
  description: string;
}

export default function VerifyCardPage() {
  const params = useParams<{ cardId: string }>();
  const cardId = Number(params.cardId);

  const [cardExists, setCardExists] = useState<boolean | null>(null);
  const [chain, setChain] = useState<ChainCardInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [contact, setContact] = useState<VerifiedContact | null>(null);
  const [readyMail, setReadyMail] = useState<ReadyMailItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const checkCardExists = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/verify/${cardId}`);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not look up card.");
      }
      setCardExists(Boolean(data.chain?.requested));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not look up card.");
    } finally {
      setLoading(false);
    }
  }, [cardId]);

  useEffect(() => {
    if (Number.isInteger(cardId) && cardId > 0) {
      checkCardExists();
    } else {
      setLoading(false);
      setCardExists(false);
    }
  }, [cardId, checkCardExists]);

  async function handleVerifyPin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setContact(null);
    setReadyMail([]);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/verify/${cardId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.reason === "CARD_LOCKED") {
          throw new Error(
            "Card is locked after 5 wrong PIN tries. Ask a shelter to unlock it."
          );
        }
        if (data.reason === "CARD_NOT_ACTIVE") {
          throw new Error(
            `This card is ${data.status}, not Active. Details cannot be shown.`
          );
        }
        if (data.reason === "INVALID_PIN") {
          throw new Error(
            `Wrong PIN. ${data.remainingAttempts ?? 0} tries left before lock.`
          );
        }
        throw new Error(data.reason || "Check failed.");
      }
      setChain(data.chain);
      setContact(data.contact);
      setReadyMail(Array.isArray(data.readyMail) ? data.readyMail : []);
      setPin("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 580 }}>
      <h1 className="no-print">
        Check Card #{Number.isInteger(cardId) && cardId > 0 ? cardId : "?"}
      </h1>

      {loading ? (
        <div className="card">Checking card...</div>
      ) : cardExists === false ? (
        <div className="card">
          <div className="alert alert-error" style={{ marginBottom: 0 }}>
            Card #{Number.isInteger(cardId) && cardId > 0 ? cardId : "?"} does
            not exist.
          </div>
        </div>
      ) : (
        <>
          {error && <div className="alert alert-error no-print">{error}</div>}

          {cardExists && !contact && (
            <div className="card no-print">
              <h2 style={{ marginTop: 0 }}>Enter PIN</h2>
              <p className="muted">
                Enter the cardholder&apos;s PIN to view and print this card.
                Locks after 5 wrong tries.
              </p>
              <form onSubmit={handleVerifyPin}>
                <div className="field">
                  <label htmlFor="verifier-pin">PIN</label>
                  <input
                    id="verifier-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4,8}"
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Enter 6-digit PIN"
                  />
                </div>
                <button className="btn" type="submit" disabled={submitting}>
                  {submitting ? "Checking..." : "Check PIN & Show Card"}
                </button>
              </form>
            </div>
          )}

          {contact && chain && (
            <div>
              <div className="alert alert-success no-print">
                Active card verified! You can print this ID card below.
              </div>

              {readyMail.length > 0 && (
                <div className="card no-print">
                  <h2 style={{ marginTop: 0, marginBottom: "0.5rem" }}>
                    Mail Ready for Pickup ({readyMail.length})
                  </h2>
                  <p className="muted" style={{ marginTop: 0 }}>
                    Pick up at: <strong>{contact.proxy_address}</strong>
                  </p>
                  <ul style={{ margin: 0, paddingLeft: "1.25rem" }}>
                    {readyMail.map((item) => (
                      <li key={item.id} style={{ marginBottom: "0.25rem" }}>
                        <strong>{item.description}</strong>{" "}
                        <span className="muted">({item.date})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <QrCard
                cardId={chain.cardId}
                status={chain.status}
                expiresAt={chain.expiresAt}
                holder={{
                  name: contact.name,
                  proxy_address: contact.proxy_address,
                  contact_info: contact.contact_info,
                }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
