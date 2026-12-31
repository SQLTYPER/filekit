import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { GlobalDropOverlay } from "@/components/common/GlobalDropOverlay";
import { Sidebar } from "@/components/layout/Sidebar";
import { StatusBar } from "@/components/layout/StatusBar";
import { TitleBar } from "@/components/layout/TitleBar";
import { isTypingTarget } from "@/data/shortcuts";
import { useFileSelection } from "@/hooks/useFileSelection";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";

const CommandPalette = lazy(() =>
  import("@/components/common/CommandPalette").then((m) => ({ default: m.CommandPalette }))
);
const ProcessingQueueDrawer = lazy(() =>
  import("@/components/common/ProcessingQueueDrawer").then((m) => ({ default: m.ProcessingQueueDrawer }))
);
const OnboardingModal = lazy(() =>
  import("@/components/common/OnboardingModal").then((m) => ({ default: m.OnboardingModal }))
);
const WalkthroughOverlay = lazy(() =>
  import("@/components/common/WalkthroughOverlay").then((m) => ({ default: m.WalkthroughOverlay }))
);

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const { navigate, commandPaletteOpen, onboardingOpen, closeOnboarding, activeWalkthroughId } = useAppState();
  const { settings, isLoaded } = useSettings();
  const { pickFiles } = useFileSelection();

  const showOnboarding = onboardingOpen || (isLoaded && !settings.onboardingComplete);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }

      if (event.key === "F1") {
        event.preventDefault();
        navigate("help");
        return;
      }

      // Skip shortcuts that could interfere with normal typing inside form controls.
      if (isTypingTarget(event.target)) return;

      if ((event.ctrlKey || event.metaKey) && event.key === ",") {
        event.preventDefault();
        navigate("settings");
      } else if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "o") {
        event.preventDefault();
        navigate("dashboard");
        void pickFiles();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileMenuOpen, navigate, pickFiles]);

  return (
    <div className="fk-ambient-canvas flex h-full w-full overflow-hidden text-text-primary">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-contrast shadow-md"
      >
        Skip to main content
      </a>

      {/* Persistent floating Liquid Glass desktop sidebar */}
      <div className="hidden h-full p-2.5 pr-0 lg:block">
        <Sidebar />
      </div>

      {/* Collapsible mobile/narrow-window drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-full shadow-md">
            <Sidebar onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TitleBar
          mobileMenuOpen={mobileMenuOpen}
          onToggleMobileMenu={() => setMobileMenuOpen((open) => !open)}
          onOpenQueue={() => setQueueOpen(true)}
        />
        <main id="main-content" className="fk-scroll flex-1 px-5 py-6 lg:px-8 lg:py-7">
          {children}
        </main>
        <StatusBar />
      </div>

      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette onOpenQueue={() => setQueueOpen(true)} />
        </Suspense>
      )}
      {queueOpen && (
        <Suspense fallback={null}>
          <ProcessingQueueDrawer open={queueOpen} onClose={() => setQueueOpen(false)} />
        </Suspense>
      )}
      <GlobalDropOverlay />
      {showOnboarding && (
        <Suspense fallback={null}>
          <OnboardingModal open={showOnboarding} onClose={closeOnboarding} />
        </Suspense>
      )}
      {activeWalkthroughId && (
        <Suspense fallback={null}>
          <WalkthroughOverlay />
        </Suspense>
      )}
    </div>
  );
}
