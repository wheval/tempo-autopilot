// ============================================================================
// Tempo Autopilot — Market Data Engine
// ============================================================================
// Fetches orderbook state, computes mid-price, and estimates volatility.

import type { Address } from "viem";
import type { TempoClient } from "../client.js";
import type {
  AutopilotConfig,
  OrderbookSnapshot,
  VolatilityState,
  PegStressState,
} from "../types.js";
import {
  tickToPrice,
  priceToTick,
  pegDeviation,
  pegDeviationBps,
  PEG_PRICE,
  MIN_TICK,
  MAX_TICK,
} from "../utils/tick-math.js";
import { logger } from "../utils/logger.js";

// ---------------------------------------------------------------------------
// Orderbook Fetching
// ---------------------------------------------------------------------------

/**
 * Fetch a snapshot of the orderbook around the peg.
 * Scans tick levels to find best bid/ask and aggregate depth.
 */
export async function fetchOrderbook(
  client: TempoClient,
  config: AutopilotConfig
): Promise<OrderbookSnapshot> {
  const base = config.pair.base;
  const scanRange = config.maxTickRange;

  // Scan bid side (below peg, negative ticks)
  let bestBidTick = MIN_TICK;
  let totalBidDepth = 0n;

  // Scan ask side (above peg, positive ticks)
  let bestAskTick = MAX_TICK;
  let totalAskDepth = 0n;

  // Scan ticks from center outward to find best bid/ask
  // We scan a subset of the range for efficiency
  const tickStep = 10; // scan every 10 ticks (1 bps)

  try {
    // Scan bid side: from tick 0 down to -scanRange
    for (let tick = 0; tick >= -scanRange; tick -= tickStep) {
      try {
        const level = await client.dex.getTickLevel({
          base,
          tick,
          isBid: true,
        });

        if (level && level.total > 0n) {
          totalBidDepth += level.total;
          if (tick > bestBidTick) {
            bestBidTick = tick;
          }
        }
      } catch {
        // Tick level may not exist, skip
      }
    }

    // Scan ask side: from tick 0 up to +scanRange
    for (let tick = 0; tick <= scanRange; tick += tickStep) {
      try {
        const level = await client.dex.getTickLevel({
          base,
          tick,
          isBid: false,
        });

        if (level && level.total > 0n) {
          totalAskDepth += level.total;
          if (tick < bestAskTick) {
            bestAskTick = tick;
          }
        }
      } catch {
        // Tick level may not exist, skip
      }
    }
  } catch (error) {
    logger.warn("Error scanning orderbook, using defaults", {
      error: String(error),
    });
  }

  // If no liquidity found, default to peg
  if (totalBidDepth === 0n) bestBidTick = -10;
  if (totalAskDepth === 0n) bestAskTick = 10;

  const bestBidPrice = tickToPrice(bestBidTick);
  const bestAskPrice = tickToPrice(bestAskTick);
  const midTick = Math.round((bestBidTick + bestAskTick) / 2);
  const midPrice = tickToPrice(midTick);
  const spreadBps = ((bestAskPrice - bestBidPrice) / midPrice) * 10_000;

  const snapshot: OrderbookSnapshot = {
    timestamp: Date.now(),
    midTick,
    midPrice,
    bestBid: bestBidTick,
    bestAsk: bestAskTick,
    spread: spreadBps,
    bidDepth: totalBidDepth,
    askDepth: totalAskDepth,
    levels: [],
  };

  logger.debug("Orderbook snapshot", {
    midPrice: midPrice.toFixed(6),
    spread: `${spreadBps.toFixed(1)} bps`,
    bidDepth: totalBidDepth.toString(),
    askDepth: totalAskDepth.toString(),
  });

  return snapshot;
}

// ---------------------------------------------------------------------------
// Volatility Estimation
// ---------------------------------------------------------------------------

/**
 * Update volatility state with a new mid-price observation.
 * Uses rolling standard deviation of price changes.
 */
export function updateVolatility(
  state: VolatilityState,
  newMidPrice: number,
  config: AutopilotConfig
): VolatilityState {
  const history = [...state.midPriceHistory, newMidPrice];

  // Keep window size bounded
  while (history.length > config.volWindow) {
    history.shift();
  }

  if (history.length < 3) {
    return {
      shortTermVol: 0,
      midPriceHistory: history,
      tickMovementAvg: 0,
      regime: "LOW",
    };
  }

  // Calculate returns (price changes)
  const returns: number[] = [];
  for (let i = 1; i < history.length; i++) {
    returns.push((history[i] - history[i - 1]) / history[i - 1]);
  }

  // Standard deviation of returns
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / returns.length;
  const stdDev = Math.sqrt(variance);

  // Average absolute tick movement
  const absMovements = returns.map((r) => Math.abs(r));
  const avgAbsMovement =
    absMovements.reduce((a, b) => a + b, 0) / absMovements.length;

  // Classify regime
  let regime: VolatilityState["regime"];
  if (stdDev < config.volLowThreshold) {
    regime = "LOW";
  } else if (stdDev > config.volHighThreshold) {
    regime = "HIGH";
  } else {
    regime = "MEDIUM";
  }

  return {
    shortTermVol: stdDev,
    midPriceHistory: history,
    tickMovementAvg: avgAbsMovement,
    regime,
  };
}

// ---------------------------------------------------------------------------
// Peg Stress Index
// ---------------------------------------------------------------------------

/**
 * Calculate Peg Stress Index (PSI) — 0 to 100.
 * Composite of price deviation, spread widening, and liquidity depth imbalance.
 */
export function calculatePegStress(
  orderbook: OrderbookSnapshot,
  config: AutopilotConfig
): PegStressState {
  const deviation = pegDeviation(orderbook.midPrice);
  const deviationBps = pegDeviationBps(orderbook.midPrice);

  // Component 1: Price deviation (0-40 points)
  // 0 deviation = 0, 200 bps deviation = 40
  const deviationScore = Math.min(40, (deviationBps / 200) * 40);

  // Component 2: Spread widening (0-30 points)
  // 10 bps = 0, 100+ bps = 30
  const spreadScore = Math.min(
    30,
    Math.max(0, ((orderbook.spread - 10) / 90) * 30)
  );

  // Component 3: Depth imbalance (0-30 points)
  const totalDepth = orderbook.bidDepth + orderbook.askDepth;
  let imbalanceScore = 0;
  if (totalDepth > 0n) {
    const bidRatio =
      Number(orderbook.bidDepth) / Number(totalDepth);
    const imbalance = Math.abs(bidRatio - 0.5) * 2; // 0 = balanced, 1 = one-sided
    imbalanceScore = imbalance * 30;
  } else {
    imbalanceScore = 30; // no liquidity = max stress from this component
  }

  const psi = Math.round(deviationScore + spreadScore + imbalanceScore);

  return {
    pegDeviation: deviation,
    pegDeviationBps: deviationBps,
    pegStressIndex: Math.min(100, psi),
    isStressed: psi >= config.pegStressThreshold,
  };
}

// ---------------------------------------------------------------------------
// Initial States
// ---------------------------------------------------------------------------

export function initialVolatilityState(): VolatilityState {
  return {
    shortTermVol: 0,
    midPriceHistory: [],
    tickMovementAvg: 0,
    regime: "LOW",
  };
}

export function initialPegStressState(): PegStressState {
  return {
    pegDeviation: 0,
    pegDeviationBps: 0,
    pegStressIndex: 0,
    isStressed: false,
  };
}
