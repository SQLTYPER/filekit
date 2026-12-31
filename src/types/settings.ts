import type { ToolkitId } from "@/types/navigation";

export type ThemePreference = "dark" | "light" | "system";
export type UiMode = "beginner" | "advanced" | "power";
export type AccentChoice =
  | "blue"
  | "violet"
  | "emerald"
  | "coral"
  | "amber"
  | "pink"
  | "cyan";
export type DensityPreference = "comfortable" | "compact";

export type DashboardSectionId =
  | "toolkits"
  | "quick-actions"
  | "task-search"
  | "file-import"
  | "recent-files"
  | "recent-actions"
  | "queue-summary"
  | "recent-tools"
  | "recent-activity";

export const DASHBOARD_SECTIONS: readonly { id: DashboardSectionId; label: string }[] = [
  { id: "toolkits", label: "Toolkits" },
  { id: "quick-actions", label: "Quick Actions" },
  { id: "task-search", label: "Task Search" },
  { id: "file-import", label: "File Import" },
  { id: "recent-files", label: "Recent Files" },
  { id: "recent-actions", label: "Recent Actions" },
  { id: "queue-summary", label: "Processing Queue" },
  { id: "recent-tools", label: "Recently Used Tools" },
  { id: "recent-activity", label: "Recent Activity" },
];

export const ACCENT_CHOICES: readonly {
  id: AccentChoice;
  label: string;
  swatch: string;
}[] = [
  { id: "blue", label: "Electric Blue", swatch: "#548BFF" },
  { id: "violet", label: "Soft Violet", swatch: "#A78BFA" },
  { id: "emerald", label: "Emerald", swatch: "#5BDBA4" },
  { id: "coral", label: "Coral Red", swatch: "#FF777F" },
  { id: "amber", label: "Amber", swatch: "#F5B94F" },
  { id: "pink", label: "Rose Pink", swatch: "#F18BC9" },
  { id: "cyan", label: "Cyan", swatch: "#55D6DC" },
];

export interface AppSettings {
  theme: ThemePreference;
  uiMode: UiMode;
  accentChoice: AccentChoice;
  density: DensityPreference;
  onboardingComplete: boolean;
  dismissedTips: string[];
  dashboardHiddenSections: DashboardSectionId[];
  dashboardModuleOrder: ToolkitId[];
  favouriteActions: string[];
  defaultOutputDirectory: string | null;
  confirmBeforeOverwrite: boolean;
  autoCleanTempOnExit: boolean;
  rememberLastRoute: boolean;
  launchMinimized: boolean;
  lastRouteId: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  uiMode: "beginner",
  accentChoice: "blue",
  density: "comfortable",
  onboardingComplete: false,
  dismissedTips: [],
  dashboardHiddenSections: [],
  dashboardModuleOrder: [],
  favouriteActions: [],
  defaultOutputDirectory: null,
  confirmBeforeOverwrite: true,
  autoCleanTempOnExit: true,
  rememberLastRoute: true,
  launchMinimized: false,
  lastRouteId: "dashboard",
};
