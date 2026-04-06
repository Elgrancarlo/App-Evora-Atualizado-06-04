import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost" | "outline";
  size?: "sm" | "md";
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center rounded-xl font-semibold uppercase tracking-[0.25em] transition-all focus:outline-none focus:ring-2 focus:ring-[#E8000D]/40 focus:ring-offset-2 focus:ring-offset-[#141414] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.97]";
  const variants = {
    primary:
      "bg-[#E8000D] text-white hover:bg-[#CC0009] shadow-none",
    ghost:
      "bg-transparent border border-[#2A2A2A] text-white hover:border-[#E8000D] hover:bg-[#E8000D]/5",
    outline:
      "border border-[#2A2A2A] text-white hover:border-[#E8000D] hover:bg-[#E8000D]/5",
  } as const;
  const sizes = {
    sm: "h-8 px-3 text-[11px]",
    md: "h-11 px-6 text-sm",
  } as const;

  return <button className={clsx(base, variants[variant], sizes[size], className)} {...props} />;
}
