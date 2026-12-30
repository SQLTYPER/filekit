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
| `uuid` v1 (`v4`) | Collision-free processing job identifiers | MIT / Apache-2.0 | Yes |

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

## Planned / Optional Dependencies (Not Yet Installed)

Dependencies below are evaluated only when their phase begins — never silently bundled or downloaded.

| Phase | Module | Candidate Library / Engine | Notes |
| --- | --- | --- | --- |
| 2 | PDF | `lopdf`, `pdf-extract` (optional `pdfium` review) | Rust-native first; review license/patents for rendering engines |
| 3 | Images | `image`, `kamadak-exif` | Pure Rust decoders/encoders, EXIF inspection & stripping |
| 4 | Archives | `zip`, `tar`, `flate2`, `bzip2`, `xz2`, `sevenz-rust` | Enforced via `validate_relative_entry_path` |
| 5 | Documents | `pulldown-cmark`, `quick-xml`, `csv` | Pure Rust parsers; document proprietary format limits clearly |
| 6 | Developer | `sha2`, `sha1`, `md-5`, `hex`, `regex`, `base64`, `qrcode` | Local RustCrypto & formatters |
| 7 | Audio & Video | External `FFmpeg` (optional PATH engine) | Not bundled until LGPL/GPL & patent review is finalized |
| 8 | OCR | External `Tesseract OCR` (optional PATH engine) | Language data packs remain user-managed optional downloads |
