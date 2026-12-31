import type { RouteId } from "@/types/navigation";

export type HelpCategoryId =
  | "getting-started"
  | "pdf"
  | "images"
  | "archives"
  | "documents"
  | "developer"
  | "media"
  | "ocr"
  | "queue"
  | "privacy"
  | "troubleshooting"
  | "shortcuts";

export interface HelpCategory {
  id: HelpCategoryId;
  label: string;
  description: string;
}

export interface HelpArticle {
  id: string;
  category: HelpCategoryId;
  title: string;
  summary: string;
  whenToUse: string;
  steps: readonly string[];
  advancedNote?: string;
  mistakes: readonly string[];
  openRoute: RouteId;
  openLabel: string;
  relatedIds: readonly string[];
  keywords: readonly string[];
  walkthroughId?: string;
}

export const HELP_CATEGORIES: readonly HelpCategory[] = [
  {
    id: "getting-started",
    label: "Getting Started",
    description: "Basics, file importing, output folders, and interface modes.",
  },
  {
    id: "pdf",
    label: "PDF Toolkit",
    description: "Organize, compress, convert, edit, protect, and inspect PDFs.",
  },
  {
    id: "images",
    label: "Image Toolkit",
    description: "Convert, compress, resize, crop, compare, and strip EXIF data.",
  },
  {
    id: "archives",
    label: "Archive & File Management",
    description: "ZIP/7Z/TAR archives, bulk rename, duplicates, and split/join.",
  },
  {
    id: "documents",
    label: "Document Toolkit",
    description: "Convert DOCX/MD/HTML/CSV/XLSX and inspect spreadsheets or slides.",
  },
  {
    id: "developer",
    label: "Developer Toolkit",
    description: "Offline JSON, Base64, URL encoding, hashing, UUIDs, and QR codes.",
  },
  {
    id: "media",
    label: "Audio & Video",
    description: "Local FFmpeg media conversion, trimming, GIFs, audio, and subtitles.",
  },
  {
    id: "ocr",
    label: "OCR & Extraction",
    description: "Scanned PDF detection, optional Tesseract OCR, and text/metadata export.",
  },
  {
    id: "queue",
    label: "Processing Queue",
    description: "Track multiple jobs, cancel safely, and repeat recent actions.",
  },
  {
    id: "privacy",
    label: "Privacy & Security",
    description: "Local processing, overwrite safety, temp cleanup, and permissions.",
  },
  {
    id: "troubleshooting",
    label: "Troubleshooting",
    description: "Fix locked files, missing optional engines, and format warnings.",
  },
  {
    id: "shortcuts",
    label: "Keyboard Shortcuts",
    description: "Verified Windows shortcuts synchronized with FileKit.",
  },
];

/**
 * 100% offline help articles verified against FileKit's real implemented toolkits.
 * Note: Advanced Toolkit is still a planned placeholder in v1.0.0 and is intentionally
 * not presented as an active workflow.
 */
