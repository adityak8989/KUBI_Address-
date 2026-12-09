"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RenewalNotice } from "@/components/RenewalNotice";
import { StatusBadge } from "@/components/StatusBadge";
import { formatExpiryDate, type ChainCardInfo } from "@/lib/chain";

interface VerifiedContact {
  id: number;
  name: string;
  proxy_address: string;
  contact_info: string;
}

export default function VerifyCardPage() {
  const params = useParams<{ cardId: string }>();
  const cardId = Number(params.cardId);

  const [chain, setChain] = useState<ChainCardInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [contact, setContact] = useState<VerifiedContact | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/verify/${cardId}`);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not read card status.");
      }
      setChain(data.chain);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read status.");
    } finally {
      setLoading(false);
    }
  }, [cardId]);

  useEffect(() => {
    if (Number.isInteger(cardId) && cardId > 0) {
      loadStatus();
    } else {
      setLoading(false);
      setError("Invalid Card ID.");
    }
  }, [cardId, loadStatus]);

  async function handleVerifyPin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setContact(null);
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
            `This card is ${data.status}, not Active. Contact info cannot be shown.`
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
      setPin("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 560 }}>
      <h1>Check Card #{Number.isInteger(cardId) ? cardId : "?"}</h1>

      {loading ? (
        <div className="card">Checking card status...</div>
      ) : (
        <>
          {chain && (
            <div className="card">
              <div className="row-between">
                <div>
                  <strong>Card Status</strong>
                  <div className="muted">
                    Expires: {formatExpiryDate(chain.expiresAt)}
                  </div>
                </div>
                <StatusBadge status={chain.status} />
              </div>

              <RenewalNotice
                status={chain.status}
                expiresAt={chain.expiresAt}
              />

              {chain.status !== "Active" && chain.status !== "Expired" && (
                <div
                  className="alert alert-warn"
                  style={{ marginTop: "0.75rem", marginBottom: 0 }}
                >
                  This card is <strong>{chain.status}</strong>. It must be{" "}
                  <strong>Active</strong> before contact info can be shown.
                </div>
              )}
            </div>
          )}

          {error && <div className="alert alert-error">{error}</div>}

          {chain?.status === "Active" && !contact && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Enter PIN</h2>
              <p className="muted">
                Ask the cardholder to type their PIN. Locks after 5 wrong tries.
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
                  {submitting ? "Checking..." : "Check PIN & Show Info"}
                </button>
              </form>
            </div>
          )}

          {contact && (
            <div
              className="card"
              style={{ borderColor: "#15803d", borderWidth: 2 }}
            >
              <h2 style={{ marginTop: 0, color: "#15803d" }}>
                Active Card Verified
              </h2>
              <p>
                <strong>Name:</strong> {contact.name}
              </p>
              <p>
                <strong>Mail Pickup Address:</strong> {contact.proxy_address}
              </p>
              {contact.contact_info && (
                <p>
                  <strong>Contact Info:</strong> {contact.contact_info}
                </p>
              )}
              <p className="muted" style={{ marginBottom: 0 }}>
                Expires: {chain ? formatExpiryDate(chain.expiresAt) : ""}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
