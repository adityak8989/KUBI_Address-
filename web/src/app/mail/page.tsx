"use client";

import { useState } from "react";
import { RenewalNotice } from "@/components/RenewalNotice";
import { StaffLoginGate } from "@/components/StaffLoginGate";
import { StatusBadge } from "@/components/StatusBadge";
import { formatExpiryDate, type ChainCardInfo } from "@/lib/chain";
import type { MailRecord, PublicCardSummary } from "@/lib/types";

interface LookupResult {
  card: PublicCardSummary | null;
  chain: ChainCardInfo;
  mail: MailRecord[];
}

function MailDashboard({ accessToken }: { accessToken: string }) {
  const [cardIdInput, setCardIdInput] = useState("");
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function fetchCardMail(cardId: number) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/mail?cardId=${cardId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not look up card.");
      }
      setLookup({ card: data.card, chain: data.chain, mail: data.mail });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const id = Number(cardIdInput);
    if (!Number.isInteger(id) || id <= 0) {
      setError("Enter a valid Card ID number.");
      return;
    }
    await fetchCardMail(id);
  }

  async function handleLogLetter(e: React.FormEvent) {
    e.preventDefault();
    if (!lookup) return;
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const res = await fetch("/api/mail", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          cardId: lookup.chain.cardId,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not log letter.");
      }
      setDescription("");
      setMessage("Letter logged.");
      await fetchCardMail(lookup.chain.cardId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log letter.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateMail(
    mailId: string,
    patch: { ready_for_pickup?: boolean; picked_up?: boolean }
  ) {
    if (!lookup) return;
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/mail/${mailId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          cardId: lookup.chain.cardId,
          ...patch,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not update mail.");
      }
      setMessage(
        patch.picked_up
          ? "Marked picked up."
          : "Marked ready for pickup."
      );
      await fetchCardMail(lookup.chain.cardId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  }

  const isActive = lookup?.chain.status === "Active";

  return (
    <div>
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Find a Card</h2>
        <form onSubmit={handleLookup} className="actions-row">
          <input
            type="number"
            min={1}
            required
            placeholder="Enter Card ID (e.g. 1)"
            value={cardIdInput}
            onChange={(e) => setCardIdInput(e.target.value)}
            style={{
              minHeight: 48,
              padding: "0.65rem 0.85rem",
              borderRadius: 12,
              border: "1px solid var(--border)",
              minWidth: 220,
              fontSize: "1rem",
            }}
          />
          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Searching..." : "Find Card"}
          </button>
        </form>
      </div>

      {lookup && !lookup.chain.requested && (
        <div className="card">
          <div className="alert alert-warn" style={{ marginBottom: 0 }}>
            Card #{lookup.chain.cardId} was not found. Check the card number
            and try again.
          </div>
        </div>
      )}

      {lookup && lookup.chain.requested && (
        <>
          <div className="card">
            <div className="row-between">
              <div>
                <strong>
                  Card #{lookup.chain.cardId}
                  {lookup.card ? ` — ${lookup.card.name}` : ""}
                </strong>
                <div className="muted">
                  {lookup.card
                    ? `Mail Desk: ${lookup.card.proxy_address} • `
                    : "No saved profile • "}
                  Expires: {formatExpiryDate(lookup.chain.expiresAt)}
                </div>
              </div>
              <StatusBadge status={lookup.chain.status} />
            </div>

            <RenewalNotice
              status={lookup.chain.status}
              expiresAt={lookup.chain.expiresAt}
            />

            {!isActive && lookup.chain.status !== "Expired" && (
              <div
                className="alert alert-warn"
                style={{ marginTop: "0.75rem", marginBottom: 0 }}
              >
                Card #{lookup.chain.cardId} is not Active yet. Mail can be
                logged once a Shelter and Community Partner approve it.
              </div>
            )}
          </div>

          {isActive && (
            <>
              <div className="card">
                <h2 style={{ marginTop: 0 }}>Log a New Letter</h2>
                <form onSubmit={handleLogLetter}>
                  <div className="field">
                    <label htmlFor="mail-desc">What arrived?</label>
                    <input
                      id="mail-desc"
                      required
                      disabled={busy}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="e.g. DMV letter or clinic notice"
                    />
                  </div>
                  <button className="btn" type="submit" disabled={busy}>
                    {busy ? "Saving..." : "Log Letter"}
                  </button>
                </form>
              </div>

              <div className="card">
                <h2 style={{ marginTop: 0 }}>Letters</h2>
                {lookup.mail.length === 0 ? (
                  <p className="muted">No letters logged yet.</p>
                ) : (
                  lookup.mail.map((item) => (
                    <div
                      key={item.id}
                      className="card row-between"
                      style={{ marginBottom: "0.85rem" }}
                    >
                      <div>
                        <strong>{item.description}</strong>
                        <div className="muted">
                          Date: {item.date} •{" "}
                          {item.picked_up
                            ? "Picked Up"
                            : item.ready_for_pickup
                              ? "Ready for Pickup"
                              : "Logged"}
                        </div>
                      </div>
                      <div className="actions-row">
                        {!item.ready_for_pickup && !item.picked_up && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={busy}
                            onClick={() =>
                              handleUpdateMail(item.id, {
                                ready_for_pickup: true,
                              })
                            }
                          >
                            Ready for Pickup
                          </button>
                        )}
                        {!item.picked_up && (
                          <button
                            type="button"
                            className="btn btn-success"
                            disabled={busy}
                            onClick={() =>
                              handleUpdateMail(item.id, { picked_up: true })
                            }
                          >
                            Picked Up
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function MailPage() {
  return (
    <div>
      <h1>Mail Pickup</h1>
      <StaffLoginGate requiredRole="mail" title="Mail Pickup">
        {({ accessToken }) => <MailDashboard accessToken={accessToken} />}
      </StaffLoginGate>
    </div>
  );
}
