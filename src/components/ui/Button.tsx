import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary: "bg-ink text-paper hover:bg-ink/90",
  accent: "bg-accent text-paper hover:bg-accent/90",
  outline: "border border-ink/20 text-ink hover:bg-ink/[0.04]",
  ghost: "text-ink hover:bg-ink/[0.06]",
  disabled: "bg-ink/20 text-paper cursor-not-allowed",
} as const;

const SIZES = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-5 text-[15px]",
  lg: "h-12 px-6 text-base",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: keyof typeof SIZES;
};

/** Every SlydThru button is a pill (§8). Primary is dark; accent is rare. */
export function Button({ variant = "primary", size = "md", className, disabled, ...rest }: Props) {
  const v = disabled ? "disabled" : variant;
  return (
    <button
      {...rest}
      disabled={disabled || variant === "disabled"}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-pill font-medium transition-colors",
        VARIANTS[v],
        SIZES[size],
        className,
      )}
    />
  );
}
