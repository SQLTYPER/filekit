import type { ToolkitId } from "@/types/navigation";

export type ModuleCategory = "Documents" | "Media" | "File Management" | "Development" | "Utilities";

export interface ModuleIdentity {
  id: ToolkitId;
  name: string;
  shortName: string;
  category: ModuleCategory;
  description: string;
  iconLabel: string;
  featured: boolean;
  planned?: boolean;
  /** CSS variables from tokens.css so dark/light/forced-colors adapt automatically. */
  accentVar: string;
  softVar: string;
  borderVar: string;
}

/**
 * Single centralized source of truth for FileKit module identities,
 * shared by the Dashboard cards, Sidebar navigation, and Routes.
 * Descriptions reflect strictly implemented v1.0.0 capabilities.
 */
export const MODULE_IDENTITIES: readonly ModuleIdentity[] = [
  {
    id: "pdf",
    name: "PDF Toolkit",
    shortName: "PDF",
    category: "Documents",
    description: "Merge, split, compress, organize and convert PDF documents.",
    iconLabel: "PDF document icon",
    featured: true,
    accentVar: "var(--mod-coral)",
    softVar: "var(--mod-coral-soft)",
    borderVar: "var(--mod-coral-border)",
  },
  {
    id: "images",
    name: "Image Toolkit",
    shortName: "Images",
    category: "Media",
    description: "Resize, crop, enhance and convert images individually or in batches.",
    iconLabel: "Photograph landscape icon",
    featured: true,
    accentVar: "var(--mod-blue)",
    softVar: "var(--mod-blue-soft)",
    borderVar: "var(--mod-blue-border)",
  },
  {
    id: "archives",
    name: "Archive Toolkit",
    shortName: "Archives",
    category: "File Management",
    description: "Create, extract, manage and protect compressed archives.",
    iconLabel: "Compressed archive folder icon",
    featured: true,
    accentVar: "var(--mod-amber)",
    softVar: "var(--mod-amber-soft)",
    borderVar: "var(--mod-amber-border)",
  },
  {
    id: "documents",
    name: "Document Toolkit",
    shortName: "Documents",
    category: "Documents",
    description: "Convert and manage documents across popular file formats.",
    iconLabel: "Layered document sheets icon",
    featured: true,
    accentVar: "var(--mod-violet)",
    softVar: "var(--mod-violet-soft)",
    borderVar: "var(--mod-violet-border)",
  },
  {
    id: "developer",
    name: "Developer Toolkit",
    shortName: "Developer",
    category: "Development",
    description: "Format, validate, encode, decode and inspect developer data.",
    iconLabel: "Code brackets icon",
    featured: true,
    accentVar: "var(--mod-emerald)",
    softVar: "var(--mod-emerald-soft)",
    borderVar: "var(--mod-emerald-border)",
  },
  {
    id: "media",
    name: "Audio & Video",
    shortName: "Media",
    category: "Media",
    description: "Convert, compress, trim and process audio and video files.",
    iconLabel: "Media waveform and play icon",
    featured: true,
    accentVar: "var(--mod-pink)",
    softVar: "var(--mod-pink-soft)",
    borderVar: "var(--mod-pink-border)",
  },
  {
    id: "ocr",
    name: "OCR & Extraction",
    shortName: "OCR",
    category: "Documents",
    description: "Extract text from scanned documents and create searchable PDFs.",
    iconLabel: "Document text scan icon",
    featured: true,
    accentVar: "var(--mod-cyan)",
    softVar: "var(--mod-cyan-soft)",
    borderVar: "var(--mod-cyan-border)",
  },
  {
    id: "file-management",
    name: "File Management",
    shortName: "Files",
    category: "File Management",
    description: "Bulk rename, organize folders, find duplicates and split or join files.",
    iconLabel: "Folder management icon",
    featured: false,
    accentVar: "var(--mod-amber)",
    softVar: "var(--mod-amber-soft)",
    borderVar: "var(--mod-amber-border)",
  },
  {
    id: "inspector",
    name: "File Inspector",
    shortName: "Inspector",
    category: "Utilities",
    description: "Inspect real signatures, MIME types, hashes and embedded metadata.",
    iconLabel: "File inspection icon",
    featured: false,
    accentVar: "var(--mod-cyan)",
    softVar: "var(--mod-cyan-soft)",
    borderVar: "var(--mod-cyan-border)",
  },
  {
    id: "advanced",
    name: "Advanced Toolkit",
    shortName: "Advanced",
    category: "Utilities",
    description: "Hex viewer, binary diff and format inspection (planned, not yet active).",
    iconLabel: "Binary inspection icon",
    featured: false,
    planned: true,
    accentVar: "var(--text-secondary)",
    softVar: "var(--bg-inset)",
    borderVar: "var(--border-default)",
  },
];

export const PRIMARY_MODULES: readonly ModuleIdentity[] = MODULE_IDENTITIES.filter(
  (m) => m.featured
);

export const UTILITY_MODULES: readonly ModuleIdentity[] = MODULE_IDENTITIES.filter(
  (m) => !m.featured
);

export function getModuleIdentity(id: ToolkitId): ModuleIdentity | undefined {
  return MODULE_IDENTITIES.find((m) => m.id === id);
}
