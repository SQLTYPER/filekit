export type ThemePreference = "dark" | "light" | "system";

export interface AppSettings {
  theme: ThemePreference;
  defaultOutputDirectory: string | null;
  confirmBeforeOverwrite: boolean;
  autoCleanTempOnExit: boolean;
  rememberLastRoute: boolean;
  launchMinimized: boolean;
  lastRouteId: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  defaultOutputDirectory: null,
  confirmBeforeOverwrite: true,
  autoCleanTempOnExit: true,
  rememberLastRoute: true,
  launchMinimized: false,
  lastRouteId: "dashboard",
};
