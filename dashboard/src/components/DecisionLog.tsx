"use client";

import type { AgentDecision } from "../lib/types";

interface DecisionLogProps {
  decisions: AgentDecision[];
}

const actionColors: Record<string, string> = {
  REFRESH_ORDERS: "text-[var(--accent-green)]",
  CANCEL_ALL: "text-[var(--accent-red)]",
  HOLD: "text-[var(--text-secondary)]",
  PAUSED: "text-[var(--accent-amber)]",
};

export function DecisionLog({ decisions }: DecisionLogProps) {
  const reversed = [...decisions].reverse();

  return (
    <div className="bg-[var(--bg-card)] rounded-lg border border-[var(--border)] p-4">
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">
        Decision Log
      </h3>
      <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
        {reversed.length === 0 && (
          <div className="text-[var(--text-muted)] text-xs">No decisions yet...</div>
        )}
        {reversed.map((d, i) => (
          <div
            key={i}
            className="flex items-start gap-2 text-xs py-1 border-b border-[var(--border)] last:border-0"
          >
            <span className="text-[var(--text-muted)] tabular-nums shrink-0">
              #{d.loopCount}
            </span>
            <span className={`font-semibold shrink-0 ${actionColors[d.action] || "text-[var(--text-primary)]"}`}>
              {d.action}
            </span>
            <span className="text-[var(--text-secondary)] truncate">
              {d.details}
            </span>
            <span className="text-[var(--text-muted)] ml-auto shrink-0 tabular-nums">
              {new Date(d.timestamp).toLocaleTimeString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
