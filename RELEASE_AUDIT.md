# FileKit — Phase 10 Release Audit (`v0.9.0`)

Audit date: 2026-12-31

## Version Rationale (`0.9.0` pre-release instead of `1.0.0`)
Per release criteria, FileKit is versioned **`v0.9.0`** (release candidate) rather than `v1.0.0` because:
1. **Advanced Toolkit** (hex viewer / binary diff) remains planned.
2. **Tesseract OCR** and **Whisper** optional external engines were not installed on the build host for end-to-end live execution.
3. **Clean Windows VM** installation/uninstallation testing could not be executed in this automated session.
4. No software `LICENSE` file has been selected by the project owner yet.

## Security & Code Audit Findings
- **`unsafe` Rust blocks in `src-tauri/src/`**: **0 occurrences**.
- **`npm audit --omit=dev`**: **0 vulnerabilities**.
- **Tauri Capabilities (`src-tauri/capabilities/default.json`)**: Least-privilege only; zero arbitrary filesystem, shell, or network permissions.
- **CSP (`src-tauri/tauri.conf.json`)**: Strict `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `connect-src 'self' ipc:...`.
- **Icons**: All 5 bundle icons verified (`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.ico`, `icon.png`).
- **Git hygiene**: `.gitignore` excludes `node_modules/`, `dist/`, `src-tauri/target/`, `*.log`, `*.tmp`, `*.store`, `.env`, keys, and OS metadata.

## Optional External Dependencies (Never Bundled or Auto-Downloaded)
| Engine | Purpose | Host Status | License |
| --- | --- | --- | --- |
| FFmpeg + FFprobe | Audio & Video Toolkit | Detected (`N-127043`, WinGet) | GPLv3 (user-installed) |
| LibreOffice | High-fidelity Office → PDF | Not installed | MPL-2.0 |
| Tesseract OCR | Image & scanned PDF OCR | Not installed | Apache-2.0 |
| Whisper CLI | Local speech-to-text | Not installed | MIT |
