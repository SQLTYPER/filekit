export interface PdfPageInfo {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  rotation: number;
}

export interface PdfSignatureInfo {
  fieldName: string;
  signerName: string | null;
  reason: string | null;
  location: string | null;
  subFilter: string | null;
  signedAt: string | null;
  hasByteRange: boolean;
  cryptographicVerificationSupported: boolean;
}

export interface PdfMetadata {
  title: string | null;
  author: string | null;
  subject: string | null;
  keywords: string | null;
  creator: string | null;
  producer: string | null;
  creationDate: string | null;
  modDate: string | null;
}

export interface PdfInfo {
  path: string;
  fileName: string;
  fileSizeBytes: number;
  pdfVersion: string;
  pageCount: number;
  isEncrypted: boolean;
  needsPassword: boolean;
  metadata: PdfMetadata;
  pages: PdfPageInfo[];
  signatures: PdfSignatureInfo[];
}

export interface PdfMetadataUpdate {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
}

export interface PdfTextPage {
  pageNumber: number;
  text: string;
}

export interface PdfSizeReport {
  outputPath: string;
  originalBytes: number;
  outputBytes: number;
  savedBytes: number;
  savedPercent: number;
}

export interface PdfComparePageDiff {
  pageNumber: number;
  onlyInFirstLines: number;
  onlyInSecondLines: number;
  identical: boolean;
  previewFirst: string;
  previewSecond: string;
}

export interface PdfCompareResult {
  firstFile: string;
  secondFile: string;
  firstPageCount: number;
  secondPageCount: number;
  metadataDifferences: string[];
  pageDiffs: PdfComparePageDiff[];
}

export interface PdfRepairReport {
  outputPath: string;
  objectsBefore: number;
  objectsAfter: number;
  prunedObjects: number;
  pageCount: number;
  notes: string[];
}

export interface PagePlanItem {
  id: string;
  sourcePage: number;
  rotateDelta: number;
  selected: boolean;
}
