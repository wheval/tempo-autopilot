// ============================================================================
// Shared types for dashboard (mirrors agent types with serialized bigints)
// ============================================================================

export type AgentMode = "NORMAL" | "DEFENSIVE" | "PAUSED";
export type VolRegime = "LOW" | "MEDIUM" | "HIGH";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface OrderbookSnapshot {
  timestamp: number;
  midTick: number;
  midPrice: number;
  bestBid: number;
  bestAsk: number;
  spread: number;
  bidDepth: string;
  askDepth: string;
  levels: unknown[];
}

export interface InventoryState {
  baseBalance: string;
  quoteBalance: string;
  baseValue: number;
  quoteValue: number;
  totalValue: number;
  skew: number;
  skewPercent: number;
}

export interface VolatilityState {
  shortTermVol: number;
  midPriceHistory: number[];
  tickMovementAvg: number;
  regime: VolRegime;
}

export interface PegStressState {
  pegDeviation: number;
  pegDeviationBps: number;
  pegStressIndex: number;
  isStressed: boolean;
}

export interface SpreadParams {
  baseSpreadBps: number;
  volatilityAdj: number;
  pegStressAdj: number;
  inventoryAdj: number;
  finalSpreadBps: number;
  bidSpreadBps: number;
  askSpreadBps: number;
}

export interface RiskState {
  dailyPnL: number;
  dailyLossLimit: number;
  maxPositionSize: number;
  currentExposure: number;
  exposureUtilization: number;
  pegDeviationKillSwitch: number;
  isKillSwitchActive: boolean;
  isPaused: boolean;
  riskLevel: RiskLevel;
}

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

export interface FlipOrder {
  orderId: string;
  side: "buy" | "sell";
  tick: number;
  flipTick: number;
  amount: string;
  placedAt: number;
  txHash: string;
}

export interface ActiveOrders {
  bids: FlipOrder[];
  asks: FlipOrder[];
}

export interface AgentConfig {
  pair: { base: string; quote: string };
  minSpreadBps: number;
  maxSpreadBps: number;
  baseSpreadBps: number;
  orderSizeUsd: number;
  maxOrdersPerSide: number;
  maxTickRange: number;
  maxPositionSize: number;
  maxDailyLoss: number;
  initialCapital: number;
  loopIntervalMs: number;
  [key: string]: unknown;
}

export interface AgentState {
  mode: AgentMode;
  config: AgentConfig;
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

export interface AgentDecision {
  timestamp: number;
  loopCount: number;
  mode: AgentMode;
  midPrice: number;
  spread: SpreadParams;
  action: string;
  details: string;
}
