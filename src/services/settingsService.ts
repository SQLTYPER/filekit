import { load, type Store } from "@tauri-apps/plugin-store";
import { DEFAULT_SETTINGS, type AppSettings, type ThemePreference } from "@/types/settings";
import { isNativeRuntime } from "./native";

const STORE_FILENAME = "filekit-settings.json";
const STORE_KEY = "preferences";
const LOCAL_STORAGE_KEY = "filekit.settings";
const THEME_META_KEY = "filekit.theme";

let storePromise: Promise<Store> | null = null;

function getTauriStore(): Promise<Store> {
  if (!storePromise) {
    storePromise = load(STORE_FILENAME, {
      autoSave: true,
      defaults: { [STORE_KEY]: DEFAULT_SETTINGS },
    });
  }
  return storePromise;
}

function normalizeTheme(value: unknown): ThemePreference {
  return value === "light" || value === "dark" || value === "system"
    ? value
    : DEFAULT_SETTINGS.theme;
}

function sanitizeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  return {
    theme: normalizeTheme(raw?.theme),
    uiMode: raw?.uiMode === "advanced" ? "advanced" : "beginner",
    onboardingComplete:
      typeof raw?.onboardingComplete === "boolean"
        ? raw.onboardingComplete
        : DEFAULT_SETTINGS.onboardingComplete,
    dismissedTips: Array.isArray(raw?.dismissedTips)
      ? raw.dismissedTips.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      : [],
    defaultOutputDirectory:
      typeof raw?.defaultOutputDirectory === "string" && raw.defaultOutputDirectory.trim()
        ? raw.defaultOutputDirectory
        : null,
    confirmBeforeOverwrite:
      typeof raw?.confirmBeforeOverwrite === "boolean"
        ? raw.confirmBeforeOverwrite
        : DEFAULT_SETTINGS.confirmBeforeOverwrite,
    autoCleanTempOnExit:
      typeof raw?.autoCleanTempOnExit === "boolean"
        ? raw.autoCleanTempOnExit
        : DEFAULT_SETTINGS.autoCleanTempOnExit,
    rememberLastRoute:
      typeof raw?.rememberLastRoute === "boolean"
        ? raw.rememberLastRoute
        : DEFAULT_SETTINGS.rememberLastRoute,
    launchMinimized:
      typeof raw?.launchMinimized === "boolean"
        ? raw.launchMinimized
        : DEFAULT_SETTINGS.launchMinimized,
    lastRouteId:
      typeof raw?.lastRouteId === "string" && raw.lastRouteId.trim()
        ? raw.lastRouteId
        : DEFAULT_SETTINGS.lastRouteId,
  };
}

/**
 * Mirrors the theme preference into localStorage so the inline <head> script
 * prevents a white/dark flash before React mounts.
 */
export function syncThemeBootCache(theme: ThemePreference): void {
  try {
    if (theme === "system") {
      localStorage.removeItem(THEME_META_KEY);
    } else {
      localStorage.setItem(THEME_META_KEY, theme);
    }
  } catch {
    // Ignore storage access restrictions gracefully.
  }
}

export async function loadSettings(): Promise<AppSettings> {
  if (isNativeRuntime()) {
    try {
      const store = await getTauriStore();
      const stored = await store.get<Partial<AppSettings>>(STORE_KEY);
      const settings = sanitizeSettings(stored);
      syncThemeBootCache(settings.theme);
      return settings;
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return sanitizeSettings(parsed);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const sanitized = sanitizeSettings(settings);
  syncThemeBootCache(sanitized.theme);

  if (isNativeRuntime()) {
    const store = await getTauriStore();
    await store.set(STORE_KEY, sanitized);
    await store.save();
    return;
  }

  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore quota/security exceptions in restricted browser previews.
  }
}
