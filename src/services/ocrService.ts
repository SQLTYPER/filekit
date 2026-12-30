import { open } from "@tauri-apps/plugin-dialog";
import { invokeNative, isNativeRuntime } from "@/services/native";
import type {
  OcrEngineStatus,
  OcrPreprocessOptions,
  OcrResult,
  PdfScanReport,
  StructuredExtraction,
  UnifiedMetadataReport,
} from "@/types/ocr";
import type { OverwritePolicy } from "@/types/processing";

export async function pickOcrImages(): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple: true,
    directory: false,
    title: "Select image(s) for OCR",
    filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "tiff", "tif", "bmp", "webp"] }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickSingleFile(title: string, extensions?: string[]): Promise<string | null> {
  if (!isNativeRuntime()) return null;
  const selected = await open({
    multiple: false,
    directory: false,
    title,
    filters: extensions ? [{ name: "Supported", extensions }] : undefined,
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickTessdataDir(): Promise<string | null> {
  if (!isNativeRuntime()) return null;
  const selected = await open({
    multiple: false,
    directory: true,
    title: "Select tessdata directory",
  });
  return typeof selected === "string" ? selected : null;
}

export async function ocrEngineStatus(): Promise<OcrEngineStatus> {
  return invokeNative<OcrEngineStatus>("ocr_engine_status");
}

export async function ocrSetEngineConfig(params: {
  tesseractPath: string | null;
  tessdataDir: string | null;
  whisperPath: string | null;
}): Promise<OcrEngineStatus> {
  return invokeNative<OcrEngineStatus>("ocr_set_engine_config", params);
}

export async function ocrRecognizeImage(params: {
  path: string;
  language: string;
  preprocess: OcrPreprocessOptions;
}): Promise<OcrResult> {
  return invokeNative<OcrResult>("ocr_recognize_image", params);
}

export async function ocrImageToPdf(params: {
  path: string;
  language: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("ocr_image_to_pdf", params);
}

export async function ocrScanPdf(path: string, password?: string): Promise<PdfScanReport> {
  return invokeNative<PdfScanReport>("ocr_scan_pdf", { path, password: password || null });
}

export async function ocrRecognizePdfPages(params: {
  path: string;
  pages: number[];
  dpi: number;
  language: string;
  preprocess: OcrPreprocessOptions;
}): Promise<OcrResult[]> {
  return invokeNative<OcrResult[]>("ocr_recognize_pdf_pages", params);
}

export async function extractStructured(path: string): Promise<StructuredExtraction> {
  return invokeNative<StructuredExtraction>("extract_structured", { path });
}

export async function extractArchiveEntryPreview(
  archivePath: string,
  entryName: string
): Promise<string> {
  return invokeNative<string>("extract_archive_entry_preview", { archivePath, entryName });
}

export async function extractMetadataReport(path: string): Promise<UnifiedMetadataReport> {
  return invokeNative<UnifiedMetadataReport>("extract_metadata_report", { path });
}

export async function extractExportJson(params: {
  data: unknown;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("extract_export_json", params);
}
