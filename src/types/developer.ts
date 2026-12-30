export interface JsonResult {
  valid: boolean;
  output: string;
  error: string | null;
  line: number | null;
  column: number | null;
}

export interface Base64Result {
  output: string;
  isValidUtf8: boolean;
  byteLen: number;
}

export interface UrlQueryResult {
  decoded: string;
  params: [string, string][];
}

export interface TextHashResult {
  algorithm: string;
  digest: string;
}

export interface FileHashItem {
  path: string;
  fileName: string;
  fileSizeBytes: number;
  sha256: string | null;
  sha512: string | null;
  verified: boolean | null;
  error: string | null;
}

export interface QrOptions {
  content: string;
  ecLevel: "L" | "M" | "Q" | "H";
  sizePx: number;
  fgHex: string;
  bgHex: string;
}

export interface QrOutput {
  svg: string;
  pngDataUrl: string;
  moduleCount: number;
}
