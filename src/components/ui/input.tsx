import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

/**
 * Shared FileKit text/number/search input with accessible focus-visible ring,
 * consistent graphite inset styling, and Windows Forced Colors compatibility.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid = false, ...props },
  ref
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "h-9 w-full rounded-lg border bg-inset px-3 text-xs text-text-primary placeholder:text-text-muted transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent",
        "disabled:cursor-not-allowed disabled:opacity-50",
        invalid
          ? "border-danger/60 focus-visible:outline-danger"
          : "border-border-default hover:border-border-strong focus:border-accent",
        className
      )}
      {...props}
    />
  );
});
