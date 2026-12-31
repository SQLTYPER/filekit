# FileKit — Phase P2 Completion Report (Core Performance Optimizations)

Date: 2026-12-31  
Project: `C:\Users\AKASH\.gemini\antigravity\scratch\filekit`

## 1. Optimizations Implemented (From Approved Phase P1 Audit)

| ID | Priority | File(s) | Change |
|---|---|---|---|
| **PERF-1 (Rust)** | P0 | `src-tauri/src/services/pdf/inspect.rs` | Added bounded 4-entry LRU cache (`OnceLock<Mutex<VecDeque<(PdfCacheKey, Arc<HayroPdf>)>>>`) keyed by `(canonical_path, size_bytes, modified_ns, password_sha256)`. Eliminates re-reading, decrypting, and re-parsing the entire PDF for every thumbnail page. Zero raw passwords stored in cache keys. |
| **PERF-1 (React)** | P0 | `src/features/pdf/components/PageThumbnailsPanel.tsx` | Replaced the 40-at-once parallel `pdfRenderPage` storm with a **concurrency-limited worker queue (max 3 in-flight)**, **batched 60 ms state flushes** (fewer full-grid re-renders), and fixed the `useEffect` dependency key (`items[0]?.sourcePage` → sorted unique source page set) so reordering/deleting page 1 no longer re-renders all thumbnails. |
| **PERF-2** | P1 | `src/stores/appStore.tsx` + 7 consumers | Split high-frequency live job state into its own `JobsContext` (`useJobs()`). Only the 7 components that actually display or react to jobs (`App`, `ProcessingQueueDrawer`, `RecentActionsStrip`, `Sidebar`, `TitleBar`, `DashboardPage`, `RecentPage`) re-render on progress ticks. |
| **PERF-3** | P1 | `src-tauri/Cargo.toml` | Switched release profile `opt-level = "s"` → `opt-level = 3` (retaining `lto = true`, `codegen-units = 1`, `panic = "abort"`, `strip = true`) to prioritize pure-Rust PDF/Image/Archive/Hash throughput. *(Note: release binary not yet rebuilt in this turn — run `npm.cmd run tauri:build` to measure new binary size.)* |
| **PERF-4** | P1 | `src-tauri/src/services/images/mod.rs`, `metadata.rs` | Replaced full-image `img.clone()` with `Cow::Borrowed(img)` when preview needs no resize; removed redundant `raw_bytes.clone()` inside `strip_metadata`. |
| **PERF-5** | P2 | `src-tauri/src/services/file_mgmt/duplicates.rs` | Added 64 KiB head + 64 KiB tail SHA-256 pre-hash for size-matched files > 128 KiB so non-duplicates are eliminated before full-file hashing. |
| **PERF-6** | P2 | `src-tauri/src/services/processing.rs` | Moved JSON serialization and atomic temp write **outside** `self.history.lock()`, and switched disk write to `std::io::BufWriter`. |
| **PERF-9** | P3 | `src/components/layout/AppShell.tsx` | Lazy-loaded `CommandPalette` (`7.97 kB`) and `ProcessingQueueDrawer` (`10.75 kB`) on first open via `React.lazy` + `Suspense`. |
| **PERF-11** | P3 | `src/styles/globals.css` | Removed animated `box-shadow` transition on `.fk-module-card` hover so hover glow animates via pure compositor `opacity` on `::before`. |

## 2. Measured Before / After Baselines
| Metric | Before (P1 Baseline) | After (P2) | Delta |
|---|---:|---:|---:|
| Main JS chunk (`index-*.js`) | `494.86 kB` (`155.89 kB` gzip) | **`476.53 kB`** (`151.28 kB` gzip) | **`-18.33 kB` (`-3.7%`)** |
| Main CSS chunk (`index-*.css`) | `71.18 kB` (`12.55 kB` gzip) | **`70.94 kB`** (`12.52 kB` gzip) | `-0.24 kB` |
| Lazy overlay chunks | Bundled in entry | `CommandPalette` (`7.97 kB`), `ProcessingQueueDrawer` (`10.75 kB`) | Deferred until opened |
| Production Vite build | `610 ms`, 0 warnings | **`674 ms`**, 0 warnings | Clean |
| Frontend tests (`vitest`) | `37/37` passed (14 files) | **`37/37` passed** (14 files, `1.26 s`) | Zero regressions |
| Rust tests (`cargo test --quiet`) | `51/51` passed (`1.47 s`) | **`51/51` passed** (`1.52 s`) | Zero regressions |

## 3. Not Yet Measured / Remaining Follow-Ups
- **Unmeasured live desktop metrics:** Cold/warm launch ms, WebView2 working set, 120 Hz frame-time histograms, and new `opt-level = 3` release binary size still require running a release build + interactive profiling on Windows (`Chrome DevToolsActivePort` is disabled in this environment).
- **Deferred from P1 roadmap:** `PERF-7` (`BufWriter` in archive/document writers + bounded doc reads), `PERF-8` (binary `tauri::ipc::Response` replacing base64 previews), `PERF-10` (FFmpeg progress event throttling), and `rayon` parallel batch processing.
