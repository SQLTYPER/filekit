# FileKit — Performance Audit (Baseline Before Optimization)

Date: 2026-12-31  
Project: `C:\Users\AKASH\.gemini\antigravity\scratch\filekit`  
Version: `0.9.0`

---

## 1. Actual Measured Baseline Metrics
- **Main frontend JS bundle (`dist/assets/index-CEdT6G5v.js`)**: **`746.62 kB`** (`204.27 kB` gzip)
  - Vite warning: *`Some chunks are larger than 500 kB after minification.`*
  - Cause: `src/app/App.tsx` eagerly imported all 14 routes and every heavy toolkit (`PDF`, `Images`, `Archives`, `FileMgmt`, `Documents`, `Developer`, `Media`, `OCR`, `Inspector`, `Settings`) into one monolithic entry chunk executed on startup.
- **CSS bundle (`dist/assets/index-C4xZG0Lu.css`)**: `53.65 kB` (`9.95 kB` gzip).
- **Production Vite build time**: `637ms`.
- **Frontend unit tests (`vitest run`)**: `17/17 passed` across 7 files (`362ms`).
- **Rust unit & integration tests (`cargo test`)**: `50/50 passed` (`1.33s`, 0 warnings).
- **Release Windows binary (`filekit.exe`)**: `17,568,768 bytes` (`16.76 MiB`, LTO + `strip` + `opt-level = "s"`).

## 2. Identified Bottlenecks
1. **Eager Monolithic Bundle (High Startup Impact)**: All 10 toolkits parsed & evaluated during cold start even when the user only lands on the Dashboard.
2. **Unbounded Ripple Timeout Cleanup (Minor Leak Risk)**: `Button.tsx` scheduled `window.setTimeout` per ripple click without clearing pending timers on unmount.
3. **Repaint Scope on Shimmer & Glass**: `.fk-shimmer` lacked `contain: paint;`, and `.fk-glass` / `.fk-glass-elevated` lacked `contain: layout style;` isolation.
4. **Measurement Limitation**: Automated live WebView2/Chrome frame-time profiling (`8.33 ms` / 120 Hz budget, GPU % memory snapshots) could not run in this session because Chrome remote debugging (`DevToolsActivePort`) is not enabled on this host. No synthetic FPS figures are claimed.

## 3. Prioritized Optimizations
1. **Route-level lazy loading (`React.lazy` + `Suspense`)** for all non-Dashboard routes in `src/app/App.tsx`, keeping `DashboardPage` eager for instant first paint.
2. **Unmount-safe ripple timer tracking** in `src/components/ui/button.tsx` via `useRef<Set<number>>`.
3. **CSS containment & compositor hints** on `.fk-shimmer`, `.fk-ripple-dot`, and `.fk-glass*` in `src/styles/globals.css`.
4. **Verify Rollup/Vite chunk splitting**, zero warnings, zero regressions across TypeScript, Vitest, and Rust tests.
