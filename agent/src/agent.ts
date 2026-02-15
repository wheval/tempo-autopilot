// ============================================================================
// Tempo Autopilot — Agent Core
// ============================================================================
// The main orchestration loop. Each cycle:
//   1. Fetch orderbook
//   2. Calculate mid price
//   3. Update volatility
//   4. Calculate peg stress
//   5. Fetch inventory
//   6. Evaluate risk → determine mode
//   7. Calculate adaptive spread
//   8. Refresh flip orders if needed
//   9. Update performance metrics
//  10. Emit state for dashboard

import { parseUnits } from "viem";
import type { AutopilotConfig, AgentState, AgentDecision } from "./types.js";
import { AgentMode } from "./types.js";
import type { TempoClient } from "./client.js";

import {
  fetchOrderbook,
  updateVolatility,
  calculatePegStress,
  initialVolatilityState,
  initialPegStressState,
} from "./engines/market-data.js";
import { calculateSpread } from "./engines/spread-model.js";
import {
  fetchInventory,
  initialInventoryState,
  getSkewSizeAdjustment,
} from "./engines/inventory.js";
import {
  placeFlipOrders,
  cancelAllOrders,
  shouldRefreshOrders,
  initialActiveOrders,
} from "./engines/flip-orders.js";
import {
  evaluateRisk,
  riskSizeMultiplier,
  initialRiskState,
} from "./engines/risk.js";
import {
  initialPerformanceMetrics,
  updatePerformance,
  formatMetrics,
} from "./engines/performance.js";
import { logger } from "./utils/logger.js";

export class AutopilotAgent {
  private config: AutopilotConfig;
  private client: TempoClient;
  private state: AgentState;
  private manualPause = false;
  private running = false;
  private loopTimer: ReturnType<typeof setTimeout> | null = null;
  private decisions: AgentDecision[] = [];

  constructor(client: TempoClient, config: AutopilotConfig) {
    this.client = client;
    this.config = config;

    // Initialize full agent state
    this.state = {
      mode: AgentMode.NORMAL,
      config,
      orderbook: null,
      inventory: initialInventoryState(),
      volatility: initialVolatilityState(),
      pegStress: initialPegStressState(),
      spread: {
        baseSpreadBps: config.baseSpreadBps,
        volatilityAdj: 0,
        pegStressAdj: 0,
        inventoryAdj: 0,
        finalSpreadBps: config.baseSpreadBps,
        bidSpreadBps: config.baseSpreadBps,
        askSpreadBps: config.baseSpreadBps,
      },
      risk: initialRiskState(config),
      performance: initialPerformanceMetrics(),
      activeOrders: initialActiveOrders(),
      lastUpdate: Date.now(),
      loopCount: 0,
      errors: [],
    };
  }

  // =========================================================================
  // Public API
  // =========================================================================

  /** Start the autopilot loop */
  async start(): Promise<void> {
    if (this.running) {
      logger.warn("Agent already running");
      return;
    }

    this.running = true;
    this.state.performance.startedAt = Date.now();

    logger.info("═══════════════════════════════════════════");
    logger.info("  TEMPO AUTOPILOT — Engine Starting");
    logger.info("═══════════════════════════════════════════");
    logger.info(`Pair: ${this.config.pair.base} / ${this.config.pair.quote}`);
    logger.info(`Order size: $${this.config.orderSizeUsd}`);
    logger.info(`Base spread: ${this.config.baseSpreadBps} bps`);
    logger.info(`Loop interval: ${this.config.loopIntervalMs}ms`);
    logger.info("═══════════════════════════════════════════");

    // Approve tokens for DEX before starting
    await this.approveTokensForDex();

    await this.runLoop();
  }

  /** Stop the autopilot */
  async stop(): Promise<void> {
    this.running = false;
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }

    // Cancel all open orders on shutdown
    logger.info("Shutting down — cancelling all orders...");
    try {
      this.state.activeOrders = await cancelAllOrders(
        this.client,
        this.state.activeOrders
      );
    } catch (error) {
      logger.error("Error cancelling orders on shutdown", {
        error: String(error),
      });
    }

