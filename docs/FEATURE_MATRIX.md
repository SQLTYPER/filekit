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
| **Image — Batch convert (PNG/JPG/WebP/BMP/TIFF/GIF/ICO)** | Implemented | Preserves alpha where supported & animated GIF→GIF frames |
| **Image — Compress & target KB search** | Implemented | Honest `targetMet` check (lossy tuning for JPEG) |
| **Image — Batch resize (Fit/Fill/Stretch, %, no-upscale)** | Implemented | Lanczos3 resampling |
| **Image — Edit (crop, rotate, flip, tonal, blur, sharpen, border)** | Implemented | Real-time preview synced with Rust export |
| **Image — Batch text & image watermarks** | Implemented | `ab_glyph` OS TrueType font + PNG/logo overlay |
| **Image — EXIF/GPS inspection & lossless strip** | Implemented | `kamadak-exif` read + `img-parts` strip with post-write verification |
| **Image — Pixel-level compare & heatmap** | Implemented | MAE, RMSE, % pixels differing, max channel delta |
| **Image — Animated GIF frames, multi-res ICO, contact sheet** | Implemented | Pure Rust |
| **Image — Lossy WebP & selective GPS-only EXIF rewrite** | Unsupported | Pure-Rust `image-webp` encodes lossless; stripping removes full EXIF container losslessly |
| **Archive — Inspect & Integrity (ZIP, 7Z, TAR, TAR.GZ/BZ2/XZ, GZ, BZ2, XZ)** | Implemented | Read-only stream verification & security audit |
| **Archive — Safe Extract (all or selected, zip-slip/symlink/bomb guards)** | Implemented | Configurable size, file, entry, and depth limits |
| **Archive — Create ZIP (AES-256), TAR, TAR.GZ, TAR.BZ2, TAR.XZ** | Implemented | Comments, excludes, compression level |
| **Archive — Modify ZIP safely (copy-on-write)** | Implemented | Remove/rename/add entries into a new ZIP |
| **Archive — RAR & ISO** | Unsupported | Excluded for licensing/library scope; not falsely advertised |
| **File Mgmt — Batch Rename + Regex + Collision Guard + Undo** | Implemented | Live before/after preview |
| **File Mgmt — Dry-Run Organizer (ext, type, created/mod month)** | Implemented | Copy default or explicit move |
| **File Mgmt — Duplicate Finder (size bucket + streaming SHA-256)** | Implemented | Manual selection + confirmation required to delete |
| **File Mgmt — Split & Join with SHA-256 Manifest** | Implemented | Detects missing or corrupted parts before output |
| **File Mgmt — Hash/Verify, Copy/Move, Confirmed Delete, Folder Stats** | Implemented | MD5 / SHA-1 / SHA-256 / SHA-512; Recycle Bin crate omitted (unmaintained) |
| **Document — Converter (DOCX/PPTX/ODT/EPUB/RTF/MD/HTML/TXT/XLSX/CSV/TSV)** | Implemented | Per-file progress, cancel, suffix naming; pure-Rust `lopdf` PDFs (optional LibreOffice) |
| **Document — Word (DOCX) inspect, find/replace, metadata edit, tables→CSV, TXT, media** | Implemented | Streaming `quick-xml`; copies untouched ZIP parts verbatim; hyperlinks shown |
| **Document — Spreadsheets (XLSX/XLS/ODS inspect + formulas + CSV↔XLSX + clean/filter/sort/merge/split)** | Implemented | `calamine` + `rust_xlsxwriter` + `csv` (flexible writer, input preview, remove empty cols) |
| **Document — Text tools, line #s, UTF-8 check, encoding, sanitized Markdown + lint + HTML→MD** | Implemented | `encoding_rs` + `pulldown-cmark`; raw HTML stripped + `sandbox=""` iframe preview |
| **Document — Presentations (PPTX inspect, notes, media extract, TXT/MD/PDF export)** | Implemented | No slide editing, animations, or visual layout rendering |
| **Document — Legacy DOC binary / PDF→DOCX / full RTF styling** | Unsupported | Not implemented in pure Rust; honestly reported |
| **Developer — JSON Formatter & Validator (indent, minify, sort keys, line/col)** | Implemented | `serde_json`; file import & export, zero secret logging |
| **Developer — Base64 (text & binary file up to 4 MiB, UTF-8 check)** | Implemented | `base64` v0.22; rejects invalid UTF-8 on text decode |
| **Developer — URL Encode / Decode & Query Inspector** | Implemented | Pure Rust; distinguishes RFC-3986 `%20` vs form `+` |
| **Developer — SHA-256 & SHA-512 Checksum Hashing & Verification** | Implemented | `sha2` streaming for files; batch hashing & digest compare |
| **Developer — UUID v4 Generator & Validator (CSPRNG, bulk 1–1000)** | Implemented | `uuid` v1 (`v4`); copy one/all, export TXT/JSON |
| **Developer — Local QR Code Generator (SVG & PNG, Wi-Fi/vCard)** | Implemented | `qrcode` v0.14; verified decodable by independent `rqrr` |
| **Media — Engine (FFmpeg / FFprobe detection, custom path, license info)** | Implemented | Zero-shell execution, `-progress pipe:1`, cancel kills child process |
| **Media — Video convert/compress (MP4/MKV/MOV/AVI/WebM/GIF/MPEG/TS/3GP)** | Implemented | Presets (`high`/`balanced`/`small`), CRF/FPS/height, honest size report |
| **Media — Video edit (trim, rotate, flip, crop, speed, audio replace/remove)** | Implemented | Plus merge, split, frame PNG snapshot, palette-optimized GIF creator |
| **Media — Subtitles (inspect, extract SRT/ASS/VTT, mux external, strip)** | Implemented | Via FFprobe + FFmpeg copy/mov_text |
| **Media — Audio suite (MP3/WAV/FLAC/AAC/M4A/OGG/Opus/WMA/AIFF)** | Implemented | Convert, lossless/lossy labels, trim, merge differing rates, split, effects, tags |
| **Media — Built-in video/audio waveform player & batch queue retry UI** | Partial / Pending | Local `media-src blob:` CSP enabled; full player/waveform pending Phase 9 |
| **OCR — Image OCR & Searchable PDF** | Optional Engine | Implemented via `tesseract` + preprocessing + real TSV confidence (not installed on host) |
| **OCR — PDF Text & Scanned-Page Detection** | Implemented | Pure-Rust `lopdf` page-by-page coverage report; page-range OCR requires Tesseract |
| **Extraction — Documents, Structured Data (JSON/XML/YAML/CSV/HTML/MD)** | Implemented | Reuses Phase 5 engines; key/value paths, links, headings, JSON export |
| **Extraction — Safe ZIP Text Entry Preview (256 KiB cap)** | Implemented | Enforces zip-slip traversal protection without full extraction |
| **Extraction — Unified Metadata Inspector & Privacy Alerts** | Implemented | Real SHA-256, dimensions, PDF/doc/media fields; GPS & author alerts |
| **Extraction — Local Speech-to-Text (Whisper)** | Unsupported (Not Installed) | Detection & config ready; no local binary present; zero cloud APIs |
| **Global Processing Queue Drawer & Header Activity Indicator** | Implemented | Slide-over queue persists across navigation; cancel, Reveal, clear |
| **Global Notification Toast Stack** | Implemented | Deduplicated, dismissible, auto-expiring job/action notifications |
| **File Inspector (magic bytes, mismatch, SHA-256, EXIF/GPS/PDF/Doc/Media)** | Implemented | Reuses `extract_metadata_report` + JSON export (no duplicate code) |
| **Command Palette (`Ctrl+K`)** | Implemented | Searches toolkits, favourites, recent files, Queue, theme & temp cleanup |
| Advanced Toolkit | Planned | Hex viewer / binary diff placeholder (honestly marked planned) |
