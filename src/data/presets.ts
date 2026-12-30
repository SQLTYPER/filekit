/**
 * One-click beginner-friendly Recommended Settings presets across toolkits.
 * Values map directly onto FileKit's real Rust engine parameters;
 * never promise a specific output byte size.
 */

export type CompressionPresetId = "recommended" | "smaller" | "best";

export interface PresetOption<TParams = Record<string, unknown>> {
  id: CompressionPresetId;
  label: string;
  description: string;
  recommended?: boolean;
  params: TParams;
}

export const PDF_COMPRESSION_PRESETS: readonly PresetOption<{ mode: string }>[] = [
  {
    id: "recommended",
    label: "Balanced compression",
    description: "Safely prunes unused objects and compresses streams without reducing clarity.",
    recommended: true,
    params: { mode: "balanced" },
  },
  {
    id: "smaller",
    label: "Maximum compression",
    description: "Applies strongest lossless stream recompression available locally.",
    params: { mode: "maximum" },
  },
  {
    id: "best",
    label: "Preserve quality",
    description: "Minimal structural cleanup — prioritizes keeping original structure intact.",
    params: { mode: "preserve" },
  },
];

export const IMAGE_QUALITY_PRESETS: readonly PresetOption<{ quality: number }>[] = [
  {
    id: "recommended",
    label: "Recommended quality",
    description: "Balanced visual quality and file size for everyday sharing.",
    recommended: true,
    params: { quality: 85 },
  },
  {
    id: "smaller",
    label: "Smaller file",
    description: "Reduces file size, but may soften fine photo detail.",
    params: { quality: 68 },
  },
  {
    id: "best",
    label: "Highest quality",
    description: "Minimal compression to preserve sharpness and color fidelity.",
    params: { quality: 95 },
  },
];

export const IMAGE_RESIZE_PRESETS: readonly {
  id: string;
  label: string;
  description: string;
  maxWidth: number | null;
  maxHeight: number | null;
}[] = [
  {
    id: "social",
    label: "Social media",
    description: "Crisp 1080px max edge for posts & stories.",
    maxWidth: 1080,
    maxHeight: 1080,
  },
  {
    id: "web",
    label: "Web",
    description: "Fast-loading 1600px max width for websites.",
    maxWidth: 1600,
    maxHeight: 1200,
  },
  {
    id: "email",
    label: "Email",
    description: "Easy-to-attach 1280px max edge.",
    maxWidth: 1280,
    maxHeight: 960,
  },
  {
    id: "custom",
    label: "Custom dimensions",
    description: "Set your own exact width, height, or percentage.",
    maxWidth: null,
    maxHeight: null,
  },
];

export const MEDIA_PRESETS: readonly PresetOption<{ preset: "high" | "balanced" | "small"; crf: number; audioKbps: number }>[] = [
  {
    id: "recommended",
    label: "Recommended",
    description: "Good clarity and manageable file size for most videos.",
    recommended: true,
    params: { preset: "balanced", crf: 24, audioKbps: 128 },
  },
  {
    id: "smaller",
    label: "Smaller file",
    description: "Reduces file size, but may soften motion or dark scenes.",
    params: { preset: "small", crf: 30, audioKbps: 96 },
  },
  {
    id: "best",
    label: "Higher quality",
    description: "Keeps sharper detail at the cost of a larger file.",
    params: { preset: "high", crf: 20, audioKbps: 192 },
  },
];

/** Plain-English contextual actions per detected magic-byte category. */
export function getQuickActionsForCategory(category: string): string[] {
  switch (category) {
    case "pdf":
      return ["Compress PDF", "Convert to images", "Extract text", "Organize pages", "Merge PDF"];
    case "image":
      return ["Convert format", "Resize", "Compress", "Crop & edit", "Remove GPS / EXIF"];
    case "archive":
      return ["Extract files", "Inspect contents", "Test integrity", "Modify ZIP"];
    case "document":
      return ["Convert format", "Extract text", "Inspect metadata", "Clean CSV / Markdown"];
    case "code":
      return ["Format / validate JSON", "Compute SHA-256", "Inspect structure"];
    case "media":
      return ["Convert format", "Compress", "Extract audio", "Trim / Subtitles"];
    default:
      return ["Inspect metadata", "Verify SHA-256 hash"];
  }
}
