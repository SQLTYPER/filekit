# FileKit

**Every file. Every tool. One place.**

FileKit is a privacy-first Windows desktop file utility built with **Tauri 2**, **React**, **TypeScript**, **Tailwind CSS**, and **Rust**.

> **Your files stay on your device.**
> No mandatory accounts, no cloud storage, no online file conversion, no analytics, and no telemetry.

---

## Screenshots

_Screenshots will be added once the initial Windows desktop binary is captured and subsequent visual milestones (including the Liquid Glass pass) land._

---

## Current Status — v0.1.0 (Foundation)

This repository establishes FileKit's production-grade desktop architecture, visual system, privacy configuration, and modular backend. **Actual file-processing engines (PDF, image, archive, developer, document, and inspector tools) are intentionally not implemented yet** and are displayed as clearly scoped planned modules.

### Implemented in v0.1.0
- Tauri 2 + Rust native backend foundation with least-privilege capabilities.
- Modular React 19 + TypeScript + Vite + Tailwind CSS v4 interface with Premium Graphite tokens (ready for a future Liquid Glass upgrade).
- Motion for React installed and configured with `reducedMotion="user"`.
- Complete desktop navigation across all 10 sections (`Dashboard`, `Recent`, `Favourites`, `PDF Toolkit`, `Image Toolkit`, `Archive Toolkit`, `Developer Toolkit`, `Document Toolkit`, `File Inspector`, `Settings`).
- Native file selection and drag-and-drop foundation (read-only metadata inspection only — filename, extension, size, path, read-only flag, timestamps).
- Persistent local settings via `tauri-plugin-store` (`Dark`, `Light`, `System` themes, default output directory validation, overwrite safety toggle, exit cleanup preference).
- Isolated application-managed temporary storage inspection and safe cleanup (`TempStorageService`).
- Reusable processing lifecycle and cooperative cancellation registry for future Rust toolkits.
- Strict Content Security Policy (CSP) and zero remote fonts, scripts, or stylesheets.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Desktop Runtime | Tauri 2 |
| Native Backend | Rust (2021 edition) |
| Frontend | React 19, TypeScript 5.9, Vite 8 |
| Styling | Tailwind CSS v4, CSS custom properties, `light-dark()`, shadcn/ui-style primitives |
| Animation | Motion for React (`motion`) |
| Icons | Lucide React |
| Local Persistence | `@tauri-apps/plugin-store` (`filekit-settings.json`) |
| Native Dialogs | `@tauri-apps/plugin-dialog` |
| Unit Tests | Vitest (frontend), Cargo test (Rust) |

---

## Installation & Setup

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for full Windows prerequisites (Node.js, Rustup, Visual Studio C++ Build Tools, WebView2).

```bash
npm install
```

### Development Commands

```bash
# Run the frontend UI dev server (http://localhost:1420)
npm run dev

# Run the native Tauri Windows desktop application in dev mode
npm run tauri:dev

# Type-check frontend TypeScript
npm run typecheck

# Run frontend unit tests
npm test

# Run Rust backend unit tests
cargo test --manifest-path src-tauri/Cargo.toml
```

### Production Build Commands

```bash
# Build frontend production bundle (dist/)
npm run build

# Build the native Windows desktop app and installer bundle
npm run tauri:build
```

---

## Privacy Philosophy

FileKit processes files locally and never uploads user content to external servers. Read the full privacy architecture, permissions, temporary file rules, and limitations in [docs/PRIVACY.md](docs/PRIVACY.md).

---

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for planned phases covering PDF, Image, Archive, Developer, Document, and File Inspector toolkits.
