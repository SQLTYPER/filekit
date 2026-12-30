import { useCallback, useEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  inspectBrowserFile,
  inspectNativeFilePaths,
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
  pickFiles: () => Promise<void>;
  handleBrowserFiles: (fileList: FileList | null) => void;
  setDragOver: (value: boolean) => void;
  clearFeedback: () => void;
}

export function useFileSelection(): UseFileSelectionResult {
  const { addSelectedFiles } = useAppState();
  const [isPicking, setIsPicking] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clearFeedback = useCallback(() => {
    setStatusMessage(null);
    setErrorMessage(null);
  }, []);

  const pickFiles = useCallback(async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsPicking(true);
    try {
      const result = await openNativeFilePicker(true);
      if (result.cancelled) {
        setStatusMessage("File selection cancelled.");
        return;
      }
      const validFiles = result.files.filter((file) => validateSelectedFile(file).valid);
      if (validFiles.length > 0) {
        addSelectedFiles(validFiles);
        setStatusMessage(
          validFiles.length === 1
            ? `Added ${validFiles[0].name} for read-only inspection.`
            : `Added ${validFiles.length} files for read-only inspection.`
        );
      }
      if (result.errors.length > 0) {
        setErrorMessage(result.errors[0]);
      }
    } finally {
      setIsPicking(false);
    }
  }, [addSelectedFiles]);

  const handleBrowserFiles = useCallback(
    (fileList: FileList | null) => {
      setErrorMessage(null);
      setStatusMessage(null);
      if (!fileList || fileList.length === 0) {
        setStatusMessage("File selection cancelled.");
        return;
      }

      const snapshots = Array.from(fileList)
        .map(inspectBrowserFile)
        .filter((snapshot) => validateSelectedFile(snapshot).valid);

      if (snapshots.length === 0) {
        setErrorMessage("No valid files were selected.");
        return;
      }

      addSelectedFiles(snapshots);
      setStatusMessage(
        snapshots.length === 1
          ? `Added ${snapshots[0].name} for read-only preview.`
          : `Added ${snapshots.length} files for read-only preview.`
      );
    },
    [addSelectedFiles]
  );

  // Subscribe to native OS multi-file drops when running inside Tauri.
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
          if (payload.paths.length === 0) return;
          setErrorMessage(null);
          try {
            const result = await inspectNativeFilePaths(payload.paths, "native-drop");
            const validFiles = result.files.filter((file) => validateSelectedFile(file).valid);
            if (validFiles.length > 0) {
              addSelectedFiles(validFiles);
              setStatusMessage(
                validFiles.length === 1
                  ? `Added ${validFiles[0].name} via drag and drop.`
                  : `Added ${validFiles.length} files via drag and drop.`
              );
            }
            if (result.errors.length > 0) {
              setErrorMessage(result.errors[0]);
            }
          } catch (err) {
            setErrorMessage(
              typeof err === "string"
                ? err
                : err instanceof Error
                  ? err.message
                  : "Dropped items could not be inspected."
            );
          }
        }
      })
      .then((fn) => {
        if (!active) fn();
        else unlisten = fn;
      })
      .catch(() => {
        // Ignore gracefully if webview event binding fails.
      });

    return () => {
      active = false;
      unlisten?.();
    };
  }, [addSelectedFiles]);

  return {
    isPicking,
    isDragOver,
    statusMessage,
    errorMessage,
    pickFiles,
    handleBrowserFiles,
    setDragOver: setIsDragOver,
    clearFeedback,
  };
}
