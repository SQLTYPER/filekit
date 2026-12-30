import { useCallback, useEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  inspectBrowserFile,
  inspectNativeFilePath,
  openNativeFilePicker,
} from "@/services/fileService";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";
import { validateSelectedFile } from "@/utils/validation";

interface UseFileSelectionResult {
  isPicking: boolean;
  isDragOver: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  pickFile: () => Promise<void>;
  handleBrowserFiles: (fileList: FileList | null) => void;
  setDragOver: (value: boolean) => void;
  clearFeedback: () => void;
}

export function useFileSelection(): UseFileSelectionResult {
  const { addSelectedFile } = useAppState();
  const [isPicking, setIsPicking] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clearFeedback = useCallback(() => {
    setStatusMessage(null);
    setErrorMessage(null);
  }, []);

  const pickFile = useCallback(async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsPicking(true);
    try {
      const result = await openNativeFilePicker();
      if (result.cancelled) {
        setStatusMessage("File selection cancelled.");
        return;
      }
      if (result.error) {
        setErrorMessage(result.error);
        return;
      }
      if (result.file) {
        const validation = validateSelectedFile(result.file);
        if (!validation.valid) {
          setErrorMessage(validation.reason ?? "The selected file could not be validated.");
          return;
        }
        addSelectedFile(result.file);
        setStatusMessage(`Added ${result.file.name} for read-only preview.`);
      }
    } finally {
      setIsPicking(false);
    }
  }, [addSelectedFile]);

  const handleBrowserFiles = useCallback(
    (fileList: FileList | null) => {
      setErrorMessage(null);
      setStatusMessage(null);
      if (!fileList || fileList.length === 0) {
        setStatusMessage("File selection cancelled.");
        return;
      }

      const file = fileList[0];
      const snapshot = inspectBrowserFile(file);
      const validation = validateSelectedFile(snapshot);
      if (!validation.valid) {
        setErrorMessage(validation.reason ?? "The selected file could not be validated.");
        return;
      }
      addSelectedFile(snapshot);
      setStatusMessage(`Added ${snapshot.name} for read-only preview.`);
    },
    [addSelectedFile]
  );

  // Subscribe to native OS file drops when running inside Tauri.
  useEffect(() => {
    if (!isNativeRuntime()) return;

    let unlisten: (() => void) | undefined;
    let active = true;

    getCurrentWebview()
      .onDragDropEvent(async (event) => {
        if (!active) return;
        const payload = event.payload;
        if (payload.type === "over" || payload.type === "enter") {
          setIsDragOver(true);
        } else if (payload.type === "leave") {
          setIsDragOver(false);
        } else if (payload.type === "drop") {
          setIsDragOver(false);
          const firstPath = payload.paths[0];
          if (!firstPath) return;
          setErrorMessage(null);
          try {
            const file = await inspectNativeFilePath(firstPath, "native-drop");
            const validation = validateSelectedFile(file);
            if (!validation.valid) {
              setErrorMessage(validation.reason ?? "Dropped file could not be validated.");
              return;
            }
            addSelectedFile(file);
            setStatusMessage(`Added ${file.name} via drag and drop.`);
          } catch (err) {
            setErrorMessage(
              typeof err === "string"
                ? err
                : err instanceof Error
                  ? err.message
                  : "Dropped item could not be inspected. Choose a regular file."
            );
          }
        }
      })
      .then((fn) => {
        if (!active) {
          fn();
        } else {
          unlisten = fn;
        }
      })
      .catch(() => {
        // Ignore gracefully if webview event binding fails.
      });

    return () => {
      active = false;
      unlisten?.();
    };
  }, [addSelectedFile]);

  return {
    isPicking,
    isDragOver,
    statusMessage,
    errorMessage,
    pickFile,
    handleBrowserFiles,
    setDragOver: setIsDragOver,
    clearFeedback,
  };
}
