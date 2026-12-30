export interface OcrEngineStatus {
  tesseractFound: boolean;
  tesseractPath: string | null;
  tesseractVersion: string | null;
  tesseractLicenseNote: string | null;
  installedLanguages: string[];
  tessdataDir: string | null;
  whisperFound: boolean;
  whisperPath: string | null;
  whisperNote: string;
}

export interface OcrPreprocessOptions {
  grayscale: boolean;
  enhanceContrast: boolean;
  threshold: number | null;
  invert: boolean;
  rotateDegrees: number | null;
  resizeScale: number | null;
  blurSigma: number | null;
}

export interface OcrResult {
  sourcePath: string;
  language: string;
  text: string;
  wordCount: number;
  meanConfidence: number | null;
  preprocessed: boolean;
}

export interface PdfPageTextStatus {
  pageNumber: number;
  charCount: number;
  text: string;
}

export interface PdfScanReport {
  path: string;
  pageCount: number;
  pagesWithText: number;
  likelyScanned: boolean;
  pages: PdfPageTextStatus[];
}

export interface StructuredExtraction {
  format: string;
  summary: string;
  items: [string, string][];
  links: string[];
  rawPreview: string;
}

export interface UnifiedMetadataReport {
  path: string;
  fileName: string;
  fileSizeBytes: number;
  detectedKind: string;
  detectedMime: string;
  extensionMismatch: boolean;
  sha256: string | null;
  fields: [string, string][];
  privacyAlerts: string[];
}
