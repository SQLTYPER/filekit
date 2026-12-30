export type RouteId =
  | "dashboard"
  | "recent"
  | "favourites"
  | "pdf"
  | "images"
  | "archives"
  | "developer"
  | "documents"
  | "inspector"
  | "settings";

export type ToolkitId =
  | "pdf"
  | "images"
  | "archives"
  | "developer"
  | "documents"
  | "inspector";

export type NavSection = "workspace" | "toolkits" | "system";

export interface RouteMeta {
  id: RouteId;
  label: string;
  shortLabel: string;
  description: string;
  section: NavSection;
  isToolkit: boolean;
}
