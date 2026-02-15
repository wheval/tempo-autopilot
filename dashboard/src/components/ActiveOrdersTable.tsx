"use client";

import type { ActiveOrders } from "../lib/types";

interface ActiveOrdersTableProps {
  orders: ActiveOrders;
}

export function ActiveOrdersTable({ orders }: ActiveOrdersTableProps) {
  const allOrders = [
    ...orders.bids.map((o) => ({ ...o, sideLabel: "BID" as const })),
    ...orders.asks.map((o) => ({ ...o, sideLabel: "ASK" as const })),
  ].sort((a, b) => b.tick - a.tick);

  return (
    <div className="bg-[var(--bg-card)] rounded-lg border border-[var(--border)] p-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
          Active Orders
        </h3>
        <span className="text-xs text-[var(--text-secondary)]">
          {orders.bids.length}B / {orders.asks.length}A
        </span>
      </div>

      {allOrders.length === 0 ? (
        <div className="text-[var(--text-muted)] text-xs text-center py-4">
          No active orders
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[var(--text-muted)] border-b border-[var(--border)]">
                <th className="text-left py-1.5">Side</th>
                <th className="text-right py-1.5">Tick</th>
                <th className="text-right py-1.5">Price</th>
                <th className="text-right py-1.5">Flip To</th>
                <th className="text-right py-1.5">Size</th>
              </tr>
            </thead>
            <tbody>
              {allOrders.map((order, i) => {
                const price = (1 + order.tick / 100_000).toFixed(4);
                const flipPrice = (1 + order.flipTick / 100_000).toFixed(4);
                const size = (parseInt(order.amount) / 1e6).toFixed(0);
                const isBid = order.sideLabel === "BID";

                return (
                  <tr key={i} className="border-b border-[var(--border)] last:border-0">
                    <td className={`py-1.5 font-semibold ${isBid ? "text-[var(--accent-green)]" : "text-[var(--accent-red)]"}`}>
                      {order.sideLabel}
                    </td>
                    <td className="text-right tabular-nums py-1.5">{order.tick}</td>
                    <td className="text-right tabular-nums py-1.5">{price}</td>
                    <td className="text-right tabular-nums py-1.5 text-[var(--text-secondary)]">{flipPrice}</td>
                    <td className="text-right tabular-nums py-1.5">${size}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
