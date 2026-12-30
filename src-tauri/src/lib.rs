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
            app.manage(services::media::MediaEngineConfig::default());
            app.manage(services::ocr::OcrEngineConfig::default());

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
            commands::pdf::pdf_inspect,
            commands::pdf::pdf_render_page,
            commands::pdf::pdf_extract_text,
            commands::pdf::pdf_compare,
            commands::pdf::pdf_merge,
            commands::pdf::pdf_split,
            commands::pdf::pdf_transform_pages,
            commands::pdf::pdf_to_images_cmd,
            commands::pdf::pdf_from_images,
            commands::pdf::pdf_compress,
            commands::pdf::pdf_update_metadata,
            commands::pdf::pdf_add_watermark,
            commands::pdf::pdf_add_page_numbers,
            commands::pdf::pdf_add_header_footer,
            commands::pdf::pdf_add_annotation,
            commands::pdf::pdf_protect,
            commands::pdf::pdf_unlock,
            commands::pdf::pdf_repair,
            commands::pdf::pdf_ocr,
            commands::images::img_inspect,
            commands::images::img_preview,
            commands::images::img_compare,
            commands::images::img_convert_batch,
            commands::images::img_compress_batch,
            commands::images::img_resize_batch,
            commands::images::img_edit,
            commands::images::img_watermark_text_batch,
            commands::images::img_watermark_image_batch,
            commands::images::img_strip_metadata,
            commands::images::img_extract_gif_frames,
            commands::images::img_create_ico,
            commands::images::img_create_contact_sheet,
            commands::images::img_add_border,
            commands::archives::archive_inspect,
            commands::archives::archive_test_integrity,
            commands::archives::archive_extract,
            commands::archives::archive_create,
            commands::archives::archive_modify_zip,
            commands::file_mgmt::fm_preview_rename,
            commands::file_mgmt::fm_apply_rename,
            commands::file_mgmt::fm_undo_rename,
            commands::file_mgmt::fm_preview_organize,
            commands::file_mgmt::fm_apply_organize,
            commands::file_mgmt::fm_find_duplicates,
            commands::file_mgmt::fm_split_file,
            commands::file_mgmt::fm_join_files,
            commands::file_mgmt::fm_copy_or_move,
            commands::file_mgmt::fm_delete_confirmed,
            commands::file_mgmt::fm_create_folder,
            commands::file_mgmt::fm_hash_file,
            commands::file_mgmt::fm_compare_hashes,
            commands::file_mgmt::fm_analyze_folder,
            commands::documents::doc_check_libreoffice,
            commands::documents::doc_inspect_any,
            commands::documents::doc_convert,
            commands::documents::doc_docx_inspect,
            commands::documents::doc_docx_find_replace,
            commands::documents::doc_extract_office_media,
            commands::documents::doc_pptx_inspect,
            commands::documents::doc_spreadsheet_inspect,
            commands::documents::doc_spreadsheet_to_delimited,
            commands::documents::doc_csv_to_xlsx,
            commands::documents::doc_csv_clean,
            commands::documents::doc_csv_merge,
            commands::documents::doc_csv_split,
            commands::documents::doc_text_stats,
            commands::documents::doc_text_transform,
            commands::documents::doc_convert_encoding,
            commands::documents::doc_analyze_markdown,
            commands::documents::doc_export_markdown,
            commands::documents::doc_html_to_markdown,
            commands::documents::doc_docx_update_metadata,
            commands::documents::doc_docx_extract_tables_csv,
            commands::documents::doc_docx_extract_text,
            commands::documents::doc_csv_preview,
            commands::documents::doc_read_text_file,
            commands::documents::doc_export_inspection_json,
            commands::media::media_engine_status,
            commands::media::media_set_engine_paths,
            commands::media::media_probe,
            commands::media::media_video_convert,
            commands::media::media_video_compress,
            commands::media::media_video_edit,
            commands::media::media_video_merge,
            commands::media::media_video_split,
            commands::media::media_extract_frame,
            commands::media::media_create_gif,
            commands::media::media_extract_subtitle,
            commands::media::media_add_or_strip_subtitles,
            commands::media::media_replace_audio_track,
            commands::media::media_audio_convert,
            commands::media::media_audio_edit,
            commands::media::media_audio_merge,
            commands::media::media_audio_split,
            commands::media::media_audio_update_metadata,
            commands::developer::dev_format_json,
            commands::developer::dev_validate_json,
            commands::developer::dev_base64_encode_text,
            commands::developer::dev_base64_decode_text,
            commands::developer::dev_base64_encode_file,
            commands::developer::dev_base64_decode_to_file,
            commands::developer::dev_url_encode,
            commands::developer::dev_url_decode,
            commands::developer::dev_parse_url_query,
            commands::developer::dev_hash_text,
            commands::developer::dev_hash_files,
            commands::developer::dev_generate_uuids,
            commands::developer::dev_validate_uuid,
            commands::developer::dev_generate_qr,
            commands::developer::dev_export_qr,
            commands::developer::dev_export_text_output,
            commands::ocr::ocr_engine_status,
            commands::ocr::ocr_set_engine_config,
            commands::ocr::ocr_recognize_image,
            commands::ocr::ocr_image_to_pdf,
            commands::ocr::ocr_scan_pdf,
            commands::ocr::ocr_recognize_pdf_pages,
            commands::ocr::extract_structured,
            commands::ocr::extract_archive_entry_preview,
            commands::ocr::extract_metadata_report,
            commands::ocr::extract_export_json,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FileKit");
}
