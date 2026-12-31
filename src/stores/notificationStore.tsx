import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING_PANEL } from "@/utils/motion";

export type NotificationTone = "info" | "success" | "warning" | "error";

export interface AppNotification {
  id: string;
  tone: NotificationTone;
  title: string;
  detail?: string;
  dedupeKey?: string;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  notify: (input: Omit<AppNotification, "id"> & { durationMs?: number }) => void;
  dismiss: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const notify = useCallback(
    (input: Omit<AppNotification, "id"> & { durationMs?: number }) => {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setNotifications((prev) => {
        if (input.dedupeKey && prev.some((n) => n.dedupeKey === input.dedupeKey)) {
          return prev;
        }
        return [
          {
            id,
            tone: input.tone,
            title: input.title,
            detail: input.detail,
            dedupeKey: input.dedupeKey,
          },
          ...prev,
        ].slice(0, 5);
      });

      const ms = input.durationMs ?? (input.tone === "error" ? 7000 : 4200);
      if (ms > 0) {
        const timer = window.setTimeout(() => dismiss(id), ms);
        timersRef.current.set(id, timer);
      }
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({ notifications, notify, dismiss }),
    [notifications, notify, dismiss]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-10 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        <AnimatePresence>
          {notifications.map((n) => {
            const Icon =
              n.tone === "success"
                ? CheckCircle2
                : n.tone === "error"
                  ? XCircle
                  : n.tone === "warning"
                    ? AlertTriangle
                    : Info;
            const colorClass =
              n.tone === "success"
                ? "border-success/40 text-success [box-shadow:inset_0_1px_0_var(--glass-specular),0_12px_32px_rgba(4,9,22,0.42),0_0_0_1px_var(--success-soft)]"
                : n.tone === "error"
                  ? "border-danger/40 text-danger [box-shadow:inset_0_1px_0_var(--glass-specular),0_12px_32px_rgba(4,9,22,0.42),0_0_0_1px_var(--danger-soft)]"
                  : n.tone === "warning"
                    ? "border-warning/40 text-warning [box-shadow:inset_0_1px_0_var(--glass-specular),0_12px_32px_rgba(4,9,22,0.42),0_0_0_1px_var(--warning-soft)]"
                    : "border-info/40 text-info [box-shadow:inset_0_1px_0_var(--glass-specular),0_12px_32px_rgba(4,9,22,0.42),0_0_0_1px_var(--info-soft)]";
            return (
              <motion.div
                key={n.id}
                role="status"
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={SPRING_PANEL}
                className={`fk-glass-elevated pointer-events-auto flex items-start gap-2.5 rounded-2xl border p-3 ${colorClass}`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-text-primary">{n.title}</p>
                  {n.detail && (
                    <p className="mt-0.5 truncate text-[11px] text-text-secondary">{n.detail}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(n.id)}
                  aria-label="Dismiss notification"
                  className="rounded p-0.5 text-text-muted hover:text-text-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    return {
      notifications: [],
      notify: () => {},
      dismiss: () => {},
    };
  }
  return ctx;
}
