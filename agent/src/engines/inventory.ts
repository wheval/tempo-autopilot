// ============================================================================
// Tempo Autopilot — Inventory Tracker
// ============================================================================
// Tracks base/quote balances, calculates skew, and signals rebalancing need.

import { formatUnits, type Address } from "viem";
import type { TempoClient } from "../client.js";
import type { AutopilotConfig, InventoryState } from "../types.js";
import { logger } from "../utils/logger.js";

const DECIMALS = 6; // TIP-20 stablecoins use 6 decimals

/**
 * Fetch current inventory state from on-chain balances.
 */
export async function fetchInventory(
  client: TempoClient,
  config: AutopilotConfig,
  midPrice: number
): Promise<InventoryState> {
  const address = client.account.address;

  let baseBalance = 0n;
  let quoteBalance = 0n;

  try {
    const baseMeta = await client.token.getMetadata({
      token: config.pair.base,
    });
    baseBalance = await client.token.getBalance({
      token: config.pair.base,
      address,
    });
  } catch (error) {
    logger.warn("Failed to fetch base balance", { error: String(error) });
  }

  try {
    quoteBalance = await client.token.getBalance({
      token: config.pair.quote,
      address,
    });
  } catch (error) {
    logger.warn("Failed to fetch quote balance", { error: String(error) });
  }

  const baseValue = parseFloat(formatUnits(baseBalance, DECIMALS)) * midPrice;
  const quoteValue = parseFloat(formatUnits(quoteBalance, DECIMALS)); // quote is USD-denominated
  const totalValue = baseValue + quoteValue;

  // Skew: -1 (all quote) to +1 (all base)
  // 0 = perfectly balanced
  let skew = 0;
  if (totalValue > 0) {
    skew = (baseValue - quoteValue) / totalValue;
  }

  const state: InventoryState = {
    baseBalance,
    quoteBalance,
    baseValue,
    quoteValue,
    totalValue,
    skew,
    skewPercent: Math.abs(skew) * 100,
  };

  logger.debug("Inventory updated", {
    base: `$${baseValue.toFixed(2)}`,
    quote: `$${quoteValue.toFixed(2)}`,
    total: `$${totalValue.toFixed(2)}`,
    skew: `${(skew * 100).toFixed(1)}%`,
  });

  return state;
}

/**
 * Create initial (empty) inventory state.
 */
export function initialInventoryState(): InventoryState {
  return {
    baseBalance: 0n,
    quoteBalance: 0n,
    baseValue: 0,
    quoteValue: 0,
    totalValue: 0,
    skew: 0,
    skewPercent: 0,
  };
}

/**
 * Determine order size adjustment based on inventory skew.
 * Returns a multiplier (0.0 to 1.0) for each side.
 */
export function getSkewSizeAdjustment(
  inventory: InventoryState,
  config: AutopilotConfig
): { bidSizeMultiplier: number; askSizeMultiplier: number } {
  const absSkew = Math.abs(inventory.skew);

  if (absSkew < 0.1) {
    // Balanced — full size both sides
    return { bidSizeMultiplier: 1.0, askSizeMultiplier: 1.0 };
  }

  if (inventory.skew > 0) {
    // Overweight base: reduce bid size (buy less), keep ask size (sell more)
    const reduction = Math.min(0.8, absSkew * 2);
    return {
      bidSizeMultiplier: 1.0 - reduction,
      askSizeMultiplier: 1.0,
    };
  } else {
    // Overweight quote: keep bid size (buy more), reduce ask size (sell less)
    const reduction = Math.min(0.8, absSkew * 2);
    return {
      bidSizeMultiplier: 1.0,
      askSizeMultiplier: 1.0 - reduction,
    };
  }
}
