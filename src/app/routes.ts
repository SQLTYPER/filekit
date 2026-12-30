import type { RouteId, RouteMeta, ToolkitId } from "@/types/navigation";

export const ROUTES: readonly RouteMeta[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    shortLabel: "Dashboard",
    description: "Workspace overview, file intake, and quick toolkit access.",
    section: "workspace",
    isToolkit: false,
  },
  {
    id: "recent",
    label: "Recent",
    shortLabel: "Recent",
    description: "Recently selected files and local activity history.",
    section: "workspace",
    isToolkit: false,
  },
  {
    id: "favourites",
    label: "Favourites",
    shortLabel: "Favourites",
    description: "Pinned toolkits and frequently used local workflows.",
    section: "workspace",
    isToolkit: false,
  },
  {
    id: "pdf",
    label: "PDF Toolkit",
    shortLabel: "PDF",
    description: "Merge, split, compress, rotate, extract pages, and build PDFs locally.",
    section: "toolkits",
    isToolkit: true,
  },
  {
    id: "images",
    label: "Image Toolkit",
    shortLabel: "Images",
    description: "Convert PNG, JPG, and WebP, resize, crop, compress, and strip metadata.",
    section: "toolkits",
    isToolkit: true,
  },
  {
    id: "archives",
    label: "Archive Toolkit",
    shortLabel: "Archives",
    description: "Create, extract, browse, and protect ZIP archives on your device.",
    section: "toolkits",
    isToolkit: true,
  },
  {
    id: "developer",
    label: "Developer Toolkit",
    shortLabel: "Developer",
    description: "Format JSON, encode Base64/URL, compute SHA hashes, UUIDs, and QR codes.",
    section: "toolkits",
    isToolkit: true,
  },
  {
    id: "documents",
    label: "Document Toolkit",
    shortLabel: "Documents",
    description: "Extract text, count words, compare diffs, replace text, and work with Markdown.",
    section: "toolkits",
    isToolkit: true,
  },
  {
    id: "inspector",
    label: "File Inspector",
    shortLabel: "Inspector",
    description: "Inspect file types, sizes, metadata, checksums, and duplicate files.",
    section: "toolkits",
    isToolkit: true,
  },
  {
    id: "settings",
    label: "Settings",
    shortLabel: "Settings",
    description: "Appearance, defaults, privacy model, temporary storage, and app details.",
    section: "system",
    isToolkit: false,
  },
] as const;

export const ROUTE_IDS: readonly RouteId[] = ROUTES.map((route) => route.id);

export const TOOLKIT_IDS: readonly ToolkitId[] = ROUTES.filter((route) => route.isToolkit).map(
  (route) => route.id as ToolkitId
);

export function getRouteMeta(id: RouteId): RouteMeta {
  return ROUTES.find((route) => route.id === id) ?? ROUTES[0];
}
