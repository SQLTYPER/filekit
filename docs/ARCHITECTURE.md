# FileKit Architecture

FileKit separates presentation, state management, IPC bridges, filesystem validation, privacy controls, and future processing engines into distinct layers.

## High-Level Structure

```text
filekit/
├── src/
│   ├── app/            # Root shell, route registry, ErrorBoundary
│   ├── components/
│   │   ├── layout/     # AppShell, Sidebar, TitleBar, StatusBar
│   │   ├── navigation/ # NavGroup, NavItem
│   │   ├── common/     # BrandLogo, FileDropZone, SelectedFileCard, ToolkitPlaceholder
│   │   └── ui/         # Reusable primitives (Button, Badge, Card, Separator, Switch)
│   ├── features/       # Isolated feature modules (dashboard, recent, favourites, 6 toolkits, settings)
│   ├── hooks/          # useTheme, useFileSelection, useWindowState
│   ├── services/       # Typed Tauri IPC wrappers & runtime detection
│   ├── stores/         # SettingsProvider & AppStateProvider
│   ├── types/          # Strict TypeScript domain contracts
│   ├── utils/          # Formatting, validation, class-name helpers
│   └── styles/         # tokens.css (Premium Graphite / Liquid Glass hooks) & globals.css
├── src-tauri/
│   ├── capabilities/   # Least-privilege Tauri 2 capability definitions
│   ├── icons/          # Native PNG and ICO application icons
│   └── src/
│       ├── commands/   # Thin Tauri IPC handlers (app, files, processing, storage)
│       ├── services/   # file_metadata, processing lifecycle, temp_storage
│       ├── security/   # path_validation, privacy constants & log redaction
│       └── lib.rs      # Plugin setup, managed state, graceful exit cleanup
├── docs/               # Architecture, Privacy, Development, Roadmap
└── tests/              # Frontend Vitest unit tests
```

## Frontend Layer

- **Strict separation:** Pages compose UI primitives and feature configs; native IPC never leaks directly into view components.
- **Runtime abstraction:** `src/services/native.ts` checks `isTauri()` so the UI can also be previewed and verified safely in a standalone browser without crashing.
- **Theming:** `src/styles/tokens.css` defines semantic CSS variables backed by `light-dark()` and `<meta name="color-scheme">` for Dark (Premium Graphite), Light, and System themes, plus Windows Forced Colors support.
- **Motion-ready:** `App.tsx` wraps the workspace in `<MotionConfig reducedMotion="user">` with restrained route transitions.

## Tauri Integration & Native Command Architecture

All privileged actions cross a narrow, typed IPC boundary into `src-tauri/src/commands/`:

| Command | Module | Purpose |
| --- | --- | --- |
| `get_app_info` | `commands::app` | Version, OS, architecture, and compile-time privacy flags |
| `inspect_selected_file` | `commands::files` | Validates a user-selected path and returns read-only metadata |
| `validate_output_directory` | `commands::files` | Canonicalizes a chosen output folder and blocks protected OS directories |
| `get_temp_storage_info` | `commands::storage` | Reports file count, byte size, and last cleanup timestamp for FileKit's temp root |
| `cleanup_temp_storage` | `commands::storage` | Safely deletes only entries strictly contained inside FileKit's temp root |
| `get_processing_capabilities` | `commands::processing` | Reports active job count, engine version, and toolkit status |
| `cancel_processing_job` | `commands::processing` | Signals a cooperative `AtomicBool` cancellation token for a job ID |

## File Handling & Security Design

1. **No arbitrary frontend filesystem plugin:** `tauri-plugin-fs` is intentionally omitted. Only explicit user-driven dialogs (`dialog:allow-open`, `dialog:allow-save`) and app-scoped preferences (`store:default`) are permitted.
2. **Rust-side path validation:** `security::path_validation` rejects empty inputs, null bytes, overly long paths, relative `..` traversals, and protected Windows system paths (`C:\Windows`, `C:\Program Files`, etc.).
3. **RAII temporary workspaces:** `TempStorageService::create_job_dir` creates an isolated directory inside `AppLocalData/com.filekit.desktop/temp` and returns a `TempJobGuard` that deletes the directory on drop (success, error, or cancellation).
4. **Window-exit cleanup:** `lib.rs` listens for `WindowEvent::CloseRequested` on `main` and sweeps leftover temporary entries.

## Future Processing Lifecycle

Every future toolkit (`pdf`, `images`, `archives`, `developer`, `documents`, `inspector`) follows one canonical contract:

1. **Select input** — explicit file dialog or OS drag-and-drop.
2. **Validate input** — Rust checks existence, canonical path, boundaries, and format.
3. **Configure operation** — typed options and overwrite safety.
4. **Start processing** — non-blocking background Rust task with a `TempJobGuard`.
5. **Report progress** — structured `ProcessingProgress` payloads + cooperative cancellation token.
6. **Complete or fail** — drop temporary workspace regardless of outcome.
7. **Save output** — user picks destination; never silently overwrites originals.
