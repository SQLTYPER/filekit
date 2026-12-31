import type { RouteId } from "@/types/navigation";

export interface WalkthroughStep {
  title: string;
  body: string;
  route: RouteId;
  targetSelector?: string;
}

export interface WalkthroughDefinition {
  id: string;
  title: string;
  description: string;
  steps: readonly WalkthroughStep[];
}

/**
 * Real interactive walkthroughs operating against FileKit's actual routes and UI elements.
 * Zero fake processing or simulated outputs.
 */
export const WALKTHROUGHS: readonly WalkthroughDefinition[] = [
  {
    id: "compress-pdf",
    title: "Compress a PDF",
    description: "Learn where to import a PDF, pick a safe preset, and save a smaller copy.",
    steps: [
      {
        title: "Open PDF Toolkit",
        body: "You are now in the PDF Toolkit. All PDF processing happens locally on your device.",
        route: "pdf",
        targetSelector: '[data-walkthrough="pdf-tabs"]',
      },
      {
        title: "Select the Optimize tab",
        body: "Click the Optimize tab to reduce PDF size with balanced or maximum compression and inspect the before/after byte count.",
        route: "pdf",
        targetSelector: '[data-walkthrough="pdf-tabs"]',
      },
      {
        title: "Choose an output destination",
        body: "By default FileKit avoids overwriting your original PDF. Pick your folder and filename before running.",
        route: "pdf",
        targetSelector: '[data-walkthrough="output-destination"]',
      },
    ],
  },
  {
    id: "convert-image",
    title: "Convert an image",
    description: "Convert PNG, JPG, WebP, BMP, TIFF, GIF, or ICO locally in batches.",
    steps: [
      {
        title: "Pick the Convert tab",
        body: "In Image Toolkit, the Convert tab is selected by default. Add one or many images to process together.",
        route: "images",
        targetSelector: '[data-walkthrough="image-tabs"]',
      },
      {
        title: "Review quality & transparency",
        body: "Pick your target format (for example WebP for smaller web images). Transparency is preserved when supported by the target format.",
        route: "images",
      },
      {
        title: "Compare results afterwards",
        body: "Switch to the Compare tab anytime to inspect original and exported images side by side.",
        route: "images",
        targetSelector: '[data-walkthrough="image-tabs"]',
      },
    ],
  },
  {
    id: "extract-archive",
    title: "Extract an archive safely",
    description: "Inspect ZIP, 7Z, or TAR contents before extracting with zip-slip protection.",
    steps: [
      {
        title: "Start in Inspect & Extract",
        body: "Archive Toolkit checks entry paths against directory traversal before writing anything to disk.",
        route: "archives",
        targetSelector: '[data-walkthrough="archive-tabs"]',
      },
      {
        title: "Inspect before unpacking",
        body: "Review file count, compressed vs uncompressed size, and choose specific entries or extract all to a folder.",
        route: "archives",
      },
    ],
  },
  {
    id: "convert-document",
    title: "Convert a document",
    description: "Convert DOCX, PPTX, ODT, MD, HTML, TXT, XLSX, or CSV locally.",
    steps: [
      {
        title: "Use the Converter tab",
        body: "Document Toolkit opens on the Converter tab for single or batch conversions. Specialized Word, Spreadsheet, and Markdown tabs sit right next to it.",
        route: "documents",
        targetSelector: '[data-walkthrough="document-tabs"]',
      },
      {
        title: "Check format limitations",
        body: "Text and Markdown conversions run pure Rust offline. Certain Office-to-PDF routes use an optional local LibreOffice install if present.",
        route: "documents",
      },
    ],
  },
  {
    id: "batch-queue",
    title: "Process files & track the Queue",
    description: "Import multiple files and monitor running jobs while using other tools.",
    steps: [
      {
        title: "Drop or pick multiple files",
        body: "Drop files anywhere on the window, click Browse, or press Ctrl+O from the Dashboard to inspect and route them.",
        route: "dashboard",
        targetSelector: '[data-walkthrough="file-import"]',
      },
      {
        title: "Open the global Queue",
        body: "Click Queue in the top bar anytime to check real progress, cancel a running job, reveal outputs, or clear history safely.",
        route: "dashboard",
        targetSelector: '[data-walkthrough="queue-button"]',
      },
    ],
  },
  {
    id: "repeat-action",
    title: "Find and repeat a previous action",
    description: "Use plain-English task search or Recent actions to repeat work fast.",
    steps: [
      {
        title: "Search in plain English",
        body: "Type tasks like 'compress a PDF' or 'unzip' right on the Dashboard, or press Ctrl+K from anywhere in FileKit.",
        route: "dashboard",
        targetSelector: '[data-walkthrough="task-search"]',
      },
      {
        title: "Check Recent & Favourites",
        body: "Completed operations appear in Recent actions on the Dashboard and inside the Recent page so you can jump back in one click.",
        route: "recent",
      },
    ],
  },
];

export function getWalkthroughById(id: string): WalkthroughDefinition | undefined {
  return WALKTHROUGHS.find((w) => w.id === id);
}
