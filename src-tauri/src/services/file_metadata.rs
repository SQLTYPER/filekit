use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use crate::services::file_detection::{detect_file_type, DetectedFileType};
use serde::Serialize;
use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};

/// Read-only metadata & content-signature snapshot for an explicitly selected file.
/// FileKit inspects at most the first 512 header bytes and never scans sibling files.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SelectedFileMetadata {
    pub path: String,
    pub name: String,
    pub extension: String,
    pub size_bytes: u64,
    pub is_file: bool,
    pub is_read_only: bool,
    pub modified_unix_ms: Option<u64>,
    pub created_unix_ms: Option<u64>,
    pub detection: DetectedFileType,
}

fn system_time_to_unix_ms(time: SystemTime) -> Option<u64> {
    time.duration_since(UNIX_EPOCH)
        .ok()
        .map(|duration| duration.as_millis() as u64)
}

pub fn inspect_file_metadata(raw_path: &str) -> Result<SelectedFileMetadata, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let metadata = fs::metadata(&canonical)
        .map_err(|err| format!("Unable to read metadata for the selected file: {err}"))?;

    let name = canonical
        .file_name()
        .map(|segment| segment.to_string_lossy().into_owned())
        .unwrap_or_default();

    let extension = canonical
        .extension()
        .map(|ext| ext.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    let detection = detect_file_type(&canonical, &extension);

    Ok(SelectedFileMetadata {
        path: strip_verbatim_prefix(&canonical),
        name,
        extension,
        size_bytes: metadata.len(),
        is_file: metadata.is_file(),
        is_read_only: metadata.permissions().readonly(),
        modified_unix_ms: metadata.modified().ok().and_then(system_time_to_unix_ms),
        created_unix_ms: metadata.created().ok().and_then(system_time_to_unix_ms),
        detection,
    })
}
