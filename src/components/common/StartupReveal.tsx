import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { SPRING_SOFT } from "@/utils/motion";

const STARTUP_KEY = "filekit.startupPlayed";

/**
 * Brief, non-blocking cinematic startup reveal inspired by modern macOS openings.
 * Plays once per window launch, never intercepts clicks (`pointer-events-none`),
 * and automatically collapses when `prefers-reduced-motion` is enabled.
 */
export function StartupReveal() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem(STARTUP_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(STARTUP_KEY, "1");
    } catch {
      // Ignore storage failures in restricted contexts.
    }
    const timer = window.setTimeout(() => setVisible(false), 680);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center fk-ambient-canvas"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.86, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -6 }}
            transition={SPRING_SOFT}
            className="flex flex-col items-center gap-3"
          >
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-6 rounded-full blur-2xl"
                style={{ background: "var(--ambient-blue)" }}
              />
              <BrandLogo className="relative h-14 w-14 drop-shadow-lg" />
            </div>
            <div className="text-center">
              <p className="text-lg font-semibold tracking-tight text-text-primary">FileKit</p>
              <p className="text-xs text-text-muted">Every file. Every tool. One place.</p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
