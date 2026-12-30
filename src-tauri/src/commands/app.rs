use crate::security::privacy::{CLOUD_SYNC_ENABLED, LOCAL_ONLY_PROCESSING, TELEMETRY_ENABLED};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub platform: String,
    pub arch: String,
    pub local_only_processing: bool,
    pub telemetry_enabled: bool,
    pub cloud_sync_enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalEngineStatus {
    pub name: String,
    pub purpose: String,
    pub detected: bool,
    pub required_for_core: bool,
}

#[tauri::command]
pub fn get_app_info() -> AppInfo {
    AppInfo {
        name: "FileKit".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        local_only_processing: LOCAL_ONLY_PROCESSING,
        telemetry_enabled: TELEMETRY_ENABLED,
        cloud_sync_enabled: CLOUD_SYNC_ENABLED,
    }
}

/// Checks passively whether optional local CLI engines are present on PATH.
/// Never downloads, installs, or executes them automatically.
#[tauri::command]
pub fn get_optional_dependencies() -> Vec<ExternalEngineStatus> {
    vec![
        ExternalEngineStatus {
            name: "FFmpeg".to_string(),
            purpose: "Optional local audio & video processing engine (Phase 7)".to_string(),
            detected: find_on_path("ffmpeg"),
            required_for_core: false,
        },
        ExternalEngineStatus {
            name: "Tesseract OCR".to_string(),
            purpose: "Optional local OCR engine for scanned PDFs and images (Phase 8)".to_string(),
            detected: find_on_path("tesseract"),
            required_for_core: false,
        },
        ExternalEngineStatus {
            name: "LibreOffice".to_string(),
            purpose: "Optional local engine for high-fidelity Office-to-PDF conversion".to_string(),
            detected: crate::services::documents::convert::find_libreoffice().is_some(),
            required_for_core: false,
        },
    ]
}

fn find_on_path(binary: &str) -> bool {
    let Some(path_var) = std::env::var_os("PATH") else {
        return false;
    };
    let candidate_names: Vec<String> = if cfg!(windows) {
        vec![format!("{binary}.exe"), binary.to_string()]
    } else {
        vec![binary.to_string()]
    };

    for dir in std::env::split_paths(&path_var) {
        for name in &candidate_names {
            if dir.join(name).is_file() {
                return true;
            }
        }
    }
    false
}
