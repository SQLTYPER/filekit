export type ErrorCategory =
  | "not-found"
  | "permission"
  | "locked"
  | "corrupt-or-format"
  | "unsupported"
  | "disk-space"
  | "conflict"
  | "cancelled"
  | "timeout"
  | "resource-limit"
  | "missing-engine"
  | "invalid-settings"
  | "unexpected";

export interface FriendlyError {
  category: ErrorCategory;
  title: string;
  explanation: string;
  steps: string[];
  rawDetail: string;
}

/**
 * Centralized error translator converting raw Rust/OS messages into calm,
 * actionable, plain-English explanations without inventing unknown causes.
 */
export function translateError(raw: unknown): FriendlyError {
  const text =
    typeof raw === "string"
      ? raw.trim()
      : raw instanceof Error
        ? raw.message.trim()
        : String(raw ?? "").trim();
  const low = text.toLowerCase();

  if (low.includes("cancel") || low.includes("interrupt")) {
    return {
      category: "cancelled",
      title: "Operation cancelled",
      explanation: "Processing stopped before finishing. Your original file was kept unchanged.",
      steps: ["Run the operation again whenever you are ready."],
      rawDetail: text,
    };
  }

  if (
    low.includes("enoent") ||
    low.includes("not found") ||
    low.includes("does not exist") ||
    low.includes("cannot find the file")
  ) {
    return {
      category: "not-found",
      title: "We couldn't find this file",
      explanation: "It may have been moved, renamed, or deleted since it was selected.",
      steps: [
        "Select the file again.",
        "Check that the folder or drive is still connected.",
        "Try another copy if available.",
      ],
      rawDetail: text,
    };
  }

  if (
    low.includes("being used by another process") ||
    low.includes("sharing violation") ||
    low.includes("file is locked") ||
    low.includes("os error 32")
  ) {
    return {
      category: "locked",
      title: "This file is currently in use",
      explanation: "Another program appears to have the file open right now.",
      steps: [
        "Close the app that is viewing or editing the file.",
        "Wait a moment and try again.",
      ],
      rawDetail: text,
    };
  }

  if (
    low.includes("permission denied") ||
    low.includes("access is denied") ||
    low.includes("protected") ||
    low.includes("read-only") ||
    low.includes("os error 5")
  ) {
    return {
      category: "permission",
      title: "FileKit cannot access this location",
      explanation: "The folder may be protected by Windows or restricted for your account.",
      steps: [
        "Choose a regular folder like Documents or Downloads.",
        "Check that the folder isn't marked read-only.",
      ],
      rawDetail: text,
    };
  }

  if (
    low.includes("no space left") ||
    low.includes("disk full") ||
    low.includes("not enough space") ||
    low.includes("os error 112")
  ) {
    return {
      category: "disk-space",
      title: "Not enough free disk space",
      explanation: "There isn't enough room on the selected drive to save the output safely.",
      steps: [
        "Choose a destination on a drive with more free space.",
        "Clean FileKit temporary files in Settings → Storage.",
      ],
      rawDetail: text,
    };
  }

  if (low.includes("already exists") || low.includes("collision") || low.includes("conflict")) {
    return {
      category: "conflict",
      title: "A file with this name already exists",
      explanation: "FileKit stopped to avoid overwriting your existing file.",
      steps: [
        "Switch collision mode to Auto-rename (safe).",
        "Pick a different output filename or folder.",
      ],
      rawDetail: text,
    };
  }

  if (
    low.includes("ffmpeg") && (low.includes("not configured") || low.includes("not detected") || low.includes("not found"))
    || low.includes("tesseract") && (low.includes("not installed") || low.includes("not configured") || low.includes("not found"))
    || low.includes("ffprobe") && (low.includes("not configured") || low.includes("not detected"))
  ) {
    return {
      category: "missing-engine",
      title: "Optional local engine not found",
      explanation: "This specific operation relies on an optional tool installed on your computer.",
      steps: [
        "Install the tool locally, or point FileKit to its executable in Settings.",
        "Core FileKit toolkits continue to work without it.",
      ],
      rawDetail: text,
    };
  }

  if (
    low.includes("signature") ||
    low.includes("malformed") ||
    low.includes("corrupt") ||
    low.includes("invalid zip") ||
    low.includes("invalid docx") ||
    low.includes("invalid pdf") ||
    low.includes("invalid base64") ||
    low.includes("invalid json")
  ) {
    return {
      category: "corrupt-or-format",
      title: "This file doesn't look valid for this tool",
      explanation: "It may be damaged, incomplete, or saved with an incorrect extension.",
      steps: [
        "Check whether the file opens normally in another app.",
        "Inspect it with File Inspector to verify its real format.",
        "Try another copy of the file.",
      ],
      rawDetail: text,
    };
  }

  if (low.includes("not supported") || low.includes("unsupported")) {
    return {
      category: "unsupported",
      title: "This format or operation isn't supported",
      explanation: "FileKit doesn't currently have a local converter for this combination.",
      steps: ["Check the supported format list for this tool.", "Try an alternative output format."],
      rawDetail: text,
    };
  }

  if (low.includes("limit") || low.includes("exceeds") || low.includes("bomb") || low.includes("memory")) {
    return {
      category: "resource-limit",
      title: "File exceeded a safety limit",
      explanation: "FileKit paused to protect your computer from excessive memory or disk use.",
      steps: [
        "Review the safety limit settings if you trust the file.",
        "Try processing a smaller file or fewer pages at once.",
      ],
      rawDetail: text,
    };
  }

  if (low.includes("timeout") || low.includes("timed out")) {
    return {
      category: "timeout",
      title: "The operation took too long",
      explanation: "Processing stopped before finishing within the allowed time.",
      steps: ["Try again with a smaller file or lighter quality preset."],
      rawDetail: text,
    };
  }

  if (low.includes("enter ") || low.includes("select at least") || low.includes("empty")) {
    return {
      category: "invalid-settings",
      title: "Check your inputs",
      explanation: text || "One or more required options need to be filled in before running.",
      steps: ["Select the required file(s) and check the options above."],
      rawDetail: text,
    };
  }

  return {
    category: "unexpected",
    title: "Something went wrong",
    explanation: "The operation couldn't be completed. Your original file was not modified.",
    steps: [
      "Check Technical details below for more information.",
      "Try running the operation again or choose a different output folder.",
    ],
    rawDetail: text || "Unknown error",
  };
}
