<div align="center">

<img src="src-tauri/icons/icon.png" alt="FileKit logo" width="96" height="96" />

# FileKit

### Every file. Every tool. One place.

A fast, privacy-first Windows desktop workstation for everyday file processing — built with **Tauri 2**, **Rust**, **React 19**, and **TypeScript**.

> **Your files stay on your device.**  
> No accounts · No cloud uploads · No telemetry · No ads

[![Version](https://img.shields.io/badge/version-1.0.0-548BFF?style=flat-square)](https://github.com/SQLTYPER/filekit/releases/tag/v1.0.0)
[![License: MIT](https://img.shields.io/badge/license-MIT-5BDBA4?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0078D4?style=flat-square)](#installation)
[![Rust](https://img.shields.io/badge/Rust-2021-DEA584?style=flat-square&logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![Tauri](https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white)](https://v2.tauri.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[Download v1.0.0](https://github.com/SQLTYPER/filekit/releases/tag/v1.0.0) · [Features](#features) · [Privacy First](#privacy-first) · [Build from Source](#build-from-source) · [Changelog](CHANGELOG.md)

</div>

---

## Screenshots

_Real desktop screenshots will be added to [`docs/screenshots/`](docs/screenshots/README.md) shortly (automated headless capture was unavailable in the release build environment, and no mockups or generated images are used)._

<!-- Uncomment once real captures are committed to docs/screenshots/:
![FileKit Dashboard](docs/screenshots/dashboard.png)

| PDF Toolkit | Image Toolkit |
| :---: | :---: |
| ![PDF Toolkit](docs/screenshots/pdf-toolkit.png) | ![Image Toolkit](docs/screenshots/image-toolkit.png) |

| Archive Toolkit | Document Toolkit |
| :---: | :---: |
| ![Archive Toolkit](docs/screenshots/archive-toolkit.png) | ![Document Toolkit](docs/screenshots/document-toolkit.png) |

| Developer Toolkit | Audio & Video |
| :---: | :---: |
| ![Developer Toolkit](docs/screenshots/developer-toolkit.png) | ![Audio & Video](docs/screenshots/media-toolkit.png) |

| OCR & Extraction | Settings |
| :---: | :---: |
| ![OCR & Extraction](docs/screenshots/ocr-toolkit.png) | ![Settings](docs/screenshots/settings.png) |
-->

---

## Features

FileKit **v1.0.0** includes **7 core colour-coded modules** plus **File Management** and **File Inspector** (9 active local processing suites):

### 1. PDF Toolkit — *Coral Red (`#FF777F`)*
Merge, split (single, every N pages, or custom ranges), extract, delete, reorder, rotate, and duplicate pages with drag-and-drop thumbnails, right-click menus, contextual multi-select toolbar, and working **Undo/Redo (`Ctrl+Z` / `Ctrl+Shift+Z`)**. Also supports PDF↔image rendering (`hayro`), lossless compression/optimization (`lopdf`), text extraction, metadata/watermarks/page numbers/headers/annotations, password protect/unlock, repair, comparison, and signature inspection.

### 2. Image Toolkit — *Electric Blue (`#62A5FF`)*
Batch convert (`PNG`, `JPG`, `WebP`, `BMP`, `TIFF`, `GIF`, `ICO`), compress with optional target KB and visual quality presets, resize with presets (`Social`, `Web`, `Email`, `Custom`), crop/rotate/flip/tonal adjustments/borders, text & image watermarks, EXIF/GPS inspection & lossless stripping, pixel comparison, GIF frame extraction, multi-resolution ICO creation, and contact sheets — with multi-select queue reordering and contextual toolbars.

### 3. Archive Toolkit — *Amber (`#F5B94F`)*
Inspect, test integrity, extract, and create `ZIP` (optional AES-256 encryption), `TAR`, `TAR.GZ`, `TAR.BZ2`, and `TAR.XZ` archives, plus safe copy-on-write ZIP modification — guarded against Zip-Slip path traversal, symlink escapes, and archive bombs.

### 4. Document Toolkit — *Soft Violet (`#BB91FF`)*
Convert and work with `DOCX`, `PPTX`, `ODT`, `EPUB`, `RTF`, `MD`, `HTML`, `TXT`, `XLSX`, `XLS`/`ODS` (read), `CSV`, and `TSV`. Includes DOCX inspect/find-replace/metadata/table-to-CSV export, spreadsheet formula inspection & CSV cleaning/filtering/sorting/merge/split, text encoding conversion, and sandboxed Markdown preview.

### 5. Developer Toolkit — *Emerald (`#5BDBA4`)*
Seven offline utilities: JSON Formatter, JSON Validator (exact line/column errors), Base64 encode/decode (text + 4 MiB file↔Base64), URL encode/decode & query inspector, SHA-256/SHA-512 hashing & verification, CSPRNG UUID v4 generator, and local SVG/PNG QR Code generator.

### 6. Audio & Video — *Rose Pink (`#F18BC9`)*
Zero-shell integration with user-installed local **FFmpeg / FFprobe** (`CREATE_NO_WINDOW`, explicit argument arrays). Supports video/audio conversion, visual compression presets (`CRF 20 / 24 / 30`), trimming, rotate/flip/crop/speed/merge/split, frame snapshots, palette GIFs, subtitle extraction/muxing/stripping, and media metadata inspection.

### 7. OCR & Extraction — *Cyan (`#55D6DC`)*
Pure-Rust PDF scanned-page detection, document/structured-data extraction (`JSON`, `XML`, `YAML`, `CSV`, `HTML`, `MD`), safe ZIP text entry preview (256 KiB cap), unified metadata inspector with privacy alerts, and optional local **Tesseract OCR** configuration for scanned PDFs and images.

### Additional Utilities
- **File Management** — Batch rename (+ regex, preview, undo), dry-run organizer, size-bucketed & pre-hashed streaming SHA-256 duplicate finder, manifest-verified split/join, hashes, copy/move/confirmed delete, and folder stats.
- **File Inspector** — Magic-byte signature sniffing, MIME detection, extension mismatch warnings, SHA-256 checksums, and JSON report export.

### Planned
- **Advanced Toolkit** (hex viewer & binary diff) is **Planned** and clearly labelled inside the app.

### Workspace & UX Highlights
- **Smart Dashboard** with Toolkits above the fold, customizable sections & card order, pinnable Quick Actions, Recent Files, and **Workflow Presets** (`filekit-presets.json`).
- **Universal Command Palette (`Ctrl+K`)** with match highlighting, categories, recent commands, focus restoration, and quick settings switches.
- **Offline Help Centre (`F1`)**, 6-step onboarding tour, 6 interactive walkthroughs, dismissible `SmartTip`s, friendly error translator, and safe confirmation dialogs.
- **Three Experience Levels** (`Beginner`, `Advanced`, `Power User`), 7 custom accent colour swatches, and Comfortable/Compact density.

---

## Privacy First

- **Local-only processing:** All core workflows run in Rust on your device. No files are uploaded to external servers.
- **No accounts, telemetry, or ads:** Zero analytics SDKs, zero tracking, zero mandatory sign-in.
- **Explicit access only:** Files are inspected only after you select or drop them — FileKit never scans your drives automatically.
- **Overwrite protection:** Default operations write to new files (`OverwritePolicy::Rename`); destructive deletions require confirmation.
- **Isolated temporary workspace:** Symlink-safe `TempStorageService` cleanup strictly scoped to FileKit's app-local data directory.
- **Least-privilege Tauri ACL & strict CSP:** No arbitrary shell or unrestricted network permissions in `src-tauri/capabilities/default.json`.

See [PRIVACY.md](PRIVACY.md), [docs/PRIVACY.md](docs/PRIVACY.md), and [SECURITY.md](SECURITY.md) for full details and OS notes (such as optional WebView2 bootstrapper installation).

---

## Installation

Download the latest Windows installer from the **[GitHub Releases](https://github.com/SQLTYPER/filekit/releases/tag/v1.0.0)** page:

- **Recommended (NSIS, per-user):** `FileKit_1.0.0_x64-setup.exe` (`9.41 MiB`)
- **Alternative (MSI):** `FileKit_1.0.0_x64_en-US.msi` (`12.84 MiB`)

Verify checksums against `SHA256SUMS.txt` attached to the release:

```powershell
Get-FileHash .\FileKit_1.0.0_x64-setup.exe -Algorithm SHA256
```

> **Note on Windows SmartScreen:** Unsigned open-source builds may show an "Unknown publisher" prompt on first run. Verify the SHA-256 checksum from the release page before proceeding.

**System Requirements:** Windows 10 (1809+) or Windows 11 (x64). Optional local engines (FFmpeg, Tesseract OCR, LibreOffice, Whisper) are never bundled or auto-downloaded.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Desktop Runtime | Tauri 2 |
| Native Backend | Rust 2021 (`opt-level = 3`, `lto = true`, `strip = true`) |
| Frontend | React 19, TypeScript 5.9, Vite 8 |
| Styling | Tailwind CSS v4, Graphite Midnight CSS tokens, `light-dark()`, Forced Colors |
| Animation | Motion for React (`reducedMotion="user"`) |
| Icons | Lucide React + custom 24×24 stroke SVG (`MediaWavePlayIcon`) |
| Local Persistence | `@tauri-apps/plugin-store` (`filekit-settings.json`, `filekit-presets.json`) |
| Testing | Vitest (frontend), Cargo test (Rust) |

---

## Build from Source

Prerequisites: Node.js 20+, Rustup (MSVC toolchain), Visual Studio C++ Build Tools, WebView2.

```powershell
git clone https://github.com/SQLTYPER/filekit.git
cd filekit
npm install

# Run desktop app in development mode
npm run tauri:dev

# Type check, frontend tests, and Rust tests
npm run typecheck
npm test
cargo test --manifest-path src-tauri/Cargo.toml

# Build production Windows release binary and installers (NSIS / MSI)
npm run tauri:build
```

---

## Project Structure

```text
filekit/
├── src/
│   ├── app/              # Root router, ErrorBoundary, routes
│   ├── components/       # UI primitives, layout shell, contextual toolbars, Help/Onboarding
│   ├── data/             # Module identities, shortcuts, help articles, presets, walkthroughs
│   ├── features/         # Dashboard, 7 core toolkits, File Mgmt, Inspector, Help, Settings
│   ├── hooks/            # Multi-select, Undo/Redo, theme, file selection
│   ├── services/         # Tauri IPC wrappers, settings & preset stores
│   ├── stores/           # Split AppState, Jobs, Settings & Notification contexts
│   ├── styles/           # Graphite Midnight design tokens & global CSS
│   └── utils/            # Motion springs, friendly error translator, validation
├── src-tauri/
│   ├── capabilities/     # Least-privilege Tauri 2 permissions
│   ├── icons/            # Windows & desktop application icons
│   └── src/
│       ├── commands/     # Typed IPC command handlers
│       ├── security/     # Path traversal & validation guards
│       └── services/     # Pure-Rust processing engines & temp storage
├── docs/                 # Privacy, roadmap, dependencies & screenshots guide
├── tests/                # Frontend Vitest unit tests
├── PRIVACY.md
├── SECURITY.md
├── CHANGELOG.md
├── CONTRIBUTING.md
└── THIRD_PARTY_NOTICES.md
```

---

## Contributing & License

Contributions, bug reports, and documentation improvements are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).  
Third-party crate and optional-engine licenses are summarized in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Licensed under the **[MIT License](LICENSE)** © 2026 FileKit Contributors (`SQLTYPER`).
