// ============================================================================
// Tempo Autopilot — Performance Tracker
// ============================================================================
// Tracks PnL, fees earned, spread captured, and trade statistics.

import type { InventoryState, PerformanceMetrics } from "../types.js";
import { logger } from "../utils/logger.js";

/**
 * Create initial performance metrics.
 */
export function initialPerformanceMetrics(): PerformanceMetrics {
  return {
    totalPnL: 0,
    dailyPnL: 0,
    totalFeesEarned: 0,
    totalSpreadCaptured: 0,
    totalTradesExecuted: 0,
    totalFlipsFilled: 0,
    winRate: 0,
    avgSpreadCapture: 0,
    uptimeSeconds: 0,
    startedAt: Date.now(),
  };
}

/**
 * Update performance metrics based on inventory changes.
 * Compares current inventory to a reference point (last known state).
 */
export function updatePerformance(
  metrics: PerformanceMetrics,
  previousInventory: InventoryState,
  currentInventory: InventoryState,
  midPrice: number
): PerformanceMetrics {
  const updated = { ...metrics };

  // PnL = change in total portfolio value
  const pnlDelta = currentInventory.totalValue - previousInventory.totalValue;
  updated.totalPnL += pnlDelta;
  updated.dailyPnL += pnlDelta;

  // Estimate spread captured from inventory changes
  // If both sides changed, we likely captured a spread
  const baseChanged = currentInventory.baseBalance !== previousInventory.baseBalance;
  const quoteChanged = currentInventory.quoteBalance !== previousInventory.quoteBalance;

  if (baseChanged && quoteChanged) {
    // A flip was likely filled (both sides moved)
    updated.totalFlipsFilled += 1;
    updated.totalTradesExecuted += 1;

    // Estimate spread capture: the PnL from this round if positive
    if (pnlDelta > 0) {
      updated.totalSpreadCaptured += pnlDelta;
      updated.totalFeesEarned += pnlDelta;
    }
  } else if (baseChanged || quoteChanged) {
    // One-sided fill
    updated.totalTradesExecuted += 1;
  }

  // Update win rate
  if (updated.totalTradesExecuted > 0) {
    updated.winRate =
      updated.totalFlipsFilled / updated.totalTradesExecuted;
  }

  // Average spread capture
  if (updated.totalFlipsFilled > 0) {
    updated.avgSpreadCapture =
      updated.totalSpreadCaptured / updated.totalFlipsFilled;
  }

  // Uptime
  updated.uptimeSeconds = Math.round(
    (Date.now() - updated.startedAt) / 1000
  );

  return updated;
}

/**
 * Reset daily PnL (call at start of each day).
 */
export function resetDailyPnL(metrics: PerformanceMetrics): PerformanceMetrics {
  return { ...metrics, dailyPnL: 0 };
}

/**
 * Format metrics for display.
 */
export function formatMetrics(metrics: PerformanceMetrics): string {
  const uptime = formatDuration(metrics.uptimeSeconds);
  return [
    `📊 Performance Report`,
    `─────────────────────`,
    `Total PnL:    $${metrics.totalPnL.toFixed(2)}`,
    `Daily PnL:    $${metrics.dailyPnL.toFixed(2)}`,
    `Fees Earned:  $${metrics.totalFeesEarned.toFixed(2)}`,
    `Spread Capt:  $${metrics.totalSpreadCaptured.toFixed(2)}`,
    `Trades:       ${metrics.totalTradesExecuted}`,
    `Flips Filled: ${metrics.totalFlipsFilled}`,
    `Win Rate:     ${(metrics.winRate * 100).toFixed(1)}%`,
    `Avg Capture:  $${metrics.avgSpreadCapture.toFixed(4)}`,
    `Uptime:       ${uptime}`,
  ].join("\n");
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h ${m}m ${s}s`;
}
