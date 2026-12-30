export interface LibreOfficeStatus {
  installed: boolean;
  path: string | null;
}

export interface UnifiedDocInfo {
  path: string;
  fileName: string;
  format: string;
  fileSizeBytes: number;
  title: string | null;
  author: string | null;
  createdAt: string | null;
  modifiedAt: string | null;
  wordCount: number | null;
  charCount: number | null;
  pageCount: number | null;
  sheetCount: number | null;
  slideCount: number | null;
  embeddedImageCount: number | null;
  hyperlinkCount: number | null;
  textPreview: string;
  notes: string[];
}

export interface BatchConvertItem {
  inputPath: string;
  outputPath: string | null;
  outputBytes: number;
  note: string | null;
  error: string | null;
}

export interface DocxMetadata {
  title: string | null;
  author: string | null;
  subject: string | null;
  created: string | null;
  modified: string | null;
}

export interface DocxInspection {
  path: string;
  fileName: string;
  fileSizeBytes: number;
  metadata: DocxMetadata;
  paragraphCount: number;
  headingCount: number;
  tableCount: number;
  embeddedImageCount: number;
  hyperlinkCount: number;
  commentCount: number;
  wordCount: number;
  charCount: number;
  headings: string[];
  paragraphs: string[];
  tables: string[][][];
  hyperlinks: string[];
}

export interface DocxReplaceReport {
  outputPath: string;
  replacements: number;
}

export interface PptxSlide {
  slideNumber: number;
  texts: string[];
  notes: string;
}

export interface PptxInspection {
  path: string;
  fileName: string;
  fileSizeBytes: number;
  slideCount: number;
  embeddedImageCount: number;
  wordCount: number;
  slides: PptxSlide[];
}

export interface FormulaCell {
  row: number;
  col: number;
  formula: string;
}

export interface SheetInfo {
  name: string;
  rows: number;
  cols: number;
  formulaCount: number;
  formulaPreview: FormulaCell[];
  previewRows: string[][];
}

export interface SpreadsheetInfo {
  path: string;
  fileName: string;
  fileSizeBytes: number;
  sheetCount: number;
  sheets: SheetInfo[];
}

export interface CsvCleanOptions {
  delimiter: string;
  outputDelimiter: string;
  trimWhitespace: boolean;
  removeEmptyRows: boolean;
  removeEmptyColumns: boolean;
  removeDuplicates: boolean;
  normalizeHeaders: boolean;
  findText: string;
  replaceText: string;
  sortColumn: number | null;
  filterColumn: number | null;
  filterContains: string;
}

export interface CsvCleanReport {
  outputPath: string;
  rowsBefore: number;
  rowsAfter: number;
  duplicatesRemoved: number;
  inconsistentRows: number;
  emptyColumns: number[];
}

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  lines: number;
  sentences: number;
  paragraphs: number;
  isValidUtf8: boolean;
}

export interface TextTransformOptions {
  findText: string;
  replaceText: string;
  removeDuplicates: boolean;
  sortLines: boolean;
  trimLines: boolean;
  removeBlankLines: boolean;
  lineEnding: "lf" | "crlf";
  caseMode: "none" | "lower" | "upper" | "title";
}

export interface EncodingConvertReport {
  outputPath: string;
  bytesWritten: number;
  hadLossyChars: boolean;
}

export interface MarkdownAnalysis {
  safeHtml: string;
  headings: [number, string][];
  tocMarkdown: string;
  links: string[];
  imageRefs: string[];
  validationWarnings: string[];
}

export interface LoadedTextFile {
  path: string;
  fileName: string;
  content: string;
  isValidUtf8: boolean;
  byteSize: number;
  truncated: boolean;
}
