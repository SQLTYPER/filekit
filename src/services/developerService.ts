import { open } from "@tauri-apps/plugin-dialog";
import { invokeNative, isNativeRuntime } from "@/services/native";
import type {
  Base64Result,
  FileHashItem,
  JsonResult,
  QrOptions,
  QrOutput,
  TextHashResult,
  UrlQueryResult,
} from "@/types/developer";
import type { OverwritePolicy } from "@/types/processing";

export async function pickAnyFilesForDev(multiple = false): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple,
    directory: false,
    title: multiple ? "Select file(s)" : "Select a file",
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickJsonOrTextFile(): Promise<string | null> {
  if (!isNativeRuntime()) return null;
  const selected = await open({
    multiple: false,
    directory: false,
    title: "Select a JSON or text file",
    filters: [{ name: "JSON / Text", extensions: ["json", "txt"] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function devFormatJson(
  input: string,
  indent: "2" | "4" | "tab" | "minify",
  sortKeys: boolean
): Promise<JsonResult> {
  return invokeNative<JsonResult>("dev_format_json", { input, indent, sortKeys });
}

export async function devValidateJson(input: string): Promise<JsonResult> {
  return invokeNative<JsonResult>("dev_validate_json", { input });
}

export async function devBase64EncodeText(input: string): Promise<Base64Result> {
  return invokeNative<Base64Result>("dev_base64_encode_text", { input });
}

export async function devBase64DecodeText(input: string): Promise<Base64Result> {
  return invokeNative<Base64Result>("dev_base64_decode_text", { input });
}

export async function devBase64EncodeFile(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<[string, number, number]> {
  return invokeNative<[string, number, number]>("dev_base64_encode_file", params);
}

export async function devBase64DecodeToFile(params: {
  b64Input: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<[string, number]> {
  return invokeNative<[string, number]>("dev_base64_decode_to_file", params);
}

export async function devUrlEncode(input: string, formMode: boolean): Promise<string> {
  return invokeNative<string>("dev_url_encode", { input, formMode });
}

export async function devUrlDecode(input: string, formMode: boolean): Promise<string> {
  return invokeNative<string>("dev_url_decode", { input, formMode });
}

export async function devParseUrlQuery(input: string): Promise<UrlQueryResult> {
  return invokeNative<UrlQueryResult>("dev_parse_url_query", { input });
}

export async function devHashText(input: string, algorithm: "sha256" | "sha512"): Promise<TextHashResult> {
  return invokeNative<TextHashResult>("dev_hash_text", { input, algorithm });
}

export async function devHashFiles(
  paths: string[],
  expected?: string
): Promise<FileHashItem[]> {
  return invokeNative<FileHashItem[]>("dev_hash_files", {
    paths,
    expected: expected?.trim() || null,
  });
}

export async function devGenerateUuids(count: number): Promise<string[]> {
  return invokeNative<string[]>("dev_generate_uuids", { count });
}

export async function devValidateUuid(value: string): Promise<boolean> {
  return invokeNative<boolean>("dev_validate_uuid", { value });
}

export async function devGenerateQr(options: QrOptions): Promise<QrOutput> {
  return invokeNative<QrOutput>("dev_generate_qr", { options });
}

export async function devExportQr(params: {
  options: QrOptions;
  format: "svg" | "png";
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("dev_export_qr", params);
}

export async function devExportTextOutput(params: {
  content: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("dev_export_text_output", params);
}
