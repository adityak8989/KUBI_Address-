"use client";

import { useCallback, useEffect, useState } from "react";
import { QrCard } from "@/components/QrCard";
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
import { sendPartnerApprove, sendRenew } from "@/lib/wallet";

interface CardWithChain {
  card: PublicCardSummary;
  chain: ChainCardInfo;
}

function PartnerDashboard({ accessToken }: { accessToken: string }) {
  const [cards, setCards] = useState<CardWithChain[]>([]);
  const [selectedCard, setSelectedCard] = useState<CardWithChain | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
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

  async function handlePartnerApprove(cardId: number) {
    setError(null);
    setMessage(null);
    setBusyId(cardId);
    try {
      const txHash = await sendPartnerApprove(cardId);
      setMessage(
        `Card #${cardId} is now Active for 90 days (tx: ${txHash.slice(0, 10)}...).`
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

  const pendingCards = cards.filter((c) => c.chain.status === "Pending");
  const activeOrExpired = cards.filter(
    (c) => c.chain.status === "Active" || c.chain.status === "Expired"
  );

  return (
    <div>
      <WalletBar expectedLabel="Community Partner" />

      {message && <div className="alert alert-success no-print">{message}</div>}
      {error && <div className="alert alert-error no-print">{error}</div>}

      {selectedCard && (
        <div className="card">
          <div className="row-between no-print" style={{ marginBottom: "1rem" }}>
            <h2 style={{ margin: 0 }}>
              Printable QR Card #{selectedCard.card.id}
            </h2>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSelectedCard(null)}
            >
              Close Preview
            </button>
          </div>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <QrCard
              cardId={selectedCard.card.id}
              status={selectedCard.chain.status}
              expiresAt={selectedCard.chain.expiresAt}
            />
          </div>
        </div>
      )}

      <div className="card no-print">
        <div className="row-between">
          <h2 style={{ margin: 0 }}>Waiting for Partner Approval</h2>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadCards}
            disabled={loading}
          >
            Refresh List
          </button>
        </div>

        <div style={{ marginTop: "1rem" }}>
          {loading ? (
            <p className="muted">Loading pending cards...</p>
          ) : pendingCards.length === 0 ? (
            <p className="muted">No Pending cards right now.</p>
          ) : (
            pendingCards.map(({ card, chain }) => (
              <div
                key={card.id}
                className="card row-between"
                style={{ marginBottom: "0.85rem" }}
              >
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
                  </div>
                  <div className="muted">Mail Desk: {card.proxy_address}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={busyId === card.id}
                  onClick={() => handlePartnerApprove(card.id)}
                >
                  {busyId === card.id
                    ? "Approving..."
                    : "Approve Card (Active 90 Days)"}
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card no-print">
        <h2 style={{ marginTop: 0 }}>Active &amp; Expired Cards</h2>
        {activeOrExpired.length === 0 ? (
          <p className="muted">No active or expired cards yet.</p>
        ) : (
          activeOrExpired.map((item) => {
            const expiring = isExpiringSoon(
              item.chain.status,
              item.chain.expiresAt
            );
            return (
              <div
                key={item.card.id}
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
                        Card #{item.card.id} — {item.card.name}
                      </strong>
                      <StatusBadge status={item.chain.status} />
                    </div>
                    <div className="muted">
                      Expires: {formatExpiryDate(item.chain.expiresAt)}
                    </div>
                  </div>
                  <div className="actions-row">
                    {canRenewCard(item.chain.status) && (
                      <button
                        type="button"
                        className={
                          item.chain.status === "Expired" || expiring
                            ? "btn btn-warn"
                            : "btn btn-secondary"
                        }
                        disabled={busyId === item.card.id}
                        onClick={() => handleRenew(item.card.id)}
                      >
                        {busyId === item.card.id
                          ? "Renewing..."
                          : "Renew (+90 Days)"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setSelectedCard(item)}
                    >
                      Show QR Card
                    </button>
                  </div>
                </div>
                <RenewalNotice
                  status={item.chain.status}
                  expiresAt={item.chain.expiresAt}
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function PartnerPage() {
  return (
    <div>
      <h1 className="no-print">Community Partner</h1>
      <StaffLoginGate requiredRole="partner" title="Partner">
        {({ accessToken }) => <PartnerDashboard accessToken={accessToken} />}
      </StaffLoginGate>
    </div>
  );
}
