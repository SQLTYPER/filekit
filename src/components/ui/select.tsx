import { forwardRef, type SelectHTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

/**
 * Styled native <select> control preserving OS keyboard navigation, screen-reader
 * semantics, and Forced Colors visibility with zero extra runtime dependencies.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, invalid = false, children, ...props },
  ref
) {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "h-9 w-full rounded-lg border bg-inset px-2.5 text-xs text-text-primary transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent",
        "disabled:cursor-not-allowed disabled:opacity-50",
        invalid
          ? "border-danger/60 focus-visible:outline-danger"
          : "border-border-default hover:border-border-strong focus:border-accent",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});
