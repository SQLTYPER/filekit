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

## Phase 2 — PDF Toolkit — Complete
- Pure-Rust PDF engine using `lopdf` v0.48, `hayro` v0.10, `hayro-syntax` v0.10, `image` v0.25, and `base64` v0.22.
- Organization: merge, split, extract, delete, reorder, rotate, duplicate with drag-and-drop thumbnail grid.
- Conversion: PDF → PNG/JPG (DPI & quality), Images → PDF (fit/A4/Letter, RGBA flattening), PDF → text.
- Optimization: structural prune/compress with honest before/after byte report.
- Editing: metadata editor, watermark (opacity/angle/size), page numbers, headers/footers, sticky-note text annotations.
- Security & repair: AES-256 V5 protect/unlock (CSPRNG key, `load_with_password`), structural repair, PDF comparison, signature field inspection.
- Optional local Tesseract OCR integration (renders via `hayro` into isolated temp dir).
- Explicit gaps documented: cryptographic X.509 signing/verification and lossy image-stream downsampling are not yet implemented.

## Phase 3 — Image Toolkit — Complete
- Pure-Rust engine using `image` v0.25 (+ `ico`), `kamadak-exif` v0.6, `img-parts` v0.4, and `ab_glyph` v0.2.
- Batch conversion across PNG/JPG/WebP/BMP/TIFF/GIF (preserves animation)/ICO, alpha handling, compression with honest target KB binary search.
- Batch resizing (px/%, Fit/Fill/Stretch, aspect lock, no-upscale), editing (crop, rotate, flip, brightness, contrast, saturation, exposure, grayscale, blur, sharpen, borders) with real-time preview.
- Batch text & image watermarks, EXIF/GPS inspection & lossless verified container stripping, pixel-level comparison heatmap, GIF frame extraction, multi-resolution ICO, and contact sheet/collage builder.

## Phase 4 — Archive & File Management Toolkits — Complete
- Pure-Rust Archive engine (`zip` v9.10, `sevenz-rust2` v0.30, `tar`, `flate2`, `bzip2`, `lzma-rust2`) with ZIP Slip, UNC/drive-letter, symlink, case-collision, and streaming bomb protections.
- File Management engine (`sha2`, `sha1`, `md-5`, `hex`, `regex`, `walkdir`): batch rename + undo, dry-run organizer, SHA-256 duplicate finder, manifest-verified split/join, streaming hashes, copy/move/confirmed delete, folder analysis.
- RAR, ISO, and Windows Recycle Bin (`trash` crate flagged unmaintained) honestly documented as unsupported.

## Phase 5 — Document Toolkit — Complete
- Pure-Rust engine using `quick-xml` v0.43, `calamine` v0.41, `rust_xlsxwriter` v0.107, `pulldown-cmark` v0.13, `csv` v1.4, and `encoding_rs` v0.8 (reusing Phase 2 `lopdf` for PDF generation).
- Batch converter (DOCX/PPTX→TXT/MD/HTML/PDF, MD↔HTML, TXT/HTML→PDF, ODT/RTF/EPUB→TXT, XLSX/XLS/ODS→CSV/TSV/PDF, CSV/TSV→XLSX) with per-file progress, cancellation, output suffix naming, and passive LibreOffice detection.
- DOCX inspector (with hyperlinks), targeted XML find & replace, core metadata editor, comment removal, table→CSV export, plain-text export, embedded media extraction (`word/media/*`, `ppt/media/*`), PPTX slide + speaker notes inspector.
- Spreadsheet/CSV workstation (XLSX/XLS/ODS sheet preview + formula cell listing, CSV↔XLSX, input preview, clean/dedup/normalize/remove-empty-cols/filter/sort/delimiter/merge/split with flexible writer).
- Text stats & transforms, file loader + UTF-8 check, line-number gutter, encoding converter (UTF-8, Windows-1252, UTF-16LE/BE), sanitized CommonMark Markdown preview (`sandbox=""` iframe) + lint warnings + TOC/links/image refs + HTML→MD, unified read-only Document Inspector with JSON report & media export.
- Honestly documented gaps: legacy binary `.doc`, `PDF→DOCX`, full PPTX slide editing/rendering, and high-fidelity Office→PDF without optional LibreOffice.

