import { Image as ImageIcon } from "lucide-react";
import { ToolkitPlaceholder } from "@/components/common/ToolkitPlaceholder";
import { IMAGE_TOOLKIT_SPEC } from "./images.config";

export function ImageToolkitPage() {
  return <ToolkitPlaceholder spec={IMAGE_TOOLKIT_SPEC} icon={ImageIcon} />;
}
