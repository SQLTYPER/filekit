import { FolderKanban } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { FILE_MANAGEMENT_SPEC } from "./file-management.config";

export function FileManagementPage() {
  return <ToolkitPlaceholder spec={FILE_MANAGEMENT_SPEC} icon={FolderKanban} />;
}
