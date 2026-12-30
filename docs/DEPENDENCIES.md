# FileKit Dependencies

Every dependency is reviewed for offline operation, Windows compatibility, licensing, security, and binary size before introduction.

## Active Rust Dependencies (`src-tauri/Cargo.toml`)

| Crate | Purpose | License | Offline |
| --- | --- | --- | --- |
| `tauri` v2 | Desktop shell, IPC, capability ACL, CSP | MIT / Apache-2.0 | Yes |
| `tauri-build` v2 | Compile-time resource & schema generation | MIT / Apache-2.0 | Yes |
| `tauri-plugin-dialog` v2 | Native Windows file & directory pickers | MIT / Apache-2.0 | Yes |
| `tauri-plugin-store` v2 | App-scoped JSON preference & workspace persistence | MIT / Apache-2.0 | Yes |
| `serde` / `serde_json` | Typed IPC & processing history serialization | MIT / Apache-2.0 | Yes |
| `thiserror` v2 | Structured error types for path validation | MIT / Apache-2.0 | Yes |
| `uuid` v1 (`v4`) | Job IDs & CSPRNG bytes for AES-256 PDF keys | MIT / Apache-2.0 | Yes |
| `lopdf` v0.48 (`embed_image`) | PDF inspection, merge, split, transform, edit, text extraction, metadata, AES-256 encrypt/decrypt, repair | MIT | Yes |
| `hayro` v0.10 + `hayro-syntax` v0.10 | Pure-Rust CPU PDF rendering for live thumbnails, preview, PDF→PNG/JPG, OCR rasterization (`#![forbid(unsafe_code)]`) | Apache-2.0 / MIT | Yes |
| `image` v0.25 (`png, jpeg, webp, bmp, tiff, gif, ico`) | Decoding, encoding, resize, crop, rotate, flip, tonal edits, animated GIF frames | MIT / Apache-2.0 | Yes |
| `base64` v0.22 | Compact JPEG/PNG preview data URL encoding without weakening CSP | MIT / Apache-2.0 | Yes |
| `kamadak-exif` v0.6 | Pure-Rust EXIF & GPS metadata reading | BSD-2-Clause | Yes |
| `img-parts` v0.4 | Lossless container-level metadata stripping (JPEG/PNG/WebP) | MIT / Apache-2.0 | Yes |
| `ab_glyph` v0.2 | Pure-Rust TrueType glyph rasterization for text watermarks using OS fonts | Apache-2.0 | Yes |
| `zip` v9.10 (`aes-crypto, deflate-flate2-zlib-rs, time`) | ZIP creation/extraction/modification + WinZip AE-2 AES-256 encryption | MIT | Yes |
| `sevenz-rust2` v0.30 (`aes256, compress, util`) | Pure-Rust 7Z inspection/extraction with AES-256 support | Apache-2.0 | Yes |
| `tar` v0.4 + `flate2` v1.2 + `bzip2` v0.6 (`libbz2-rs-sys`) + `lzma-rust2` v0.27 | Pure-Rust TAR, GZ, BZ2, XZ archives (zero C deps) | MIT / Apache-2.0 | Yes |
| `sha2` v0.11, `sha1` v0.11, `md-5` v0.11, `hex` v0.4 | Streaming cryptographic hashing & verification | MIT / Apache-2.0 | Yes |
| `regex` v1.13 + `walkdir` v3.1 | Linear-time regex rename rules & symlink-safe traversal | MIT / Apache-2.0 | Yes |
| `quick-xml` v0.43 | Streaming XML inspection & targeted DOCX text-node replacement (32 MiB bomb guard) | MIT | Yes |
| `calamine` v0.41 | Pure-Rust XLSX, XLS, and ODS workbook inspection (values + formulas) | MIT | Yes |
| `rust_xlsxwriter` v0.107 | Pure-Rust XLSX workbook generation from CSV/TSV | MIT / Apache-2.0 | Yes |
| `pulldown-cmark` v0.13 | CommonMark parser for Markdown analysis & safe HTML generation (raw HTML stripped) | MIT | Yes |
| `csv` v1.4 | Flexible streaming CSV/TSV reader & writer | Unlicense / MIT | Yes |
| `encoding_rs` v0.8 | Character encoding conversion (UTF-8, Windows-1252, UTF-16LE/BE) | Apache-2.0 / MIT | Yes |
| `qrcode` v0.14 (`svg, image`) | Pure-Rust local SVG & PNG QR code generation (zero network) | MIT / Apache-2.0 | Yes |
| `rqrr` v0.10 *(dev-only)* | Independent local QR decoder used in automated tests | MIT | Yes |

## Active Frontend Dependencies (`package.json`)

| Package | Purpose | License | Offline |
| --- | --- | --- | --- |
| `react` / `react-dom` v19 | UI rendering | MIT | Yes |
| `@tauri-apps/api` v2 | Typed IPC, window controls, events, drag-drop | MIT / Apache-2.0 | Yes |
| `@tauri-apps/plugin-dialog` v2 | Native file/folder dialog bindings | MIT / Apache-2.0 | Yes |
| `@tauri-apps/plugin-store` v2 | Local key-value store bindings | MIT / Apache-2.0 | Yes |
| `motion` v15 | Fluid UI transitions honoring `reducedMotion="user"` | MIT | Yes |
| `lucide-react` | Consistent local SVG icons | ISC | Yes |
| `tailwindcss` v4 / `@tailwindcss/vite` | Utility styling | MIT | Yes |
| `class-variance-authority`, `clsx`, `tailwind-merge` | UI primitive variants & class merging | Apache-2.0 / MIT | Yes |

## Optional / Planned External Dependencies

| Phase | Module | Candidate Library / Engine | Notes |
| --- | --- | --- | --- |
| 2 / 8 | OCR | External `Tesseract OCR` (optional PATH or custom path) | Apache-2.0. Not detected on this machine; never bundled or silently downloaded |
| 8 | Speech Recognition | External `whisper-cli` / `whisper` (optional PATH or custom path) | Not detected on this machine; cloud transcription is never used |
| 3 | Images | `kamadak-exif` (reuses `image` v0.25) | EXIF inspection & stripping |
| 4 | Archives | `zip`, `tar`, `flate2`, `bzip2`, `xz2`, `sevenz-rust` | Enforced via `validate_relative_entry_path` |
| 5 | Documents | `pulldown-cmark`, `quick-xml`, `csv` | Pure Rust parsers |
| 6 | Developer | `sha2`, `sha1`, `md-5`, `hex`, `regex`, `qrcode` | Local RustCrypto & formatters |
| 7 | Audio & Video | External `FFmpeg` + `FFprobe` (user-installed or custom path) | Invoked safely via explicit arg arrays (zero shell). Tested local build: `N-127043` (`--enable-gpl --enable-version3`, GPLv3). Never bundled or redistributed by FileKit. |
