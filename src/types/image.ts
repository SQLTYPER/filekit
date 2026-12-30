export type OutputImageFormat = "png" | "jpg" | "webp" | "bmp" | "tiff" | "gif" | "ico";
export type ResizeMode = "fit" | "fill" | "stretch";

export interface ExifEntry {
  tag: string;
  value: string;
  isGps: boolean;
}

export interface ImageInfo {
  path: string;
  fileName: string;
  fileSizeBytes: number;
  detectedFormat: string;
  width: number;
  height: number;
  colorModel: string;
  hasAlpha: boolean;
  isAnimated: boolean;
  frameCount: number;
  hasGpsMetadata: boolean;
  exifEntries: ExifEntry[];
  cameraSummary: string | null;
}

export interface ImageProcessReport {
  outputPath: string;
  originalBytes: number;
  outputBytes: number;
  savedBytes: number;
  savedPercent: number;
  width: number;
  height: number;
  format: string;
  targetMet: boolean | null;
  warning: string | null;
}

export interface StripMetadataReport {
  outputPath: string;
  originalBytes: number;
  outputBytes: number;
  exifTagsBefore: number;
  exifTagsAfter: number;
  gpsRemoved: boolean;
  method: string;
}

export interface ImageCompareReport {
  firstName: string;
  secondName: string;
  firstWidth: number;
  firstHeight: number;
  secondWidth: number;
  secondHeight: number;
  firstBytes: number;
  secondBytes: number;
  dimensionsMatch: boolean;
  meanAbsDiff: number;
  rmse: number;
  percentPixelsDiffering: number;
  maxChannelDiff: number;
  diffPreviewDataUrl: string | null;
}
