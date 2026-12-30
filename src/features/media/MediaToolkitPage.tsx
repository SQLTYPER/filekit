import { Film } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { MEDIA_TOOLKIT_SPEC } from "./media.config";

export function MediaToolkitPage() {
  return <ToolkitPlaceholder spec={MEDIA_TOOLKIT_SPEC} icon={Film} />;
}
