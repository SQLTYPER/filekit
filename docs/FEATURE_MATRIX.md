# FileKit Feature Support Matrix

Honest status of every module and capability as of **Phase 2 (PDF Toolkit)**.

| Capability | Status | Notes |
| --- | --- | --- |
| Tauri 2 shell, capabilities, CSP, magic-byte sniffer | Implemented | Phase 0 & 1 complete |
| Unified processing engine, batch isolation, history | Implemented | `ProcessingRegistry` + `filekit://job-progress` |
| Command Palette (`Ctrl+K`), themes, temp storage | Implemented | Persisted via `tauri-plugin-store` |
| **PDF — Inspect (count, dims, version, metadata)** | Implemented | `lopdf` v0.48 |
| **PDF — Live thumbnails & preview modal** | Implemented | Pure-Rust `hayro` v0.10 |
| **PDF — Merge, Split, Extract, Delete, Reorder, Rotate, Duplicate** | Implemented | Visual drag-and-drop + arrow controls |
| **PDF — PDF → PNG & PDF → JPG** | Implemented | `hayro` + `image` with DPI & JPG quality |
| **PDF — Images → PDF (PNG/JPG/WebP/BMP/TIFF/GIF)** | Implemented | RGBA flattened onto white |
| **PDF — PDF → Text extraction** | Implemented | Embedded text streams via `lopdf` |
| **PDF — Compress / Structural Optimize** | Implemented | Honest before/after byte report (no lossy image downsampling yet) |
| **PDF — Edit Metadata, Watermark, Page Numbers, Header/Footer, Sticky Note Annotation** | Implemented | Standard PDF streams & `/Annot /Text` |
| **PDF — AES-256 Password Protect & Unlock** | Implemented | PDF V5 encryption with CSPRNG 32-byte key |
| **PDF — Compare two PDFs** | Implemented | Metadata + per-page line diffs |
| **PDF — Structural Repair** | Implemented | Prunes orphans, drops empty streams, rebuilds xref |
| **PDF — Signature Field Inspection** | Partial | Reads `/Type /Sig` metadata only; cryptographic X.509 verification not yet supported |
| **PDF — Digital Signing (PKCS#7/X.509)** | Unsupported | Not implemented in Phase 2 |
| **PDF — Scanned PDF OCR** | Optional Engine | Works locally when `tesseract` is installed on PATH |
| Image Toolkit | Planned (Phase 3) | Scoped UI placeholder only |
| Archive Toolkit | Planned (Phase 4) | Scoped UI placeholder only |
| File Management Toolkit | Planned (Phase 4) | Scoped UI placeholder only |
| Document Toolkit | Planned (Phase 5) | Scoped UI placeholder only |
| Developer Toolkit | Planned (Phase 6) | Scoped UI placeholder only |
| Audio & Video Toolkit | Planned (Phase 7) | Scoped UI placeholder only |
| OCR & Extraction / Advanced Toolkits | Planned (Phase 8) | Scoped UI placeholder only |
