export type RouteId =
  | "dashboard"
  | "recent"
  | "favourites"
  | "pdf"
  | "images"
  | "archives"
  | "documents"
  | "developer"
  | "media"
  | "file-management"
  | "inspector"
  | "ocr"
  | "advanced"
  | "help"
  | "settings";

export type ToolkitId =
  | "pdf"
  | "images"
  | "archives"
  | "documents"
  | "developer"
  | "media"
  | "file-management"
  | "inspector"
  | "ocr"
  | "advanced";

export type NavSection = "workspace" | "toolkits" | "utilities" | "system";

export interface RouteMeta {
  id: RouteId;
  label: string;
  shortLabel: string;
  description: string;
  section: NavSection;
  isToolkit: boolean;
  keywords: string[];
}
