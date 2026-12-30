import type { ToolkitSpec } from "@/types/processing";

export const IMAGE_TOOLKIT_SPEC: ToolkitSpec = {
  id: "images",
  title: "Image Toolkit",
  tagline: "Fast, offline image conversion and optimization.",
  overview:
    "Convert between PNG, JPG, and WebP, resize and crop with exact dimensions, compress outputs, strip EXIF metadata, and process batches locally.",
  acceptedTypesLabel: ".png, .jpg, .jpeg, .webp",
  targetPhase: "Phase 3 · Planned",
  operations: [
    {
      id: "image-convert",
      name: "Format Conversion",
      description: "Convert images between PNG, JPG, and WebP with explicit quality controls.",
      acceptedExtensions: ["png", "jpg", "jpeg", "webp"],
      status: "planned",
    },
    {
      id: "image-resize",
      name: "Resize",
      description: "Scale images by pixel dimensions or percentage while preserving aspect ratio.",
      acceptedExtensions: ["png", "jpg", "jpeg", "webp"],
      status: "planned",
    },
    {
      id: "image-crop",
      name: "Crop",
      description: "Trim images to custom regions or common aspect ratios locally.",
      acceptedExtensions: ["png", "jpg", "jpeg", "webp"],
      status: "planned",
    },
    {
      id: "image-compress",
      name: "Compress",
      description: "Reduce image footprint with before/after size comparison before saving.",
      acceptedExtensions: ["png", "jpg", "jpeg", "webp"],
      status: "planned",
    },
    {
      id: "image-strip-metadata",
      name: "Remove Metadata",
      description: "Strip EXIF, camera, and GPS location tags before sharing files.",
      acceptedExtensions: ["png", "jpg", "jpeg", "webp"],
      status: "planned",
    },
    {
      id: "image-batch",
      name: "Batch Processing",
      description: "Apply a consistent conversion or optimization pipeline across selected images.",
      acceptedExtensions: ["png", "jpg", "jpeg", "webp"],
      status: "planned",
    },
  ],
};
