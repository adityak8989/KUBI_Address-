"use client";

import { useState } from "react";
import { connectSepoliaWallet } from "@/lib/wallet";

interface WalletBarProps {
  expectedLabel: string;
  onConnected?: (address: `0x${string}`) => void;
}

export function WalletBar({ expectedLabel, onConnected }: WalletBarProps) {
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  async function handleConnect() {
    setError(null);
    setConnecting(true);
    try {
      const addr = await connectSepoliaWallet();
      setAddress(addr);
      onConnected?.(addr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect wallet.");
    } finally {
      setConnecting(false);
    }
  }

  return (
    <div className="card no-print">
      <div className="row-between">
        <div>
          <strong>Sepolia Wallet ({expectedLabel})</strong>
          <div className="muted">
            {address
              ? `Connected: ${address}`
              : "Connect MetaMask on Sepolia to sign on-chain approvals."}
          </div>
        </div>
        <button
          className="btn"
          type="button"
          onClick={handleConnect}
          disabled={connecting}
        >
          {connecting
            ? "Connecting..."
            : address
              ? "Reconnect Wallet"
              : "Connect MetaMask (Sepolia)"}
        </button>
      </div>
      {error && (
        <div className="alert alert-error" style={{ marginTop: "0.75rem", marginBottom: 0 }}>
          {error}
        </div>
      )}
    </div>
  );
}
