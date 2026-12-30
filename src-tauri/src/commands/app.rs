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
