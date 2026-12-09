"use client";

import { useCallback, useEffect, useState } from "react";
import { RenewalNotice } from "@/components/RenewalNotice";
import { StaffLoginGate } from "@/components/StaffLoginGate";
import { StatusBadge } from "@/components/StatusBadge";
import { WalletBar } from "@/components/WalletBar";
import {
  canRenewCard,
  formatExpiryDate,
  isExpiringSoon,
  type ChainCardInfo,
} from "@/lib/chain";
import type { PublicCardSummary } from "@/lib/types";
import { sendRenew, sendRequestCard, sendShelterApprove } from "@/lib/wallet";

interface CardWithChain {
  card: PublicCardSummary;
  chain: ChainCardInfo;
}

function ShelterDashboard({ accessToken }: { accessToken: string }) {
  const [cards, setCards] = useState<CardWithChain[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState("");
  const [proxyAddress, setProxyAddress] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [customPin, setCustomPin] = useState("");
  const [directApproveId, setDirectApproveId] = useState("");

  const [oneTimePin, setOneTimePin] = useState<{
    cardId: number;
    pin: string;
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cards", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load cards.");
      }
      setCards(data.cards);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load cards.");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  async function handleCreateCard(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setOneTimePin(null);
    setCreating(true);

    try {
      const { cardId, txHash } = await sendRequestCard();

      const res = await fetch("/api/cards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          cardId,
          name,
          proxy_address: proxyAddress,
          contact_info: contactInfo,
          pin: customPin.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not save card.");
      }

      setOneTimePin({ cardId, pin: data.oneTimePin });
      setMessage(`Card #${cardId} created (tx: ${txHash.slice(0, 10)}...).`);
      setName("");
      setProxyAddress("");
      setContactInfo("");
      setCustomPin("");
      await loadCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create card.");
    } finally {
      setCreating(false);
    }
  }

  async function handleShelterApprove(cardId: number) {
    setError(null);
    setMessage(null);
    setBusyId(cardId);
    try {
      const txHash = await sendShelterApprove(cardId);
      setMessage(
        `Card #${cardId} approved and set to Pending (tx: ${txHash.slice(0, 10)}...).`
      );
      await loadCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRenew(cardId: number) {
    setError(null);
    setMessage(null);
    setBusyId(cardId);
    try {
      const txHash = await sendRenew(cardId);
      setMessage(
        `Card #${cardId} renewed for 90 more days (tx: ${txHash.slice(0, 10)}...).`
      );
      await loadCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Renewal failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnlock(cardId: number) {
    setError(null);
    setMessage(null);
    setBusyId(cardId);
    try {
      const res = await fetch(`/api/cards/${cardId}/unlock`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not unlock card.");
      }
      setMessage(`Card #${cardId} PIN unlocked.`);
      await loadCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not unlock card.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <WalletBar expectedLabel="Shelter" />

      {oneTimePin && (
        <div className="card" style={{ borderColor: "#15803d", borderWidth: 2 }}>
          <div className="row-between">
            <div>
              <h2 style={{ marginTop: 0, color: "#15803d" }}>
                Save PIN for Card #{oneTimePin.cardId}
              </h2>
              <p
                style={{
                  fontSize: "1.8rem",
                  fontWeight: 800,
                  letterSpacing: "0.2em",
                  margin: "0.4rem 0",
                }}
              >
                {oneTimePin.pin}
              </p>
              <p className="muted" style={{ marginBottom: 0 }}>
                Give this PIN to the person now. You cannot see it again.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setOneTimePin(null)}
            >
              Done — Hide PIN
            </button>
          </div>
        </div>
      )}

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Make a New Card</h2>
        <p className="muted">
          Makes a card ID on Sepolia and saves private contact info safely.
        </p>

        <form onSubmit={handleCreateCard}>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="card-name">Person&apos;s Name</label>
              <input
                id="card-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Lee"
              />
            </div>
            <div className="field">
              <label htmlFor="card-proxy">Mail Pickup Address</label>
              <input
                id="card-proxy"
                required
                value={proxyAddress}
                onChange={(e) => setProxyAddress(e.target.value)}
                placeholder="Central Library Mail Desk, Box 12"
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="card-contact">Phone or Contact Note (Optional)</label>
              <input
                id="card-contact"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="Caseworker desk 555-0140"
              />
            </div>
            <div className="field">
              <label htmlFor="card-pin">PIN (Leave blank to auto-create)</label>
              <input
                id="card-pin"
                inputMode="numeric"
                pattern="\d{4,8}"
                value={customPin}
                onChange={(e) => setCustomPin(e.target.value)}
                placeholder="6 digits (optional)"
              />
            </div>
          </div>

          <button className="btn" type="submit" disabled={creating}>
            {creating ? "Creating Card..." : "Make Card & Get PIN"}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="row-between">
          <h2 style={{ margin: 0 }}>Cards &amp; Renewals</h2>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadCards}
            disabled={loading}
          >
            Refresh List
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const id = Number(directApproveId);
            if (Number.isInteger(id) && id > 0) {
              handleShelterApprove(id);
            }
          }}
          className="actions-row"
          style={{ marginTop: "0.9rem" }}
        >
          <input
            type="number"
            min={1}
            placeholder="Card ID to approve (e.g. 1)"
            value={directApproveId}
            onChange={(e) => setDirectApproveId(e.target.value)}
            style={{
              minHeight: 48,
              padding: "0.65rem 0.85rem",
              borderRadius: 12,
              border: "1px solid var(--border)",
              minWidth: 220,
              fontSize: "1rem",
            }}
          />
          <button
            className="btn btn-secondary"
            type="submit"
            disabled={busyId !== null}
          >
            Approve by Card ID
          </button>
        </form>

        <div style={{ marginTop: "1rem" }}>
          {loading ? (
            <p className="muted">Loading cards...</p>
          ) : cards.length === 0 ? (
            <p className="muted">No cards yet.</p>
          ) : (
            cards.map(({ card, chain }) => {
              const expiring = isExpiringSoon(chain.status, chain.expiresAt);
              return (
                <div
                  key={card.id}
                  className="card"
                  style={{ marginBottom: "0.85rem" }}
                >
                  <div className="row-between">
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.5rem",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong>
                          Card #{card.id} — {card.name}
                        </strong>
                        <StatusBadge status={chain.status} />
                        {card.locked && (
                          <span className="badge badge-expired">PIN Locked</span>
                        )}
                      </div>
                      <div className="muted">
                        Mail Desk: {card.proxy_address} • Expires:{" "}
                        {formatExpiryDate(chain.expiresAt)}
                      </div>
                    </div>

                    <div className="actions-row">
                      {chain.status === "None" && (
                        <button
                          type="button"
                          className="btn"
                          disabled={busyId === card.id}
                          onClick={() => handleShelterApprove(card.id)}
                        >
                          {busyId === card.id
                            ? "Approving..."
                            : "Approve Card (Pending)"}
                        </button>
                      )}
                      {canRenewCard(chain.status) && (
                        <button
                          type="button"
                          className={
                            chain.status === "Expired" || expiring
                              ? "btn btn-warn"
                              : "btn btn-secondary"
                          }
                          disabled={busyId === card.id}
                          onClick={() => handleRenew(card.id)}
                        >
                          {busyId === card.id
                            ? "Renewing..."
                            : "Renew (+90 Days)"}
                        </button>
                      )}
                      {card.locked && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={busyId === card.id}
                          onClick={() => handleUnlock(card.id)}
                        >
                          Unlock PIN
                        </button>
                      )}
                    </div>
                  </div>
                  <RenewalNotice
                    status={chain.status}
                    expiresAt={chain.expiresAt}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default function ShelterPage() {
  return (
    <div>
      <h1>Shelter</h1>
      <StaffLoginGate requiredRole="shelter" title="Shelter">
        {({ accessToken }) => <ShelterDashboard accessToken={accessToken} />}
      </StaffLoginGate>
    </div>
  );
}
