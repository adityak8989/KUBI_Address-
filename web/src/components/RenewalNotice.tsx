import { getRenewalBannerMessage, type CardStatus } from "@/lib/chain";

export function RenewalNotice({
  status,
  expiresAt,
}: {
  status: CardStatus;
  expiresAt: number;
}) {
  const banner = getRenewalBannerMessage(status, expiresAt);
  if (!banner) return null;

  return (
    <div
      className={banner.level === "error" ? "alert alert-error" : "alert alert-warn"}
      style={{ marginTop: "0.75rem", marginBottom: 0 }}
    >
      {banner.text}
    </div>
  );
}
