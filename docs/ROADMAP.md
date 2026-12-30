# FileKit Roadmap

All toolkits process files locally in Rust using the shared Phase 1 processing engine.

## Phase 0 — Existing Project Audit — Complete
- Inspected architecture, security modules, dependencies, and test baseline.
- Confirmed Rust (`1.101.0`), Cargo, Node, Vitest, and TypeScript toolchains.
- Documented security gaps (`autoCleanTempOnExit` wiring, symlink-first cleanup check, hardcoded `C:\` system prefixes, untracked `Cargo.lock`).

## Phase 1 — Foundation & Unified Processing Engine — Complete
- Upgraded `path_validation.rs` with dynamic Windows env-based system paths, `sanitize_output_filename`, reserved device name checks, `resolve_safe_output_path` (`fail`/`rename`/`overwrite`), and `validate_relative_entry_path`.
- Fixed `temp_storage.rs` symlink cleanup ordering and wired `auto_clean_on_exit` to Settings.
- Added zero-dependency 512-byte magic-byte content detector (`file_detection.rs`) with extension-mismatch detection and toolkit recommendations.
- Built unified `ProcessingRegistry` (`processing.rs`) with all 10 `ToolkitId`s, job lifecycle, cooperative cancellation, batch failure isolation, live progress event constant (`filekit://job-progress`), and atomic JSON history persistence.
- Added passive optional engine detection (`FFmpeg`, `Tesseract OCR`) and safe non-shell `reveal_in_explorer`.
- Expanded frontend navigation to all 14 sections (10 toolkits), multi-file import, selective Liquid Glass floating header/palette tokens, `Ctrl+K` Command Palette, Dashboard queue summary, Recent processing history, and `tauri-plugin-store`-backed workspace lists.

## Phase 2 — PDF Toolkit
- Organization (merge, split, extract, delete, reorder, rotate, duplicate, insert).
- Compression & optimization with before/after sizes.
- Conversion, editing utilities, metadata, protection, signatures, and thumbnail view.

## Phase 3 — Image Toolkit
- Convert, compress, resize, crop, rotate, flip, watermark, EXIF inspection/removal, batch pipeline, before/after preview.

## Phase 4 — Archive & File Management Toolkits
- ZIP / 7Z / TAR / GZ / BZ2 / XZ inspection, creation, extraction, integrity testing, password support, zip-slip protection.
- Bulk rename, batch organize, hash-verified duplicate detection, folder size analysis, split/join, Recycle Bin safe delete.

## Phase 5 — Document Toolkit
- DOCX / DOC / TXT / RTF / HTML / Markdown / ODT / CSV extraction, metrics, diff, conversion where locally supported.

## Phase 6 — Developer Toolkit
- JSON/XML/CSV format & validate, Base64/URL/HTML/Hex encode/decode, MD5/SHA-1/SHA-256/SHA-512 hashes, text transforms, UUID, Regex, JWT, timestamp, color converters.

## Phase 7 — Audio & Video Toolkit
- Optional local FFmpeg integration (post-license review) for video/audio conversion, compression, trimming, extraction, merging, and stream inspection.

## Phase 8 — OCR & Advanced Toolkits
- Optional local Tesseract OCR for images and scanned PDFs, structured exports.
- Hex viewer, binary diff, integrity verification, container structure inspection, large-file split/join.

## Phase 9 — Integration & UI Refinement
- Unified queue panel, dashboard polish, animations, keyboard workflows, responsive verification.

## Phase 10 — Security, Performance & Release
- Full test suite, security & dependency audit, large-file benchmarks, offline check, Windows installer & release prep.
