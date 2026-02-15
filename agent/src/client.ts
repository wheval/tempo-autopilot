// ============================================================================
// Tempo Autopilot — Viem Client Setup
// ============================================================================

import {
  createClient,
  http,
  publicActions,
  walletActions,
  type Account,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { tempoModerato } from "viem/chains";
import { tempoActions } from "viem/tempo";
import { logger } from "./utils/logger.js";

/**
 * TempoClient wraps viem client extended with Tempo DEX/token actions.
 * We use a loose type here because tempoActions() dynamically adds
 * `.dex.*` and `.token.*` namespaces whose exact shapes depend on
 * the viem/tempo version.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type TempoClient = any & { account: Account };

export function createTempoClient(privateKey: string): TempoClient {
  const account = privateKeyToAccount(privateKey as `0x${string}`);

  logger.info(`Initializing Tempo client`, {
    address: account.address,
    chain: "Tempo Moderato (Testnet)",
    chainId: tempoModerato.id,
  });

  const client = createClient({
    account,
    chain: tempoModerato,
    transport: http(process.env.RPC_URL || "https://rpc.moderato.tempo.xyz"),
  })
    .extend(publicActions)
    .extend(walletActions)
    .extend(tempoActions());

  return client as TempoClient;
}
