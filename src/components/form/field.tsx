import type { ReactNode } from "react";

export const inputClass =
  "h-11 rounded-lg border border-black/[.08] bg-white px-3 text-sm text-black outline-none focus:border-black/30 dark:border-white/[.145] dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-white/30";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
      {label}
      {children}
    </label>
  );
}
