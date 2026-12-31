# FileKit Privacy Policy (Local-First Architecture)

**Your files stay on your device.**

FileKit is built from the ground up as an offline Windows desktop application.

## Verified Privacy Principles

1. **Local Processing Only** — All core file operations run locally inside FileKit's Rust backend on your Windows machine. FileKit never uploads user files to external servers or cloud conversion APIs.
2. **No Accounts or Tracking** — FileKit has no sign-in, no user accounts, no analytics, no telemetry, and no advertising SDKs.
3. **Explicit File Access** — FileKit never scans your computer or personal folders automatically. Files are read only after you explicitly select or drop them.
4. **Overwrite Protection** — Original files are never silently overwritten. Default processing writes to new files (`OverwritePolicy::Rename`), and destructive queue/history/preset deletions require confirmation dialogs.
5. **Isolated Temporary Storage** — Temporary working directories are created inside FileKit's app-local data directory and cleaned up with RAII guards and symlink-safe checks (`TempStorageService`). User files outside that folder are never touched.
6. **Least-Privilege Permissions** — Tauri 2 capabilities (`src-tauri/capabilities/default.json`) omit arbitrary shell, network, and unrestricted filesystem access. Production CSP restricts scripts, fonts, styles, and connections to `'self'`.
7. **Local Preferences & History** — Settings (`filekit-settings.json`), custom presets (`filekit-presets.json`), and processing history summaries (`processing-history.json`, max 200 entries) are stored locally. Sensitive file contents are never persisted or logged.

## Optional Local External Engines

Workflows that use **FFmpeg / FFprobe**, **Tesseract OCR**, **LibreOffice**, or **Whisper** execute user-installed local binaries with explicit argument arrays (zero shell interpolation). FileKit never downloads or installs external tools automatically.

## Operating-System Notes

During installation, the Windows WebView2 runtime bootstrapper (`embedBootstrapper`) may fetch Microsoft Edge WebView2 from Microsoft if WebView2 is not already installed on the target machine. After installation, core FileKit functionality operates completely offline.

For full architectural details, see [docs/PRIVACY.md](docs/PRIVACY.md) and [SECURITY.md](SECURITY.md).
