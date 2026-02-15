"use client";

import type { AgentMode, RiskLevel, VolRegime } from "../lib/types";

const modeStyles: Record<AgentMode, string> = {
  NORMAL: "bg-[var(--accent-green-dim)] text-[var(--accent-green)] border-[var(--accent-green)]",
  DEFENSIVE: "bg-[var(--accent-amber-dim)] text-[var(--accent-amber)] border-[var(--accent-amber)]",
  PAUSED: "bg-[var(--accent-red-dim)] text-[var(--accent-red)] border-[var(--accent-red)]",
};

const riskStyles: Record<RiskLevel, string> = {
  LOW: "bg-[var(--accent-green-dim)] text-[var(--accent-green)]",
  MEDIUM: "bg-[var(--accent-amber-dim)] text-[var(--accent-amber)]",
  HIGH: "bg-[var(--accent-red-dim)] text-[var(--accent-red)]",
  CRITICAL: "bg-red-900/40 text-red-400 animate-pulse",
};

const volStyles: Record<VolRegime, string> = {
  LOW: "text-[var(--accent-green)]",
  MEDIUM: "text-[var(--accent-amber)]",
  HIGH: "text-[var(--accent-red)]",
};

export function ModeBadge({ mode }: { mode: AgentMode }) {
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded border text-xs font-bold tracking-wider ${modeStyles[mode]}`}>
      <span className="w-2 h-2 rounded-full mr-2 bg-current" />
      {mode}
    </span>
  );
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${riskStyles[level]}`}>
      {level}
    </span>
  );
}

export function VolBadge({ regime }: { regime: VolRegime }) {
  return (
    <span className={`text-xs font-semibold ${volStyles[regime]}`}>
      {regime}
    </span>
  );
}
