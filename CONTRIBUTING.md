# Contributing to FileKit

1. Keep all core file processing **100% local and offline**.
2. Never add telemetry, analytics, accounts, or remote conversion APIs.
3. Never introduce `unsafe` Rust or arbitrary shell execution without documented justification.
4. Preserve original user files and default to safe non-overwriting output naming (`rename`).
5. Run the validation script before opening a PR:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/validate-release.ps1
   ```
6. Keep docs (`docs/DEPENDENCIES.md`, `docs/FEATURE_MATRIX.md`, `docs/ROADMAP.md`) honest about implemented vs. planned/optional features.
