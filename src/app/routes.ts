import { getModuleIdentity } from "@/data/moduleIdentity";
import type { RouteId, RouteMeta, ToolkitId } from "@/types/navigation";

function toolkitRouteMeta(
  id: ToolkitId,
  section: "toolkits" | "utilities",
  keywords: string[]
): RouteMeta {
  const identity = getModuleIdentity(id);
  return {
    id,
    label: identity?.name ?? id,
    shortLabel: identity?.shortName ?? id,
    description: identity?.description ?? "",
    section,
    isToolkit: true,
    keywords,
  };
}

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
  toolkitRouteMeta("pdf", "toolkits", ["pdf", "merge", "split", "compress", "watermark", "sign", "pages"]),
  toolkitRouteMeta("images", "toolkits", ["png", "jpg", "webp", "avif", "tiff", "resize", "crop", "exif"]),
  toolkitRouteMeta("archives", "toolkits", ["zip", "7z", "tar", "gz", "compress", "extract", "password"]),
  toolkitRouteMeta("documents", "toolkits", ["docx", "txt", "rtf", "html", "markdown", "odt", "word count", "diff"]),
  toolkitRouteMeta("developer", "toolkits", ["json", "xml", "csv", "base64", "hash", "sha256", "uuid", "regex", "jwt"]),
  toolkitRouteMeta("media", "toolkits", ["mp4", "mkv", "mov", "webm", "mp3", "wav", "flac", "ffmpeg", "audio", "video"]),
  toolkitRouteMeta("file-management", "utilities", ["rename", "batch", "duplicate", "folder", "size", "split", "join"]),
  toolkitRouteMeta("inspector", "utilities", ["inspect", "mime", "signature", "magic", "exif", "checksum", "privacy"]),
  toolkitRouteMeta("ocr", "utilities", ["ocr", "tesseract", "scan", "text", "table", "extract"]),
  toolkitRouteMeta("advanced", "utilities", ["hex", "binary", "integrity", "checksum", "structure", "split"]),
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
