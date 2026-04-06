import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";

interface SwitchProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  checked: boolean;
  label?: string;
}

export function Switch({ checked, label, className, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={clsx("min-h-[44px] flex items-center gap-3", className)}
      {...props}
    >
      <span
        className={clsx(
          "relative inline-flex h-7 w-14 flex-shrink-0 items-center rounded-full border transition-all",
          checked
            ? "border-[#E8000D] bg-[#E8000D]"
            : "border-[#2A2A2A] bg-[#1E1E1E]",
        )}
      >
        <span
          className={clsx(
            "inline-block h-5 w-5 transform rounded-full bg-[#FFFFFF] transition-transform shadow",
            checked ? "translate-x-7" : "translate-x-1",
          )}
        />
      </span>
      {label ? <span className="text-sm text-[#FFFFFF]">{label}</span> : null}
    </button>
  );
}
