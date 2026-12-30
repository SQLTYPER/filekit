use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file,
    validate_output_directory as check_dir, OverwritePolicy,
};
use crate::services::file_metadata::{inspect_file_metadata, SelectedFileMetadata};
use serde::Serialize;
use std::process::Command;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchInspectionResult {
    pub files: Vec<SelectedFileMetadata>,
    pub errors: Vec<String>,
}

/// Returns read-only metadata and content-detected signature for one selected file.
#[tauri::command]
pub fn inspect_selected_file(path: String) -> Result<SelectedFileMetadata, String> {
    inspect_file_metadata(&path)
}

/// Inspects multiple user-selected files with per-item failure isolation.
#[tauri::command]
pub fn inspect_selected_files(paths: Vec<String>) -> BatchInspectionResult {
    let mut files = Vec::new();
    let mut errors = Vec::new();

    for path in paths.into_iter().take(200) {
        match inspect_file_metadata(&path) {
            Ok(meta) => files.push(meta),
            Err(err) => errors.push(err),
        }
    }

    BatchInspectionResult { files, errors }
}

/// Validates a user-selected directory intended as a default output destination.
#[tauri::command]
pub fn validate_output_directory(path: String) -> Result<String, String> {
    let canonical = check_dir(&path).map_err(|err| err.to_string())?;
    Ok(strip_verbatim_prefix(&canonical))
}

/// Resolves a safe, non-escaping output file path obeying the chosen overwrite policy.
#[tauri::command]
pub fn resolve_output_path(
    output_dir: String,
    filename: String,
    policy: OverwritePolicy,
) -> Result<String, String> {
    let resolved = resolve_safe_output_path(&output_dir, &filename, policy)
        .map_err(|err| err.to_string())?;
    Ok(strip_verbatim_prefix(&resolved))
}

/// Reveals a validated existing file or folder in the native Windows File Explorer
/// without invoking a shell interpreter.
#[tauri::command]
pub fn reveal_in_explorer(path: String) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("Invalid path.".to_string());
    }

    let is_file = validate_existing_file(trimmed).ok();
    let is_dir = check_dir(trimmed).ok();

    let canonical = match (is_file, is_dir) {
        (Some(file), _) => file,
        (None, Some(dir)) => dir,
        (None, None) => return Err("The target file or folder could not be found.".to_string()),
    };

    let clean = strip_verbatim_prefix(&canonical);

    #[cfg(target_os = "windows")]
    {
        if canonical.is_file() {
            Command::new("explorer.exe")
                .arg(format!("/select,{clean}"))
                .spawn()
                .map_err(|err| format!("Failed to open File Explorer: {err}"))?;
        } else {
            Command::new("explorer.exe")
                .arg(&clean)
                .spawn()
                .map_err(|err| format!("Failed to open File Explorer: {err}"))?;
        }
        return Ok(());
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = clean;
        Err("File Explorer reveal is only supported on Windows.".to_string())
    }
}
