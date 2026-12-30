import type { ToolkitId } from "@/types/navigation";

export interface ActionCatalogEntry {
  id: string;
  label: string;
  description: string;
  toolkitId: ToolkitId;
  toolkitLabel: string;
  formats: string;
  synonyms: string[];
  popular?: boolean;
}

/**
 * 100% local, zero-network catalog of genuinely implemented FileKit operations
 * for natural-language task search (Dashboard + Command Palette).
 */
export const ACTION_CATALOG: readonly ActionCatalogEntry[] = [
  {
    id: "pdf-merge",
    label: "Merge two or more PDFs",
    description: "Combine multiple PDF documents into a single file in your chosen order.",
    toolkitId: "pdf",
    toolkitLabel: "PDF Toolkit",
    formats: "PDF",
    synonyms: ["combine pdf", "join pdf", "merge pdfs", "concat pdf", "append pdf"],
    popular: true,
  },
  {
    id: "pdf-compress",
    label: "Compress a PDF",
    description: "Optimize internal PDF streams to reduce file size safely.",
    toolkitId: "pdf",
    toolkitLabel: "PDF Toolkit",
    formats: "PDF",
    synonyms: ["shrink pdf", "smaller pdf", "reduce pdf size", "optimize pdf"],
    popular: true,
  },
  {
    id: "pdf-split",
    label: "Split or extract PDF pages",
    description: "Pull selected page ranges or split a PDF into individual files.",
    toolkitId: "pdf",
    toolkitLabel: "PDF Toolkit",
    formats: "PDF",
    synonyms: ["cut pdf", "extract pages", "separate pdf", "remove pages", "rotate pdf"],
  },
  {
    id: "pdf-protect",
    label: "Password-protect or unlock a PDF",
    description: "Encrypt a PDF with AES-256 or unlock one using its password.",
    toolkitId: "pdf",
    toolkitLabel: "PDF Toolkit",
    formats: "PDF",
    synonyms: ["lock pdf", "encrypt pdf", "decrypt pdf", "remove password pdf"],
  },
  {
    id: "img-convert",
    label: "Convert an image format",
    description: "Convert PNG, JPG, WebP, BMP, TIFF, GIF, or ICO in batches.",
    toolkitId: "images",
    toolkitLabel: "Image Toolkit",
    formats: "PNG, JPG, WebP, BMP, TIFF, GIF, ICO",
    synonyms: ["png to jpg", "jpg to png", "image to webp", "convert photo", "webp", "ico"],
    popular: true,
  },
  {
    id: "img-resize-compress",
    label: "Resize or compress images",
    description: "Shrink photos, target a KB file size, crop, rotate, or adjust brightness.",
    toolkitId: "images",
    toolkitLabel: "Image Toolkit",
    formats: "PNG, JPG, WebP, BMP, TIFF, GIF",
    synonyms: ["shrink image", "smaller photo", "resize photo", "crop image", "watermark"],
    popular: true,
  },
  {
    id: "img-exif",
    label: "Remove photo GPS & EXIF metadata",
    description: "Strip hidden camera and location data losslessly before sharing.",
    toolkitId: "images",
    toolkitLabel: "Image Toolkit",
    formats: "JPG, PNG, WebP",
    synonyms: ["strip gps", "remove location", "clean exif", "photo privacy", "metadata"],
  },
  {
    id: "archive-extract",
    label: "Extract a ZIP or 7Z archive",
    description: "Safely unpack ZIP, 7Z, TAR, GZ, BZ2, or XZ with zip-slip protection.",
    toolkitId: "archives",
    toolkitLabel: "Archive Toolkit",
    formats: "ZIP, 7Z, TAR, GZ, BZ2, XZ",
    synonyms: ["unzip", "unpack", "open zip", "extract archive", "untar"],
    popular: true,
  },
  {
    id: "archive-create",
    label: "Create a ZIP archive",
    description: "Bundle files or folders into an optional AES-256 encrypted ZIP or TAR.",
    toolkitId: "archives",
    toolkitLabel: "Archive Toolkit",
    formats: "Any files/folders",
    synonyms: ["zip files", "compress folder", "make zip", "bundle files", "archive"],
  },
  {
    id: "fm-duplicates",
    label: "Find duplicate files",
    description: "Scan a folder for exact content duplicates using SHA-256 hashing.",
    toolkitId: "file-management",
    toolkitLabel: "File Management",
    formats: "Folders",
    synonyms: ["duplicate finder", "clean duplicates", "same files", "free space"],
  },
  {
    id: "fm-rename",
    label: "Rename many files at once",
    description: "Preview prefix, suffix, numbering, or regex renames before applying.",
    toolkitId: "file-management",
    toolkitLabel: "File Management",
    formats: "Any files",
    synonyms: ["bulk rename", "batch rename", "organize files", "split file", "join file"],
  },
  {
    id: "doc-convert",
    label: "Convert documents or spreadsheets",
    description: "Convert DOCX, PPTX, ODT, MD, HTML, TXT, XLSX, and CSV locally.",
    toolkitId: "documents",
    toolkitLabel: "Document Toolkit",
    formats: "DOCX, PPTX, XLSX, CSV, MD, HTML, TXT",
    synonyms: ["docx to pdf", "word to txt", "csv to xlsx", "excel to csv", "markdown"],
  },
  {
    id: "dev-qr",
    label: "Generate a QR code offline",
    description: "Create SVG or PNG QR codes for URLs, text, Wi-Fi, or vCards.",
    toolkitId: "developer",
    toolkitLabel: "Developer Toolkit",
    formats: "Text, URL, Wi-Fi, vCard",
    synonyms: ["qr code", "make qr", "wifi qr", "barcode"],
    popular: true,
  },
  {
    id: "dev-json-hash",
    label: "Format JSON, Base64, URL, UUID, or Hash",
    description: "Offline developer utilities with zero logging of secrets.",
    toolkitId: "developer",
    toolkitLabel: "Developer Toolkit",
    formats: "JSON, text, any file",
    synonyms: ["format json", "validate json", "base64", "url encode", "sha256", "sha512", "uuid", "checksum"],
  },
  {
    id: "media-convert",
    label: "Convert, compress, or trim video/audio",
    description: "Use local FFmpeg to convert MP4/MKV/MP3/FLAC, make GIFs, or manage subtitles.",
    toolkitId: "media",
    toolkitLabel: "Audio & Video",
    formats: "MP4, MKV, MOV, WebM, MP3, WAV, FLAC",
    synonyms: ["shrink video", "trim video", "extract audio", "mp4 to gif", "make gif", "convert mp3", "subtitles"],
  },
  {
    id: "inspect-file",
    label: "Inspect what a file really is",
    description: "Verify magic-byte signature, SHA-256 hash, mismatch alerts, and metadata.",
    toolkitId: "inspector",
    toolkitLabel: "File Inspector",
    formats: "Any file",
    synonyms: ["check file type", "inspect metadata", "signature", "mime", "verify hash"],
  },
  {
    id: "ocr-extract",
    label: "Extract text or scan PDFs",
    description: "Detect scanned PDFs, extract structured data, or run optional Tesseract OCR.",
    toolkitId: "ocr",
    toolkitLabel: "OCR & Extraction",
    formats: "PDF, PNG, JPG, DOCX, JSON, XML",
    synonyms: ["ocr", "extract text", "scanned pdf", "read image text", "preview zip"],
  },
];

export function searchActions(rawQuery: string): ActionCatalogEntry[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return ACTION_CATALOG.filter((a) => a.popular);
  const tokens = q.split(/\s+/).filter(Boolean);

  return ACTION_CATALOG.map((entry) => {
    const hay = `${entry.label} ${entry.description} ${entry.toolkitLabel} ${entry.formats} ${entry.synonyms.join(" ")}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (entry.label.toLowerCase().includes(tok)) score += 4;
      else if (entry.synonyms.some((s) => s.includes(tok))) score += 3;
      else if (hay.includes(tok)) score += 1;
    }
    return { entry, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.entry);
}
