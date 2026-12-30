import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isNativeRuntime } from "@/services/native";
import { useSettings } from "@/stores/settingsStore";
import type { ThemePreference } from "@/types/settings";

function getSystemScheme(): "dark" | "light" {
  if (typeof window === "undefined" || !window.matchMedia) {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyColorSchemeMeta(theme: ThemePreference): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) return;
  meta.content = theme === "system" ? "light dark" : theme;
}

export function useTheme() {
  const { settings, updateSettings } = useSettings();
  const [systemScheme, setSystemScheme] = useState<"dark" | "light">(getSystemScheme);

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemScheme(event.matches ? "dark" : "light");
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    applyColorSchemeMeta(settings.theme);

    if (isNativeRuntime()) {
      const nativeTheme = settings.theme === "system" ? null : settings.theme;
      void getCurrentWindow()
        .setTheme(nativeTheme)
        .catch(() => {
          // Ignore if OS window manager rejects theme hints.
        });
    }
  }, [settings.theme]);

  const resolvedTheme: "dark" | "light" =
    settings.theme === "system" ? systemScheme : settings.theme;

  const setTheme = (theme: ThemePreference) => {
    void updateSettings({ theme });
  };

  return {
    theme: settings.theme,
    resolvedTheme,
    systemScheme,
    setTheme,
  };
}
