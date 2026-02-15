// ============================================================================
// Tempo Autopilot — Flip Order Engine
// ============================================================================
// Places and manages flip orders on Tempo DEX.
// Flip orders auto-reverse when filled: a buy flip becomes a sell at flipTick.
// This is the core market-making mechanism.

import { parseUnits } from "viem";
import type { TempoClient } from "../client.js";
import type {
  AutopilotConfig,
  SpreadParams,
  ActiveOrders,
  FlipOrder,
  OrderbookSnapshot,
  AgentMode,
} from "../types.js";
import { bpsToTicks, clampTick, tickToPrice, formatTick } from "../utils/tick-math.js";
import { logger } from "../utils/logger.js";

/** Wait for nonce to propagate between sequential transactions */
const TX_DELAY_MS = 2000;
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const DECIMALS = 6;

// ---------------------------------------------------------------------------
// Order State Management
// ---------------------------------------------------------------------------

export function initialActiveOrders(): ActiveOrders {
  return { bids: [], asks: [] };
}

// ---------------------------------------------------------------------------
// Cancel All Active Orders
// ---------------------------------------------------------------------------

export async function cancelAllOrders(
  client: TempoClient,
  activeOrders: ActiveOrders
): Promise<ActiveOrders> {
  const allOrders = [...activeOrders.bids, ...activeOrders.asks];

  if (allOrders.length === 0) {
    return initialActiveOrders();
  }

  logger.info(`Cancelling ${allOrders.length} active orders`);

  for (let i = 0; i < allOrders.length; i++) {
    const order = allOrders[i];
    try {
      await client.dex.cancelSync({ orderId: order.orderId });
      logger.debug(`Cancelled order ${order.orderId}`);
    } catch (error) {
      // Order may have been filled or already cancelled — this is normal
      const errStr = String(error);
      if (errStr.includes("reverted") || errStr.includes("nonce")) {
        logger.debug(`Order ${order.orderId} likely already filled/cancelled`);
      } else {
        logger.warn(`Failed to cancel order ${order.orderId}`, {
          error: errStr.slice(0, 150),
        });
      }
    }
    // Wait between cancels to avoid nonce collision
    if (i < allOrders.length - 1) {
      await sleep(TX_DELAY_MS);
    }
  }

  return initialActiveOrders();
}

// ---------------------------------------------------------------------------
// Place Flip Orders
// ---------------------------------------------------------------------------

/**
 * Place a grid of flip orders around the mid-price.
 *
 * Strategy:
 *   - Place `maxOrdersPerSide` bids below mid at increasing distances
 *   - Place `maxOrdersPerSide` asks above mid at increasing distances
 *   - Each bid flips to an ask at (mid + askSpread), each ask flips to a bid at (mid - bidSpread)
 *   - Order size adjusted by inventory skew multipliers
 */
