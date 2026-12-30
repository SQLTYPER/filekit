# Security Policy

## Local-First Privacy Architecture
- FileKit processes files **locally on the user's device**.
- No cloud uploads, analytics, telemetry, user accounts, or external conversion APIs.
- Least-privilege Tauri 2 capabilities (`src-tauri/capabilities/default.json`): no unrestricted filesystem, shell, or network access.
- Strict Content Security Policy (`src-tauri/tauri.conf.json`).
- Zero `unsafe` Rust code in `src-tauri/src/`.
- All external engines (FFmpeg, FFprobe, Tesseract, LibreOffice, Whisper) execute via explicit argument arrays with zero shell interpolation and are never downloaded or bundled automatically.
- Archive extraction enforces canonical path containment (ZIP Slip protection), symlink rejection, entry limits, and streaming byte caps.

## Reporting a Vulnerability
If you discover a security vulnerability, please do not post sensitive exploit details publicly before coordination. Report privately to the repository maintainer with steps to reproduce and affected version (`v0.9.0`).
