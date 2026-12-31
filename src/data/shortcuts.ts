export type ShortcutScope = "Global" | "Command Palette" | "Working Edits" | "Overlays";

export interface ShortcutDefinition {
  id: string;
  keys: string[];
  label: string;
  description: string;
  scope: ShortcutScope;
  contextNote?: string;
}

/**
 * Single source of truth for genuinely registered keyboard shortcuts in FileKit.
 * Displayed in Help Centre, Settings, and Command Palette to prevent drift.
 */
export const SHORTCUTS: readonly ShortcutDefinition[] = [
  {
    id: "command-palette",
    keys: ["Ctrl", "K"],
    label: "Open command palette",
    description: "Jump to any toolkit, task, recent file, or quick action.",
    scope: "Global",
    contextNote: "Works anywhere in the app.",
  },
  {
    id: "import-files",
    keys: ["Ctrl", "O"],
    label: "Import files",
    description: "Open the native file picker to bring files into your workspace.",
    scope: "Global",
    contextNote: "Disabled while typing inside text inputs.",
  },
  {
    id: "open-help",
    keys: ["F1"],
    label: "Open Help Centre",
    description: "Browse offline tutorials, troubleshooting, and shortcuts.",
    scope: "Global",
    contextNote: "Works anywhere in the app.",
  },
  {
    id: "open-settings",
    keys: ["Ctrl", ","],
    label: "Open Settings",
    description: "Configure appearance, interface mode, output folder, and privacy.",
    scope: "Global",
    contextNote: "Disabled while typing inside text inputs.",
  },
  {
    id: "undo",
    keys: ["Ctrl", "Z"],
    label: "Undo working edit",
    description: "Step back through reversible changes before exporting.",
    scope: "Working Edits",
    contextNote: "Active when a tool exposes reversible history; ignores text inputs.",
  },
  {
    id: "redo",
    keys: ["Ctrl", "Shift", "Z"],
    label: "Redo working edit",
    description: "Reapply a change you just undid before exporting.",
    scope: "Working Edits",
    contextNote: "Active when a tool exposes reversible history; ignores text inputs.",
  },
  {
    id: "palette-navigate",
    keys: ["↑", "↓"],
    label: "Move selection",
    description: "Highlight the previous or next command inside the Command Palette.",
    scope: "Command Palette",
  },
  {
    id: "palette-run",
    keys: ["Enter"],
    label: "Run highlighted action",
    description: "Open or execute the currently selected Command Palette item.",
    scope: "Command Palette",
  },
  {
    id: "dismiss-overlay",
    keys: ["Esc"],
    label: "Close dialog or overlay",
    description: "Dismiss the Command Palette, Queue drawer, Help tooltip, dialog, or tour.",
    scope: "Overlays",
    contextNote: "Always closes the topmost active overlay first.",
  },
];

/**
 * Returns true when focus is inside a text-entry control where global shortcuts
 * should not hijack normal typing or editing.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return false;
}

export function formatShortcutKeys(keys: readonly string[]): string {
  return keys.join(" + ");
}
