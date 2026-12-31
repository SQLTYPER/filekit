export type ThemePreference = "dark" | "light" | "system";
export type UiMode = "beginner" | "advanced";

export interface AppSettings {
  theme: ThemePreference;
  uiMode: UiMode;
  onboardingComplete: boolean;
  dismissedTips: string[];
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
  onboardingComplete: false,
  dismissedTips: [],
  defaultOutputDirectory: null,
  confirmBeforeOverwrite: true,
  autoCleanTempOnExit: true,
  rememberLastRoute: true,
  launchMinimized: false,
  lastRouteId: "dashboard",
};
