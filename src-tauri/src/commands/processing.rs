use crate::services::processing::{ProcessingCapabilities, ProcessingRegistry};
use tauri::State;

#[tauri::command]
pub fn get_processing_capabilities(registry: State<'_, ProcessingRegistry>) -> ProcessingCapabilities {
    registry.capabilities()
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
