import { useState } from "react";
import { HelpCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING_QUICK } from "@/utils/motion";

export const PLAIN_HELP_TERMS: Record<string, string> = {
  DPI: "Dots per inch. Higher DPI (e.g., 200–300) gives sharper scans/images but larger files.",
  Bitrate: "Data used per second of audio or video. Higher bitrate improves clarity and increases size.",
  Codec: "The formula used to pack video or audio (like H.264, AAC, or FLAC) inside a file container.",
  Compression: "Makes files smaller. Higher compression saves space but can soften photos or video.",
  Metadata: "Hidden tags inside a file such as author, camera model, creation date, or GPS location.",
  Encryption: "Locks a file with a password so nobody can open it without the right key.",
  "Sampling rate": "Audio snapshots per second (44.1 kHz is standard CD quality; 48 kHz is standard video).",
  Lossless: "Converts or compresses with zero quality loss — the original audio/image data stays exact.",
};

export function HelpTip({ term, text }: { term: string; text?: string }) {
  const [open, setOpen] = useState(false);
  const body = text ?? PLAIN_HELP_TERMS[term] ?? "";
  if (!body) return null;

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={`Help: ${term}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-text-muted transition-colors hover:text-accent"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.96 }}
            transition={SPRING_QUICK}
            className="fk-glass-elevated absolute bottom-full left-1/2 z-40 mb-2 w-60 -translate-x-1/2 rounded-xl border p-2.5 text-[11px] leading-relaxed text-text-primary shadow-lg"
          >
            <strong className="font-semibold text-accent">{term}:</strong> {body}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
