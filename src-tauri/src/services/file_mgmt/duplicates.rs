use super::{compute_file_hash, HashAlgorithm};
use crate::security::path_validation::{strip_verbatim_prefix, validate_output_directory};
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::UNIX_EPOCH;
use walkdir::WalkDir;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateFileItem {
    pub path: String,
    pub file_name: String,
    pub size_bytes: u64,
    pub modified_unix_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateGroup {
    pub sha256: String,
    pub size_bytes: u64,
    pub recoverable_bytes: u64,
    pub files: Vec<DuplicateFileItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateScanReport {
    pub scanned_files: usize,
    pub group_count: usize,
    pub duplicate_file_count: usize,
    pub total_recoverable_bytes: u64,
    pub groups: Vec<DuplicateGroup>,
}

/// Scans explicitly chosen folders using size-bucketing followed by streaming SHA-256 hashing.
/// Never considers files duplicates by name or size alone, and never deletes automatically.
pub fn find_duplicates(
    folder_paths: &[String],
    min_bytes: u64,
    cancel: &AtomicBool,
) -> Result<DuplicateScanReport, String> {
    if folder_paths.is_empty() {
        return Err("Select at least one folder to scan for duplicates.".to_string());
    }

    let mut by_size: HashMap<u64, Vec<std::path::PathBuf>> = HashMap::new();
    let mut scanned = 0usize;

    for raw in folder_paths {
        let dir = validate_output_directory(raw).map_err(|e| e.to_string())?;
        for entry in WalkDir::new(dir).follow_links(false).into_iter().filter_map(Result::ok) {
            if cancel.load(Ordering::SeqCst) {
                return Err("Duplicate scan cancelled.".to_string());
            }
            if !entry.file_type().is_file() {
                continue;
            }
            let Ok(meta) = entry.metadata() else {
                continue;
            };
            let len = meta.len();
            if len < min_bytes {
                continue;
            }
            scanned += 1;
            by_size.entry(len).or_default().push(entry.path().to_path_buf());
        }
    }

    // Hash ONLY size-matched candidates using streaming SHA-256.
    let mut groups = Vec::new();
    let mut total_dupes = 0usize;
    let mut total_recoverable = 0u64;

    for (size, paths) in by_size {
        if paths.len() < 2 {
            continue;
        }
        let mut by_hash: HashMap<String, Vec<DuplicateFileItem>> = HashMap::new();
        for path in paths {
            if cancel.load(Ordering::SeqCst) {
                return Err("Duplicate scan cancelled.".to_string());
            }
            let Ok(hash) = compute_file_hash(&path, HashAlgorithm::Sha256) else {
                continue;
            };
            let modified_unix_ms = fs::metadata(&path)
                .ok()
                .and_then(|m| m.modified().ok())
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64);
            let file_name = path
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_default();
            by_hash.entry(hash).or_default().push(DuplicateFileItem {
                path: strip_verbatim_prefix(&path),
                file_name,
                size_bytes: size,
                modified_unix_ms,
            });
        }

        for (sha256, mut files) in by_hash {
            if files.len() < 2 {
                continue;
            }
            files.sort_by_key(|f| f.modified_unix_ms.unwrap_or(0));
            let extras = files.len() - 1;
            let recoverable = size.saturating_mul(extras as u64);
            total_dupes += extras;
            total_recoverable = total_recoverable.saturating_add(recoverable);
            groups.push(DuplicateGroup {
                sha256,
                size_bytes: size,
                recoverable_bytes: recoverable,
                files,
            });
        }
    }

    groups.sort_by(|a, b| b.recoverable_bytes.cmp(&a.recoverable_bytes));

    Ok(DuplicateScanReport {
        scanned_files: scanned,
        group_count: groups.len(),
        duplicate_file_count: total_dupes,
        total_recoverable_bytes: total_recoverable,
        groups,
    })
}
