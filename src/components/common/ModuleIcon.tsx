import type { SVGProps } from "react";
import {
  Binary,
  Code2,
  FileText,
  Files,
  FolderArchive,
  FolderKanban,
  FolderSearch,
  Image as ImageIcon,
  ScanText,
} from "lucide-react";
import type { ToolkitId } from "@/types/navigation";

export type ModuleIconComponent = (props: SVGProps<SVGSVGElement> & { size?: number | string }) => React.JSX.Element;

/**
 * Original 24×24 stroke icon matching Lucide's exact visual weight & proportions:
 * balanced audio waveform bars combined with a central play symbol.
 */
export function MediaWavePlayIcon({
  size = 24,
  className,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number | string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <line x1="3" y1="10" x2="3" y2="14" />
      <line x1="6.5" y1="7" x2="6.5" y2="17" />
      <polygon points="10 7.5 17 12 10 16.5 10 7.5" />
      <line x1="20.5" y1="9" x2="20.5" y2="15" />
    </svg>
  );
}

export const MODULE_ICONS: Record<ToolkitId, ModuleIconComponent> = {
  pdf: FileText as ModuleIconComponent,
  images: ImageIcon as ModuleIconComponent,
  archives: FolderArchive as ModuleIconComponent,
  documents: Files as ModuleIconComponent,
  developer: Code2 as ModuleIconComponent,
  media: MediaWavePlayIcon,
  ocr: ScanText as ModuleIconComponent,
  "file-management": FolderKanban as ModuleIconComponent,
  inspector: FolderSearch as ModuleIconComponent,
  advanced: Binary as ModuleIconComponent,
};
