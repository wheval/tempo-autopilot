// ============================================================================
// Tempo Autopilot — Configuration
// ============================================================================

import dotenv from "dotenv";
import type { Address } from "viem";
import type { AutopilotConfig } from "./types.js";

dotenv.config();

function envOrThrow(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
}

function envOrDefault(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

export function loadConfig(): AutopilotConfig {
  return {
    pair: {
      base: envOrThrow("BASE_TOKEN") as Address,
      quote: envOrThrow("QUOTE_TOKEN") as Address,
    },

    // Spread policy
    minSpreadBps: 10, // 0.10% floor
    maxSpreadBps: 100, // 1.00% ceiling
    baseSpreadBps: 15, // 0.15% neutral

    // Order sizing
    orderSizeUsd: 200, // $200 per flip order (above $100 min)
    maxOrdersPerSide: 3, // 3 bid + 3 ask = 6 total

    // Tick range
    maxTickRange: 200, // ±200 ticks = ±0.2% from mid

    // Volatility
    volWindow: 20, // last 20 samples
    volLowThreshold: 0.0003, // 0.03% std dev
    volHighThreshold: 0.001, // 0.1% std dev

    // Inventory
    maxSkew: 0.3, // 30% max skew
    skewAdjustmentFactor: 0.5, // 50% adjustment strength

    // Peg stress
    pegStressThreshold: 60, // PSI > 60 = defensive
    pegDeviationKillSwitch: parseFloat(
      envOrDefault("PEG_DEVIATION_KILL_SWITCH", "0.02")
    ),

    // Risk
    maxPositionSize: parseFloat(envOrDefault("MAX_POSITION_SIZE", "50000")),
    maxDailyLoss: parseFloat(envOrDefault("MAX_DAILY_LOSS", "500")),
    initialCapital: parseFloat(envOrDefault("INITIAL_CAPITAL", "100000")),

    // Agent loop
    loopIntervalMs: 10_000, // 10 seconds

    // API
    apiPort: parseInt(envOrDefault("API_PORT", "3001")),
  };
}
