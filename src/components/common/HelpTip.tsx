import { useEffect, useId, useState } from "react";
import { HelpCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useSettings } from "@/stores/settingsStore";
import { SPRING_QUICK } from "@/utils/motion";

export interface HelpTermEntry {
  beginner: string;
  advanced?: string;
}

export const PLAIN_HELP_TERMS: Record<string, HelpTermEntry> = {
  DPI: {
    beginner:
      "Controls the resolution used when printing or displaying a document. Higher values can improve print detail and increase file size.",
    advanced: "Dots per inch (typical PDF render/OCR targets: 150 DPI preview, 200–300 DPI OCR/print).",
  },
  Bitrate: {
    beginner:
      "Controls how much audio or video data is used per second. Higher bitrates generally preserve more quality but create larger files.",
    advanced: "Measured in kbps/Mbps (CBR/VBR) or controlled indirectly via CRF in FFmpeg workflows.",
  },
  Codec: {
    beginner:
      "The format used to pack video or audio inside a file (such as H.264, AAC, or FLAC).",
    advanced: "Distinct from the container (.mp4, .mkv, .webm); codec compatibility depends on your local FFmpeg build.",
  },
  "Compression level": {
    beginner:
      "Controls how aggressively FileKit reduces file size. Stronger compression may affect quality depending on the format.",
    advanced: "Lossless formats (ZIP Deflate, PNG, FLAC) trade CPU time for size without altering data; lossy formats discard detail.",
  },
  Compression: {
    beginner:
      "Controls how aggressively FileKit reduces file size. Stronger compression may affect quality depending on the format.",
    advanced: "Actual reduction depends on source entropy; already-compressed media may shrink very little.",
  },
  Metadata: {
    beginner:
      "Information stored inside a file, such as creation details, dimensions, or camera information.",
    advanced: "Includes EXIF/GPS tags on images, PDF Info/XMP dictionaries, and FFprobe stream/container tags.",
  },
  Encryption: {
    beginner: "Locks a file with a password so nobody can open it without the right key.",
    advanced: "ZIP archives support AES-256 encryption when configured; never lose the password as FileKit stores no recovery keys.",
  },
  "Sampling rate": {
    beginner: "How many audio snapshots are captured each second (44.1 kHz for music, 48 kHz for video).",
    advanced: "Standard PCM rates; resampling downward reduces frequency headroom above the Nyquist limit.",
  },
  Lossless: {
    beginner: "Converts or compresses with zero quality loss — the original audio or image data stays exact.",
    advanced: "Bit-exact round-trip preservation where supported (e.g., PNG, FLAC, WAV, BMP).",
  },
  "Magic bytes": {
    beginner: "The first few hidden bytes of a file that reveal what format it really is, even if renamed.",
    advanced: "FileKit inspects the first 512 bytes in Rust to catch spoofed or mismatched extensions.",
  },
  "SHA-256": {
    beginner: "A unique digital fingerprint used to verify whether two files are identical or unchanged.",
    advanced: "Cryptographic integrity checksum — not suitable for password storage.",
  },
};

export function HelpTip({
  term,
  text,
  advancedText,
}: {
  term: string;
  text?: string;
  advancedText?: string;
}) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  const { settings } = useSettings();
  const entry = PLAIN_HELP_TERMS[term];
  const body = text ?? entry?.beginner ?? "";
  const extra = settings.uiMode === "advanced" ? (advancedText ?? entry?.advanced) : undefined;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  if (!body) return null;

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={`Help: ${term}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-text-muted transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            id={tooltipId}
            role="tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.96 }}
            transition={SPRING_QUICK}
            className="fk-glass-elevated absolute bottom-full left-1/2 z-40 mb-2 w-64 -translate-x-1/2 rounded-xl border p-2.5 text-left text-[11px] leading-relaxed text-text-primary shadow-lg"
          >
            <strong className="font-semibold text-accent">{term}:</strong> {body}
            {extra && (
              <span className="mt-1.5 block border-t border-border-subtle pt-1.5 text-[10px] text-text-secondary">
                {extra}
              </span>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
