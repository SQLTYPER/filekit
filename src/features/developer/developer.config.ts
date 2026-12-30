import type { ToolkitSpec } from "@/types/processing";

export const DEVELOPER_TOOLKIT_SPEC: ToolkitSpec = {
  id: "developer",
  title: "Developer Toolkit",
  tagline: "Everyday encoding, hashing, formatting, and generators — fully offline.",
  overview:
    "Format and validate JSON, encode/decode Base64 and URLs, compute SHA-256/SHA-512 integrity hashes, generate CSPRNG UUID v4 values, and render local QR codes without network calls.",
  acceptedTypesLabel: ".json, .txt, any local file or text input",
  targetPhase: "Available · Local-only",
  operations: [
    {
      id: "dev-json-format",
      name: "JSON Formatter",
      description: "Pretty-print or minify JSON payloads with 2/4/tab presets and optional key sorting.",
      acceptedExtensions: ["json", "txt"],
      status: "available",
    },
    {
      id: "dev-json-validate",
      name: "JSON Validator",
      description: "Validate JSON syntax locally with exact line and column diagnostics.",
      acceptedExtensions: ["json", "txt"],
      status: "available",
    },
    {
      id: "dev-base64",
      name: "Base64 Encode / Decode",
      description: "Convert text or small binary files (up to 4 MiB) with UTF-8 validation.",
      acceptedExtensions: [],
      status: "available",
    },
    {
      id: "dev-url",
      name: "URL Encode / Decode",
      description: "Distinguish RFC-3986 component vs form query encoding and parse parameters.",
      acceptedExtensions: [],
      status: "available",
    },
    {
      id: "dev-hashes",
      name: "SHA-256 & SHA-512 Hash",
      description: "Compute streaming integrity checksums for text or batch files with verification.",
      acceptedExtensions: [],
      status: "available",
    },
    {
      id: "dev-uuid",
      name: "UUID Generator",
      description: "Generate CSPRNG UUID v4 identifiers in bulk, validate, copy, and export TXT/JSON.",
      acceptedExtensions: [],
      status: "available",
    },
    {
      id: "dev-qr",
      name: "QR Code Generator",
      description: "Render local SVG or PNG QR codes for text, URLs, Wi-Fi, and contacts offline.",
      acceptedExtensions: [],
      status: "available",
    },
  ],
};
