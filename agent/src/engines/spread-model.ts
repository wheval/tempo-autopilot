// ============================================================================
// Tempo Autopilot — Adaptive Spread Model
// ============================================================================
// Computes optimal bid/ask spreads based on:
//   - Base spread (policy floor)
//   - Volatility regime
//   - Peg stress index
//   - Inventory skew
//
// The result is an asymmetric spread: bid and ask sides can differ
// to encourage inventory rebalancing.

import type {
  AutopilotConfig,
  VolatilityState,
  PegStressState,
  InventoryState,
  SpreadParams,
  AgentMode,
} from "../types.js";
import { logger } from "../utils/logger.js";

/**
 * Compute the adaptive spread.
 *
 * Formula:
 *   rawSpread = baseSpread + volAdj + pegAdj
 *   bidSpread = rawSpread + inventoryBidAdj
 *   askSpread = rawSpread + inventoryAskAdj
 *
 * Volatility adjustment:
 *   LOW  → +0 bps
 *   MED  → +5 bps
 *   HIGH → +20 bps
 *
 * Peg stress adjustment:
 *   PSI 0-30  → +0 bps
 *   PSI 30-60 → +5 to +15 bps (linear)
 *   PSI 60+   → +20 to +50 bps (accelerating)
 *
 * Inventory skew adjustment (asymmetric):
 *   If skew > 0 (overweight base):
 *     - Tighten ask (encourage selling base) by -skew * factor
 *     - Widen bid (discourage buying base) by +skew * factor
 *   If skew < 0 (overweight quote):
 *     - Tighten bid (encourage buying base) by -|skew| * factor
 *     - Widen ask (discourage selling base) by +|skew| * factor
 */
export function calculateSpread(
  config: AutopilotConfig,
  volatility: VolatilityState,
  pegStress: PegStressState,
  inventory: InventoryState,
  mode: AgentMode
): SpreadParams {
  // --- Base spread ---
  let baseSpread = config.baseSpreadBps;

  // In defensive mode, double the base spread
  if (mode === "DEFENSIVE") {
    baseSpread = Math.max(baseSpread * 2, 30);
  }

  // --- Volatility adjustment ---
  let volatilityAdj = 0;
  switch (volatility.regime) {
    case "LOW":
      volatilityAdj = 0;
      break;
    case "MEDIUM":
      volatilityAdj = 5;
      break;
    case "HIGH":
      volatilityAdj = 20;
      break;
  }

  // Fine-grained: scale with actual vol
  if (volatility.shortTermVol > 0) {
    const volScale = volatility.shortTermVol / config.volHighThreshold;
    volatilityAdj = Math.max(volatilityAdj, Math.round(volScale * 25));
  }

  // --- Peg stress adjustment ---
  let pegStressAdj = 0;
  const psi = pegStress.pegStressIndex;
  if (psi <= 30) {
    pegStressAdj = 0;
  } else if (psi <= 60) {
    // Linear 0-15 bps for PSI 30-60
    pegStressAdj = Math.round(((psi - 30) / 30) * 15);
  } else {
    // Accelerating 15-50 bps for PSI 60-100
    pegStressAdj = 15 + Math.round(((psi - 60) / 40) * 35);
  }

  // --- Raw symmetric spread ---
  const rawSpread = baseSpread + volatilityAdj + pegStressAdj;

  // --- Inventory skew adjustment (asymmetric) ---
  const skewMagnitude = Math.abs(inventory.skew);
  const skewAdj = Math.round(
    skewMagnitude * config.skewAdjustmentFactor * rawSpread
  );

  let bidAdj = 0;
  let askAdj = 0;

  if (inventory.skew > 0) {
    // Overweight base: widen bid (less buying), tighten ask (more selling)
    bidAdj = skewAdj;
    askAdj = -Math.round(skewAdj * 0.5); // Don't tighten ask too aggressively
  } else if (inventory.skew < 0) {
    // Overweight quote: tighten bid (more buying), widen ask (less selling)
    bidAdj = -Math.round(skewAdj * 0.5);
    askAdj = skewAdj;
  }

  // --- Final spreads ---
  const bidSpreadBps = clampSpread(rawSpread + bidAdj, config);
  const askSpreadBps = clampSpread(rawSpread + askAdj, config);
  const finalSpreadBps = Math.round((bidSpreadBps + askSpreadBps) / 2);

  const params: SpreadParams = {
    baseSpreadBps: baseSpread,
    volatilityAdj,
    pegStressAdj,
    inventoryAdj: skewAdj,
    finalSpreadBps,
    bidSpreadBps,
    askSpreadBps,
  };

  logger.debug("Spread calculated", {
    base: baseSpread,
    volAdj: volatilityAdj,
    pegAdj: pegStressAdj,
    invAdj: skewAdj,
    bidSpread: bidSpreadBps,
    askSpread: askSpreadBps,
  });

  return params;
}

function clampSpread(spread: number, config: AutopilotConfig): number {
  return Math.max(config.minSpreadBps, Math.min(config.maxSpreadBps, spread));
}
