use crate::security::path_validation::{strip_verbatim_prefix, validate_output_directory as check_dir};
use crate::services::file_metadata::{inspect_file_metadata, SelectedFileMetadata};

/// Returns read-only metadata for a single file explicitly selected by the user.
#[tauri::command]
pub fn inspect_selected_file(path: String) -> Result<SelectedFileMetadata, String> {
    inspect_file_metadata(&path)
}

/// Validates that a user-selected folder is writable/non-system before storing it
/// as the default output directory preference.
#[tauri::command]
pub fn validate_output_directory(path: String) -> Result<String, String> {
    let canonical = check_dir(&path).map_err(|err| err.to_string())?;
    Ok(strip_verbatim_prefix(&canonical))
}
