# Changelog

## [0.9.0] — 2026-12-31
### Added
- **Phase 0 & 1**: Tauri 2 + React 19 + Rust foundation, least-privilege ACL, strict CSP, magic-byte file detection, unified `ProcessingRegistry`, isolated temp storage, Command Palette (`Ctrl+K`).
- **Phase 2 — PDF Toolkit**: Pure-Rust `lopdf` + `hayro` inspection, thumbnails, merge/split/extract/delete/reorder/rotate/duplicate, PDF↔images, text extraction, compression, metadata/watermark/page numbers/headers/annotations, AES-256 protect/unlock, repair, compare, signature inspection.
- **Phase 3 — Image Toolkit**: Batch convert (PNG/JPG/WebP/BMP/TIFF/GIF/ICO), compression w/ target KB, resize, crop/edit/tonal/borders w/ preview, text & image watermarks, EXIF/GPS read & lossless strip, pixel compare heatmap, GIF frames, multi-res ICO, contact sheets.
- **Phase 4 — Archive & File Management**: Zip-slip/symlink/bomb-guarded archive inspect/extract/create/modify (ZIP AES-256, 7Z, TAR/GZ/BZ2/XZ); batch rename + undo, dry-run organizer, SHA-256 duplicate finder, manifest split/join, hashes, copy/move/confirmed delete, folder analysis.
- **Phase 5 — Document Toolkit**: Batch converter, DOCX inspect/find-replace/metadata/tables→CSV/media, PPTX inspect/notes/media, ODT/EPUB/RTF text, XLSX/XLS/ODS inspect w/ formulas & CSV↔XLSX, CSV preview/clean/filter/sort/merge/split, text editor/encoding, sandboxed Markdown preview w/ lint warnings, JSON inspection export.
- **Phase 6 — Developer Utilities**: Offline JSON Formatter & Validator (line/col errors), Base64 (text + 4 MiB file↔b64), URL encode/decode & query inspector, SHA-256/SHA-512 hashing & verify, CSPRNG UUID v4 generator, local SVG/PNG QR Code generator (verified via independent `rqrr` decoder).
- **Phase 7 — Audio & Video Toolkit**: Zero-shell local FFmpeg/FFprobe engine, video/audio convert & compress, trim/rotate/flip/crop/speed/merge/split, frame PNG snapshot, palette GIF, subtitles (SRT/ASS/VTT/mux/strip), audio effects & tags, custom binary paths in Settings.
- **Phase 8 — OCR & Extraction Toolkit**: PDF scanned-page detection, optional local Tesseract OCR w/ preprocessing & TSV confidence, unified document/structured-data extraction, safe ZIP text entry preview (256 KiB cap), unified metadata extractor w/ privacy alerts.
- **Phase 9 — Integration & UI Refinement**: Global Processing Queue Drawer, Global Notification Toasts bridged to job events, enhanced `Ctrl+K`, activated File Inspector.
- **Phase 10 — Release Engineering**: Version synchronized at `0.9.0`, NSIS + MSI Windows bundler config, security/audit docs, repeatable validation script.
