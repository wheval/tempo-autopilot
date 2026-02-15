"use client";

import type { InventoryState } from "../lib/types";

interface InventoryGaugeProps {
  inventory: InventoryState;
}

export function InventoryGauge({ inventory }: InventoryGaugeProps) {
  const baseRatio = inventory.totalValue > 0
    ? (inventory.baseValue / inventory.totalValue) * 100
    : 50;
  const quoteRatio = 100 - baseRatio;

  const skewColor = Math.abs(inventory.skew) > 0.2
    ? "text-[var(--accent-red)]"
    : Math.abs(inventory.skew) > 0.1
      ? "text-[var(--accent-amber)]"
      : "text-[var(--accent-green)]";

  return (
    <div className="bg-[var(--bg-card)] rounded-lg border border-[var(--border)] p-4">
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">
        Inventory
      </h3>

      {/* Balance bar */}
      <div className="flex h-6 rounded overflow-hidden mb-3">
        <div
          className="bg-[var(--accent-blue)] flex items-center justify-center text-[10px] font-bold transition-all duration-500"
          style={{ width: `${Math.max(5, baseRatio)}%` }}
        >
          {baseRatio > 15 ? `${baseRatio.toFixed(0)}%` : ""}
        </div>
        <div
          className="bg-[var(--accent-green)] flex items-center justify-center text-[10px] font-bold text-[var(--bg-primary)] transition-all duration-500"
          style={{ width: `${Math.max(5, quoteRatio)}%` }}
        >
          {quoteRatio > 15 ? `${quoteRatio.toFixed(0)}%` : ""}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <span className="text-[var(--accent-blue)]">Base (AlphaUSD)</span>
          <div className="text-[var(--text-primary)] tabular-nums font-semibold">
            ${inventory.baseValue.toFixed(2)}
          </div>
        </div>
        <div className="text-right">
          <span className="text-[var(--accent-green)]">Quote (pathUSD)</span>
          <div className="text-[var(--text-primary)] tabular-nums font-semibold">
            ${inventory.quoteValue.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="mt-3 flex justify-between items-center text-xs">
        <span className="text-[var(--text-muted)]">Skew</span>
        <span className={`font-bold tabular-nums ${skewColor}`}>
          {(inventory.skew * 100).toFixed(1)}%
        </span>
      </div>

      <div className="mt-2 flex justify-between items-center text-xs">
        <span className="text-[var(--text-muted)]">Total Value</span>
        <span className="font-bold tabular-nums text-[var(--text-primary)]">
          ${inventory.totalValue.toFixed(2)}
        </span>
      </div>
    </div>
  );
}
