"use client";

import { createWalletClient, custom, type EIP1193Provider } from "viem";
import { ADDRESS_CARD_ABI } from "@/contracts/addressCard";
import {
  createSepoliaPublicClient,
  extractRequestedCardIdFromLogs,
  getContractAddress,
  sepoliaChain,
} from "./chain";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

function getProvider(): EIP1193Provider {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("MetaMask (window.ethereum) was not detected in this browser.");
  }
  return window.ethereum;
}

export async function connectSepoliaWallet(
  forcePrompt = true
): Promise<`0x${string}`> {
  const provider = getProvider();
  let accounts = (await provider.request({
    method: "eth_accounts",
  })) as `0x${string}`[];

  if ((!accounts || accounts.length === 0) && forcePrompt) {
    accounts = (await provider.request({
      method: "eth_requestAccounts",
    })) as `0x${string}`[];
  }

  if (!accounts || accounts.length === 0) {
    throw new Error("No wallet account selected. Click Connect MetaMask first.");
  }

  const walletClient = createWalletClient({
    chain: sepoliaChain,
    transport: custom(provider),
  });

  const currentChainId = await walletClient.getChainId();
  if (currentChainId !== sepoliaChain.id) {
    try {
      await walletClient.switchChain({ id: sepoliaChain.id });
    } catch {
      throw new Error("Please switch MetaMask to the Sepolia test network.");
    }
  }

  return accounts[0];
}

async function getSepoliaWalletClient() {
  const account = await connectSepoliaWallet(true);
  const provider = getProvider();
  const walletClient = createWalletClient({
    account,
    chain: sepoliaChain,
    transport: custom(provider),
  });
  return { walletClient, account };
}

export async function sendRequestCard(): Promise<{
  txHash: `0x${string}`;
  cardId: number;
}> {
  const { walletClient, account } = await getSepoliaWalletClient();
  const publicClient = createSepoliaPublicClient();

  const txHash = await walletClient.writeContract({
    address: getContractAddress(),
    abi: ADDRESS_CARD_ABI,
    functionName: "requestCard",
    account,
  });

  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  const cardId = extractRequestedCardIdFromLogs(receipt.logs);
  if (!cardId) {
    throw new Error("Transaction mined, but CardRequested event was not found.");
  }

  return { txHash, cardId };
}

async function writeCardAction(
  functionName: "shelterApprove" | "partnerApprove" | "renew",
  cardId: number
): Promise<`0x${string}`> {
  const { walletClient, account } = await getSepoliaWalletClient();
  const publicClient = createSepoliaPublicClient();

  const txHash = await walletClient.writeContract({
    address: getContractAddress(),
    abi: ADDRESS_CARD_ABI,
    functionName,
    args: [BigInt(cardId)],
    account,
  });

  await publicClient.waitForTransactionReceipt({ hash: txHash });
  return txHash;
}

export function sendShelterApprove(cardId: number): Promise<`0x${string}`> {
  return writeCardAction("shelterApprove", cardId);
}

export function sendPartnerApprove(cardId: number): Promise<`0x${string}`> {
  return writeCardAction("partnerApprove", cardId);
}

export function sendRenew(cardId: number): Promise<`0x${string}`> {
  return writeCardAction("renew", cardId);
}
