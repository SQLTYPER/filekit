import type { ReactNode } from "react";
import { MODULE_ICONS } from "@/components/common/ModuleIcon";
import { getModuleIdentity } from "@/data/moduleIdentity";
import { useAppState } from "@/stores/appStore";
import type { ToolkitId } from "@/types/navigation";

export function PageHeader({
  title,
  description,
  actions,
  moduleId,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  moduleId?: ToolkitId;
}) {
  const { activeRoute } = useAppState();
  const resolvedId = moduleId ?? (activeRoute as ToolkitId);
  const identity = getModuleIdentity(resolvedId);
  const Icon = identity ? MODULE_ICONS[identity.id] : undefined;

  return (
    <div
      className="mb-6 flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border-subtle px-4 py-3.5"
      style={
        identity
          ? {
              backgroundColor: "var(--bg-surface)",
              backgroundImage: `radial-gradient(60% 120% at 0% 50%, ${identity.softVar}, transparent 68%)`,
              borderColor: identity.borderVar,
              boxShadow: "var(--shadow-sm)",
            }
          : {
              backgroundColor: "transparent",
              borderColor: "transparent",
              padding: 0,
            }
      }
    >
      <div className="flex min-w-0 items-start gap-3.5">
        {identity && Icon && (
          <div
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: identity.softVar,
              borderColor: identity.borderVar,
              color: identity.accentVar,
              boxShadow: "inset 0 1px 0 var(--glass-specular)",
            }}
          >
            <Icon className="h-5 w-5" role="img" aria-label={identity.iconLabel} />
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1
              id="page-heading"
              tabIndex={-1}
              className="text-2xl font-semibold tracking-tight text-text-primary outline-none"
            >
              {title}
            </h1>
            {identity && (
              <span
                className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor: identity.softVar,
                  borderColor: identity.borderVar,
                  color: identity.accentVar,
                }}
              >
                {identity.category}
              </span>
            )}
          </div>
          <p className="mt-1 max-w-2xl text-sm text-text-secondary">{description}</p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