export const HELP_ARTICLES: readonly HelpArticle[] = [
  {
    id: "gs-import-and-start",
    category: "getting-started",
    title: "How to import files and pick the right tool",
    summary: "Bring files into FileKit by drag-and-drop or the native file picker to get instant local suggestions.",
    whenToUse: "Whenever you have a file on your computer and want FileKit to detect its real format and suggest matching tools.",
    steps: [
      "Drag one or more files anywhere onto the FileKit window, click Browse, or press Ctrl+O.",
      "FileKit checks the file's real signature (magic bytes) locally — without scanning other folders.",
      "Review the detected format and any extension mismatch warning on the file card.",
      "Click the recommended toolkit button, or search a task in plain English on the Dashboard (or press Ctrl+K).",
    ],
    advancedNote: "File identification inspects the first 512 bytes in Rust via magic-byte sniffing instead of trusting filename extensions alone.",
    mistakes: [
      "Renaming a file extension (for example .png to .pdf) does not convert it; FileKit flags mismatches automatically.",
      "Importing a file never modifies or moves your original copy.",
    ],
    openRoute: "dashboard",
    openLabel: "Open Dashboard",
    relatedIds: ["gs-output-folder", "gs-modes", "queue-overview"],
    keywords: ["import", "open file", "drag and drop", "start", "first time", "get started"],
    walkthroughId: "batch-queue",
  },
  {
    id: "gs-output-folder",
    category: "getting-started",
    title: "Where are my processed files saved? (Change output folder)",
    summary: "Control whether outputs save next to the original, inside a FileKit folder, or a custom directory.",
    whenToUse: "Before running an operation, or whenever you want a permanent default export folder.",
    steps: [
      "Look at the Output destination selector inside a toolkit before clicking run.",
      "Choose Same folder, FileKit folder, or Choose a folder for that operation.",
      "To set a global default, open Settings (Ctrl+,) → General → Default output folder and click Choose folder.",
    ],
    advancedNote: "Rust validates destination paths and defaults to OverwritePolicy::Rename so existing files are never silently replaced.",
    mistakes: [
      "Original files are preserved by default — look for the new renamed output file (or click Reveal in Explorer from the Queue).",
    ],
    openRoute: "settings",
    openLabel: "Open Settings",
    relatedIds: ["privacy-overview", "queue-overview"],
    keywords: ["where", "saved", "output folder", "destination", "export", "change output folder", "location"],
  },
  {
    id: "gs-modes",
    category: "getting-started",
    title: "Beginner mode vs Advanced mode",
    summary: "Switch between calm recommended defaults and full technical controls without losing any feature.",
    whenToUse: "Use Beginner mode for fast everyday tasks; switch to Advanced mode when you want technical notes and custom parameters.",
    steps: [
      "Toggle Beginner / Advanced directly in the Dashboard hero bar.",
      "Or open Settings (Ctrl+,) → Interface Mode to switch at any time.",
      "Your choice is stored locally and remembered across restarts.",
    ],
    advancedNote: "Both modes drive the exact same Rust processing commands. Advanced mode expands technical details inside Help tooltips and Help Centre articles.",
    mistakes: [
      "Switching modes never deletes files, hides safety warnings, or removes capabilities.",
    ],
    openRoute: "settings",
    openLabel: "Open Settings",
    relatedIds: ["gs-import-and-start"],
    keywords: ["beginner", "advanced", "mode", "simple", "pro", "interface"],
  },
  {
    id: "pdf-compress",
    category: "pdf",
    title: "How do I compress a PDF?",
    summary: "Reduce PDF file size locally and inspect the before-and-after byte comparison.",
    whenToUse: "When a PDF is too large to email or archive and you want to shrink it without uploading it online.",
    steps: [
      "Open PDF Toolkit from the sidebar.",
      "Select your PDF file.",
      "Open the Optimize tab.",
      "Pick a compression preset (Balanced or Maximum) or adjust options.",
      "Choose an output destination and run. Review the exact original vs output size reported afterwards.",
    ],
    advancedNote: "Pure-Rust optimization via lopdf prunes orphaned objects, drops empty streams, and compresses PDF streams safely without cloud APIs.",
    mistakes: [
      "Image-heavy scanned PDFs may shrink less than text-heavy PDFs unless images are re-sampled.",
      "Always verify the output PDF opens as expected before deleting any old copy.",
    ],
    openRoute: "pdf",
    openLabel: "Open PDF Toolkit",
    relatedIds: ["pdf-organize", "pdf-security", "gs-output-folder"],
    keywords: ["compress pdf", "shrink pdf", "smaller pdf", "reduce size", "optimize pdf"],
    walkthroughId: "compress-pdf",
  },
  {
    id: "pdf-organize",
    category: "pdf",
    title: "Merge, split, reorder, rotate, and convert PDFs",
    summary: "Combine multiple PDFs, pull out page ranges, rotate pages, or render pages to PNG/JPG.",
    whenToUse: "When assembling packets, extracting a few pages, or turning PDF pages into images.",
    steps: [
      "Open PDF Toolkit and select the Organize tab to merge, split (single page, every N pages, or custom ranges), reorder, or rotate.",
      "Switch to the Convert tab to turn PDF pages into PNG/JPG images or bundle images into a PDF.",
      "Use the Edit tab for watermarks, page numbers, headers, or footers.",
    ],
    advancedNote: "PDF rendering uses pure-Rust hayro / hayro-syntax; document manipulation uses lopdf with atomic temporary output writes.",
    mistakes: [
      "For custom split ranges, use syntax like `1-2; 3-5` matching the total page count.",
      "Advanced Toolkit is still planned in v1.0.0; all PDF editing lives inside PDF Toolkit.",
    ],
    openRoute: "pdf",
    openLabel: "Open PDF Toolkit",
    relatedIds: ["pdf-compress", "ocr-pdf"],
    keywords: ["merge pdf", "split pdf", "rotate pdf", "reorder", "extract pages", "pdf to png", "pdf to jpg", "images to pdf", "watermark"],
  },
  {
    id: "pdf-security",
    category: "pdf",
    title: "Password-protect, unlock, repair, or compare PDFs",
    summary: "Encrypt or decrypt PDFs with a known password, attempt structural repair, and compare text across two PDFs.",
    whenToUse: "Before sharing sensitive PDFs or when checking edits between two document versions.",
    steps: [
      "Open PDF Toolkit → Security & Repair tab to protect a PDF with a password, unlock using a password you own, or inspect/repair structure.",
      "Open the Inspect, Compare & OCR tab to view metadata, compare two PDFs, or run optional local OCR.",
    ],
    mistakes: [
      "FileKit cannot crack unknown passwords — unlocking requires supplying the valid password.",
    ],
    openRoute: "pdf",
    openLabel: "Open PDF Toolkit",
    relatedIds: ["privacy-overview", "ocr-pdf"],
    keywords: ["password", "lock pdf", "encrypt pdf", "unlock pdf", "repair pdf", "compare pdf"],
  },
  {
    id: "img-convert",
    category: "images",
    title: "How do I convert an image (PNG, JPG, WebP, BMP, TIFF, GIF, ICO)?",
    summary: "Convert single images or batches between common formats completely offline.",
    whenToUse: "When you need a smaller web format like WebP, a Windows icon (.ico), or standard PNG/JPG copies.",
    steps: [
      "Open Image Toolkit — it starts on the Convert tab.",
      "Select one or multiple images.",
      "Choose your target format and quality (where supported).",
      "Choose your output destination and run to save converted copies.",
    ],
    advancedNote: "Transparency is preserved when the target format supports alpha (PNG, WebP, TIFF, GIF, ICO). JPG does not support transparency.",
    mistakes: [
      "Converting a transparent PNG to JPG replaces transparency with a solid background.",
      "Animated GIF preservation depends on the target format; single-frame formats export one frame.",
    ],
    openRoute: "images",
    openLabel: "Open Image Toolkit",
    relatedIds: ["img-compare", "img-exif"],
    keywords: ["convert image", "png to jpg", "jpg to png", "webp", "ico", "bmp", "tiff", "gif", "batch image"],
    walkthroughId: "convert-image",
  },
  {
    id: "img-compare",
    category: "images",
    title: "How do I compare original and compressed images?",
    summary: "Inspect two images side by side or with an interactive slider and honest file-size comparison.",
    whenToUse: "After compressing, resizing, or editing a photo to verify visual quality before sharing.",
    steps: [
      "Open Image Toolkit and switch to the Compare tab.",
      "Load your original image and your exported/compressed image.",
      "Toggle between Slider and Side-by-Side modes and check the actual dimension and size delta.",
    ],
    mistakes: [
      "Aggressive lossy compression can reduce sharpness on screenshots or text — check with the slider.",
    ],
    openRoute: "images",
    openLabel: "Open Image Toolkit",
    relatedIds: ["img-convert", "img-exif"],
    keywords: ["compare images", "before and after", "slider", "original and compressed", "quality check"],
  },
  {
    id: "img-exif",
    category: "images",
    title: "Resize, crop, watermark, and strip EXIF/GPS metadata",
    summary: "Edit photos locally and remove hidden camera or GPS location tags before sharing.",
    whenToUse: "Before posting photos publicly or resizing images for email, web, or social media.",
    steps: [
      "Use Compress or Resize tabs in Image Toolkit for target sizes, presets (Web, Email, Social), or custom dimensions.",
      "Use Edit for crop, rotate, flip, brightness/contrast/saturation/blur/sharpen adjustments.",
      "Use Watermark for text or image overlays, and Metadata to inspect and strip EXIF/GPS tags.",
    ],
    advancedNote: "Metadata stripping removes EXIF/GPS chunks via img-parts / kamadak-exif in Rust and verifies the resulting file.",
    mistakes: [
      "Cropping and EXIF removal always write to a new file unless you explicitly choose to overwrite.",
    ],
    openRoute: "images",
    openLabel: "Open Image Toolkit",
    relatedIds: ["img-convert", "privacy-overview"],
    keywords: ["exif", "gps", "strip metadata", "resize", "crop", "watermark", "compress image", "photo privacy"],
  },
  {
    id: "arch-extract-create",
    category: "archives",
    title: "Inspect, extract, and create ZIP / 7Z / TAR archives safely",
    summary: "Preview archive contents before unpacking and protect against path traversal (Zip Slip).",
    whenToUse: "When opening downloaded archives or bundling files into a clean ZIP or TAR archive.",
    steps: [
      "Open Archive Toolkit → Inspect & Extract to inspect entry count, sizes, and paths before unpacking.",
      "Extract all files or selected entries to your chosen destination.",
      "Switch to Create Archive to build ZIP, TAR, TAR.GZ, TAR.BZ2, or TAR.XZ archives (optional AES-256 encryption for ZIP).",
      "Use Modify ZIP Safely to update an existing ZIP via safe temporary reconstruction.",
    ],
    advancedNote: "Safe extraction validates canonical destination paths, rejects absolute/drive/UNC/traversal entries, blocks symlink escapes, and enforces configurable size/entry/depth limits.",
    mistakes: [
      "RAR/ISO extraction is not bundled if unsupported by local crates — only supported formats shown in the selector are active.",
    ],
    openRoute: "archives",
    openLabel: "Open Archive Toolkit",
    relatedIds: ["fm-tools", "privacy-overview"],
    keywords: ["extract archive", "unzip", "zip", "7z", "tar", "tar.gz", "aes-256", "zip slip"],
    walkthroughId: "extract-archive",
  },
  {
    id: "fm-tools",
    category: "archives",
    title: "Batch rename, find duplicates, organize, and split/join files",
    summary: "Clean up folders with rename previews, SHA-256 duplicate detection, and safe file splitting.",
    whenToUse: "When tidying cluttered folders, removing exact duplicate copies, or renaming many files consistently.",
    steps: [
      "Open File Management from the sidebar.",
      "Use Batch Rename to preview prefix, suffix, numbering, or regex changes before applying.",
      "Use Organizer to group files by rule, Duplicate Finder to match exact content by SHA-256 hash, Split & Join for large files, or Utilities & Hash for folder stats.",
    ],
    advancedNote: "Duplicate matching hashes full file contents (SHA-256) so two files with different names but identical bytes are detected accurately.",
    mistakes: [
      "Always inspect the rename preview table carefully before executing.",
    ],
    openRoute: "file-management",
    openLabel: "Open File Management",
    relatedIds: ["arch-extract-create", "dev-utilities"],
    keywords: ["bulk rename", "batch rename", "duplicate files", "organize folder", "split file", "join file"],
  },
  {
    id: "doc-convert",
    category: "documents",
    title: "Convert documents, inspect Word/PPTX/Markdown, and clean spreadsheets",
    summary: "Work with DOCX, PPTX, ODT, EPUB, RTF, Markdown, HTML, TXT, XLSX, CSV, and TSV locally.",
    whenToUse: "When converting files between text/office formats or cleaning messy CSV/XLSX tables.",
    steps: [
      "Open Document Toolkit → Converter for single or batch conversions.",
      "Use Word (DOCX) to inspect text/tables/media or run find-and-replace and metadata updates.",
      "Use Spreadsheets for XLSX/XLS/ODS formulas and CSV cleaning (dedupe, trim, filter, sort, merge, split).",
      "Use Text Tools, Markdown (sandboxed preview), Presentations, and Inspector for specialized tasks.",
    ],
    advancedNote: "Pure-Rust engines (quick-xml, calamine, rust_xlsxwriter, pulldown-cmark, csv, encoding_rs) handle core parsing offline. Certain Office-to-PDF routes use an optional local LibreOffice install if detected.",
    mistakes: [
      "Legacy .doc/.xls files are read-only where supported; complex Office formatting may differ slightly when converting to PDF or Markdown.",
    ],
    openRoute: "documents",
    openLabel: "Open Document Toolkit",
    relatedIds: ["ocr-pdf", "gs-output-folder"],
    keywords: ["docx", "word", "excel", "xlsx", "csv", "markdown", "html", "pptx", "spreadsheet", "convert document"],
    walkthroughId: "convert-document",
  },
  {
    id: "dev-utilities",
    category: "developer",
    title: "Format JSON, encode Base64/URL, hash files, UUIDs & offline QR codes",
    summary: "Seven offline developer utilities with zero logging of inputs or secrets.",
    whenToUse: "Whenever you need to inspect JSON, verify a checksum, generate UUID v4s, or export a local QR code.",
    steps: [
      "Open Developer Toolkit from the sidebar.",
      "Select one of the seven tabs: JSON Formatter, JSON Validator (exact line/column errors), Base64, URL Encode, SHA-256 / 512, UUID v4, or QR Code.",
      "Use local SVG or PNG export for QR codes — no online QR image API is ever called.",
    ],
    advancedNote: "SHA-256/SHA-512 are integrity checksums — never use them as password-storage hashes. UUID v4 uses a CSPRNG. File↔Base64 enforces a safe 4 MiB limit.",
    mistakes: [
      "Form query encoding (`application/x-www-form-urlencoded`) treats spaces as `+`, whereas URI component encoding uses `%20`.",
    ],
    openRoute: "developer",
    openLabel: "Open Developer Toolkit",
    relatedIds: ["privacy-overview", "fm-tools"],
    keywords: ["json", "base64", "url encode", "sha256", "sha512", "hash", "uuid", "qr code", "developer"],
  },
  {
    id: "media-ffmpeg",
    category: "media",
    title: "Convert, compress, trim, or inspect audio & video (FFmpeg)",
    summary: "Run predefined, zero-shell local FFmpeg workflows for video, audio, GIFs, and subtitles.",
    whenToUse: "When shrinking video, extracting audio, creating GIF clips, or inspecting codec metadata locally.",
    steps: [
      "First check Settings → Optional local engines to confirm ffmpeg.exe and ffprobe.exe are detected (or point FileKit to your local binaries).",
      "Open Audio & Video and choose Video Convert & Compress, Video Edit / Split / GIF, Subtitles, Audio Suite, or Media Inspector.",
      "Pick your preset or custom codec/bitrate settings and run. Active FFmpeg jobs can be cancelled from the Queue.",
    ],
    advancedNote: "FileKit executes FFmpeg with explicit argument arrays (zero shell interpolation, CREATE_NO_WINDOW on Windows) and never bundles GPLv3 FFmpeg binaries.",
    mistakes: [
      "Compressing an already heavily compressed file can occasionally make it larger — FileKit reports the actual resulting size.",
    ],
    openRoute: "media",
    openLabel: "Open Audio & Video",
    relatedIds: ["ts-missing-engine", "queue-overview"],
    keywords: ["video", "audio", "mp4", "mkv", "mp3", "flac", "wav", "gif", "ffmpeg", "trim", "subtitles", "bitrate"],
  },
  {
    id: "ocr-pdf",
    category: "ocr",
    title: "Extract text from documents, images, or scanned PDFs",
    summary: "Detect scanned PDFs, extract selectable text/metadata, and run optional local Tesseract OCR.",
    whenToUse: "When pulling text out of images, DOCX/CSV/XML files, or PDFs that contain scanned page images.",
    steps: [
      "Open OCR & Extraction from the sidebar.",
      "Use PDF Scan & OCR to check whether a PDF already has selectable text before running OCR.",
      "Use Image OCR or PDF OCR when a local Tesseract install is configured (Apache-2.0).",
      "Use Document Extract, Structured Data, Archive Preview, or Metadata Inspector with zero external engine required.",
    ],
    advancedNote: "Tesseract and optional Whisper speech recognition are detected passively — FileKit never downloads external engines automatically.",
    mistakes: [
      "If Tesseract is not installed, Document Extract, Structured Data, Archive Preview, and Metadata Inspector still work completely offline.",
    ],
    openRoute: "ocr",
    openLabel: "Open OCR & Extraction",
    relatedIds: ["ts-missing-engine", "pdf-organize"],
    keywords: ["ocr", "tesseract", "scanned pdf", "extract text", "metadata inspector", "archive preview"],
  },
  {
    id: "queue-overview",
    category: "queue",
    title: "How to process multiple files & cancel a running job",
    summary: "Monitor live backend progress across pages, cancel safely, and manage local job history.",
    whenToUse: "Whenever you start a batch job or switch toolkits while FileKit is working.",
    steps: [
      "Start any operation — active jobs continue running when you navigate between toolkits.",
      "Click Queue in the top header bar to open the Processing Queue drawer.",
      "Click Cancel on an active job to stop it safely and clean up temporary files.",
      "Click Reveal next to a completed job to open its folder in Windows File Explorer, or Clear (with confirmation) to tidy history.",
    ],
    advancedNote: "If FileKit restarts while a job was running, interrupted jobs are honestly marked Cancelled / Interrupted on load and are never auto-restarted.",
    mistakes: [
      "Clearing processing history only removes the recorded job log — your files on disk are never deleted.",
    ],
    openRoute: "recent",
    openLabel: "Open Recent & History",
    relatedIds: ["gs-output-folder", "gs-import-and-start"],
    keywords: ["queue", "multiple files", "batch", "cancel job", "progress", "history", "repeat"],
    walkthroughId: "repeat-action",
  },
  {
    id: "privacy-overview",
    category: "privacy",
    title: "How does FileKit protect my privacy?",
    summary: "Zero cloud uploads, zero accounts, zero telemetry, least-privilege permissions, and isolated temp storage.",
    whenToUse: "Whenever you want to verify how FileKit handles sensitive local documents.",
    steps: [
      "All core file processing runs locally inside the Rust backend on your Windows machine.",
      "FileKit never scans your drives automatically — files are read only after you select or drop them.",
      "No analytics, telemetry, ads, or remote conversion APIs are included.",
      "Open Settings → Storage anytime to inspect and safely clean FileKit's isolated temporary workspace.",
    ],
    advancedNote: "FileKit uses Tauri 2 least-privilege capabilities, strict CSP, symlink-safe TempStorageService cleanup, and zero `unsafe` Rust blocks in src-tauri/src.",
    mistakes: [
      "Check Settings → General → Always confirm before overwriting files to keep overwrite protection on.",
    ],
    openRoute: "settings",
    openLabel: "View Privacy Settings",
    relatedIds: ["gs-output-folder", "arch-extract-create"],
    keywords: ["privacy", "security", "offline", "telemetry", "cloud", "upload", "temp files", "safe"],
  },
  {
    id: "ts-missing-engine",
    category: "troubleshooting",
    title: "Optional engine not detected (FFmpeg, Tesseract, LibreOffice)",
    summary: "Why some advanced workflows ask for a local install and how to configure paths safely.",
    whenToUse: "When Audio & Video, OCR, or Office-to-PDF reports a missing optional engine.",
    steps: [
      "Open Settings → Optional local engines to see which executables were detected passively on PATH.",
      "For FFmpeg / FFprobe, use Set ffmpeg.exe or Set ffprobe.exe to point to your local install.",
      "For OCR, configure the local tesseract.exe path inside OCR & Extraction.",
      "Core pure-Rust toolkits (PDF, Images, Archives, File Management, Developer, core Documents, Inspector) work without any optional engine.",
    ],
    mistakes: [
      "FileKit never downloads or installs external binaries automatically — you stay in control of versions and licenses.",
    ],
    openRoute: "settings",
    openLabel: "Configure Engines in Settings",
    relatedIds: ["media-ffmpeg", "ocr-pdf"],
    keywords: ["missing", "not detected", "ffmpeg", "tesseract", "libreoffice", "error", "engine"],
  },
  {
    id: "ts-common-errors",
    category: "troubleshooting",
    title: "Fixing locked files, invalid signatures, and permission errors",
    summary: "Quick steps for the most common file errors explained in plain English.",
    whenToUse: "When an operation fails with 'file in use', 'cannot access this location', or 'invalid file signature'.",
    steps: [
      "File currently in use: close the app that has the file open (like Word, Excel, or a PDF viewer) and retry.",
      "Cannot access this location: pick a regular folder such as Documents or Downloads rather than a protected system folder.",
      "Invalid file signature: verify the file opens in another viewer — it may be corrupted or have the wrong extension.",
      "Expand Technical details on any ErrorCallout when you want the raw OS/Rust error message.",
    ],
    mistakes: [
      "Avoid writing outputs directly into read-only folders, disconnected drives, or protected Program Files directories.",
    ],
    openRoute: "inspector",
    openLabel: "Open File Inspector",
    relatedIds: ["privacy-overview", "gs-output-folder"],
    keywords: ["error", "locked", "permission denied", "invalid", "corrupt", "troubleshoot", "failed", "disk space"],
  },
];