export async function placeFlipOrders(
  client: TempoClient,
  config: AutopilotConfig,
  orderbook: OrderbookSnapshot,
  spread: SpreadParams,
  bidSizeMultiplier: number,
  askSizeMultiplier: number,
  mode: AgentMode
): Promise<ActiveOrders> {
  const midTick = orderbook.midTick;
  const bidSpreadTicks = bpsToTicks(spread.bidSpreadBps);
  const askSpreadTicks = bpsToTicks(spread.askSpreadBps);

  // In defensive mode, reduce the number of orders
  const ordersPerSide =
    mode === "DEFENSIVE"
      ? Math.max(1, Math.floor(config.maxOrdersPerSide / 2))
      : config.maxOrdersPerSide;

  // Tick spacing between orders (spread out across range)
  const tickSpacing = Math.max(
    10,
    Math.floor(config.maxTickRange / ordersPerSide)
  );

  const newBids: FlipOrder[] = [];
  const newAsks: FlipOrder[] = [];

  // --- Place bid flip orders ---
  for (let i = 0; i < ordersPerSide; i++) {
    const bidTick = clampTick(midTick - bidSpreadTicks - i * tickSpacing);
    const flipTick = clampTick(midTick + askSpreadTicks); // flip to ask side

    const size = Math.max(
      100, // minimum $100 per Tempo requirement
      Math.round(config.orderSizeUsd * bidSizeMultiplier)
    );

    // Don't place if size is too small or tick is out of range
    if (size < 100) continue;

    try {
      const amount = parseUnits(size.toString(), DECIMALS);

      logger.info(
        `Placing BID flip: ${formatTick(bidTick)} → ${formatTick(flipTick)}, $${size}`
      );

      const { orderId, receipt } = await client.dex.placeFlipSync({
        amount,
        tick: bidTick,
        flipTick,
        token: config.pair.base,
        type: "buy",
      });

      newBids.push({
        orderId,
        side: "buy",
        tick: bidTick,
        flipTick,
        amount,
        placedAt: Date.now(),
        txHash: receipt.transactionHash,
      });

      logger.info(`BID placed: orderId=${orderId}`, {
        tick: bidTick,
        price: tickToPrice(bidTick).toFixed(6),
        size: `$${size}`,
      });

      // Wait for nonce propagation before next tx
      await sleep(TX_DELAY_MS);
    } catch (error) {
      logger.error(`Failed to place bid at tick ${bidTick}`, {
        error: String(error).slice(0, 150),
      });
      await sleep(TX_DELAY_MS);
    }
  }

  // --- Place ask flip orders ---
  for (let i = 0; i < ordersPerSide; i++) {
    const askTick = clampTick(midTick + askSpreadTicks + i * tickSpacing);
    const flipTick = clampTick(midTick - bidSpreadTicks); // flip to bid side

    const size = Math.max(
      100,
      Math.round(config.orderSizeUsd * askSizeMultiplier)
    );

    if (size < 100) continue;

    try {
      const amount = parseUnits(size.toString(), DECIMALS);

      logger.info(
        `Placing ASK flip: ${formatTick(askTick)} → ${formatTick(flipTick)}, $${size}`
      );

      const { orderId, receipt } = await client.dex.placeFlipSync({
        amount,
        tick: askTick,
        flipTick,
        token: config.pair.base,
        type: "sell",
      });

      newAsks.push({
        orderId,
        side: "sell",
        tick: askTick,
        flipTick,
        amount,
        placedAt: Date.now(),
        txHash: receipt.transactionHash,
      });

      logger.info(`ASK placed: orderId=${orderId}`, {
        tick: askTick,
        price: tickToPrice(askTick).toFixed(6),
        size: `$${size}`,
      });

      // Wait for nonce propagation before next tx
      await sleep(TX_DELAY_MS);
    } catch (error) {
      logger.error(`Failed to place ask at tick ${askTick}`, {
        error: String(error).slice(0, 150),
      });
      await sleep(TX_DELAY_MS);
    }
  }

  const result: ActiveOrders = { bids: newBids, asks: newAsks };

  logger.info(
    `Orders placed: ${newBids.length} bids, ${newAsks.length} asks`
  );

  return result;
}

// ---------------------------------------------------------------------------
// Check if orders need refresh (based on price movement)
// ---------------------------------------------------------------------------

export function shouldRefreshOrders(
  activeOrders: ActiveOrders,
  currentMidTick: number,
  config: AutopilotConfig
): boolean {
  const allOrders = [...activeOrders.bids, ...activeOrders.asks];

  // No orders = definitely refresh
  if (allOrders.length === 0) return true;

  // Check if mid has moved significantly from where orders were placed.
  // Use a generous threshold (3x tick range) to avoid churning orders
  // on every loop — the spread itself can push ticks quite far from mid.
  const staleThreshold = config.maxTickRange * 3;

  for (const order of activeOrders.bids) {
    const distance = Math.abs(currentMidTick - order.tick);
    if (distance > staleThreshold) {
      logger.info("Orders stale: bid too far from mid", {
        orderTick: order.tick,
        midTick: currentMidTick,
        threshold: staleThreshold,
      });
      return true;
    }
  }

  for (const order of activeOrders.asks) {
    const distance = Math.abs(currentMidTick - order.tick);
    if (distance > staleThreshold) {
      logger.info("Orders stale: ask too far from mid", {
        orderTick: order.tick,
        midTick: currentMidTick,
        threshold: staleThreshold,
      });
      return true;
    }
  }

  // Check if orders are old (refresh every 5 minutes minimum)
  const oldestOrder = Math.min(...allOrders.map((o) => o.placedAt));
  if (Date.now() - oldestOrder > 5 * 60 * 1000) {
    logger.info("Orders stale: age > 5 minutes");
    return true;
  }

  return false;
}
