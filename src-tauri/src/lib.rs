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
            // Derive application-specific directories inside the OS local app data root.
            let app_data_dir = app
                .path()
                .app_local_data_dir()
                .map_err(|err| format!("Failed to resolve app local data directory: {err}"))?;

            let temp_service = TempStorageService::initialize(app_data_dir.join("temp"))
                .map_err(|err| format!("Failed to initialize FileKit temp storage: {err}"))?;

            let processing_registry =
                ProcessingRegistry::with_history_file(app_data_dir.join("processing-history.json"));

            app.manage(temp_service);
            app.manage(processing_registry);

            Ok(())
        })
        .on_window_event(|window, event| {
            // Honor the user's auto-clean-on-exit preference when the main window closes.
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                if window.label() == "main" {
                    let temp = window.state::<TempStorageService>();
                    if temp.should_auto_clean_on_exit() {
                        let _ = temp.cleanup_all();
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::app::get_app_info,
            commands::app::get_optional_dependencies,
            commands::files::inspect_selected_file,
            commands::files::inspect_selected_files,
            commands::files::validate_output_directory,
            commands::files::resolve_output_path,
            commands::files::reveal_in_explorer,
            commands::storage::get_temp_storage_info,
            commands::storage::cleanup_temp_storage,
            commands::storage::set_auto_clean_on_exit,
            commands::processing::get_processing_capabilities,
            commands::processing::list_processing_jobs,
            commands::processing::get_processing_history,
            commands::processing::clear_processing_history,
            commands::processing::cancel_processing_job,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FileKit");
}
