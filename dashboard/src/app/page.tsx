"use client";

import { useAgentState } from "../hooks/useAgentState";
import { MetricCard } from "../components/MetricCard";
import { ModeBadge, RiskBadge, VolBadge } from "../components/StatusBadge";
import { ProgressBar } from "../components/ProgressBar";
import { SpreadVisualizer } from "../components/SpreadVisualizer";
import { InventoryGauge } from "../components/InventoryGauge";
import { PegStressGauge } from "../components/PegStressGauge";
import { ActiveOrdersTable } from "../components/ActiveOrdersTable";
import { DecisionLog } from "../components/DecisionLog";

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function Dashboard() {
  const { state, decisions, connected, error, pause, resume } = useAgentState(2000);

  // --- Disconnected State ---
  if (!connected || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4 font-bold tracking-tighter text-[var(--text-primary)]">
            TEMPO AUTOPILOT
          </div>
          <div className="text-[var(--text-secondary)] mb-4">
            Autonomous Liquidity Engine
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[var(--bg-card)] border border-[var(--border)]">
            <div className="w-2 h-2 rounded-full bg-[var(--accent-amber)] animate-pulse" />
            <span className="text-[var(--accent-amber)] text-sm">
              {error || "Connecting to agent..."}
            </span>
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-4">
            Start the agent: <code className="bg-[var(--bg-secondary)] px-2 py-0.5 rounded">npm run agent</code>
          </div>
        </div>
      </div>
    );
  }

  const s = state;
  const pnlColor = s.performance.dailyPnL >= 0 ? "green" : "red";

  return (
    <div className="min-h-screen p-4 max-w-[1440px] mx-auto">
      {/* --- Header --- */}
      <header className="flex items-center justify-between mb-6 pb-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold tracking-tight">TEMPO AUTOPILOT</h1>
          <ModeBadge mode={s.mode} />
          <RiskBadge level={s.risk.riskLevel} />
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <div className="w-2 h-2 rounded-full bg-[var(--accent-green)] animate-pulse" />
            Loop #{s.loopCount}
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            Up {formatUptime(s.performance.uptimeSeconds)}
          </span>
          {s.mode === "PAUSED" ? (
            <button
              onClick={resume}
              className="px-3 py-1.5 rounded bg-[var(--accent-green)] text-[var(--bg-primary)] text-xs font-bold hover:opacity-90 transition-opacity"
            >
              RESUME
            </button>
          ) : (
            <button
              onClick={pause}
              className="px-3 py-1.5 rounded bg-[var(--accent-red-dim)] text-[var(--accent-red)] border border-[var(--accent-red)] text-xs font-bold hover:bg-[var(--accent-red)] hover:text-white transition-colors"
            >
              PAUSE
            </button>
          )}
        </div>
      </header>

      {/* --- Top Metrics Row --- */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
        <MetricCard
          label="Mid Price"
          value={s.orderbook?.midPrice.toFixed(6) || "—"}
          subValue={`Tick ${s.orderbook?.midTick || 0}`}
          large
        />
        <MetricCard
          label="Effective Spread"
          value={`${s.spread.finalSpreadBps} bps`}
          subValue={`${(s.spread.finalSpreadBps / 100).toFixed(2)}%`}
          color="blue"
          large
        />
        <MetricCard
          label="Daily PnL"
          value={`$${s.performance.dailyPnL.toFixed(2)}`}
          subValue={`Total: $${s.performance.totalPnL.toFixed(2)}`}
          color={pnlColor as "green" | "red"}
          large
        />
        <MetricCard
          label="Fees Earned"
          value={`$${s.performance.totalFeesEarned.toFixed(2)}`}
          subValue={`${s.performance.totalFlipsFilled} flips`}
          color="green"
        />
        <MetricCard
          label="Volatility"
          value={s.volatility.regime}
          subValue={`σ = ${(s.volatility.shortTermVol * 10000).toFixed(2)} bps`}
          color={s.volatility.regime === "HIGH" ? "red" : s.volatility.regime === "MEDIUM" ? "amber" : "green"}
        />
        <MetricCard
          label="Trades"
          value={s.performance.totalTradesExecuted.toString()}
          subValue={`Win rate: ${(s.performance.winRate * 100).toFixed(0)}%`}
        />
      </div>

      {/* --- Main Grid --- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        {/* Left: Spread + Orders */}
        <div className="lg:col-span-2 space-y-4">
          <SpreadVisualizer
            spread={s.spread}
            orderbook={s.orderbook}
            activeOrders={s.activeOrders}
          />
          <ActiveOrdersTable orders={s.activeOrders} />
          <DecisionLog decisions={decisions} />
        </div>

        {/* Right: Gauges + Risk */}
        <div className="space-y-4">
          <PegStressGauge pegStress={s.pegStress} />
          <InventoryGauge inventory={s.inventory} />

          {/* Risk Panel */}
          <div className="bg-[var(--bg-card)] rounded-lg border border-[var(--border)] p-4 space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Risk Controls
            </h3>
            <ProgressBar
              value={s.risk.exposureUtilization}
              label="Exposure Utilization"
              color={s.risk.exposureUtilization > 0.85 ? "red" : s.risk.exposureUtilization > 0.6 ? "amber" : "green"}
            />
            <ProgressBar
              value={Math.abs(s.risk.dailyPnL) / s.risk.dailyLossLimit}
              label="Daily Loss Budget Used"
              color={Math.abs(s.risk.dailyPnL) / s.risk.dailyLossLimit > 0.7 ? "red" : "green"}
            />
            <div className="flex justify-between text-xs mt-2">
              <span className="text-[var(--text-muted)]">Kill Switch</span>
              <span className={s.risk.isKillSwitchActive ? "text-[var(--accent-red)] font-bold animate-pulse" : "text-[var(--accent-green)]"}>
                {s.risk.isKillSwitchActive ? "ACTIVE" : "ARMED"}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-muted)]">Max Exposure</span>
              <span className="tabular-nums">${s.risk.maxPositionSize.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-muted)]">Daily Loss Limit</span>
              <span className="tabular-nums">${s.risk.dailyLossLimit.toLocaleString()}</span>
            </div>
          </div>

          {/* Config Panel */}
          <div className="bg-[var(--bg-card)] rounded-lg border border-[var(--border)] p-4">
            <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">
              Policy Config
            </h3>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Order Size</span>
                <span className="tabular-nums">${s.config.orderSizeUsd}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Spread Range</span>
                <span className="tabular-nums">{s.config.minSpreadBps} — {s.config.maxSpreadBps} bps</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Max Orders/Side</span>
                <span className="tabular-nums">{s.config.maxOrdersPerSide}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Tick Range</span>
                <span className="tabular-nums">±{s.config.maxTickRange}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Loop Interval</span>
                <span className="tabular-nums">{s.config.loopIntervalMs / 1000}s</span>
              </div>
            </div>
          </div>

          {/* Errors */}
          {s.errors.length > 0 && (
            <div className="bg-[var(--accent-red-dim)] rounded-lg border border-[var(--accent-red)] p-4">
              <h3 className="text-xs uppercase tracking-wider text-[var(--accent-red)] mb-2">
                Recent Errors
              </h3>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {s.errors.slice(-5).reverse().map((err, i) => (
                  <div key={i} className="text-xs text-[var(--accent-red)] opacity-80 truncate">
                    {err}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-8 pt-4 border-t border-[var(--border)] flex justify-between items-center text-xs text-[var(--text-muted)]">
        <span>Tempo Autopilot v1.0 — Autonomous Liquidity Engine</span>
        <span>Agent: {s.config.pair.base.slice(0, 10)}... / {s.config.pair.quote.slice(0, 10)}...</span>
      </footer>
    </div>
  );
}
