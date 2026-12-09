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
}

export function QrCard({ cardId, status, expiresAt }: QrCardProps) {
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
      <h3 style={{ marginTop: 0, marginBottom: "0.25rem" }}>Address Card</h3>
      <p className="muted" style={{ marginTop: 0 }}>
        Card #{cardId}
      </p>

      <div style={{ marginBottom: "0.75rem" }}>
        <StatusBadge status={status} />
      </div>

      {qrSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={qrSrc}
          alt={`QR verification code for card ${cardId}`}
          width={220}
          height={220}
          style={{ display: "block", margin: "0 auto" }}
        />
      ) : (
        <div style={{ padding: "2rem" }}>Generating QR...</div>
      )}

      <p style={{ fontWeight: 700, marginBottom: "0.25rem" }}>
        Expires: {formatExpiryDate(expiresAt)}
      </p>
      <RenewalNotice status={status} expiresAt={expiresAt} />
      <p className="muted" style={{ fontSize: "0.8rem", wordBreak: "break-all" }}>
        {verifyUrl}
      </p>
      <p className="muted" style={{ fontSize: "0.75rem" }}>
        PIN required upon scan. No personal data stored in QR.
      </p>

      <button
        type="button"
        className="btn no-print"
        onClick={() => window.print()}
        style={{ width: "100%", marginTop: "0.5rem" }}
      >
        Print Card
      </button>
    </div>
  );
}
