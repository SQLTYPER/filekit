import type { ToolkitSpec } from "@/types/processing";

export const DEVELOPER_TOOLKIT_SPEC: ToolkitSpec = {
  id: "developer",
  title: "Developer Toolkit",
  tagline: "Everyday encoding, hashing, formatting, and generators — fully offline.",
  overview:
    "Format and validate JSON, encode/decode Base64 and URLs, generate cryptographic hashes, UUIDs, and local QR codes without pasting secrets into websites.",
  acceptedTypesLabel: ".json, .txt, any text input",
  targetPhase: "Phase 5 · Planned",
  operations: [
    {
      id: "dev-json-format",
      name: "JSON Formatter",
      description: "Pretty-print or minify JSON payloads with clear indentation presets.",
      acceptedExtensions: ["json", "txt"],
      status: "planned",
    },
    {
      id: "dev-json-validate",
      name: "JSON Validator",
      description: "Validate JSON syntax locally with exact line and column diagnostics.",
      acceptedExtensions: ["json", "txt"],
      status: "planned",
    },
    {
      id: "dev-base64",
      name: "Base64 Encode / Decode",
      description: "Convert text or small binary inputs to and from Base64 offline.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "dev-url",
      name: "URL Encode / Decode",
      description: "Safely percent-encode and inspect query strings and URI components.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "dev-hashes",
      name: "SHA-256 & SHA-512 Hash",
      description: "Compute checksums for text or local files to verify data integrity.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "dev-uuid",
      name: "UUID Generator",
      description: "Generate cryptographically random UUID v4 identifiers in bulk.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "dev-qr",
      name: "QR Code Generator",
      description: "Render local SVG or PNG QR codes without calling external image APIs.",
      acceptedExtensions: [],
      status: "planned",
    },
  ],
};
