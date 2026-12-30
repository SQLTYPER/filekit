import type { ToolkitSpec } from "@/types/processing";

export const IMAGE_TOOLKIT_SPEC: ToolkitSpec = {
  id: "images",
  title: "Image Toolkit",
  tagline: "Local image conversion, optimization, editing, EXIF, and comparison.",
  overview:
    "Process PNG, JPG, WebP, BMP, TIFF, GIF (animated), and ICO locally in pure Rust using image, kamadak-exif, img-parts, and ab_glyph.",
  acceptedTypesLabel: ".png, .jpg, .jpeg, .webp, .bmp, .tif, .tiff, .gif, .ico",
  targetPhase: "Phase 3 · Active",
  operations: [
    {
      id: "image-convert",
      name: "Format Conversion",
      description: "Batch convert PNG, JPG, WebP, BMP, TIFF, animated GIF, and ICO.",
      acceptedExtensions: ["png", "jpg", "webp", "bmp", "tiff", "gif", "ico"],
      status: "planned",
    },
    {
      id: "image-compress",
      name: "Compression & Target Size",
      description: "Compress individually or in batch with honest target-size verification.",
      acceptedExtensions: ["png", "jpg", "webp"],
      status: "planned",
    },
    {
      id: "image-resize",
      name: "Resize (Fit / Fill / Stretch)",
      description: "Resize by pixels or percentage with aspect-ratio lock and no-upscale guard.",
      acceptedExtensions: ["png", "jpg", "webp", "bmp", "tiff"],
      status: "planned",
    },
    {
      id: "image-edit",
      name: "Crop, Rotate, Flip & Adjustments",
      description: "Live-preview brightness, contrast, saturation, exposure, blur, and sharpen.",
      acceptedExtensions: ["png", "jpg", "webp", "bmp", "tiff"],
      status: "planned",
    },
    {
      id: "image-watermark",
      name: "Text & Image Watermarks",
      description: "Batch overlay TrueType text or PNG logos with opacity, scale, and angle.",
      acceptedExtensions: ["png", "jpg", "webp"],
      status: "planned",
    },
    {
      id: "image-metadata",
      name: "EXIF Inspection & Lossless Strip",
      description: "Inspect camera/GPS tags and strip metadata containers with verification.",
      acceptedExtensions: ["jpg", "png", "webp", "tiff"],
      status: "planned",
    },
  ],
};
