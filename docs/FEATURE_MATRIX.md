# FileKit Feature Support Matrix

Honest status of every module and foundation capability as of **Phase 1**.

| Capability | Status | Notes |
| --- | --- | --- |
| Tauri 2 desktop shell + Rust backend | Implemented | Compiles & passes 15 Rust unit tests |
| Least-privilege capabilities & strict CSP | Implemented | No arbitrary `fs`, `shell`, or HTTP plugins |
| Path validation & reserved Windows names | Implemented | Dynamic OS env dirs + `resolve_safe_output_path` |
| Symlink-safe temp storage & exit toggle | Implemented | Wired to `autoCleanTempOnExit` setting |
| Content-based magic-byte detection (512B) | Implemented | Detects PDF/PNG/JPG/WebP/GIF/BMP/TIFF/AVIF/ZIP/7Z/GZ/BZ2/XZ/TAR/MP4/MOV/M4A/MKV/WebM/AVI/MP3/WAV/FLAC/OGG/PE/RTF/JSON/XML/HTML/CSV/MD |
| Extension mismatch detection & suggestions | Implemented | Never auto-executes operations |
| Multi-file native picker & drag-and-drop | Implemented | Per-file failure isolation |
| Unified Rust processing engine & batch runner | Implemented | Cancellation tokens, progress events, persisted JSON history |
| Global Command Palette (`Ctrl+K`) | Implemented | Keyboard navigation across 14 sections + quick actions |
| Theme persistence (Dark / Light / System) | Implemented | `tauri-plugin-store` + FOUC guard |
| Optional local engine detection (`FFmpeg`, `Tesseract`) | Implemented | Passive PATH check only |
| Reveal in Windows File Explorer | Implemented | Direct non-shell `explorer.exe` invocation after canonical validation |
| PDF Toolkit | Planned (Phase 2) | Scoped UI placeholder only |
| Image Toolkit | Planned (Phase 3) | Scoped UI placeholder only |
| Archive Toolkit | Planned (Phase 4) | Scoped UI placeholder only |
| File Management Toolkit | Planned (Phase 4) | Scoped UI placeholder only |
| Document Toolkit | Planned (Phase 5) | Scoped UI placeholder only |
| Developer Toolkit | Planned (Phase 6) | Scoped UI placeholder only |
| Audio & Video Toolkit | Planned (Phase 7) | Scoped UI placeholder only |
| OCR & Extraction Toolkit | Planned (Phase 8) | Scoped UI placeholder only |
| Advanced Toolkit | Planned (Phase 8) | Scoped UI placeholder only |
