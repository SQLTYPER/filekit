import type { RouteId, RouteMeta, ToolkitId } from "@/types/navigation";

export const ROUTES: readonly RouteMeta[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    shortLabel: "Dashboard",
    description: "Workspace overview, file intake, queue summary, and quick toolkits.",
    section: "workspace",
    isToolkit: false,
    keywords: ["home", "overview", "drop", "import", "queue"],
  },
  {
    id: "recent",
    label: "Recent",
    shortLabel: "Recent",
    description: "Recently selected files and persisted local processing history.",
    section: "workspace",
    isToolkit: false,
    keywords: ["history", "activity", "files", "jobs"],
  },
  {
    id: "favourites",
    label: "Favourites",
    shortLabel: "Favourites",
    description: "Pinned toolkits and frequently used local workflows.",
    section: "workspace",
    isToolkit: false,
    keywords: ["pinned", "bookmarks", "starred"],
  },
  {
    id: "pdf",
    label: "PDF Toolkit",
    shortLabel: "PDF",
    description: "Merge, split, compress, rotate, convert, protect, and organize PDFs locally.",
    section: "toolkits",
    isToolkit: true,
    keywords: ["pdf", "merge", "split", "compress", "watermark", "sign", "pages"],
  },
  {
    id: "images",
    label: "Image Toolkit",
    shortLabel: "Images",
    description: "Convert, resize, crop, compress, watermark, and strip EXIF metadata.",
    section: "toolkits",
    isToolkit: true,
    keywords: ["png", "jpg", "webp", "avif", "tiff", "resize", "crop", "exif"],
  },
  {
    id: "archives",
    label: "Archive Toolkit",
    shortLabel: "Archives",
    description: "Create, inspect, test, and extract ZIP, 7Z, TAR, GZ, BZ2, and XZ archives.",
    section: "toolkits",
    isToolkit: true,
    keywords: ["zip", "7z", "tar", "gz", "compress", "extract", "password"],
  },
  {
    id: "documents",
    label: "Document Toolkit",
    shortLabel: "Documents",
    description: "Convert documents, extract text, compare drafts, and work with Markdown.",
    section: "toolkits",
    isToolkit: true,
    keywords: ["docx", "txt", "rtf", "html", "markdown", "odt", "word count", "diff"],
  },
  {
    id: "developer",
    label: "Developer Toolkit",
    shortLabel: "Developer",
    description: "JSON/XML/CSV formatting, Base64/URL/Hex, hashes, UUID, Regex, JWT, and more.",
    section: "toolkits",
    isToolkit: true,
    keywords: ["json", "xml", "csv", "base64", "hash", "sha256", "uuid", "regex", "jwt"],
  },
  {
    id: "media",
    label: "Audio & Video",
    shortLabel: "Media",
    description: "Local audio/video conversion, trimming, compression, and inspection via FFmpeg.",
    section: "toolkits",
    isToolkit: true,
    keywords: ["mp4", "mkv", "mov", "webm", "mp3", "wav", "flac", "ffmpeg", "audio", "video"],
  },
  {
    id: "file-management",
    label: "File Management",
    shortLabel: "Files",
    description: "Bulk rename, organize, duplicate detection, folder analysis, and safe cleanup.",
    section: "utilities",
    isToolkit: true,
    keywords: ["rename", "batch", "duplicate", "folder", "size", "split", "join"],
  },
  {
    id: "inspector",
    label: "File Inspector",
    shortLabel: "Inspector",
    description: "Inspect signatures, MIME types, hashes, metadata, and extension mismatches.",
    section: "utilities",
    isToolkit: true,
    keywords: ["inspect", "mime", "signature", "magic", "exif", "checksum", "privacy"],
  },
  {
    id: "ocr",
    label: "OCR & Extraction",
    shortLabel: "OCR",
    description: "Local image and scanned PDF text recognition, tables, and structured export.",
    section: "utilities",
    isToolkit: true,
    keywords: ["ocr", "tesseract", "scan", "text", "table", "extract"],
  },
  {
    id: "advanced",
    label: "Advanced Toolkit",
    shortLabel: "Advanced",
    description: "Hex viewer, binary diff, structure inspection, integrity checks, and splitting.",
    section: "utilities",
    isToolkit: true,
    keywords: ["hex", "binary", "integrity", "checksum", "structure", "split"],
  },
  {
    id: "help",
    label: "Help Centre",
    shortLabel: "Help",
    description: "Offline tutorials, contextual guides, troubleshooting, and keyboard shortcuts.",
    section: "system",
    isToolkit: false,
    keywords: ["help", "guide", "docs", "tutorial", "faq", "shortcuts", "troubleshoot", "support"],
  },
  {
    id: "settings",
    label: "Settings",
    shortLabel: "Settings",
    description: "Appearance, output defaults, optional engines, privacy model, and storage.",
    section: "system",
    isToolkit: false,
    keywords: ["theme", "dark", "light", "storage", "temp", "privacy", "dependencies", "about"],
  },
] as const;

export const ROUTE_IDS: readonly RouteId[] = ROUTES.map((route) => route.id);

export const TOOLKIT_IDS: readonly ToolkitId[] = ROUTES.filter((route) => route.isToolkit).map(
  (route) => route.id as ToolkitId
);

export function getRouteMeta(id: RouteId): RouteMeta {
  return ROUTES.find((route) => route.id === id) ?? ROUTES[0];
}
