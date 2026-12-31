import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Clock,
  Compass,
  Keyboard,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { ShortcutTable } from "@/components/common/ShortcutTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  HELP_ARTICLES,
  HELP_CATEGORIES,
  getHelpArticleById,
  searchHelpArticles,
  type HelpCategoryId,
} from "@/data/helpCenter";
import { WALKTHROUGHS } from "@/data/walkthroughs";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import { cn } from "@/utils/cn";

const RECENT_HELP_KEY = "filekit.help.recent";

function loadRecentHelpIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_HELP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string").slice(0, 6);
  } catch {
    return [];
  }
}

export function HelpCenterPage() {
  const { navigate, openOnboarding, startWalkthrough } = useAppState();
  const { settings, updateSettings } = useSettings();

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<HelpCategoryId | "all">("all");
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>(loadRecentHelpIds);

  const activeArticle = activeArticleId ? getHelpArticleById(activeArticleId) : undefined;
  const isAdvanced = settings.uiMode === "advanced";

  const filteredArticles = useMemo(
    () => searchHelpArticles(query, selectedCategory),
    [query, selectedCategory]
  );

  const recentArticles = useMemo(
    () => recentIds.map((id) => getHelpArticleById(id)).filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [recentIds]
  );

  useEffect(() => {
    if (!activeArticleId) return;
    setRecentIds((prev) => {
      const next = [activeArticleId, ...prev.filter((id) => id !== activeArticleId)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_HELP_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors gracefully.
      }
      return next;
    });
  }, [activeArticleId]);

  const openArticle = (id: string) => {
    setActiveArticleId(id);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Help Centre"
        description={
          isAdvanced
            ? "100% offline documentation with technical notes, format limits, and verified shortcuts."
            : "Simple, offline step-by-step guides to help you get things done fast."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              100% Offline
            </Badge>
            <Button variant="secondary" size="sm" onClick={openOnboarding}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Welcome tour
            </Button>
            {settings.dismissedTips.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void updateSettings({ dismissedTips: [] })}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset tips ({settings.dismissedTips.length})
              </Button>
            )}
          </div>
        }
      />

      {/* Search bar */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (activeArticleId) setActiveArticleId(null);
          }}
          placeholder='Ask a question, e.g. "How do I compress a PDF?" or "Where are my files saved?"'
          aria-label="Search Help Centre"
          className="h-11 w-full rounded-xl border border-border-default bg-surface/95 pr-4 pl-10 text-sm text-text-primary shadow-sm placeholder:text-text-muted focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
        />
      </div>

      {/* Category pills */}
      <div
        role="tablist"
        aria-label="Help categories"
        className="flex flex-wrap gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === "all"}
          onClick={() => {
            setSelectedCategory("all");
            setActiveArticleId(null);
          }}
          className={cn(
            "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
            selectedCategory === "all"
              ? "border-accent bg-accent-soft text-accent"
              : "border-border-subtle bg-surface/80 text-text-secondary hover:bg-surface-hover"
          )}
        >
          All topics ({HELP_ARTICLES.length})
        </button>
        {HELP_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={selectedCategory === cat.id}
            onClick={() => {
              setSelectedCategory(cat.id);
              setActiveArticleId(null);
            }}
            className={cn(
              "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
              selectedCategory === cat.id
                ? "border-accent bg-accent-soft text-accent"
                : "border-border-subtle bg-surface/80 text-text-secondary hover:bg-surface-hover"
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Dedicated Keyboard Shortcuts view */}
      {selectedCategory === "shortcuts" && !activeArticle ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-text-primary">Keyboard Shortcuts</h2>
            </div>
            <p className="text-xs text-text-secondary">
              Synchronized directly with FileKit&apos;s real registered shortcuts on Windows. Text inputs are automatically respected.
            </p>
          </CardHeader>
          <CardContent>
            <ShortcutTable />
          </CardContent>
        </Card>
      ) : activeArticle ? (
        /* Article detail view */
        <Card>
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={() => setActiveArticleId(null)}>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Help Centre
              </Button>
              <div className="flex flex-wrap gap-2">
                {activeArticle.walkthroughId && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => startWalkthrough(activeArticle.walkthroughId!)}
                  >
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    Guided walkthrough
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate(activeArticle.openRoute)}
                >
                  {activeArticle.openLabel}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
            <div>
              <Badge variant="neutral" className="mb-2 text-[10px]">
                {HELP_CATEGORIES.find((c) => c.id === activeArticle.category)?.label}
              </Badge>
              <h2 className="text-lg font-semibold text-text-primary">{activeArticle.title}</h2>
              <p className="mt-1 text-sm text-text-secondary">{activeArticle.summary}</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 text-xs">
            <div className="rounded-xl border border-border-subtle bg-inset/50 p-3.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                When to use it
              </h3>
              <p className="mt-1 leading-relaxed text-text-primary">{activeArticle.whenToUse}</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Step-by-step instructions
              </h3>
              <ol className="space-y-2">
                {activeArticle.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border border-border-subtle bg-surface/85 px-3.5 py-2.5"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-[10px] font-semibold text-accent">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed text-text-primary">{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {activeArticle.advancedNote && (
              <div
                className={cn(
                  "rounded-xl border p-3.5",
                  isAdvanced
                    ? "border-violet/40 bg-violet-soft/60"
                    : "border-border-subtle bg-inset/40"
                )}
              >
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-violet">
                  Technical detail {isAdvanced ? "(Advanced mode)" : "(optional)"}
                </h3>
                <p className="mt-1 leading-relaxed text-text-secondary">
                  {activeArticle.advancedNote}
                </p>
              </div>
            )}

            <div className="space-y-1.5 rounded-xl border border-warning/30 bg-warning-soft/50 p-3.5">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-warning">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Common mistakes &amp; limitations
              </h3>
              <ul className="list-inside list-disc space-y-1 text-text-primary">
                {activeArticle.mistakes.map((m, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {m}
                  </li>
                ))}
              </ul>
            </div>

            {activeArticle.relatedIds.length > 0 && (
              <div className="space-y-2 border-t border-border-subtle pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Related articles
                </h3>
                <div className="flex flex-wrap gap-2">
                  {activeArticle.relatedIds.map((rid) => {
                    const rel = getHelpArticleById(rid);
                    if (!rel) return null;
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => openArticle(rel.id)}
                        className="rounded-lg border border-border-default bg-inset px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-accent/50 hover:text-accent"
                      >
                        {rel.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        /* Article grid + walkthroughs + recent */
        <div className="space-y-6">
          {filteredArticles.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No matching help articles"
              description={`We couldn't find a guide matching "${query}". Try simpler words like PDF, image, ZIP, output folder, or privacy.`}
              action={
                <Button variant="primary" size="sm" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              }
              secondaryAction={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setSelectedCategory("getting-started");
                  }}
                >
                  Browse Getting Started
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredArticles.map((article) => {
                const catLabel = HELP_CATEGORIES.find((c) => c.id === article.category)?.label;
                return (
                  <button
                    key={article.id}
                    type="button"
                    onClick={() => openArticle(article.id)}
                    className="group flex flex-col justify-between rounded-xl border border-border-default bg-surface p-4 text-left shadow-sm transition-colors hover:border-accent/45 hover:bg-surface-hover"
                  >
                    <div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                        {catLabel}
                      </span>
                      <h3 className="mt-1 text-sm font-semibold text-text-primary group-hover:text-accent">
                        {article.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                        {article.summary}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[11px] text-text-muted">
                      <span>{article.steps.length} steps</span>
                      {article.walkthroughId && (
                        <Badge variant="violet" className="text-[10px]">
                          Walkthrough
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Guided Walkthroughs strip */}
          {!query.trim() && selectedCategory === "all" && (
            <section aria-labelledby="walkthroughs-heading" className="space-y-3">
              <div>
                <h2
                  id="walkthroughs-heading"
                  className="flex items-center gap-2 text-sm font-semibold text-text-primary"
                >
                  <Compass className="h-4 w-4 text-accent" aria-hidden="true" />
                  Interactive guided walkthroughs
                </h2>
                <p className="text-xs text-text-secondary">
                  Optional step-by-step pointers over the real FileKit interface. Exit anytime with Esc.
                </p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {WALKTHROUGHS.map((wt) => (
                  <button
                    key={wt.id}
                    type="button"
                    onClick={() => startWalkthrough(wt.id)}
                    className="flex flex-col justify-between rounded-xl border border-border-subtle bg-inset/60 p-3.5 text-left transition-colors hover:border-accent/45 hover:bg-surface-hover"
                  >
                    <div>
                      <p className="text-xs font-semibold text-text-primary">{wt.title}</p>
                      <p className="mt-1 text-[11px] leading-snug text-text-secondary">
                        {wt.description}
                      </p>
                    </div>
                    <span className="mt-2 text-[11px] font-medium text-accent">
                      Start walkthrough ({wt.steps.length} steps) →
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Recently viewed articles */}
          {recentArticles.length > 0 && !query.trim() && selectedCategory === "all" && (
            <section aria-labelledby="recent-help-heading" className="space-y-2">
              <h2
                id="recent-help-heading"
                className="flex items-center gap-2 text-sm font-semibold text-text-primary"
              >
                <Clock className="h-4 w-4 text-text-muted" aria-hidden="true" />
                Recently viewed guides
              </h2>
              <div className="flex flex-wrap gap-2">
                {recentArticles.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => openArticle(art.id)}
                    className="rounded-lg border border-border-default bg-surface px-3 py-1.5 text-xs text-text-primary transition-colors hover:border-accent/50 hover:text-accent"
                  >
                    {art.title}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Accurate v1.0.0 note about Advanced Toolkit */}
          <p className="rounded-xl border border-border-subtle bg-inset/40 px-4 py-2.5 text-[11px] text-text-muted">
            Note: Nine of FileKit&apos;s ten toolkits are fully active in v1.0.0. The <strong className="text-text-secondary">Advanced Toolkit</strong> (hex/binary diff) is still planned and intentionally omitted from task tutorials.
          </p>
        </div>
      )}
    </div>
  );
}
