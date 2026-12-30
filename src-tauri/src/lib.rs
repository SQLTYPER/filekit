pub mod commands;
pub mod security;
pub mod services;

use services::processing::ProcessingRegistry;
use services::temp_storage::TempStorageService;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            // Derive an application-specific temporary directory inside the OS local app data root.
            let app_data_dir = app
                .path()
                .app_local_data_dir()
                .map_err(|err| format!("Failed to resolve app local data directory: {err}"))?;

            let temp_service = TempStorageService::initialize(app_data_dir.join("temp"))
                .map_err(|err| format!("Failed to initialize FileKit temp storage: {err}"))?;

            app.manage(temp_service);
            app.manage(ProcessingRegistry::new());

            Ok(())
        })
        .on_window_event(|window, event| {
            // Ensure abandoned temp artifacts are cleared when the main window exits cleanly.
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                if window.label() == "main" {
                    let temp = window.state::<TempStorageService>();
                    let _ = temp.cleanup_all();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::app::get_app_info,
            commands::files::inspect_selected_file,
            commands::files::validate_output_directory,
            commands::storage::get_temp_storage_info,
            commands::storage::cleanup_temp_storage,
            commands::processing::get_processing_capabilities,
            commands::processing::cancel_processing_job,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FileKit");
}
