// ============================================================================
// Tempo Autopilot — Tick Math Utilities
// ============================================================================
// Tempo tick system: tick = (price - 1) × 100_000
// Price = 1 + (tick / 100_000)
// Range: -2000 to +2000 (±2% from peg)

export const TICK_PRECISION = 100_000;
export const MIN_TICK = -2000;
export const MAX_TICK = 2000;
export const PEG_PRICE = 1.0;

/** Convert a price to a tick value */
export function priceToTick(price: number): number {
  const tick = Math.round((price - 1) * TICK_PRECISION);
  return Math.max(MIN_TICK, Math.min(MAX_TICK, tick));
}

/** Convert a tick to a price */
export function tickToPrice(tick: number): number {
  return 1 + tick / TICK_PRECISION;
}

/** Convert basis points to tick offset */
export function bpsToTicks(bps: number): number {
  // 1 bps = 0.01% = 0.0001 price change = 0.0001 * 100_000 = 10 ticks
  return Math.round(bps * 10);
}

/** Convert tick offset to basis points */
export function ticksToBps(ticks: number): number {
  return ticks / 10;
}

/** Calculate peg deviation in absolute terms */
export function pegDeviation(midPrice: number): number {
  return Math.abs(midPrice - PEG_PRICE);
}

/** Calculate peg deviation in basis points */
export function pegDeviationBps(midPrice: number): number {
  return Math.abs(midPrice - PEG_PRICE) * 10_000;
}

/** Clamp tick to valid range */
export function clampTick(tick: number): number {
  return Math.max(MIN_TICK, Math.min(MAX_TICK, tick));
}

/** Format price to display string */
export function formatPrice(price: number): string {
  return price.toFixed(6);
}

/** Format tick to display string with price */
export function formatTick(tick: number): string {
  return `tick=${tick} (${formatPrice(tickToPrice(tick))})`;
}
