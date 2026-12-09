import {
  createPublicClient,
  decodeEventLog,
  defineChain,
  http,
  type Log,
} from "viem";
import {
  ADDRESS_CARD_ABI,
  ADDRESS_CARD_ADDRESS,
} from "../contracts/addressCard";

export const sepoliaChain = defineChain({
  id: 11_155_111,
  name: "Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: {
      http: ["https://ethereum-sepolia-rpc.publicnode.com"],
    },
  },
  blockExplorers: {
    default: {
      name: "Etherscan",
      url: "https://sepolia.etherscan.io",
    },
  },
  contracts: {
    multicall3: {
      address: "0xca11bde05977b3631167028862be2a173976ca11",
      blockCreated: 751532,
    },
  },
  testnet: true,
});

export type CardStatus = "None" | "Pending" | "Active" | "Expired";
export const STATUS_LABELS = ["None", "Pending", "Active", "Expired"] as const;

export interface ChainCardInfo {
  cardId: number;
  statusCode: number;
  status: CardStatus;
  expiresAt: number;
  approvers: string[];
  requested: boolean;
}

export function getContractAddress(): `0x${string}` {
  const envAddr = process.env.NEXT_PUBLIC_ADDRESS_CARD_ADDRESS?.trim();
  return (envAddr || ADDRESS_CARD_ADDRESS) as `0x${string}`;
}

export function getSepoliaRpcUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL?.trim() ||
    "https://ethereum-sepolia-rpc.publicnode.com"
  );
}

export function parseCardStatus(code: number): CardStatus {
  return STATUS_LABELS[code] ?? "None";
}

export function mapChainTupleToCard(
  cardId: number,
  tuple: readonly [bigint, number, bigint, readonly string[], boolean]
): ChainCardInfo {
  const [id, statusNum, expiresAt, approvers, requested] = tuple;
  const statusCode = Number(statusNum);
  return {
    cardId: Number(id) || cardId,
    statusCode,
    status: parseCardStatus(statusCode),
    expiresAt: Number(expiresAt),
    approvers: [...approvers],
    requested,
  };
}

let cachedPublicClient: ReturnType<typeof createPublicClient> | null = null;

export function createSepoliaPublicClient() {
  if (!cachedPublicClient) {
    cachedPublicClient = createPublicClient({
      chain: sepoliaChain,
      batch: { multicall: true },
      transport: http(getSepoliaRpcUrl()),
    });
  }
  return cachedPublicClient;
}

export async function readCardFromChain(cardId: number): Promise<ChainCardInfo> {
  const client = createSepoliaPublicClient();
  const tuple = await client.readContract({
    address: getContractAddress(),
    abi: ADDRESS_CARD_ABI,
    functionName: "getCard",
    args: [BigInt(cardId)],
  });
  return mapChainTupleToCard(cardId, tuple);
}

export async function readNextCardIdFromChain(): Promise<number> {
  const client = createSepoliaPublicClient();
  const nextId = await client.readContract({
    address: getContractAddress(),
    abi: ADDRESS_CARD_ABI,
    functionName: "nextCardId",
  });
  return Number(nextId);
}

export function extractRequestedCardIdFromLogs(
  logs: readonly Pick<Log, "data" | "topics">[]
): number | null {
  for (const log of logs) {
    try {
      const decoded = decodeEventLog({
        abi: ADDRESS_CARD_ABI,
        data: log.data,
        topics: log.topics as [`0x${string}`, ...`0x${string}`[]],
      });
      if (decoded.eventName === "CardRequested" && "cardId" in decoded.args) {
        return Number(decoded.args.cardId);
      }
    } catch {
      // Ignore unrelated logs
    }
  }
  return null;
}

export function formatExpiryDate(expiresAtSeconds: number): string {
  if (!expiresAtSeconds) return "Not activated";
  return new Date(expiresAtSeconds * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export const RENEWAL_WARNING_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getDaysRemaining(
  expiresAtSeconds: number,
  nowMs: number = Date.now()
): number | null {
  if (!expiresAtSeconds) return null;
  const diffMs = expiresAtSeconds * 1000 - nowMs;
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / DAY_MS);
}

export function isExpiringSoon(
  status: CardStatus,
  expiresAtSeconds: number,
  nowMs: number = Date.now()
): boolean {
  if (status !== "Active") return false;
  const days = getDaysRemaining(expiresAtSeconds, nowMs);
  return days !== null && days <= RENEWAL_WARNING_DAYS;
}

export function canRenewCard(status: CardStatus): boolean {
  return status === "Active" || status === "Expired";
}

export function getRenewalBannerMessage(
  status: CardStatus,
  expiresAtSeconds: number,
  nowMs: number = Date.now()
): { level: "warn" | "error"; text: string } | null {
  if (status === "Expired") {
    return {
      level: "error",
      text: "This card has expired. A shelter or partner needs to renew it for 90 more days.",
    };
  }
  if (isExpiringSoon(status, expiresAtSeconds, nowMs)) {
    const days = getDaysRemaining(expiresAtSeconds, nowMs) ?? 0;
    const unit = days === 1 ? "day" : "days";
    return {
      level: "warn",
      text: `Expiring soon: ${days} ${unit} left. Renew now to add 90 days.`,
    };
  }
  return null;
}