## Phase 6 — Developer Toolkit — Complete
- All 7 offline tools activated: JSON Formatter & Validator (2/4/tab/minify, sort keys, exact line/col errors), Base64 (text + 4 MiB file↔b64 with UTF-8 validation), URL Encode/Decode & Query Inspector (RFC-3986 vs form `+`), SHA-256 & SHA-512 text/batch streaming file hashing & verification, CSPRNG UUID v4 generator (bulk 1–1,000, TXT/JSON export, validator), and local QR Code Generator (`qrcode` v0.14 SVG/PNG, Wi-Fi/vCard presets, verified by independent `rqrr` decoder).
- Strict privacy: zero network calls, zero telemetry, zero secret persistence/logging.

## Phase 7 — Audio & Video Toolkit — Complete
- Safe non-shell FFmpeg/FFprobe engine (`services/media/{mod,engine,probe,video,audio}.rs`) with custom executable path validation in Settings, encoder probing, GPLv3 license disclosure, streaming `-progress pipe:1` parsing, cooperative child-process cancellation, and atomic temp-file finalization.
- Video: convert (`mp4`/`mkv`/`mov`/`avi`/`webm`/`gif`/`mpeg`/`ts`/`3gp`), compress presets, trim, rotate, flip, crop, speed, remove/replace audio, merge, split, frame snapshot PNG, palette-optimized GIF creator, subtitle inspect/extract (`srt`/`ass`/`vtt`)/mux/strip.
- Audio: convert (`mp3`/`wav`/`flac`/`aac`/`m4a`/`ogg`/`opus`/`wma`/`aiff`) with lossless/lossy labels, trim, merge (differing sample rates), split, normalize/volume/fade/speed/reverse/silence-trim, metadata editor & stripper.
- Verified with real synthetic `lavfi` test media (40/40 Rust tests passing). Local `media-src blob:` CSP enabled; rich in-app waveform/video player scheduled for Phase 9 polish.

## Phase 8 — OCR & Extraction Toolkit — Complete
- Pure-Rust extraction hub (`services/ocr/{mod,engine,extract}.rs`) reusing Phases 1–7 without duplicating engines.
- PDF scanned-page detection (`lopdf`), unified document extraction, structured data extraction (JSON paths, XML elements/attrs, YAML keys, CSV columns, HTML/MD links), safe ZIP text entry preview (256 KiB + zip-slip guard), unified metadata inspector with real SHA-256 + GPS/author/mismatch alerts & JSON export.
- Optional local Tesseract OCR engine (custom `tesseract.exe` + `tessdata` config, preprocessing, real TSV confidence, searchable PDF output) and Whisper detection. Neither binary is installed on this machine; zero simulated OCR, zero cloud APIs, zero silent downloads.
- **Advanced Toolkit** (hex viewer, binary diff, container inspection) remains planned.

## Phase 9 — Integration & UI Refinement — Complete
- Audited full codebase (`PHASE_9_AUDIT.md`) and closed key integration gaps without rebuilding working toolkits.
- Added clickable header **Global Processing Queue Drawer** (`ProcessingQueueDrawer.tsx`) showing active jobs with live progress, cancel, Reveal in Explorer, and persistent history across route transitions.
- Added deduplicated, dismissible **Global Notification Toast Stack** (`notificationStore.tsx`) bridged directly to `JobRecord` terminal state transitions.
- Upgraded **Command Palette (`Ctrl+K`)** with Processing Queue action, recent files (routed to recommended toolkit), and favourite prioritization badges.
- Activated **File Inspector** (`InspectorPage.tsx`) reusing the verified `extract_metadata_report` backend (eliminated duplicate placeholder).
- **Advanced Toolkit** (hex viewer, binary diff) remains honestly marked planned.

## Phase 10 — Security, Performance & Release
- Full test suite, security & dependency audit, large-file benchmarks, offline check, Windows installer & release prep.
