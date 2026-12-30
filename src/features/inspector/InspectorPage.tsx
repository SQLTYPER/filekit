import { FolderSearch } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { INSPECTOR_TOOLKIT_SPEC } from "./inspector.config";

export function InspectorPage() {
  return <ToolkitPlaceholder spec={INSPECTOR_TOOLKIT_SPEC} icon={FolderSearch} />;
}
