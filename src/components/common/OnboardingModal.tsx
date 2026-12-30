import { useState } from "react";
import { ArrowLeft, ArrowRight, FolderOpen, Search, ShieldCheck, Sliders } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/stores/settingsStore";
import { SPRING_PANEL } from "@/utils/motion";

const STEPS = [
  {
    icon: ShieldCheck,
    title: "Your files stay on your device",
    body: "FileKit works completely offline. No accounts, no cloud uploads, no tracking, and originals are never overwritten without asking.",
  },
  {
    icon: FolderOpen,
    title: "Drop a file or search what you want",
    body: "Drag any file onto the Dashboard to get smart tool suggestions — or type plain tasks like 'compress a PDF' or 'unzip' into search (Ctrl+K).",
  },
  {
    icon: Sliders,
    title: "Beginner defaults, Pro power",
    body: "Start in Beginner mode for clean, guided defaults. Switch to Advanced mode anytime on the Dashboard or in Settings — nothing is ever removed.",
  },
];

export function OnboardingModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { updateSettings } = useSettings();
  const [step, setStep] = useState(0);

  const finish = () => {
    void updateSettings({ onboardingComplete: true });
    setStep(0);
    onClose();
  };

  const current = STEPS[step];
  const Icon = current.icon;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to FileKit"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[3px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_PANEL}
            className="fk-glass-elevated w-full max-w-md space-y-5 rounded-3xl border p-6"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo className="h-8 w-8" />
                <span className="text-sm font-semibold text-text-primary">Welcome to FileKit</span>
              </div>
              <button
                type="button"
                onClick={finish}
                className="text-xs text-text-muted transition-colors hover:text-text-primary"
              >
                Skip
              </button>
            </div>

            <div className="space-y-3 rounded-2xl border border-border-subtle bg-inset/60 p-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-text-primary">{current.title}</h2>
              <p className="text-xs leading-relaxed text-text-secondary">{current.body}</p>
            </div>

            <div className="flex items-center justify-center gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
              {STEPS.map((_, idx) => (
                <span
                  key={idx}
                  className={
                    idx === step
                      ? "h-1.5 w-6 rounded-full bg-accent transition-all"
                      : "h-1.5 w-1.5 rounded-full bg-border-strong transition-all"
                  }
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back
              </Button>
              {step < STEPS.length - 1 ? (
                <Button variant="primary" size="sm" onClick={() => setStep((s) => s + 1)}>
                  Next
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={finish}>
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  Start using FileKit
                </Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
