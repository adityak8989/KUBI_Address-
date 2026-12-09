import QRCode from "qrcode";

export function buildVerifyPath(cardId: number | string): string {
  return `/verify/${cardId}`;
}

export function buildVerifyUrl(
  cardId: number | string,
  origin?: string
): string {
  const path = buildVerifyPath(cardId);
  if (!origin) return path;
  return `${origin.replace(/\/+$/, "")}${path}`;
}

export async function generateQrDataUrl(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 280,
    margin: 2,
    errorCorrectionLevel: "M",
  });
}
