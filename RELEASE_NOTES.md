# FileKit v1.0.0 — Release Notes

**Every file. Every tool. One place. — 100% local, zero cloud uploads.**

Welcome to the first official release of **FileKit** for Windows!

## What's Included in v1.0.0
- **7 Core Colour-Coded Toolkits** + **File Management** & **File Inspector** (9 active local engines):
  - **PDF Toolkit** (Coral Red `#FF777F`) — Organize, merge, split, rotate, duplicate, undo/redo working page plans (`Ctrl+Z`), compress, convert PDF↔images, edit, protect/unlock, repair, compare, and inspect signatures.
  - **Image Toolkit** (Electric Blue `#62A5FF`) — Batch convert (`PNG`/`JPG`/`WebP`/`BMP`/`TIFF`/`GIF`/`ICO`), compress with target KB & visual presets, resize, edit, watermark, strip EXIF/GPS, compare, multi-res ICO, GIF frames, contact sheets.
  - **Archive Toolkit** (Amber `#F5B94F`) — Safe inspect, test, extract, create (`ZIP` AES-256, `TAR`, `TAR.GZ`, `TAR.BZ2`, `TAR.XZ`), and copy-on-write ZIP edits with Zip-Slip & bomb protection.
  - **Document Toolkit** (Soft Violet `#BB91FF`) — Office/Markdown/HTML/TXT/XLSX/CSV/TSV conversion, DOCX editing/table export, CSV cleaning, encoding conversion, and sandboxed Markdown preview.
  - **Developer Toolkit** (Emerald `#5BDBA4`) — Offline JSON Formatter & Validator, Base64 (text + 4 MiB file↔b64), URL encode/decode & query inspector, SHA-256/SHA-512 checksums, CSPRNG UUID v4, local SVG/PNG QR generator.
  - **Audio & Video** (Rose Pink `#F18BC9`) — Zero-shell local FFmpeg/FFprobe workflows with visual compression presets, editing, GIFs, subtitles, and audio suite.
  - **OCR & Extraction** (Cyan `#55D6DC`) — Scanned PDF detection, optional local Tesseract OCR, document/structured extraction, safe ZIP entry preview, and unified metadata inspector.
- **Interactive Experience & Personalization**:
  - Smart Dashboard with **Toolkits above the fold**, customizable sections & card order, pinnable Quick Actions, Recent Files, and **Workflow Presets**.
  - **Three Experience Levels** (`Beginner`, `Advanced`, `Power User`), 7 custom accent colour swatches, and Comfortable/Compact density.
  - **Enhanced Command Palette (`Ctrl+K`)**, offline **Help Centre (`F1`)**, 6-step onboarding tour, 6 interactive walkthroughs, Contextual Selection Toolbars, and right-click Context Menus.
- **Performance & Reliability**:
  - Rust release profile set to `opt-level = 3`, bounded 4-entry `HayroPdf` LRU cache, concurrency-limited PDF thumbnail queue, isolated `JobsContext`, 64 KiB head/tail duplicate pre-hash, buffered atomic history writes, and lazy-loaded modals/drawers.

## Known Limitations
- **Advanced Toolkit** (hex viewer / binary diff) remains planned.
- Optional external engines (**FFmpeg**, **Tesseract**, **LibreOffice**, **Whisper**) are never bundled or auto-downloaded.
- License file (`LICENSE`) awaits repository owner selection before public distribution.
- Unsigned local Windows builds trigger SmartScreen warnings until signed with a code-signing certificate.
