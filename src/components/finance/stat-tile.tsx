import type { ReactNode } from "react";

interface StatTileProps {
  label: string;
  value: string;
  tone?: "neutral" | "positive" | "negative";
  hint?: ReactNode;
}

const TONE_CLASS: Record<NonNullable<StatTileProps["tone"]>, string> = {
  neutral: "text-black dark:text-zinc-50",
  positive: "text-emerald-600 dark:text-emerald-400",
  negative: "text-red-600 dark:text-red-400",
};

/** Stat tile: label em sentence case sem dois-pontos, valor semibold compacto. */
export function StatTile({ label, value, tone = "neutral", hint }: StatTileProps) {
  return (
    <div className="rounded-xl border border-black/[.08] p-4 dark:border-white/[.145]">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={`text-2xl font-semibold ${TONE_CLASS[tone]}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
