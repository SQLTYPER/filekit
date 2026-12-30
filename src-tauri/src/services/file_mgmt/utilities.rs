use super::{compute_file_hash, HashAlgorithm};
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file,
    validate_output_directory, OverwritePolicy,
};
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use walkdir::WalkDir;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchFileOpReport {
    pub succeeded: usize,
    pub errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HashReport {
    pub path: String,
    pub algorithm: String,
    pub digest: String,
    pub verified: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderStatsReport {
    pub directory: String,
    pub total_files: usize,
    pub total_folders: usize,
    pub total_bytes: u64,
    pub empty_files: usize,
    pub empty_folders: usize,
    pub by_extension: Vec<(String, usize, u64)>,
}

pub fn copy_or_move_files(
    source_paths: &[String],
    dest_dir: &str,
    move_files: bool,
    overwrite_policy: OverwritePolicy,
) -> Result<BatchFileOpReport, String> {
    let dest = validate_output_directory(dest_dir).map_err(|e| e.to_string())?;
    let mut succeeded = 0usize;
    let mut errors = Vec::new();

    for raw in source_paths {
        let src = match validate_existing_file(raw) {
            Ok(p) => p,
            Err(e) => {
                errors.push(format!("{raw}: {e}"));
                continue;
            }
        };
        let name = src
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default();
        let target = match resolve_safe_output_path(dest.to_str().unwrap_or(dest_dir), &name, overwrite_policy) {
            Ok(p) => p,
            Err(e) => {
                errors.push(format!("{name}: {e}"));
                continue;
            }
        };
        let res = if move_files {
            fs::rename(&src, &target).or_else(|_| {
                fs::copy(&src, &target)?;
                fs::remove_file(&src)
            })
        } else {
            fs::copy(&src, &target).map(|_| ())
        };
        match res {
            Ok(()) => succeeded += 1,
            Err(e) => errors.push(format!("{name}: {e}")),
        }
    }

    Ok(BatchFileOpReport { succeeded, errors })
}

/// Permanently deletes explicitly confirmed files only (never touches directories or system paths).
pub fn delete_files_confirmed(paths: &[String], confirmed: bool) -> Result<BatchFileOpReport, String> {
    if !confirmed {
        return Err("Deletion requires explicit user confirmation.".to_string());
    }
    let mut succeeded = 0usize;
    let mut errors = Vec::new();

    for raw in paths {
        let canonical = match validate_existing_file(raw) {
            Ok(p) => p,
            Err(e) => {
                errors.push(format!("{raw}: {e}"));
                continue;
            }
        };
        match fs::remove_file(&canonical) {
            Ok(()) => succeeded += 1,
            Err(e) => errors.push(format!("{raw}: {e}")),
        }
    }

    Ok(BatchFileOpReport { succeeded, errors })
}

pub fn create_folder(parent_dir: &str, folder_name: &str) -> Result<String, String> {
    let parent = validate_output_directory(parent_dir).map_err(|e| e.to_string())?;
    let clean = crate::security::path_validation::sanitize_output_filename(folder_name)
        .map_err(|e| e.to_string())?;
    let target = parent.join(clean);
    fs::create_dir_all(&target).map_err(|e| format!("Failed creating folder: {e}"))?;
    Ok(strip_verbatim_prefix(&target))
}

pub fn hash_and_verify(
    raw_path: &str,
    algorithm: HashAlgorithm,
    expected: Option<&str>,
) -> Result<HashReport, String> {
    let canonical = validate_existing_file(raw_path).map_err(|e| e.to_string())?;
    let digest = compute_file_hash(&canonical, algorithm)?;
    let verified = expected
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|exp| exp.eq_ignore_ascii_case(&digest));

    Ok(HashReport {
        path: strip_verbatim_prefix(&canonical),
        algorithm: algorithm.label().to_string(),
        digest,
        verified,
    })
}

pub fn compare_two_files_by_hash(first: &str, second: &str) -> Result<bool, String> {
    let p1 = validate_existing_file(first).map_err(|e| e.to_string())?;
    let p2 = validate_existing_file(second).map_err(|e| e.to_string())?;
    if fs::metadata(&p1).map(|m| m.len()).unwrap_or(0)
        != fs::metadata(&p2).map(|m| m.len()).unwrap_or(1)
    {
        return Ok(false);
    }
    let h1 = compute_file_hash(&p1, HashAlgorithm::Sha256)?;
    let h2 = compute_file_hash(&p2, HashAlgorithm::Sha256)?;
    Ok(h1 == h2)
}

pub fn analyze_folder(raw_dir: &str) -> Result<FolderStatsReport, String> {
    let root = validate_output_directory(raw_dir).map_err(|e| e.to_string())?;
    let mut total_files = 0usize;
    let mut total_folders = 0usize;
    let mut total_bytes = 0u64;
    let mut empty_files = 0usize;
    let mut empty_folders = 0usize;
    let mut ext_map: HashMap<String, (usize, u64)> = HashMap::new();

    for entry in WalkDir::new(&root).follow_links(false).into_iter().filter_map(Result::ok) {
        if entry.path() == root {
            continue;
        }
        if entry.file_type().is_dir() {
            total_folders += 1;
            if is_dir_empty(entry.path()) {
                empty_folders += 1;
            }
        } else if entry.file_type().is_file() {
            total_files += 1;
            let len = entry.metadata().map(|m| m.len()).unwrap_or(0);
            total_bytes = total_bytes.saturating_add(len);
            if len == 0 {
                empty_files += 1;
            }
            let ext = entry
                .path()
                .extension()
                .map(|e| e.to_string_lossy().to_uppercase())
                .unwrap_or_else(|| "NO EXT".to_string());
            let slot = ext_map.entry(ext).or_insert((0, 0));
            slot.0 += 1;
            slot.1 += len;
        }
    }

    let mut by_extension: Vec<(String, usize, u64)> = ext_map
        .into_iter()
        .map(|(ext, (cnt, sz))| (ext, cnt, sz))
        .collect();
    by_extension.sort_by(|a, b| b.2.cmp(&a.2));
    by_extension.truncate(20);

    Ok(FolderStatsReport {
        directory: strip_verbatim_prefix(&root),
        total_files,
        total_folders,
        total_bytes,
        empty_files,
        empty_folders,
        by_extension,
    })
}

fn is_dir_empty(path: &Path) -> bool {
    fs::read_dir(path)
        .map(|mut it| it.next().is_none())
        .unwrap_or(false)
}
