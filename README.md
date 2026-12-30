# FileKit

**Every file. Every tool. One place.**

FileKit is a privacy-first Windows desktop file utility built with **Tauri 2**, **React**, **TypeScript**, **Tailwind CSS**, and **Rust**.

> **Your files stay on your device.**
> No mandatory accounts, no cloud storage, no online file conversion, no analytics, and no telemetry.

---

## Screenshots

_Screenshots will be added once the initial Windows desktop binary is captured and subsequent visual milestones (including the Liquid Glass pass) land._

---

## Current Status — v0.9.0 (Release Candidate)

FileKit now ships working, local-first native Rust engines across **9 active toolkits**, integrated with a global Processing Queue drawer, real-time notifications, enhanced `Ctrl+K` Command Palette, and local-only settings.

### Implemented Toolkits
- **PDF Toolkit** — Inspect, live thumbnails (`hayro`), merge/split/extract/delete/reorder/rotate/duplicate, PDF↔images, text extraction, optimize/compress, metadata/watermarks/page numbers/headers/annotations, AES-256 protect/unlock, repair, compare, signature inspection.
- **Image Toolkit** — Batch convert (`PNG`, `JPG`, `WebP`, `BMP`, `TIFF`, `GIF`, `ICO`), compression with target KB, resize, crop/edit/tonal/borders with preview, text & image watermarks, EXIF/GPS inspection & lossless strip, pixel compare heatmap, GIF frame extraction, multi-res ICO, contact sheets.
- **Archive Toolkit** — Zip-slip/symlink/bomb-guarded inspect, integrity check, extract, create (`ZIP` AES-256, `TAR`, `TAR.GZ`, `TAR.BZ2`, `TAR.XZ`), and safe copy-on-write ZIP modification.
- **File Management** — Batch rename (+ regex, collisions, undo), dry-run organizer, streaming SHA-256 duplicate finder, manifest-verified split/join, hashes, copy/move/confirmed delete, folder analysis.
- **Document Toolkit** — Batch converter, DOCX inspect/find-replace/metadata/tables→CSV/TXT/media, PPTX inspect/notes/media, ODT/EPUB/RTF text, XLSX/XLS/ODS inspect w/ formulas & CSV↔XLSX, CSV preview/clean/filter/sort/merge/split, text editor/encoding, sandboxed Markdown preview w/ lint warnings.
- **Developer Utilities** — Offline JSON Formatter & Validator (line/col errors), Base64 (text + 4 MiB file↔b64), URL encode/decode & query inspector, SHA-256/SHA-512 hashing & verify, CSPRNG UUID v4 generator, local SVG/PNG QR Code generator.
- **Audio & Video Toolkit** — Zero-shell integration with user-installed local **FFmpeg / FFprobe** (`mp4`/`mkv`/`mov`/`avi`/`webm`/`gif`/`mpeg`/`ts`/`3gp`, `mp3`/`wav`/`flac`/`aac`/`m4a`/`ogg`/`opus`/`wma`/`aiff`), editing, subtitles, tags, and compression presets.
- **OCR & Extraction Toolkit** — Pure-Rust PDF scanned-page detection, document/structured extraction (`JSON`/`XML`/`YAML`/`CSV`/`HTML`/`MD`), safe ZIP text entry preview, plus optional local **Tesseract OCR** & **Whisper** configuration.
- **File Inspector** — Magic-byte MIME detection, extension mismatch warnings, streaming SHA-256, EXIF/GPS, PDF/Office/FFprobe metadata, privacy alerts, JSON report export.

### Planned / Optional
- **Advanced Toolkit** (hex viewer, binary diff) remains planned.
- Optional external engines (**FFmpeg**, **Tesseract OCR**, **LibreOffice**, **Whisper**) are never bundled or auto-downloaded; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md).

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Desktop Runtime | Tauri 2 |
| Native Backend | Rust (2021 edition) |
| Frontend | React 19, TypeScript 5.9, Vite 8 |
| Styling | Tailwind CSS v4, CSS custom properties, `light-dark()`, shadcn/ui-style primitives |
| Animation | Motion for React (`motion`) |
| Icons | Lucide React |
| Local Persistence | `@tauri-apps/plugin-store` (`filekit-settings.json`) |
| Native Dialogs | `@tauri-apps/plugin-dialog` |
| Unit Tests | Vitest (frontend), Cargo test (Rust) |

---

## Installation & Setup

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for full Windows prerequisites (Node.js, Rustup, Visual Studio C++ Build Tools, WebView2).

```bash
npm install
```

### Development Commands

```bash
# Run the frontend UI dev server (http://localhost:1420)
npm run dev

# Run the native Tauri Windows desktop application in dev mode
npm run tauri:dev

# Type-check frontend TypeScript
npm run typecheck

# Run frontend unit tests
npm test

# Run Rust backend unit tests
cargo test --manifest-path src-tauri/Cargo.toml
```

### Production Build Commands

```bash
# Build frontend production bundle (dist/)
npm run build

# Build the native Windows desktop app and installer bundle
npm run tauri:build
```

---

## Privacy Philosophy

FileKit processes files locally and never uploads user content to external servers. Read the full privacy architecture, permissions, temporary file rules, and limitations in [docs/PRIVACY.md](docs/PRIVACY.md).

---

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for planned phases covering PDF, Image, Archive, Developer, Document, and File Inspector toolkits.
