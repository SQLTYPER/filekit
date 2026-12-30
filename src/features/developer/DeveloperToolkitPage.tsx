import { Code2 } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { DEVELOPER_TOOLKIT_SPEC } from "./developer.config";

export function DeveloperToolkitPage() {
  return <ToolkitPlaceholder spec={DEVELOPER_TOOLKIT_SPEC} icon={Code2} />;
}
