const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes === 0) return "0 B";

  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    BYTE_UNITS.length - 1
  );
  const value = bytes / Math.pow(1024, exponent);
  const formatted = exponent === 0 ? value.toFixed(0) : value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2);
  return `${formatted} ${BYTE_UNITS[exponent]}`;
}

export function extractExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return "";
  }
  return trimmed.slice(lastDot + 1).toLowerCase();
}

export function formatExtensionLabel(extension: string): string {
  return extension ? `.${extension.toUpperCase()}` : "NO EXT";
}

export function formatRelativeTime(unixMs: number | null): string {
  if (!unixMs) return "Never";
  const diffMs = Date.now() - unixMs;
  if (diffMs < 0) return "Just now";
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 45) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(unixMs).toLocaleDateString();
}

export function formatDateTime(unixMs: number | null): string {
  if (!unixMs) return "Unavailable";
  return new Date(unixMs).toLocaleString();
}

export function shortenPath(fullPath: string, maxLength = 46): string {
  if (fullPath.length <= maxLength) return fullPath;
  const separator = fullPath.includes("\\") ? "\\" : "/";
  const parts = fullPath.split(separator).filter(Boolean);
  if (parts.length <= 2) return fullPath;
  const first = parts[0];
  const last = parts[parts.length - 1];
  const candidate = `${first}${separator}…${separator}${last}`;
  return candidate.length <= maxLength ? candidate : `…${separator}${last}`;
}
