// ============================================================================
// Tempo Autopilot — Risk Controls Engine
// ============================================================================
// Enforces risk limits: max exposure, daily loss, peg kill switch.
// Determines agent mode transitions.

import {
  AgentMode,
  type AutopilotConfig,
  type InventoryState,
  type PegStressState,
  type PerformanceMetrics,
  type RiskState,
} from "../types.js";
import { logger } from "../utils/logger.js";

/**
 * Evaluate all risk conditions and determine current risk state.
 */
export function evaluateRisk(
  config: AutopilotConfig,
  inventory: InventoryState,
  pegStress: PegStressState,
  performance: PerformanceMetrics,
  currentMode: AgentMode,
  manualPause: boolean
): { riskState: RiskState; recommendedMode: AgentMode } {
  const dailyPnL = performance.dailyPnL;
  const currentExposure = inventory.totalValue;
  const exposureUtilization = currentExposure / config.maxPositionSize;

  // --- Kill switch checks ---
  const pegKillSwitch =
    pegStress.pegDeviation >= config.pegDeviationKillSwitch;
  const dailyLossExceeded = dailyPnL <= -config.maxDailyLoss;
  const isKillSwitchActive = pegKillSwitch || dailyLossExceeded;

  // --- Risk level classification ---
  let riskLevel: RiskState["riskLevel"];
  if (isKillSwitchActive || manualPause) {
    riskLevel = "CRITICAL";
  } else if (
    pegStress.pegStressIndex >= 70 ||
    exposureUtilization > 0.9 ||
    dailyPnL <= -config.maxDailyLoss * 0.7
  ) {
    riskLevel = "HIGH";
  } else if (
    pegStress.pegStressIndex >= 40 ||
    exposureUtilization > 0.7 ||
    dailyPnL <= -config.maxDailyLoss * 0.4
  ) {
    riskLevel = "MEDIUM";
  } else {
    riskLevel = "LOW";
  }

  const riskState: RiskState = {
    dailyPnL,
    dailyLossLimit: config.maxDailyLoss,
    maxPositionSize: config.maxPositionSize,
    currentExposure,
    exposureUtilization: Math.min(1, exposureUtilization),
    pegDeviationKillSwitch: config.pegDeviationKillSwitch,
    isKillSwitchActive,
    isPaused: manualPause,
    riskLevel,
  };

  // --- Mode recommendation ---
  let recommendedMode: AgentMode;

  if (manualPause || isKillSwitchActive) {
    recommendedMode = AgentMode.PAUSED;
    if (pegKillSwitch) {
      logger.warn("KILL SWITCH: Peg deviation exceeded threshold", {
        deviation: pegStress.pegDeviation.toFixed(4),
        threshold: config.pegDeviationKillSwitch,
      });
    }
    if (dailyLossExceeded) {
      logger.warn("KILL SWITCH: Daily loss limit exceeded", {
        loss: dailyPnL.toFixed(2),
        limit: config.maxDailyLoss,
      });
    }
  } else if (
    pegStress.isStressed ||
    riskLevel === "HIGH" ||
    exposureUtilization > 0.85
  ) {
    recommendedMode = AgentMode.DEFENSIVE;
    logger.info("Entering DEFENSIVE mode", {
      psi: pegStress.pegStressIndex,
      riskLevel,
      exposure: `${(exposureUtilization * 100).toFixed(0)}%`,
    });
  } else {
    recommendedMode = AgentMode.NORMAL;
  }

  return { riskState, recommendedMode };
}

/**
 * Determine order size reduction factor based on risk.
 * Returns multiplier 0.0 to 1.0.
 */
export function riskSizeMultiplier(riskState: RiskState): number {
  switch (riskState.riskLevel) {
    case "LOW":
      return 1.0;
    case "MEDIUM":
      return 0.7;
    case "HIGH":
      return 0.4;
    case "CRITICAL":
      return 0.0; // no new orders
  }
}

/**
 * Initial risk state.
 */
export function initialRiskState(config: AutopilotConfig): RiskState {
  return {
    dailyPnL: 0,
    dailyLossLimit: config.maxDailyLoss,
    maxPositionSize: config.maxPositionSize,
    currentExposure: 0,
    exposureUtilization: 0,
    pegDeviationKillSwitch: config.pegDeviationKillSwitch,
    isKillSwitchActive: false,
    isPaused: false,
    riskLevel: "LOW",
  };
}
