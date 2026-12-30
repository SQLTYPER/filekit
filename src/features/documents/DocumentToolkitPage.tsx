import { Type } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { DOCUMENT_TOOLKIT_SPEC } from "./documents.config";

export function DocumentToolkitPage() {
  return <ToolkitPlaceholder spec={DOCUMENT_TOOLKIT_SPEC} icon={Type} />;
}
