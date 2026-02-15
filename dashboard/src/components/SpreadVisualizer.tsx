"use client";

import type { SpreadParams, OrderbookSnapshot, ActiveOrders } from "../lib/types";

interface SpreadVisualizerProps {
  spread: SpreadParams;
  orderbook: OrderbookSnapshot | null;
  activeOrders: ActiveOrders;
}

export function SpreadVisualizer({ spread, orderbook, activeOrders }: SpreadVisualizerProps) {
  if (!orderbook) return null;

  const midPrice = orderbook.midPrice;
  const bidPrice = midPrice * (1 - spread.bidSpreadBps / 10_000);
  const askPrice = midPrice * (1 + spread.askSpreadBps / 10_000);

  // Visual range: show ±0.5% from mid
  const rangePercent = 0.005;
  const minPrice = midPrice * (1 - rangePercent);
  const maxPrice = midPrice * (1 + rangePercent);
  const range = maxPrice - minPrice;

  const toPercent = (price: number) =>
    ((price - minPrice) / range) * 100;

  const pegPos = toPercent(1.0);
  const midPos = toPercent(midPrice);
  const bidPos = toPercent(bidPrice);
  const askPos = toPercent(askPrice);

  return (
    <div className="bg-[var(--bg-card)] rounded-lg border border-[var(--border)] p-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
          Spread Visualization
        </h3>
        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
          {spread.finalSpreadBps} bps effective
        </span>
      </div>

      {/* Price bar */}
      <div className="relative h-12 bg-[var(--bg-secondary)] rounded-lg overflow-hidden mb-3">
        {/* Bid zone */}
        <div
          className="absolute top-0 h-full bg-[var(--accent-green-dim)] border-r-2 border-[var(--accent-green)]"
          style={{ left: `${Math.max(0, bidPos)}%`, width: `${Math.max(0, midPos - bidPos)}%` }}
        />

        {/* Ask zone */}
        <div
          className="absolute top-0 h-full bg-[var(--accent-red-dim)] border-l-2 border-[var(--accent-red)]"
          style={{ left: `${midPos}%`, width: `${Math.max(0, askPos - midPos)}%` }}
        />

        {/* Peg line */}
        <div
          className="absolute top-0 h-full w-px bg-[var(--text-muted)] opacity-50"
          style={{ left: `${pegPos}%` }}
        />

        {/* Mid price marker */}
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white border-2 border-[var(--bg-primary)]"
          style={{ left: `${midPos}%`, transform: "translate(-50%, -50%)" }}
        />

        {/* Active order markers */}
        {activeOrders.bids.map((order, i) => {
          const tickPrice = 1 + order.tick / 100_000;
          const pos = toPercent(tickPrice);
          return (
            <div
              key={`bid-${i}`}
              className="absolute bottom-1 w-1.5 h-4 rounded-full bg-[var(--accent-green)] opacity-80"
              style={{ left: `${Math.max(0, Math.min(100, pos))}%` }}
            />
          );
        })}
        {activeOrders.asks.map((order, i) => {
          const tickPrice = 1 + order.tick / 100_000;
          const pos = toPercent(tickPrice);
          return (
            <div
              key={`ask-${i}`}
              className="absolute bottom-1 w-1.5 h-4 rounded-full bg-[var(--accent-red)] opacity-80"
              style={{ left: `${Math.max(0, Math.min(100, pos))}%` }}
            />
          );
        })}
      </div>

      {/* Labels */}
      <div className="flex justify-between text-xs tabular-nums">
        <div className="text-[var(--accent-green)]">
          BID {bidPrice.toFixed(4)} ({spread.bidSpreadBps} bps)
        </div>
        <div className="text-[var(--text-primary)]">
          MID {midPrice.toFixed(6)}
        </div>
        <div className="text-[var(--accent-red)]">
          ASK {askPrice.toFixed(4)} ({spread.askSpreadBps} bps)
        </div>
      </div>

      {/* Spread decomposition */}
      <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
        <div className="text-center">
          <div className="text-[var(--text-muted)]">Base</div>
          <div className="tabular-nums">{spread.baseSpreadBps} bps</div>
        </div>
        <div className="text-center">
          <div className="text-[var(--text-muted)]">Vol Adj</div>
          <div className="tabular-nums text-[var(--accent-amber)]">+{spread.volatilityAdj}</div>
        </div>
        <div className="text-center">
          <div className="text-[var(--text-muted)]">Peg Adj</div>
          <div className="tabular-nums text-[var(--accent-red)]">+{spread.pegStressAdj}</div>
        </div>
        <div className="text-center">
          <div className="text-[var(--text-muted)]">Inv Adj</div>
          <div className="tabular-nums text-[var(--accent-blue)]">{spread.inventoryAdj >= 0 ? "+" : ""}{spread.inventoryAdj}</div>
        </div>
      </div>
    </div>
  );
}
