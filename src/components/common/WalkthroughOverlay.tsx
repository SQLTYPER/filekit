import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, RotateCcw, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { getWalkthroughById } from "@/data/walkthroughs";
import { useAppState } from "@/stores/appStore";
import { SPRING_PANEL } from "@/utils/motion";

/**
 * Non-blocking interactive walkthrough coach-mark that navigates to real FileKit
 * screens and softly highlights matching DOM elements without simulating processing.
 */
export function WalkthroughOverlay() {
  const { activeWalkthroughId, stopWalkthrough, navigate } = useAppState();
  const walkthrough = activeWalkthroughId ? getWalkthroughById(activeWalkthroughId) : undefined;
  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    setStepIndex(0);
    setCompleted(false);
  }, [activeWalkthroughId]);

  const currentStep = walkthrough?.steps[stepIndex];

  // Navigate to the real route for the active walkthrough step and highlight its target element.
  useEffect(() => {
    if (!walkthrough || completed || !currentStep) return;
    navigate(currentStep.route);

    let el: HTMLElement | null = null;
    const timer = window.setTimeout(() => {
      if (!currentStep.targetSelector) return;
      el = document.querySelector<HTMLElement>(currentStep.targetSelector);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("ring-2", "ring-accent", "ring-offset-2", "ring-offset-bg");
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      if (el) {
        el.classList.remove("ring-2", "ring-accent", "ring-offset-2", "ring-offset-bg");
      }
    };
  }, [walkthrough, completed, currentStep, navigate]);

  useEffect(() => {
    if (!walkthrough) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        stopWalkthrough();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [walkthrough, stopWalkthrough]);

  return (
    <AnimatePresence>
      {walkthrough && (
        <motion.aside
          role="region"
          aria-label={`Guided walkthrough: ${walkthrough.title}`}
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.97 }}
          transition={SPRING_PANEL}
          className="fk-glass-elevated fixed right-5 bottom-12 z-[70] w-full max-w-sm rounded-2xl border p-4 shadow-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-accent">
              {completed ? (
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
              ) : (
                <Compass className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{walkthrough.title}</span>
            </div>
            <button
              type="button"
              onClick={stopWalkthrough}
              aria-label="Exit walkthrough"
              className="rounded-md p-0.5 text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {completed ? (
            <div className="mt-3 space-y-3">
              <p className="text-xs leading-relaxed text-text-secondary">
                Walkthrough complete. You can now use the actual controls right here on screen whenever you are ready.
              </p>
              <div className="flex items-center justify-end gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setStepIndex(0);
                    setCompleted(false);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Repeat
                </Button>
                <Button size="sm" variant="primary" onClick={stopWalkthrough}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            currentStep && (
              <div className="mt-2.5 space-y-3">
                <div>
                  <p className="text-sm font-semibold text-text-primary">{currentStep.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    {currentStep.body}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-text-muted">
                    Step {stepIndex + 1} of {walkthrough.steps.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="ghost" onClick={stopWalkthrough}>
                      Skip
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={stepIndex === 0}
                      onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Back
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        if (stepIndex < walkthrough.steps.length - 1) {
                          setStepIndex((i) => i + 1);
                        } else {
                          setCompleted(true);
                        }
                      }}
                    >
                      {stepIndex < walkthrough.steps.length - 1 ? "Next" : "Finish"}
                      {stepIndex < walkthrough.steps.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
