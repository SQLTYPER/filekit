import { forwardRef, type TextareaHTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  monospace?: boolean;
}

/**
 * Shared editor/prose textarea with solid high-readability inset fill and
 * crisp focus-visible keyboard indicator.
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid = false, monospace = false, ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "w-full rounded-xl border bg-inset p-3 text-xs leading-relaxed text-text-primary placeholder:text-text-muted transition-colors",
        monospace && "font-mono",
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
