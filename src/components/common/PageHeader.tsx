import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1
          id="page-heading"
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-text-primary outline-none"
        >
          {title}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-text-secondary">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
