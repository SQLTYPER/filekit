use crate::services::temp_storage::{TempCleanupResult, TempStorageInfo, TempStorageService};
use tauri::State;

#[tauri::command]
pub fn get_temp_storage_info(
    temp_storage: State<'_, TempStorageService>,
) -> Result<TempStorageInfo, String> {
    temp_storage.inspect()
}

#[tauri::command]
pub fn cleanup_temp_storage(
    temp_storage: State<'_, TempStorageService>,
) -> Result<TempCleanupResult, String> {
    temp_storage.cleanup_all()
}
