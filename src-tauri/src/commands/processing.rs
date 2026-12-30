use crate::services::processing::{JobRecord, ProcessingCapabilities, ProcessingRegistry};
use tauri::State;

#[tauri::command]
pub fn get_processing_capabilities(registry: State<'_, ProcessingRegistry>) -> ProcessingCapabilities {
    registry.capabilities()
}

#[tauri::command]
pub fn list_processing_jobs(registry: State<'_, ProcessingRegistry>) -> Vec<JobRecord> {
    registry.list_active_jobs()
}

#[tauri::command]
pub fn get_processing_history(registry: State<'_, ProcessingRegistry>) -> Vec<JobRecord> {
    registry.get_history()
}

#[tauri::command]
pub fn clear_processing_history(registry: State<'_, ProcessingRegistry>) -> Result<(), String> {
    registry.clear_history()
}

#[tauri::command]
pub fn cancel_processing_job(
    registry: State<'_, ProcessingRegistry>,
    job_id: String,
) -> Result<bool, String> {
    let trimmed = job_id.trim();
    if trimmed.is_empty() {
        return Err("Job identifier cannot be empty.".to_string());
    }
    Ok(registry.cancel_job(trimmed))
}
