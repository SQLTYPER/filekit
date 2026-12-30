use crate::security::path_validation::{resolve_safe_output_path, OverwritePolicy};
use crate::services::archives::{
    create::{create_archive, modify_zip_archive},
    extract::extract_archive,
    inspect::{inspect_archive, test_archive_integrity},
    ArchiveCreateReport, ArchiveFormat, ArchiveInfo, ExtractionLimits, ExtractionReport,
    IntegrityReport,
};
use crate::services::processing::{
    JobFileResult, ProcessingRegistry, ProcessingStatus, ToolkitId, JOB_PROGRESS_EVENT,
};
use std::collections::HashMap;
use tauri::{AppHandle, Emitter, State};

fn emit_job(app: &AppHandle, record: &crate::services::processing::JobRecord) {
    let _ = app.emit(JOB_PROGRESS_EVENT, record);
}

#[tauri::command]
pub async fn archive_inspect(path: String, password: Option<String>) -> Result<ArchiveInfo, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_archive(&path, password.as_deref()))
        .await
        .map_err(|e| format!("Archive inspection failed: {e}"))?
}

#[tauri::command]
pub async fn archive_test_integrity(
    path: String,
    password: Option<String>,
) -> Result<IntegrityReport, String> {
    tauri::async_runtime::spawn_blocking(move || test_archive_integrity(&path, password.as_deref()))
        .await
        .map_err(|e| format!("Integrity check failed: {e}"))?
}

#[tauri::command]
pub async fn archive_extract(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    path: String,
    dest_dir: String,
    selected_entries: Vec<String>,
    create_subfolder: bool,
    password: Option<String>,
    limits: Option<ExtractionLimits>,
    overwrite_policy: OverwritePolicy,
) -> Result<ExtractionReport, String> {
    let name = std::path::Path::new(&path)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let (job, cancel) = registry.create_job(ToolkitId::Archives, "Extract Archive", vec![name.clone()]);
    emit_job(&app, &job);

    let lim = limits.unwrap_or_default();
    let res = tauri::async_runtime::spawn_blocking(move || {
        extract_archive(
            &path,
            &dest_dir,
            &selected_entries,
            create_subfolder,
            password.as_deref(),
            &lim,
            overwrite_policy,
            &cancel,
            |_, _| {},
        )
    })
    .await
    .map_err(|e| format!("Archive extraction failed: {e}"))?;

    match res {
        Ok(rep) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Completed,
                vec![JobFileResult {
                    input_name: name,
                    output_path: Some(rep.destination.clone()),
                    success: true,
                    error: None,
                }],
                Some(format!("Extracted {} file(s).", rep.extracted_files)),
                None,
            ) {
                emit_job(&app, &done);
            }
            Ok(rep)
        }
        Err(err) => {
            let status = if err.to_lowercase().contains("cancel") {
                ProcessingStatus::Cancelled
            } else {
                ProcessingStatus::Failed
            };
            if let Some(done) =
                registry.finish_job(&job.job_id, status, vec![], Some(err.clone()), None)
            {
                emit_job(&app, &done);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn archive_create(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_paths: Vec<String>,
    output_dir: String,
    output_name: String,
    format: ArchiveFormat,
    compression_level: i64,
    password: Option<String>,
    comment: Option<String>,
    exclude_terms: Vec<String>,
    overwrite_policy: OverwritePolicy,
) -> Result<ArchiveCreateReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let (job, cancel) = registry.create_job(ToolkitId::Archives, "Create Archive", vec![output_name.clone()]);
    emit_job(&app, &job);

    let res = tauri::async_runtime::spawn_blocking(move || {
        create_archive(
            &input_paths,
            &target,
            format,
            compression_level,
            password.as_deref(),
            comment.as_deref(),
            &exclude_terms,
            &cancel,
            |_, _, _| {},
        )
    })
    .await
    .map_err(|e| format!("Archive creation failed: {e}"))?;

    match res {
        Ok(rep) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Completed,
                vec![JobFileResult {
                    input_name: output_name,
                    output_path: Some(rep.output_path.clone()),
                    success: true,
                    error: None,
                }],
                None,
                None,
            ) {
                emit_job(&app, &done);
            }
            Ok(rep)
        }
        Err(err) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Failed,
                vec![],
                Some(err.clone()),
                None,
            ) {
                emit_job(&app, &done);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn archive_modify_zip(
    source_zip: String,
    output_dir: String,
    output_name: String,
    remove_entries: Vec<String>,
    rename_map: HashMap<String, String>,
    add_files: Vec<String>,
    password: Option<String>,
    overwrite_policy: OverwritePolicy,
) -> Result<ArchiveCreateReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        modify_zip_archive(
            &source_zip,
            &target,
            &remove_entries,
            &rename_map,
            &add_files,
            password.as_deref(),
        )
    })
    .await
    .map_err(|e| format!("ZIP modification failed: {e}"))?
}
