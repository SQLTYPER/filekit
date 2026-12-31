import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FolderOpen,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import { cn } from "@/utils/cn";
import { SPRING_PANEL } from "@/utils/motion";

const TOTAL_STEPS = 6;

export function OnboardingModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { settings, updateSettings } = useSettings();
  const { navigate } = useAppState();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep(0);
  }, [open]);

  const finish = (openHelp = false) => {
    void updateSettings({ onboardingComplete: true });
    setStep(0);
    onClose();
    if (openHelp) {
      navigate("help");
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const renderStepContent = () => {
    switch (step) {
      case 0:
        return {
          icon: Sparkles,
          title: "Welcome to FileKit",
          subtitle: "Every file. Every tool. One place.",
          body: "FileKit brings PDF, image, archive, document, developer, media, OCR, and file-management tools together in one fast Windows workspace.",
        };
      case 1:
        return {
          icon: ShieldCheck,
          title: "Your privacy comes first",
          subtitle: "Local processing by design",
          body: "Core processing runs locally in Rust on your device. No accounts, no cloud uploads, no analytics or telemetry, and original files are never overwritten without confirmation.",
        };
      case 2:
        return {
          icon: FolderOpen,
          title: "Bring your files",
          subtitle: "Drag-and-drop or press Ctrl+O",
          body: "Drop files anywhere onto the window or use the file picker. FileKit inspects real file signatures (magic bytes) only after you choose a file — it never scans folders automatically.",
        };
      case 3:
        return {
          icon: Search,
          title: "Find the right tool",
          subtitle: "Plain-English search & Ctrl+K",
          body: "Describe what you want — like 'compress a PDF', 'convert image to WebP', or 'unzip' — right on the Dashboard or in the Command Palette (Ctrl+K).",
        };
      case 4:
        return {
          icon: Sliders,
          title: "Choose your experience",
          subtitle: "Switch anytime in Dashboard or Settings",
          body: "Pick how much detail you want to see. Both modes run the exact same local tools and keep all safety warnings active.",
        };
      default:
        return {
          icon: CheckCircle2,
          title: "You're ready",
          subtitle: "Help is always one key away (F1)",
          body: "Enter your workspace to drop a file, or visit the offline Help Centre anytime for step-by-step tutorials and keyboard shortcuts.",
        };
    }
  };

  const current = renderStepContent();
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
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) finish(false);
          }}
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
                <div>
                  <span className="block text-sm font-semibold text-text-primary">FileKit</span>
                  <span className="block text-[10px] text-text-muted">
                    Step {step + 1} of {TOTAL_STEPS}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => finish(false)}
                className="rounded-lg px-2 py-1 text-xs text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
              >
                Skip
              </button>
            </div>

            <div className="space-y-3 rounded-2xl border border-border-subtle bg-inset/60 p-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-text-primary">{current.title}</h2>
                <p className="mt-0.5 text-[11px] font-medium text-accent">{current.subtitle}</p>
              </div>
              <p className="text-xs leading-relaxed text-text-secondary">{current.body}</p>

              {step === 4 && (
                <div
                  role="radiogroup"
                  aria-label="Choose interface mode"
                  className="grid grid-cols-2 gap-2 pt-2 text-left"
                >
                  {(
                    [
                      {
                        id: "beginner" as const,
                        label: "Beginner",
                        desc: "Recommended defaults & simple explanations.",
                      },
                      {
                        id: "advanced" as const,
                        label: "Advanced",
                        desc: "Extra technical notes & full controls.",
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = settings.uiMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => void updateSettings({ uiMode: opt.id })}
                        className={cn(
                          "rounded-xl border p-3 transition-colors",
                          selected
                            ? "border-accent bg-accent-soft text-text-primary"
                            : "border-border-default bg-surface/80 text-text-secondary hover:border-border-strong"
                        )}
                      >
                        <span className="block text-xs font-semibold text-text-primary">
                          {opt.label}
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-snug text-text-secondary">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className="flex items-center justify-center gap-1.5"
              aria-label={`Onboarding progress: step ${step + 1} of ${TOTAL_STEPS}`}
            >
              {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
                <span
                  key={idx}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    idx === step ? "w-6 bg-accent" : "w-1.5 bg-border-strong"
                  )}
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
              {step < TOTAL_STEPS - 1 ? (
                <Button variant="primary" size="sm" onClick={() => setStep((s) => s + 1)}>
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => finish(true)}>
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    Help Centre
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => finish(false)}>
                    Go to Dashboard
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
