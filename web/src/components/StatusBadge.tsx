import type { CardStatus } from "@/lib/chain";

export function StatusBadge({ status }: { status: CardStatus }) {
  const cls =
    status === "Active"
      ? "badge badge-active"
      : status === "Pending"
        ? "badge badge-pending"
        : status === "Expired"
          ? "badge badge-expired"
          : "badge badge-none";

  const label = status === "None" ? "Requested / None" : status;
  return <span className={cls}>{label}</span>;
}
