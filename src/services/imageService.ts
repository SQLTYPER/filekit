import { open } from "@tauri-apps/plugin-dialog";
import { invokeNative, isNativeRuntime } from "@/services/native";
import type {
  ImageCompareReport,
  ImageInfo,
  ImageProcessReport,
  OutputImageFormat,
  ResizeMode,
  StripMetadataReport,
} from "@/types/image";
import type { OverwritePolicy } from "@/types/processing";

export async function pickImages(multiple = true): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple,
    directory: false,
    title: multiple ? "Select image(s)" : "Select an image",
    filters: [
      {
        name: "Images",
        extensions: ["png", "jpg", "jpeg", "webp", "bmp", "tif", "tiff", "gif", "ico"],
      },
    ],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function imgInspect(path: string): Promise<ImageInfo> {
  return invokeNative<ImageInfo>("img_inspect", { path });
}

export async function imgPreview(path: string, maxDim = 640): Promise<string> {
  return invokeNative<string>("img_preview", { path, maxDim });
}

export async function imgCompare(
  firstPath: string,
  secondPath: string
): Promise<ImageCompareReport> {
  return invokeNative<ImageCompareReport>("img_compare", { firstPath, secondPath });
}

export async function imgConvertBatch(params: {
  inputPaths: string[];
  outputDir: string;
  format: OutputImageFormat;
  quality: number;
  preserveAnimation: boolean;
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport[]> {
  return invokeNative<ImageProcessReport[]>("img_convert_batch", params);
}

export async function imgCompressBatch(params: {
  inputPaths: string[];
  outputDir: string;
  format: OutputImageFormat;
  quality: number;
  targetBytes: number | null;
  maxWidth: number | null;
  maxHeight: number | null;
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport[]> {
  return invokeNative<ImageProcessReport[]>("img_compress_batch", params);
}

export async function imgResizeBatch(params: {
  inputPaths: string[];
  outputDir: string;
  options: {
    width: number | null;
    height: number | null;
    percent: number | null;
    keepAspect: boolean;
    mode: ResizeMode;
    preventUpscale: boolean;
    format: OutputImageFormat;
    quality: number;
  };
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport[]> {
  return invokeNative<ImageProcessReport[]>("img_resize_batch", params);
}

export async function imgEdit(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  params: {
    cropX: number | null;
    cropY: number | null;
    cropWidth: number | null;
    cropHeight: number | null;
    rotateDeg: number;
    flipHorizontal: boolean;
    flipVertical: boolean;
    brightness: number;
    contrast: number;
    saturation: number;
    exposure: number;
    grayscale: boolean;
    blurSigma: number;
    sharpenSigma: number;
    format: OutputImageFormat;
    quality: number;
  };
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport> {
  return invokeNative<ImageProcessReport>("img_edit", params);
}

export async function imgWatermarkTextBatch(params: {
  inputPaths: string[];
  outputDir: string;
  options: {
    text: string;
    fontSize: number;
    colorHex: string;
    opacity: number;
    angleDeg: number;
    position: string;
    margin: number;
    format: OutputImageFormat;
    quality: number;
  };
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport[]> {
  return invokeNative<ImageProcessReport[]>("img_watermark_text_batch", params);
}

export async function imgWatermarkImageBatch(params: {
  inputPaths: string[];
  outputDir: string;
  options: {
    watermarkPath: string;
    scalePercent: number;
    opacity: number;
    position: string;
    margin: number;
    format: OutputImageFormat;
    quality: number;
  };
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport[]> {
  return invokeNative<ImageProcessReport[]>("img_watermark_image_batch", params);
}

export async function imgStripMetadata(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  formatOverride: OutputImageFormat | null;
  quality: number;
  overwritePolicy: OverwritePolicy;
}): Promise<StripMetadataReport> {
  return invokeNative<StripMetadataReport>("img_strip_metadata", params);
}

export async function imgExtractGifFrames(params: {
  inputPath: string;
  outputDir: string;
  baseName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string[]> {
  return invokeNative<string[]>("img_extract_gif_frames", params);
}

export async function imgCreateIco(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  sizes: number[];
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport> {
  return invokeNative<ImageProcessReport>("img_create_ico", params);
}

export async function imgCreateContactSheet(params: {
  inputPaths: string[];
  outputDir: string;
  outputName: string;
  columns: number;
  cellWidth: number;
  cellHeight: number;
  gap: number;
  bgHex: string;
  format: OutputImageFormat;
  quality: number;
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport> {
  return invokeNative<ImageProcessReport>("img_create_contact_sheet", params);
}

export async function imgAddBorder(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  top: number;
  right: number;
  bottom: number;
  left: number;
  colorHex: string;
  format: OutputImageFormat;
  quality: number;
  overwritePolicy: OverwritePolicy;
}): Promise<ImageProcessReport> {
  return invokeNative<ImageProcessReport>("img_add_border", params);
}
