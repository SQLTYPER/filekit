# FileKit Privacy Model

**Core Principle:** Your files stay on your device.

## 1. Local-First Guarantees

- All current and planned file operations execute locally inside the FileKit desktop process.
- FileKit never uploads user files to external servers or third-party conversion APIs.
- No cloud storage, accounts, logins, subscriptions, ads, analytics, or telemetry exist.
- No remote fonts, scripts, stylesheets, icons, or CDN assets are loaded.
- No automatic update checker is included in v0.1.0.

## 2. File Access Permissions

- FileKit **never scans your computer automatically**.
- Files are inspected only after explicit selection through the native Windows file picker or drag-and-drop.
- In v0.1.0, FileKit reads **basic filesystem metadata only** (name, extension, size, read-only attribute, and timestamps). It does not read file contents or modify user files.
- Original files are never deleted or silently overwritten.

## 3. Temporary File Management

- Temporary files are stored strictly inside FileKit's isolated application data directory (`%LOCALAPPDATA%\com.filekit.desktop\temp`).
- Future processing jobs receive an isolated per-job subdirectory managed by an RAII guard (`TempJobGuard`) that cleans up after completion, failure, or cancellation.
- Manual cleanup is available anytime in **Settings → Storage**.
- Before removing any entry, Rust canonicalizes the path and verifies it is strictly contained inside FileKit's temp root.

## 4. Tauri Capabilities & Content Security Policy

FileKit applies least-privilege permissions in `src-tauri/capabilities/default.json`:

- `core:default`, `core:window:allow-set-theme`, `core:window:allow-is-maximized` — core window management only.
- `store:default` — local key-value preference persistence inside the app data folder.
- `dialog:allow-open`, `dialog:allow-save` — explicit OS-mediated file and directory selection.
- **Not granted:** arbitrary filesystem access, shell execution, HTTP/network plugins, or process spawning.

Production CSP in `src-tauri/tauri.conf.json` restricts scripts, styles, fonts, frames, and connections strictly to `'self'` and local Tauri IPC (`ipc:` / `http://ipc.localhost`).

## 5. Logging Discipline

- `src-tauri/src/security/privacy.rs` provides `redact_path_for_log()` so future diagnostic logs only record the terminal filename rather than full user directory paths.
- File contents are never logged.
- Frontend error boundaries log only minimal error metadata.

## 6. Network Restrictions & Unavoidable OS Dependencies

FileKit requires **no internet connection** for its core functionality after installation.

The only potential OS/runtime-level network activity outside FileKit's control:
- During **installation** on a Windows machine lacking Microsoft Edge WebView2 Runtime, the Tauri Windows bootstrapper (`embedBootstrapper`) may download WebView2 from Microsoft.
- Standard Windows OS background services (such as SmartScreen or Defender reputation checks) operate outside FileKit's application code.

## 7. Known Privacy Limitations (v0.1.0)

- Local settings (`filekit-settings.json`) and recent/favourites lists are stored unencrypted inside your Windows user profile directory. Rely on OS account security and BitLocker/device encryption for protection at rest.
- Future password-protected archives and metadata-stripping tools are planned in Phases 3 and 4; they are not active in v0.1.0.
