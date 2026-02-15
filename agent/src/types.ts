// ============================================================================
// Tempo Autopilot — Core Type Definitions
// ============================================================================

import type { Address, Hash } from "viem";

// --- Token & Market Types ---

export interface TokenPair {
  base: Address; // e.g. AlphaUSD
  quote: Address; // pathUSD (DEX quote token)
}

export interface TickLevel {
  tick: number;
  price: number;
  bidSize: bigint;
  askSize: bigint;
}

export interface OrderbookSnapshot {
  timestamp: number;
  midTick: number;
  midPrice: number;
  bestBid: number;
  bestAsk: number;
  spread: number; // in basis points
  bidDepth: bigint; // total bid liquidity
  askDepth: bigint; // total ask liquidity
  levels: TickLevel[];
}

// --- Agent Mode ---

export enum AgentMode {
  NORMAL = "NORMAL",
  DEFENSIVE = "DEFENSIVE",
  PAUSED = "PAUSED",
}

// --- Order Management ---

export interface FlipOrder {
  orderId: bigint;
  side: "buy" | "sell";
  tick: number;
  flipTick: number;
  amount: bigint;
  placedAt: number;
  txHash: Hash;
}

export interface ActiveOrders {
  bids: FlipOrder[];
  asks: FlipOrder[];
}

// --- Inventory State ---

export interface InventoryState {
  baseBalance: bigint; // AlphaUSD held
  quoteBalance: bigint; // pathUSD held
  baseValue: number; // in USD
  quoteValue: number; // in USD
  totalValue: number; // total portfolio value in USD
  skew: number; // -1 to +1: negative = overweight quote, positive = overweight base
  skewPercent: number; // absolute skew as percentage
}

// --- Volatility ---

export interface VolatilityState {
  shortTermVol: number; // std dev of recent mid-price changes
  midPriceHistory: number[]; // rolling window of mid prices
  tickMovementAvg: number; // average absolute tick movement
  regime: "LOW" | "MEDIUM" | "HIGH";
}

// --- Peg Stress ---

export interface PegStressState {
  pegDeviation: number; // absolute deviation from 1.0
  pegDeviationBps: number; // deviation in basis points
  pegStressIndex: number; // 0-100 composite score
  isStressed: boolean;
}

// --- Spread Calculation ---

export interface SpreadParams {
  baseSpreadBps: number; // base spread in bps
  volatilityAdj: number; // volatility adjustment
  pegStressAdj: number; // peg stress adjustment
  inventoryAdj: number; // inventory skew adjustment
  finalSpreadBps: number; // final computed spread
  bidSpreadBps: number; // asymmetric bid spread
  askSpreadBps: number; // asymmetric ask spread
}

// --- Risk State ---

export interface RiskState {
  dailyPnL: number;
  dailyLossLimit: number;
  maxPositionSize: number;
  currentExposure: number;
  exposureUtilization: number; // 0-1
  pegDeviationKillSwitch: number;
  isKillSwitchActive: boolean;
  isPaused: boolean;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
}

// --- Performance Metrics ---

export interface PerformanceMetrics {
  totalPnL: number;
  dailyPnL: number;
  totalFeesEarned: number;
  totalSpreadCaptured: number;
  totalTradesExecuted: number;
  totalFlipsFilled: number;
  winRate: number;
  avgSpreadCapture: number;
  uptimeSeconds: number;
  startedAt: number;
}

// --- Agent Config (from env/policy) ---

export interface AutopilotConfig {
  // Trading pair
  pair: TokenPair;

  // Spread policy
  minSpreadBps: number; // floor spread (e.g. 10 = 0.1%)
  maxSpreadBps: number; // ceiling spread (e.g. 100 = 1.0%)
  baseSpreadBps: number; // neutral spread (e.g. 15 = 0.15%)

  // Order sizing
  orderSizeUsd: number; // size per flip order in USD
  maxOrdersPerSide: number; // max concurrent orders per side

  // Tick range
  maxTickRange: number; // max ticks from mid to place orders

  // Volatility
  volWindow: number; // number of samples for vol calculation
  volLowThreshold: number; // below = low vol
  volHighThreshold: number; // above = high vol

  // Inventory
  maxSkew: number; // max allowed skew before aggressive rebalance
  skewAdjustmentFactor: number; // how aggressively to adjust for skew

  // Peg stress
  pegStressThreshold: number; // PSI level to trigger defensive mode
  pegDeviationKillSwitch: number; // deviation to trigger kill switch

  // Risk
  maxPositionSize: number; // max total position value
  maxDailyLoss: number; // max daily loss before pause
  initialCapital: number; // starting capital

  // Agent loop
  loopIntervalMs: number; // how often the agent runs (ms)

  // API
  apiPort: number;
}

// --- Full Agent State (snapshot for dashboard) ---

export interface AgentState {
  mode: AgentMode;
  config: AutopilotConfig;
  orderbook: OrderbookSnapshot | null;
  inventory: InventoryState;
  volatility: VolatilityState;
  pegStress: PegStressState;
  spread: SpreadParams;
  risk: RiskState;
  performance: PerformanceMetrics;
  activeOrders: ActiveOrders;
  lastUpdate: number;
  loopCount: number;
  errors: string[];
}

// --- Agent Decision Log ---

export interface AgentDecision {
  timestamp: number;
  loopCount: number;
  mode: AgentMode;
  midPrice: number;
  spread: SpreadParams;
  action: string;
  details: string;
}