export function searchHelpArticles(
  rawQuery: string,
  category: HelpCategoryId | "all" = "all"
): HelpArticle[] {
  const pool =
    category === "all"
      ? HELP_ARTICLES
      : HELP_ARTICLES.filter((a) => a.category === category);
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [...pool];

  const stopWords = new Set(["how", "do", "i", "a", "an", "the", "to", "my", "is", "are", "can", "does", "in", "of"]);
  const rawTokens = q.split(/[^a-z0-9.+-]+/).filter(Boolean);
  const tokens = rawTokens.filter((t) => !stopWords.has(t));
  const queryTokens = tokens.length > 0 ? tokens : rawTokens;

  return pool
    .map((article) => {
      const titleLow = article.title.toLowerCase();
      const kwLow = article.keywords.join(" ").toLowerCase();
      const bodyLow = `${article.summary} ${article.whenToUse} ${article.steps.join(" ")} ${article.mistakes.join(" ")}`.toLowerCase();
      let score = 0;
      for (const tok of queryTokens) {
        if (titleLow.includes(tok)) score += 5;
        if (kwLow.includes(tok)) score += 4;
        if (bodyLow.includes(tok)) score += 1;
      }
      if (titleLow.includes(q)) score += 8;
      return { article, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.article);
}

export function getHelpArticleById(id: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((a) => a.id === id);
}
