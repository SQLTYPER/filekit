import { open } from "@tauri-apps/plugin-dialog";
import { invokeNative, isNativeRuntime } from "@/services/native";
import type {
  PdfCompareResult,
  PdfInfo,
  PdfMetadataUpdate,
  PdfRepairReport,
  PdfSizeReport,
  PdfTextPage,
} from "@/types/pdf";
import type { OverwritePolicy } from "@/types/processing";

export async function pickPdfFiles(multiple = false): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple,
    directory: false,
    title: multiple ? "Select PDF files" : "Select a PDF file",
    filters: [{ name: "PDF Documents", extensions: ["pdf"] }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickImageFiles(): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple: true,
    directory: false,
    title: "Select images for PDF",
    filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "bmp", "tif", "tiff", "gif"] }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pdfInspect(path: string, password?: string): Promise<PdfInfo> {
  return invokeNative<PdfInfo>("pdf_inspect", { path, password: password || null });
}

export async function pdfRenderPage(
  path: string,
  pageNumber: number,
  maxWidth = 220,
  password?: string
): Promise<string> {
  return invokeNative<string>("pdf_render_page", {
    path,
    pageNumber,
    maxWidth,
    password: password || null,
  });
}

export async function pdfExtractText(
  path: string,
  pages: number[],
  password?: string
): Promise<PdfTextPage[]> {
  return invokeNative<PdfTextPage[]>("pdf_extract_text", {
    path,
    pages,
    password: password || null,
  });
}

export async function pdfCompare(
  firstPath: string,
  secondPath: string,
  firstPassword?: string,
  secondPassword?: string
): Promise<PdfCompareResult> {
  return invokeNative<PdfCompareResult>("pdf_compare", {
    firstPath,
    secondPath,
    firstPassword: firstPassword || null,
    secondPassword: secondPassword || null,
  });
}

export async function pdfMerge(params: {
  inputPaths: string[];
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("pdf_merge", params);
}

export async function pdfSplit(params: {
  inputPath: string;
  outputDir: string;
  baseName: string;
  mode: "ranges" | "every_n" | "single";
  rangeSpec: string;
  everyN: number;
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<string[]> {
  return invokeNative<string[]>("pdf_split", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfTransformPages(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  pagePlan: { sourcePage: number; rotateDelta: number }[];
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<string> {
  return invokeNative<string>("pdf_transform_pages", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfToImages(params: {
  inputPath: string;
  outputDir: string;
  baseName: string;
  format: "png" | "jpg";
  dpi: number;
  jpegQuality: number;
  rangeSpec: string;
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<string[]> {
  return invokeNative<string[]>("pdf_to_images_cmd", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfFromImages(params: {
  imagePaths: string[];
  outputDir: string;
  outputName: string;
  pageSizeMode: "fit_image" | "a4" | "letter";
  marginPt: number;
  jpegQuality: number;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("pdf_from_images", params);
}

export async function pdfCompress(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<PdfSizeReport> {
  return invokeNative<PdfSizeReport>("pdf_compress", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfUpdateMetadata(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  metadata: PdfMetadataUpdate;
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<string> {
  return invokeNative<string>("pdf_update_metadata", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfAddWatermark(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  options: { text: string; fontSize: number; opacity: number; angleDeg: number };
  pages: number[];
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<string> {
  return invokeNative<string>("pdf_add_watermark", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfAddPageNumbers(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  options: { prefix: string; fontSize: number; position: string; startAt: number };
  pages: number[];
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<string> {
  return invokeNative<string>("pdf_add_page_numbers", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfAddHeaderFooter(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  options: { headerText: string; footerText: string; fontSize: number };
  pages: number[];
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<string> {
  return invokeNative<string>("pdf_add_header_footer", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfAddAnnotation(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  pageNumber: number;
  text: string;
  author: string;
  xPt: number;
  yPt: number;
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<string> {
  return invokeNative<string>("pdf_add_annotation", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfProtect(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  userPassword: string;
  ownerPassword: string;
  allowPrint: boolean;
  allowCopy: boolean;
  overwritePolicy: OverwritePolicy;
  existingPassword?: string;
}): Promise<string> {
  return invokeNative<string>("pdf_protect", {
    ...params,
    existingPassword: params.existingPassword || null,
  });
}

export async function pdfUnlock(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  password: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("pdf_unlock", params);
}

export async function pdfRepair(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
  password?: string;
}): Promise<PdfRepairReport> {
  return invokeNative<PdfRepairReport>("pdf_repair", {
    ...params,
    password: params.password || null,
  });
}

export async function pdfOcr(params: {
  inputPath: string;
  pages: number[];
  language: string;
  password?: string;
}): Promise<PdfTextPage[]> {
  return invokeNative<PdfTextPage[]>("pdf_ocr", {
    ...params,
    password: params.password || null,
  });
}
