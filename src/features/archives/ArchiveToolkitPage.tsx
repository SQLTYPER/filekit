import { Archive } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { ARCHIVE_TOOLKIT_SPEC } from "./archives.config";

export function ArchiveToolkitPage() {
  return <ToolkitPlaceholder spec={ARCHIVE_TOOLKIT_SPEC} icon={Archive} />;
}
