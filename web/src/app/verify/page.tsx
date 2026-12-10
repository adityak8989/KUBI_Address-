"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export default function VerifyIndexPage() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  function extractCardId(raw: string): number | null {
    const trimmed = raw.trim();
    const match = trimmed.match(/\/verify\/(\d+)/i);
    if (match) return Number(match[1]);
    if (/^\d+$/.test(trimmed)) return Number(trimmed);
    return null;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setScanError(null);
    const id = extractCardId(input);
    if (!id || id <= 0) {
      setScanError("Enter a valid Card ID (e.g. 1) or a /verify/<cardId> link.");
      return;
    }
    router.push(`/verify/${id}`);
  }

  async function handleStartCameraScan() {
    setScanError(null);
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;

    if (!BarcodeDetectorCtor || !navigator.mediaDevices?.getUserMedia) {
      setScanError(
        "Camera QR scanning is not supported in this browser. Point your phone camera app at the QR code or enter the Card ID below."
      );
      return;
    }

    try {
      setScanning(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });

      const timer = window.setInterval(async () => {
        if (!videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          for (const code of codes) {
            if (code.rawValue) {
              const id = extractCardId(code.rawValue);
              if (id) {
                window.clearInterval(timer);
                stream.getTracks().forEach((t) => t.stop());
                setScanning(false);
                router.push(`/verify/${id}`);
                return;
              }
            }
          }
        } catch {
          // keep scanning
        }
      }, 450);
    } catch (err) {
      setScanning(false);
      setScanError(
        err instanceof Error ? err.message : "Could not open camera."
      );
    }
  }

  return (
    <div className="card" style={{ maxWidth: 520 }}>
      <h1 style={{ marginTop: 0 }}>Civic Contact Network — Verify Card</h1>
      <p className="muted">
        Scan a card&apos;s QR code (which opens <code>/verify/&lt;cardId&gt;</code>)
        or enter the Card ID manually.
      </p>

      {scanError && <div className="alert alert-warn">{scanError}</div>}

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="verify-input">Card ID or QR Link</label>
          <input
            id="verify-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. 1 or https://.../verify/1"
            required
          />
        </div>
        <div className="actions-row">
          <button className="btn" type="submit">
            Check Card Status
          </button>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={handleStartCameraScan}
            disabled={scanning}
          >
            {scanning ? "Scanning Camera..." : "Scan QR with Camera"}
          </button>
        </div>
      </form>

      {scanning && (
        <video
          ref={videoRef}
          style={{ width: "100%", marginTop: "1rem", borderRadius: 12 }}
          muted
          playsInline
        />
      )}
    </div>
  );
}
