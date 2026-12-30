import type { FileValidationResult, SelectedFile } from "@/types/file";

export function validateSelectedFile(
  file: Pick<SelectedFile, "name" | "extension" | "sizeBytes">,
  acceptedExtensions: readonly string[] = []
): FileValidationResult {
  if (!file.name.trim()) {
    return { valid: false, reason: "The selected file does not have a valid name." };
  }

  if (file.name.includes("\0")) {
    return { valid: false, reason: "The selected filename contains invalid characters." };
  }

  if (!Number.isFinite(file.sizeBytes) || file.sizeBytes < 0) {
    return { valid: false, reason: "The selected file size could not be verified." };
  }

  if (acceptedExtensions.length > 0) {
    const normalized = acceptedExtensions.map((ext) => ext.replace(/^\./, "").toLowerCase());
    if (!normalized.includes(file.extension.toLowerCase())) {
      return {
        valid: false,
        reason: `Expected one of: ${normalized.map((ext) => `.${ext}`).join(", ")}.`,
      };
    }
  }

  return { valid: true };
}

export function isValidRouteId<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}
