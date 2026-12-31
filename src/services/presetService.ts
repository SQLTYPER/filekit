import { load, type Store } from "@tauri-apps/plugin-store";
import {
  IMAGE_QUALITY_PRESETS,
  MEDIA_PRESETS,
  PDF_COMPRESSION_PRESETS,
} from "@/data/presets";
import type { ToolkitId } from "@/types/navigation";
import { isNativeRuntime } from "./native";

export interface WorkflowPreset {
  id: string;
  name: string;
  description: string;
  toolkitId: ToolkitId;
  params: Record<string, string | number | boolean>;
  builtIn?: boolean;
  createdAtUnixMs: number;
}

export interface PresetValidationResult {
  valid: boolean;
  warnings: string[];
}

const PRESET_STORE_FILE = "filekit-presets.json";
const PRESET_STORE_KEY = "customPresets";
const LOCAL_KEY = "filekit.presets";

const SUPPORTED_PRESET_TOOLKITS: readonly ToolkitId[] = [
  "pdf",
  "images",
  "archives",
  "documents",
  "media",
  "ocr",
];

/**
 * Built-in presets derived strictly from FileKit's real supported engine parameters.
 */
export const BUILT_IN_WORKFLOW_PRESETS: readonly WorkflowPreset[] = [
  {
    id: "builtin-pdf-balanced",
    name: "Compressed PDF (Balanced)",
    description: PDF_COMPRESSION_PRESETS[0].description,
    toolkitId: "pdf",
    params: { mode: "balanced" },
    builtIn: true,
    createdAtUnixMs: 0,
  },
  {
    id: "builtin-pdf-max",
    name: "Compressed PDF (Maximum)",
    description: PDF_COMPRESSION_PRESETS[1].description,
    toolkitId: "pdf",
    params: { mode: "maximum" },
    builtIn: true,
    createdAtUnixMs: 0,
  },
  {
    id: "builtin-img-web",
    name: "Website Image Optimization",
    description: "Convert to WebP at recommended quality (85) with max 1600px width.",
    toolkitId: "images",
    params: { format: "webp", quality: IMAGE_QUALITY_PRESETS[0].params.quality, maxWidth: 1600 },
    builtIn: true,
    createdAtUnixMs: 0,
  },
  {
    id: "builtin-img-hq",
    name: "High-Quality Image Conversion",
    description: IMAGE_QUALITY_PRESETS[2].description,
    toolkitId: "images",
    params: { format: "png", quality: IMAGE_QUALITY_PRESETS[2].params.quality },
    builtIn: true,
    createdAtUnixMs: 0,
  },
  {
    id: "builtin-archive-zip",
    name: "Archive with Encryption (AES-256 ZIP)",
    description: "ZIP container using Deflate compression and AES-256 encryption (password prompted on run).",
    toolkitId: "archives",
    params: { format: "zip", encryption: "aes256", level: 6 },
    builtIn: true,
    createdAtUnixMs: 0,
  },
  {
    id: "builtin-media-share",
    name: "Video for Sharing (Balanced)",
    description: MEDIA_PRESETS[0].description,
    toolkitId: "media",
    params: { preset: "balanced", crf: MEDIA_PRESETS[0].params.crf, audioKbps: MEDIA_PRESETS[0].params.audioKbps },
    builtIn: true,
    createdAtUnixMs: 0,
  },
];

/**
 * Validates saved preset settings against real toolkit constraints so outdated or
 * incompatible presets warn clearly before running.
 */
export function validateWorkflowPreset(preset: Partial<WorkflowPreset>): PresetValidationResult {
  const warnings: string[] = [];
  if (!preset.name || !preset.name.trim()) {
    warnings.push("Preset name cannot be empty.");
  }
  if (!preset.toolkitId || !SUPPORTED_PRESET_TOOLKITS.includes(preset.toolkitId)) {
    warnings.push("Unsupported or unavailable toolkit for workflow presets.");
  }
  const params = preset.params ?? {};
  if (preset.toolkitId === "images") {
    if ("quality" in params) {
      const q = Number(params.quality);
      if (!Number.isFinite(q) || q < 1 || q > 100) {
        warnings.push("Image quality must be between 1 and 100.");
      }
    }
    if ("format" in params) {
      const f = String(params.format).toLowerCase();
      if (!["png", "jpg", "jpeg", "webp", "bmp", "tiff", "gif", "ico"].includes(f)) {
        warnings.push(`Unsupported image output format "${f}".`);
      }
    }
  }
  if (preset.toolkitId === "media" && "crf" in params) {
    const crf = Number(params.crf);
    if (!Number.isFinite(crf) || crf < 0 || crf > 51) {
      warnings.push("Video CRF must be between 0 and 51.");
    }
  }
  if (preset.toolkitId === "pdf" && "mode" in params) {
    const mode = String(params.mode);
    if (!["balanced", "maximum", "preserve"].includes(mode)) {
      warnings.push(`Unknown PDF compression mode "${mode}".`);
    }
  }
  return { valid: warnings.length === 0, warnings };
}

let storePromise: Promise<Store> | null = null;
function getPresetStore(): Promise<Store> {
  if (!storePromise) {
    storePromise = load(PRESET_STORE_FILE, {
      autoSave: true,
      defaults: { [PRESET_STORE_KEY]: [] },
    });
  }
  return storePromise;
}

export async function loadCustomPresets(): Promise<WorkflowPreset[]> {
  if (isNativeRuntime()) {
    try {
      const store = await getPresetStore();
      const stored = await store.get<unknown>(PRESET_STORE_KEY);
      if (Array.isArray(stored)) {
        return stored.filter(
          (p): p is WorkflowPreset =>
            typeof p === "object" && p !== null && typeof (p as WorkflowPreset).id === "string"
        );
      }
    } catch {
      // Fall through to localStorage fallback.
    }
  }
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkflowPreset[]) : [];
  } catch {
    return [];
  }
}

export async function saveCustomPresets(presets: WorkflowPreset[]): Promise<void> {
  const clean = presets.filter((p) => !p.builtIn);
  if (isNativeRuntime()) {
    try {
      const store = await getPresetStore();
      await store.set(PRESET_STORE_KEY, clean);
      await store.save();
      return;
    } catch {
      // Fall through to localStorage fallback.
    }
  }
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota errors gracefully.
  }
}
