import { ScanText } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { OCR_TOOLKIT_SPEC } from "./ocr.config";

export function OcrToolkitPage() {
  return <ToolkitPlaceholder spec={OCR_TOOLKIT_SPEC} icon={ScanText} />;
}
