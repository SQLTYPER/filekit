import { useEffect, useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { inspectNativeFilePaths } from "@/services/fileService";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";
import { useNotifications } from "@/stores/notificationStore";
import { SPRING_PANEL } from "@/utils/motion";
import { validateSelectedFile } from "@/utils/validation";

/**
 * Window-wide drag-and-drop overlay so users can drop files from Windows Explorer
 * onto any screen inside FileKit without switching back to the Dashboard first.
 */
export function GlobalDropOverlay() {
  const { addSelectedFiles, activeRoute, navigate } = useAppState();
  const { notify } = useNotifications();
  const [dragging, setDragging] = useState(false);
  const lastDropRef = useRef<string>("");
  const lastDropAtRef = useRef<number>(0);

  useEffect(() => {
    if (!isNativeRuntime()) return;
    let active = true;
    let unlisten: (() => void) | undefined;

    getCurrentWebview()
      .onDragDropEvent(async (event) => {
        if (!active) return;
        const p = event.payload;
        if (p.type === "enter" || p.type === "over") {
          setDragging(true);
        } else if (p.type === "leave") {
          setDragging(false);
        } else if (p.type === "drop") {
          setDragging(false);
          if (p.paths.length === 0) return;

          // Guard against duplicate drop events fired within 300ms (Dashboard + global).
          const sig = p.paths.join("|");
          const now = Date.now();
          if (sig === lastDropRef.current && now - lastDropAtRef.current < 300) {
            return;
          }
          lastDropRef.current = sig;
          lastDropAtRef.current = now;

          // Dashboard already owns its inline drop-zone feedback.
          if (activeRoute === "dashboard") return;

          try {
            const result = await inspectNativeFilePaths(p.paths, "native-drop");
            const valid = result.files.filter((f) => validateSelectedFile(f).valid);
            if (valid.length > 0) {
              addSelectedFiles(valid);
              const firstRec = valid[0].detection?.recommendedToolkits[0];
              notify({
                tone: "success",
                title:
                  valid.length === 1
                    ? `Imported ${valid[0].name}`
                    : `Imported ${valid.length} files`,
                detail: valid[0].detection
                  ? `Detected: ${valid[0].detection.detectedKind}`
                  : "Added to your workspace session.",
                dedupeKey: `drop-${now}`,
              });
              if (firstRec && activeRoute !== firstRec && valid.length === 1) {
                navigate("dashboard");
              }
            }
            if (result.errors.length > 0) {
              notify({
                tone: "warning",
                title: "Some dropped items could not be imported",
                detail: result.errors[0],
              });
            }
          } catch (err) {
            notify({
              tone: "error",
              title: "Drop import failed",
              detail: err instanceof Error ? err.message : String(err),
            });
          }
        }
      })
      .then((fn) => {
        if (!active) fn();
        else unlisten = fn;
      })
      .catch(() => {});

    return () => {
      active = false;
      unlisten?.();
    };
  }, [activeRoute, addSelectedFiles, navigate, notify]);

  return (
    <AnimatePresence>
      {dragging && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-black/35 p-8 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={SPRING_PANEL}
            className="fk-glass-elevated flex max-w-sm flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-accent/70 px-10 py-8 text-center"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <UploadCloud className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="text-base font-semibold text-text-primary">Drop files to inspect</p>
            <p className="text-xs text-text-secondary">
              FileKit recognizes file types locally and suggests safe actions — nothing runs automatically.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
