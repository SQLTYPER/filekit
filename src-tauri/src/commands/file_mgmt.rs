use crate::security::path_validation::OverwritePolicy;
use crate::services::file_mgmt::{
    duplicates::{find_duplicates, DuplicateScanReport},
    organize::{apply_organize, preview_organize, OrganizeApplyReport, OrganizeMode, OrganizePlanItem},
    rename::{
        apply_batch_rename, preview_batch_rename, undo_batch_rename, RenameApplyReport,
        RenamePreviewItem, RenameRules, RenameUndoEntry,
    },
    split_join::{join_files, split_file, JoinResult, SplitResult},
    utilities::{
        analyze_folder, compare_two_files_by_hash, copy_or_move_files, create_folder,
        delete_files_confirmed, hash_and_verify, BatchFileOpReport, FolderStatsReport, HashReport,
    },
    HashAlgorithm,
};
use crate::services::processing::{ProcessingRegistry, ToolkitId, JOB_PROGRESS_EVENT};
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub async fn fm_preview_rename(
    paths: Vec<String>,
    rules: RenameRules,
) -> Result<Vec<RenamePreviewItem>, String> {
    tauri::async_runtime::spawn_blocking(move || preview_batch_rename(&paths, &rules))
        .await
        .map_err(|e| format!("Rename preview failed: {e}"))?
}

#[tauri::command]
pub async fn fm_apply_rename(items: Vec<RenamePreviewItem>) -> Result<RenameApplyReport, String> {
    tauri::async_runtime::spawn_blocking(move || apply_batch_rename(&items))
        .await
        .map_err(|e| format!("Rename execution failed: {e}"))
}

#[tauri::command]
pub async fn fm_undo_rename(entries: Vec<RenameUndoEntry>) -> Result<RenameApplyReport, String> {
    tauri::async_runtime::spawn_blocking(move || undo_batch_rename(&entries))
        .await
        .map_err(|e| format!("Rename undo failed: {e}"))
}

#[tauri::command]
pub async fn fm_preview_organize(
    source_paths: Vec<String>,
    dest_root: String,
    mode: OrganizeMode,
) -> Result<Vec<OrganizePlanItem>, String> {
    tauri::async_runtime::spawn_blocking(move || preview_organize(&source_paths, &dest_root, mode))
        .await
        .map_err(|e| format!("Organize preview failed: {e}"))?
}

#[tauri::command]
pub async fn fm_apply_organize(
    plan: Vec<OrganizePlanItem>,
    move_files: bool,
    overwrite_policy: OverwritePolicy,
) -> Result<OrganizeApplyReport, String> {
    tauri::async_runtime::spawn_blocking(move || apply_organize(&plan, move_files, overwrite_policy))
        .await
        .map_err(|e| format!("Organize execution failed: {e}"))
}

#[tauri::command]
pub async fn fm_find_duplicates(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    folder_paths: Vec<String>,
    min_bytes: u64,
) -> Result<DuplicateScanReport, String> {
    let (job, cancel) = registry.create_job(ToolkitId::FileManagement, "Duplicate Scan", folder_paths.clone());
    let _ = app.emit(JOB_PROGRESS_EVENT, &job);

    let res = tauri::async_runtime::spawn_blocking(move || {
        find_duplicates(&folder_paths, min_bytes, &cancel)
    })
    .await
    .map_err(|e| format!("Duplicate scan failed: {e}"))?;

    let status = if res.is_ok() {
        crate::services::processing::ProcessingStatus::Completed
    } else {
        crate::services::processing::ProcessingStatus::Failed
    };
    if let Some(done) = registry.finish_job(&job.job_id, status, vec![], res.as_ref().err().cloned(), None) {
        let _ = app.emit(JOB_PROGRESS_EVENT, &done);
    }
    res
}

#[tauri::command]
pub async fn fm_split_file(
    path: String,
    output_dir: String,
    chunk_bytes: Option<u64>,
    part_count: Option<u32>,
    overwrite_policy: OverwritePolicy,
) -> Result<SplitResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        split_file(&path, &output_dir, chunk_bytes, part_count, overwrite_policy)
    })
    .await
    .map_err(|e| format!("File split failed: {e}"))?
}

#[tauri::command]
pub async fn fm_join_files(
    manifest_path: String,
    output_dir: String,
    output_name: Option<String>,
    overwrite_policy: OverwritePolicy,
) -> Result<JoinResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        join_files(&manifest_path, &output_dir, output_name.as_deref(), overwrite_policy)
    })
    .await
    .map_err(|e| format!("File join failed: {e}"))?
}

#[tauri::command]
pub async fn fm_copy_or_move(
    source_paths: Vec<String>,
    dest_dir: String,
    move_files: bool,
    overwrite_policy: OverwritePolicy,
) -> Result<BatchFileOpReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        copy_or_move_files(&source_paths, &dest_dir, move_files, overwrite_policy)
    })
    .await
    .map_err(|e| format!("Batch file operation failed: {e}"))?
}

#[tauri::command]
pub async fn fm_delete_confirmed(
    paths: Vec<String>,
    confirmed: bool,
) -> Result<BatchFileOpReport, String> {
    tauri::async_runtime::spawn_blocking(move || delete_files_confirmed(&paths, confirmed))
        .await
        .map_err(|e| format!("Delete operation failed: {e}"))?
}

#[tauri::command]
pub async fn fm_create_folder(parent_dir: String, folder_name: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || create_folder(&parent_dir, &folder_name))
        .await
        .map_err(|e| format!("Create folder failed: {e}"))?
}

#[tauri::command]
pub async fn fm_hash_file(
    path: String,
    algorithm: HashAlgorithm,
    expected: Option<String>,
) -> Result<HashReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        hash_and_verify(&path, algorithm, expected.as_deref())
    })
    .await
    .map_err(|e| format!("Hash computation failed: {e}"))?
}

#[tauri::command]
pub async fn fm_compare_hashes(first: String, second: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || compare_two_files_by_hash(&first, &second))
        .await
        .map_err(|e| format!("File comparison failed: {e}"))?
}

#[tauri::command]
pub async fn fm_analyze_folder(directory: String) -> Result<FolderStatsReport, String> {
    tauri::async_runtime::spawn_blocking(move || analyze_folder(&directory))
        .await
        .map_err(|e| format!("Folder analysis failed: {e}"))?
}
