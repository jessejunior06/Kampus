"use client";
import { cn } from "@/lib/cn";

type Props<T extends string> = {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  label: string;
};

/** Pill container with a dark active segment (§8). */
export function SegmentedControl<T extends string>({ options, value, onChange, label }: Props<T>) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-pill bg-ink/[0.05] p-1">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          role="tab"
          aria-selected={opt === value}
          onClick={() => onChange(opt)}
          className={cn(
            "rounded-pill px-4 py-1.5 text-sm transition-colors",
            opt === value ? "bg-ink text-paper" : "text-ink-soft hover:text-ink",
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}