    logger.info("Agent stopped");
    logger.info(formatMetrics(this.state.performance));
  }

  /** Pause trading (manual override) */
  pause(): void {
    this.manualPause = true;
    this.state.mode = AgentMode.PAUSED;
    logger.info("Agent PAUSED by operator");
  }

  /** Resume trading */
  resume(): void {
    this.manualPause = false;
    logger.info("Agent RESUMED by operator");
  }

  /** Get current state snapshot (for dashboard) */
  getState(): AgentState {
    return { ...this.state };
  }

  /** Get recent decisions log */
  getDecisions(limit = 50): AgentDecision[] {
    return this.decisions.slice(-limit);
  }

  /** Update config at runtime */
  updateConfig(partial: Partial<AutopilotConfig>): void {
    this.config = { ...this.config, ...partial };
    this.state.config = this.config;
    logger.info("Config updated", partial);
  }

  // =========================================================================
  // Token Approvals
  // =========================================================================

  /**
   * Approve both base and quote tokens for the Tempo DEX contract.
   * Required before placing any orders.
   */
  private async approveTokensForDex(): Promise<void> {
    const DEX_ADDRESS = "0xdec0000000000000000000000000000000000000";
    const MAX_APPROVAL = parseUnits("10000000", 6); // $10M approval

    for (const token of [this.config.pair.base, this.config.pair.quote]) {
      try {
        logger.info(`Approving token ${token} for DEX...`);
        const { receipt } = await this.client.token.approveSync({
          token,
          spender: DEX_ADDRESS,
          amount: MAX_APPROVAL,
        });
        logger.info(`Token approved: ${receipt.transactionHash}`);
      } catch (error) {
        logger.warn(`Approval may have already been set for ${token}`, {
          error: String(error),
        });
      }
    }
  }

  // =========================================================================
  // Main Loop
  // =========================================================================

  private async runLoop(): Promise<void> {
    while (this.running) {
      const loopStart = Date.now();
      this.state.loopCount++;

      try {
        await this.executeLoop();
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        logger.error(`Loop ${this.state.loopCount} error: ${errMsg}`);
        this.state.errors.push(`[${new Date().toISOString()}] ${errMsg}`);
        // Keep only last 20 errors
        if (this.state.errors.length > 20) {
          this.state.errors = this.state.errors.slice(-20);
        }
      }

      this.state.lastUpdate = Date.now();
      const elapsed = Date.now() - loopStart;

      // Wait for next interval
      const waitTime = Math.max(0, this.config.loopIntervalMs - elapsed);
      if (this.running) {
        await new Promise((resolve) => {
          this.loopTimer = setTimeout(resolve, waitTime);
        });
      }
    }
  }

  private async executeLoop(): Promise<void> {
    const loopNum = this.state.loopCount;
    logger.info(`━━━ Loop #${loopNum} ━━━━━━━━━━━━━━━━━━━━━━━━`);

    // 1. Fetch orderbook
    const orderbook = await fetchOrderbook(this.client, this.config);
    this.state.orderbook = orderbook;

    // 2. Update volatility with new mid-price observation
    this.state.volatility = updateVolatility(
      this.state.volatility,
      orderbook.midPrice,
      this.config
    );

    // 3. Calculate peg stress
    this.state.pegStress = calculatePegStress(orderbook, this.config);

    // 4. Fetch inventory
    const previousInventory = { ...this.state.inventory };
    this.state.inventory = await fetchInventory(
      this.client,
      this.config,
      orderbook.midPrice
    );

    // 5. Evaluate risk → determine mode
    const { riskState, recommendedMode } = evaluateRisk(
      this.config,
      this.state.inventory,
      this.state.pegStress,
      this.state.performance,
      this.state.mode,
      this.manualPause
    );
    this.state.risk = riskState;

    // Mode transition logging
    if (recommendedMode !== this.state.mode) {
      logger.info(`MODE CHANGE: ${this.state.mode} → ${recommendedMode}`);
    }
    this.state.mode = recommendedMode;

    // 6. Calculate adaptive spread
    this.state.spread = calculateSpread(
      this.config,
      this.state.volatility,
      this.state.pegStress,
      this.state.inventory,
      this.state.mode
    );

    // 7. Order management
    let action = "HOLD";
    let details = "";

    if (this.state.mode === AgentMode.PAUSED) {
      // In PAUSED mode, cancel all orders and wait
      if (
        this.state.activeOrders.bids.length > 0 ||
        this.state.activeOrders.asks.length > 0
      ) {
        this.state.activeOrders = await cancelAllOrders(
          this.client,
          this.state.activeOrders
        );
        action = "CANCEL_ALL";
        details = "Agent paused — all orders cancelled";
      } else {
        action = "PAUSED";
        details = "Waiting for resume or conditions to improve";
      }
    } else if (
      shouldRefreshOrders(
        this.state.activeOrders,
        orderbook.midTick,
        this.config
      )
    ) {
      // Cancel stale orders
      this.state.activeOrders = await cancelAllOrders(
        this.client,
        this.state.activeOrders
      );

      // Calculate size adjustments
      const { bidSizeMultiplier, askSizeMultiplier } = getSkewSizeAdjustment(
        this.state.inventory,
        this.config
      );
      const riskMultiplier = riskSizeMultiplier(riskState);

      // Place new flip orders
      this.state.activeOrders = await placeFlipOrders(
        this.client,
        this.config,
        orderbook,
        this.state.spread,
        bidSizeMultiplier * riskMultiplier,
        askSizeMultiplier * riskMultiplier,
        this.state.mode
      );

      action = "REFRESH_ORDERS";
      details = `Placed ${this.state.activeOrders.bids.length}B/${this.state.activeOrders.asks.length}A, spread=${this.state.spread.finalSpreadBps}bps`;
    } else {
      action = "HOLD";
      details = "Orders still valid";
    }

    // 8. Update performance
    this.state.performance = updatePerformance(
      this.state.performance,
      previousInventory,
      this.state.inventory,
      orderbook.midPrice
    );

    // 9. Log decision
    const decision: AgentDecision = {
      timestamp: Date.now(),
      loopCount: loopNum,
      mode: this.state.mode,
      midPrice: orderbook.midPrice,
      spread: this.state.spread,
      action,
      details,
    };
    this.decisions.push(decision);
    if (this.decisions.length > 200) {
      this.decisions = this.decisions.slice(-200);
    }

    // Summary log
    logger.info(
      `[${this.state.mode}] mid=${orderbook.midPrice.toFixed(6)} ` +
        `spread=${this.state.spread.finalSpreadBps}bps ` +
        `vol=${this.state.volatility.regime} ` +
        `psi=${this.state.pegStress.pegStressIndex} ` +
        `skew=${(this.state.inventory.skew * 100).toFixed(1)}% ` +
        `pnl=$${this.state.performance.dailyPnL.toFixed(2)} ` +
        `→ ${action}`
    );
  }
}
