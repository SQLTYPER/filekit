import { ShieldCheck } from "lucide-react";
import { cn } from "@/utils/cn";

export function PrivacyBadge({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-soft px-2.5 py-1 text-xs font-medium text-success",
        className
      )}
    >
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? "Local only" : "100% local · Zero uploads"}</span>
    </span>
  );
}
