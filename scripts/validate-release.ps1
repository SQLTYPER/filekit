# Repeatable FileKit Release Validation Script (Windows PowerShell)
$ErrorActionPreference = "Stop"
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"

Write-Host "==> 1/5 TypeScript check"
npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> 2/5 Frontend unit tests"
npm.cmd test
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> 3/5 Production frontend build"
npm.cmd run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> 4/5 Rust unit & integration tests"
cargo test --manifest-path "src-tauri/Cargo.toml"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> 5/5 Tauri Windows release installer build (NSIS + MSI)"
npm.cmd run tauri build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Release validation complete."
