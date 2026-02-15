"use client";

import type { PegStressState } from "../lib/types";

interface PegStressGaugeProps {
  pegStress: PegStressState;
}

export function PegStressGauge({ pegStress }: PegStressGaugeProps) {
  const psi = pegStress.pegStressIndex;
  const psiColor = psi >= 70
    ? "var(--accent-red)"
    : psi >= 40
      ? "var(--accent-amber)"
      : "var(--accent-green)";

  // Arc gauge
  const angle = (psi / 100) * 180;

  return (
    <div className="bg-[var(--bg-card)] rounded-lg border border-[var(--border)] p-4">
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">
        Peg Stress Index
      </h3>

      {/* Simple arc gauge */}
      <div className="flex justify-center mb-3">
        <svg width="120" height="70" viewBox="0 0 120 70">
          {/* Background arc */}
          <path
            d="M 10 65 A 50 50 0 0 1 110 65"
            fill="none"
            stroke="var(--bg-secondary)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Value arc */}
          <path
            d="M 10 65 A 50 50 0 0 1 110 65"
            fill="none"
            stroke={psiColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${(angle / 180) * 157} 157`}
            style={{ transition: "stroke-dasharray 0.5s ease" }}
          />
          {/* Value text */}
          <text
            x="60"
            y="58"
            textAnchor="middle"
            fill={psiColor}
            fontSize="22"
            fontWeight="bold"
            fontFamily="monospace"
          >
            {psi}
          </text>
          <text
            x="60"
            y="68"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="8"
          >
            / 100
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="text-[var(--text-muted)]">Peg Deviation</span>
          <div className="tabular-nums font-semibold">
            {pegStress.pegDeviationBps.toFixed(1)} bps
          </div>
        </div>
        <div className="text-right">
          <span className="text-[var(--text-muted)]">Status</span>
          <div className={`font-semibold ${pegStress.isStressed ? "text-[var(--accent-red)]" : "text-[var(--accent-green)]"}`}>
            {pegStress.isStressed ? "STRESSED" : "STABLE"}
          </div>
        </div>
      </div>
    </div>
  );
}
