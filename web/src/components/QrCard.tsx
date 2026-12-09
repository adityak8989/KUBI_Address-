"use client";

import { useEffect, useState } from "react";
import { formatExpiryDate, type CardStatus } from "@/lib/chain";
import { buildVerifyUrl, generateQrDataUrl } from "@/lib/qr";
import { RenewalNotice } from "./RenewalNotice";
import { StatusBadge } from "./StatusBadge";

interface QrCardProps {
  cardId: number;
  status: CardStatus;
  expiresAt: number;
  holder?: {
    name: string;
    proxy_address: string;
    contact_info?: string;
  };
}

export function QrCard({ cardId, status, expiresAt, holder }: QrCardProps) {
  const [qrSrc, setQrSrc] = useState<string>("");
  const [verifyUrl, setVerifyUrl] = useState<string>(`/verify/${cardId}`);

  useEffect(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = buildVerifyUrl(cardId, origin);
    setVerifyUrl(url);
    generateQrDataUrl(url).then(setQrSrc).catch(() => {});
  }, [cardId]);

  return (
    <div className="qr-print-card">
      <div className="id-card-header">
        <div>
          <div style={{ fontSize: "0.75rem", opacity: 0.85, letterSpacing: "0.08em" }}>
            COMMUNITY ADDRESS CARD
          </div>
          <div style={{ fontSize: "1.2rem", fontWeight: 800 }}>
            Card #{cardId}
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      <div className="id-card-body">
        <div>
          {holder ? (
            <>
              <div className="id-card-meta-label" style={{ marginTop: 0 }}>
                Cardholder Name
              </div>
              <div className="id-card-meta-value">{holder.name}</div>

              <div className="id-card-meta-label">Mail Pickup Address</div>
              <div className="id-card-meta-value">{holder.proxy_address}</div>

              {holder.contact_info && (
                <>
                  <div className="id-card-meta-label">Contact Info</div>
                  <div className="id-card-meta-value">{holder.contact_info}</div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="id-card-meta-label" style={{ marginTop: 0 }}>
                Verification
              </div>
              <div className="id-card-meta-value">
                Scan QR &amp; enter PIN to unlock details
              </div>
            </>
          )}

          <div className="id-card-meta-label">Valid Through</div>
          <div className="id-card-meta-value">{formatExpiryDate(expiresAt)}</div>

          <div
            className="muted"
            style={{ fontSize: "0.74rem", marginTop: "0.55rem", wordBreak: "break-all" }}
          >
            {verifyUrl}
          </div>
        </div>

        <div className="id-card-qr-box">
          {qrSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrSrc}
              alt={`QR verification code for card ${cardId}`}
              width={148}
              height={148}
              style={{ display: "block", margin: "0 auto" }}
            />
          ) : (
            <div style={{ padding: "2rem 0.5rem" }}>Generating QR...</div>
          )}
          <div className="muted" style={{ fontSize: "0.7rem", marginTop: "0.25rem" }}>
            QR holds link only
          </div>
        </div>
      </div>

      <div className="id-card-footer">
        <RenewalNotice status={status} expiresAt={expiresAt} />
        <button
          type="button"
          className="btn no-print"
          onClick={() => window.print()}
          style={{ width: "100%", marginTop: "0.75rem" }}
        >
          Print ID Card
        </button>
      </div>
    </div>
  );
}
