"use client";

interface MetricCardProps {
  label: string;
  value: string;
  subValue?: string;
  color?: "green" | "red" | "amber" | "blue" | "default";
  large?: boolean;
}

const colorMap = {
  green: "text-[var(--accent-green)]",
  red: "text-[var(--accent-red)]",
  amber: "text-[var(--accent-amber)]",
  blue: "text-[var(--accent-blue)]",
  default: "text-[var(--text-primary)]",
};

export function MetricCard({ label, value, subValue, color = "default", large }: MetricCardProps) {
  return (
    <div className="bg-[var(--bg-card)] rounded-lg border border-[var(--border)] p-4 hover:bg-[var(--bg-card-hover)] transition-colors">
      <div className="text-[var(--text-muted)] text-xs uppercase tracking-wider mb-1">{label}</div>
      <div className={`${large ? "text-2xl" : "text-lg"} font-bold ${colorMap[color]} tabular-nums`}>
        {value}
      </div>
      {subValue && (
        <div className="text-[var(--text-secondary)] text-xs mt-1">{subValue}</div>
      )}
    </div>
  );
}
