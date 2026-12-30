import { FileText } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { PDF_TOOLKIT_SPEC } from "./pdf.config";

export function PdfToolkitPage() {
  return <ToolkitPlaceholder spec={PDF_TOOLKIT_SPEC} icon={FileText} />;
}
