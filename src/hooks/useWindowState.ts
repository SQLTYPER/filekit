import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isNativeRuntime } from "@/services/native";

export function useWindowState() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!isNativeRuntime()) return;

    const appWindow = getCurrentWindow();
    let active = true;
    let unlistenResize: (() => void) | undefined;

    const syncMaximized = async () => {
      try {
        const maximized = await appWindow.isMaximized();
        if (active) setIsMaximized(maximized);
      } catch {
        // Ignore gracefully.
      }
    };

    void syncMaximized();
    appWindow
      .onResized(() => {
        void syncMaximized();
      })
      .then((fn) => {
        if (!active) fn();
        else unlistenResize = fn;
      })
      .catch(() => {
        // Ignore gracefully.
      });

    return () => {
      active = false;
      unlistenResize?.();
    };
  }, []);

  return { isMaximized };
}
