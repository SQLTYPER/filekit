import { Binary } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { ADVANCED_TOOLKIT_SPEC } from "./advanced.config";

export function AdvancedToolkitPage() {
  return <ToolkitPlaceholder spec={ADVANCED_TOOLKIT_SPEC} icon={Binary} />;
}
