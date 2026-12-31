# FileKit

**Every file. Every tool. One place.**

FileKit is a privacy-first Windows desktop file workstation built with **Tauri 2**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Rust**.

> **Your files stay on your device.**  
> No accounts, no cloud storage, no online file conversion, no analytics, and no telemetry.

---

## Release Status — v1.0.0

FileKit **v1.0.0** ships **7 core colour-coded modules** plus **File Management** and **File Inspector** (9 active local toolkits total), wrapped in a Graphite Midnight & selective Liquid Glass interface with Beginner / Advanced / Power User modes, offline Help Centre, Workflow Presets, Contextual Toolbars, and a global Processing Queue.

### Core Toolkits
| Module | Description | Accent |
| --- | --- | --- |
| **PDF Toolkit** | Merge, split, compress, organize, edit, protect, unlock, repair, compare, render thumbnails, and convert PDF documents. | Coral Red (`#FF777F`) |
| **Image Toolkit** | Batch convert (`PNG`, `JPG`, `WebP`, `BMP`, `TIFF`, `GIF`, `ICO`), compress with target KB, resize, crop/edit, watermark, strip EXIF/GPS, compare, GIF frames, ICO, and contact sheets. | Electric Blue (`#62A5FF`) |
| **Archive Toolkit** | Zip-slip/symlink/bomb-guarded inspect, test, extract, create (`ZIP` AES-256, `TAR`, `TAR.GZ`, `TAR.BZ2`, `TAR.XZ`), and safe ZIP modification. | Amber (`#F5B94F`) |
| **Document Toolkit** | Convert DOCX/PPTX/ODT/EPUB/RTF/MD/HTML/TXT/XLSX/CSV/TSV, DOCX find-replace/metadata/tables, CSV cleaning, encoding conversion, and sandboxed Markdown preview. | Soft Violet (`#BB91FF`) |
| **Developer Toolkit** | Offline JSON Formatter & Validator (line/col errors), Base64 (text + 4 MiB file↔b64), URL encode/decode & query inspector, SHA-256/SHA-512 hashing, CSPRNG UUID v4, and local SVG/PNG QR Code generator. | Emerald (`#5BDBA4`) |
| **Audio & Video** | Zero-shell integration with user-installed local **FFmpeg / FFprobe** for video/audio conversion, compression presets, trimming, GIFs, subtitles, and metadata. | Rose Pink (`#F18BC9`) |
| **OCR & Extraction** | PDF scanned-page detection, document/structured-data extraction, safe ZIP text entry preview, unified metadata report, and optional local **Tesseract OCR**. | Cyan (`#55D6DC`) |

Additional utilities: **File Management** (batch rename + undo, organizer, SHA-256 duplicate finder, split/join, hashes, folder analysis) and **File Inspector** (magic-byte signature verification, mismatch alerts, SHA-256, privacy metadata alerts, JSON export).

### Key Features
- **Smart Dashboard** with Toolkits above the fold, customizable section visibility & card order, pinnable Quick Actions, Recent Files, and Repeat Actions.
- **Universal Command Palette (`Ctrl+K`)** with match highlighting, categories, recent commands, focus restoration, and quick settings switches.
- **Interactive Workspaces**: Contextual selection toolbars, right-click context menus, drag-and-drop reordering with drop indicators, `Shift`-range multi-select, visual preset cards, and real PDF Undo/Redo (`Ctrl+Z` / `Ctrl+Shift+Z`).
- **Offline Help Centre (`F1`)**, 6-step onboarding tour, 6 guided walkthroughs, dismissible `SmartTip`s, friendly error translator, and safe confirmation dialogs.
- **Personal Workspace**: Beginner / Advanced / Power User modes, 7 custom accent colour swatches, Comfortable / Compact density, and custom Workflow Presets.

---

## Screenshots

_Desktop screenshots are pending capture from a machine running Chrome remote debugging or interactive Windows desktop capture. Launch locally with `npm run tauri:dev` to view the live UI._

---

## System Requirements

- **OS:** Windows 10 (1809+) or Windows 11 (x64)
- **Runtime:** Microsoft Edge WebView2 (bundled via Tauri `embedBootstrapper` if missing)
- **Optional Local Engines (never bundled or auto-downloaded):** FFmpeg / FFprobe (GPLv3 if using GPL builds), Tesseract OCR (Apache-2.0), LibreOffice (MPL-2.0), Whisper.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Desktop Runtime | Tauri 2 |
| Native Backend | Rust 2021 (`opt-level = 3`, `lto = true`, `strip = true`) |
| Frontend | React 19, TypeScript 5.9, Vite 8 |
| Styling | Tailwind CSS v4, Graphite Midnight CSS tokens, `light-dark()`, Forced Colors |
| Animation | Motion for React (`reducedMotion="user"`) |
| Icons | Lucide React + cohesive custom 24×24 stroke SVG (`MediaWavePlayIcon`) |
| Persistence | `@tauri-apps/plugin-store` (`filekit-settings.json`, `filekit-presets.json`) |
| Tests | Vitest (frontend), Cargo test (Rust) |

---

## Developer Build & Verification

```powershell
# Install dependencies
npm install

# Run desktop app in development
npm run tauri:dev

# Type check, frontend tests, and production bundle
npm run typecheck
npm test
npm run build

# Run Rust tests
cargo test --manifest-path src-tauri/Cargo.toml

# Build Windows release binary and installers (NSIS / MSI)
npm run tauri:build
```

---

## Known Limitations

- **Advanced Toolkit** (hex viewer / binary diff) remains planned and is clearly badged as `Planned`.
- **Optional engines** (FFmpeg, Tesseract, LibreOffice, Whisper) must be installed locally by the user.
- **Installer bundling**: Tauri downloads NSIS/WiX tooling from GitHub releases if not pre-installed locally.
- **Code signing**: Local unsigned builds trigger Windows SmartScreen warnings until signed with an Authenticode certificate.

---

## Privacy, Security & License

- Privacy policy: [PRIVACY.md](PRIVACY.md) and [docs/PRIVACY.md](docs/PRIVACY.md)
- Security policy: [SECURITY.md](SECURITY.md)
- Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
- **License:** _Pending repository owner selection (`MIT`, `Apache-2.0`, or `GPLv3`). No `LICENSE` file has been added automatically._
