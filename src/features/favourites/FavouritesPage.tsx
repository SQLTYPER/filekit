import { ArrowUpRight, Star } from "lucide-react";
import { getRouteMeta } from "@/app/routes";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { useAppState } from "@/stores/appStore";

export function FavouritesPage() {
  const { favourites, toggleFavourite, navigate } = useAppState();

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Favourites"
        description="Pin the toolkits you plan to use most often. Stored locally in your workspace."
      />

      {favourites.length === 0 ? (
        <EmptyState
          icon={Star}
          title="No favourite toolkits pinned"
          description="Open any toolkit page and select 'Add to favourites' to pin it here for one-click access."
          action={
            <Button variant="primary" size="sm" onClick={() => navigate("pdf")}>
              Browse PDF Toolkit
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {favourites.map((toolkitId) => {
            const meta = getRouteMeta(toolkitId);
            return (
              <div
                key={toolkitId}
                className="flex flex-col justify-between rounded-xl border border-border-default bg-surface p-4 shadow-sm"
              >
                <div>
                  <h2 className="text-sm font-semibold text-text-primary">{meta.label}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    {meta.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <Button variant="subtle" size="sm" onClick={() => navigate(toolkitId)}>
                    Open
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleFavourite(toolkitId)}
                  >
                    Unpin
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
