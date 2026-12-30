# FileKit Development Guide

## Required Tools (Windows)

1. **Node.js** (v20 LTS or newer; includes `npm`).
2. **Rust toolchain (`rustup`)** with the `x86_64-pc-windows-msvc` target (`rustc` >= 1.77, `cargo`).
3. **Microsoft Visual Studio C++ Build Tools** (select the **"Desktop development with C++"** workload, which includes MSVC and the Windows 10/11 SDK).
4. **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 11 and most updated Windows 10 systems).
5. **Git** for version control.

## Windows Setup

Install Rustup and Visual Studio Build Tools if they are not already present:

```powershell
# Install Rustup (user-space)
winget install --id Rustlang.Rustup

# Install Visual Studio Build Tools (requires Administrator elevation)
winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

After installation, restart your terminal and verify:

```powershell
node --version
npm --version
rustc --version
cargo --version
```

> **Note for Windows PowerShell:** If `npm.ps1` is blocked by execution policy, invoke `npm.cmd` and `npx.cmd` instead.

## Installing Dependencies

```bash
cd filekit
npm install
```

## Running the Application

```bash
# Start only the Vite frontend UI (for rapid styling/layout checks)
npm run dev

# Launch the full native Tauri 2 Windows desktop application
npm run tauri:dev
```

## Testing & Verification

```bash
# Type-check strict TypeScript
npm run typecheck

# Run frontend unit tests (Vitest)
npm test

# Run Rust backend unit tests
cargo test --manifest-path src-tauri/Cargo.toml
```

## Building for Production

```bash
# Build frontend static bundle into dist/
npm run build

# Compile Rust release binary and package Windows installers (.msi / .exe)
npm run tauri:build
```

## Troubleshooting

- **`rustc` or `cargo` not found:** Ensure `%USERPROFILE%\.cargo\bin` is in your `PATH` and open a new terminal after installing Rustup.
- **`link.exe` not found:** Install Visual Studio Build Tools with the **"Desktop development with C++"** workload.
- **Port `1420` already in use:** Stop the previous Vite process before running `npm run tauri:dev` (`strictPort: true` is intentional so Tauri connects to the right dev server).
- **PowerShell script execution policy error on `npm`:** Run `npm.cmd` instead of `npm`, or configure `CurrentUser` execution policy according to your organization's security guidelines.
