import { open } from "@tauri-apps/plugin-dialog";
import { invokeNative, isNativeRuntime } from "@/services/native";
import type {
  BatchConvertItem,
  CsvCleanOptions,
  CsvCleanReport,
  DocxInspection,
  DocxReplaceReport,
  EncodingConvertReport,
  LibreOfficeStatus,
  LoadedTextFile,
  MarkdownAnalysis,
  PptxInspection,
  SpreadsheetInfo,
  TextStats,
  TextTransformOptions,
  UnifiedDocInfo,
} from "@/types/document";
import type { OverwritePolicy } from "@/types/processing";

export async function pickDocuments(multiple = false): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple,
    directory: false,
    title: multiple ? "Select document(s)" : "Select a document",
    filters: [
      {
        name: "Documents",
        extensions: [
          "docx",
          "pptx",
          "odt",
          "rtf",
          "epub",
          "xlsx",
          "xls",
          "ods",
          "csv",
          "tsv",
          "txt",
          "md",
          "markdown",
          "html",
          "htm",
        ],
      },
    ],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickDocxFiles(): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple: false,
    directory: false,
    title: "Select a Word document (.docx)",
    filters: [{ name: "Word Document", extensions: ["docx"] }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickPptxFiles(): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple: false,
    directory: false,
    title: "Select a PowerPoint presentation (.pptx)",
    filters: [{ name: "Presentation", extensions: ["pptx"] }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickSpreadsheets(multiple = false): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple,
    directory: false,
    title: multiple ? "Select spreadsheet / CSV files" : "Select a spreadsheet or CSV",
    filters: [{ name: "Spreadsheets", extensions: ["xlsx", "xls", "ods", "csv", "tsv"] }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickTextFiles(): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple: false,
    directory: false,
    title: "Select a text or Markdown file",
    filters: [{ name: "Text & Markup", extensions: ["txt", "md", "markdown", "html", "htm", "csv", "json", "xml"] }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function docCheckLibreOffice(): Promise<LibreOfficeStatus> {
  return invokeNative<LibreOfficeStatus>("doc_check_libreoffice");
}

export async function docInspectAny(path: string): Promise<UnifiedDocInfo> {
  return invokeNative<UnifiedDocInfo>("doc_inspect_any", { path });
}

export async function docConvert(params: {
  paths: string[];
  targetFormat: string;
  outputDir: string;
  outputSuffix?: string;
  overwritePolicy: OverwritePolicy;
}): Promise<BatchConvertItem[]> {
  return invokeNative<BatchConvertItem[]>("doc_convert", {
    ...params,
    outputSuffix: params.outputSuffix || null,
  });
}

export async function docDocxInspect(path: string): Promise<DocxInspection> {
  return invokeNative<DocxInspection>("doc_docx_inspect", { path });
}

export async function docDocxFindReplace(params: {
  path: string;
  outputDir: string;
  outputName: string;
  find: string;
  replace: string;
  removeComments: boolean;
  overwritePolicy: OverwritePolicy;
}): Promise<DocxReplaceReport> {
  return invokeNative<DocxReplaceReport>("doc_docx_find_replace", params);
}

export async function docExtractOfficeMedia(params: {
  path: string;
  outputDir: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string[]> {
  return invokeNative<string[]>("doc_extract_office_media", params);
}

export async function docPptxInspect(path: string): Promise<PptxInspection> {
  return invokeNative<PptxInspection>("doc_pptx_inspect", { path });
}

export async function docSpreadsheetInspect(path: string): Promise<SpreadsheetInfo> {
  return invokeNative<SpreadsheetInfo>("doc_spreadsheet_inspect", { path });
}

export async function docSpreadsheetToDelimited(params: {
  path: string;
  sheetName: string | null;
  outputDir: string;
  outputName: string;
  delimiter: string;
  overwritePolicy: OverwritePolicy;
}): Promise<[string, number]> {
  return invokeNative<[string, number]>("doc_spreadsheet_to_delimited", params);
}

export async function docCsvToXlsx(params: {
  path: string;
  delimiter: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<[string, number, number]> {
  return invokeNative<[string, number, number]>("doc_csv_to_xlsx", params);
}

export async function docCsvClean(params: {
  path: string;
  outputDir: string;
  outputName: string;
  options: CsvCleanOptions;
  overwritePolicy: OverwritePolicy;
}): Promise<CsvCleanReport> {
  return invokeNative<CsvCleanReport>("doc_csv_clean", params);
}

export async function docCsvMerge(params: {
  paths: string[];
  outputDir: string;
  outputName: string;
  delimiter: string;
  overwritePolicy: OverwritePolicy;
}): Promise<[string, number]> {
  return invokeNative<[string, number]>("doc_csv_merge", params);
}

export async function docCsvSplit(params: {
  path: string;
  outputDir: string;
  rowsPerFile: number;
  delimiter: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string[]> {
  return invokeNative<string[]>("doc_csv_split", params);
}

export async function docTextStats(text: string): Promise<TextStats> {
  return invokeNative<TextStats>("doc_text_stats", { text });
}

export async function docTextTransform(
  text: string,
  options: TextTransformOptions
): Promise<string> {
  return invokeNative<string>("doc_text_transform", { text, options });
}

export async function docConvertEncoding(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  fromEncoding: string;
  toEncoding: string;
  overwritePolicy: OverwritePolicy;
}): Promise<EncodingConvertReport> {
  return invokeNative<EncodingConvertReport>("doc_convert_encoding", params);
}

export async function docAnalyzeMarkdown(markdown: string): Promise<MarkdownAnalysis> {
  return invokeNative<MarkdownAnalysis>("doc_analyze_markdown", { markdown });
}

export async function docExportMarkdown(params: {
  markdown: string;
  title: string;
  format: "html" | "pdf";
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("doc_export_markdown", params);
}

export async function docHtmlToMarkdown(html: string): Promise<string> {
  return invokeNative<string>("doc_html_to_markdown", { html });
}

export async function docDocxUpdateMetadata(params: {
  path: string;
  outputDir: string;
  outputName: string;
  title: string;
  author: string;
  subject: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("doc_docx_update_metadata", params);
}

export async function docDocxExtractTablesCsv(params: {
  path: string;
  outputDir: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string[]> {
  return invokeNative<string[]>("doc_docx_extract_tables_csv", params);
}

export async function docDocxExtractText(params: {
  path: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("doc_docx_extract_text", params);
}

export async function docCsvPreview(params: {
  path: string;
  delimiter: string;
  maxRows?: number;
}): Promise<string[][]> {
  return invokeNative<string[][]>("doc_csv_preview", {
    ...params,
    maxRows: params.maxRows ?? 20,
  });
}

export async function docReadTextFile(path: string): Promise<LoadedTextFile> {
  return invokeNative<LoadedTextFile>("doc_read_text_file", { path });
}

export async function docExportInspectionJson(params: {
  info: UnifiedDocInfo;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("doc_export_inspection_json", params);
}
