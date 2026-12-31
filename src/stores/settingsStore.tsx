import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { loadSettings, saveSettings } from "@/services/settingsService";
import { DEFAULT_SETTINGS, type AppSettings } from "@/types/settings";

interface SettingsContextValue {
  settings: AppSettings;
  isLoaded: boolean;
  isSaving: boolean;
  error: string | null;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestRef = useRef<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let active = true;
    loadSettings()
      .then((loaded) => {
        if (!active) return;
        latestRef.current = loaded;
        setSettings(loaded);
        setIsLoaded(true);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load saved preferences.");
        setIsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.accent = settings.accentChoice;
    document.documentElement.dataset.density = settings.density;
  }, [settings.accentChoice, settings.density]);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const next: AppSettings = { ...latestRef.current, ...patch };
    latestRef.current = next;
    setSettings(next);
    setError(null);
    setIsSaving(true);
    try {
      await saveSettings(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to persist preferences locally.");
    } finally {
      setIsSaving(false);
    }
  }, []);

  const resetSettings = useCallback(async () => {
    latestRef.current = DEFAULT_SETTINGS;
    setSettings(DEFAULT_SETTINGS);
    setError(null);
    setIsSaving(true);
    try {
      await saveSettings(DEFAULT_SETTINGS);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset preferences.");
    } finally {
      setIsSaving(false);
    }
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({ settings, isLoaded, isSaving, error, updateSettings, resetSettings }),
    [settings, isLoaded, isSaving, error, updateSettings, resetSettings]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used inside SettingsProvider.");
  }
  return ctx;
}
