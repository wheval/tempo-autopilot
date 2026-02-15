"use client";

interface ProgressBarProps {
  value: number; // 0 to 1
  label: string;
  color?: "green" | "amber" | "red";
}

const barColors = {
  green: "bg-[var(--accent-green)]",
  amber: "bg-[var(--accent-amber)]",
  red: "bg-[var(--accent-red)]",
};

export function ProgressBar({ value, label, color = "green" }: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, value * 100));
  const autoColor = pct > 85 ? "red" : pct > 60 ? "amber" : "green";
  const finalColor = color || autoColor;

  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-[var(--text-secondary)]">{label}</span>
        <span className="text-[var(--text-primary)] tabular-nums">{pct.toFixed(0)}%</span>
      </div>
      <div className="w-full bg-[var(--bg-secondary)] rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all duration-500 ${barColors[finalColor]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
