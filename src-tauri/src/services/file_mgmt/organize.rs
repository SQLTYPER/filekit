use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file,
    validate_output_directory, OverwritePolicy,
};
use crate::services::file_detection::{detect_file_type, FileCategory};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};
use walkdir::WalkDir;

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OrganizeMode {
    Extension,
    FileType,
    CreatedDate,
    ModifiedDate,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrganizePlanItem {
    pub source_path: String,
    pub file_name: String,
    pub bucket: String,
    pub target_dir: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrganizeApplyReport {
    pub processed_count: usize,
    pub errors: Vec<String>,
}

/// Generates a dry-run organization plan without modifying any files on disk.
pub fn preview_organize(
    source_paths: &[String],
    dest_root: &str,
    mode: OrganizeMode,
) -> Result<Vec<OrganizePlanItem>, String> {
    let dest = validate_output_directory(dest_root).map_err(|e| e.to_string())?;
    let mut plan = Vec::new();

    for raw in source_paths {
        let p = Path::new(raw);
        let files: Vec<_> = if p.is_dir() {
            WalkDir::new(p)
                .max_depth(1)
                .follow_links(false)
                .into_iter()
                .filter_map(Result::ok)
                .filter(|e| e.file_type().is_file())
                .map(|e| e.path().to_path_buf())
                .collect()
        } else if p.is_file() {
            vec![p.to_path_buf()]
        } else {
            continue;
        };

        for file in files {
            let meta = match fs::metadata(&file) {
                Ok(m) => m,
                Err(_) => continue,
            };
            let file_name = file
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_default();
            let ext = file
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();

            let bucket = match mode {
                OrganizeMode::Extension => {
                    if ext.is_empty() {
                        "No Extension".to_string()
                    } else {
                        ext.to_uppercase()
                    }
                }
                OrganizeMode::FileType => match detect_file_type(&file, &ext).category {
                    FileCategory::Pdf => "PDFs",
                    FileCategory::Image => "Images",
                    FileCategory::Archive => "Archives",
                    FileCategory::Document => "Documents",
                    FileCategory::Code => "Code & Data",
                    FileCategory::Media => "Audio & Video",
                    FileCategory::Executable => "Executables",
                    FileCategory::Empty => "Empty",
                    FileCategory::Binary => "Other",
                }
                .to_string(),
                OrganizeMode::CreatedDate => format_year_month(meta.created().ok()),
                OrganizeMode::ModifiedDate => format_year_month(meta.modified().ok()),
            };

            let target_dir = dest.join(&bucket);
            plan.push(OrganizePlanItem {
                source_path: strip_verbatim_prefix(&file),
                file_name,
                bucket,
                target_dir: strip_verbatim_prefix(&target_dir),
            });
        }
    }

    Ok(plan)
}

/// Executes a reviewed organization plan via Copy or Move with safe collision handling.
pub fn apply_organize(
    plan: &[OrganizePlanItem],
    move_files: bool,
    overwrite_policy: OverwritePolicy,
) -> OrganizeApplyReport {
    let mut processed = 0usize;
    let mut errors = Vec::new();

    for item in plan {
        let src = match validate_existing_file(&item.source_path) {
            Ok(p) => p,
            Err(e) => {
                errors.push(format!("{}: {e}", item.file_name));
                continue;
            }
        };
        if let Err(err) = fs::create_dir_all(&item.target_dir) {
            errors.push(format!("Failed creating '{}': {err}", item.target_dir));
            continue;
        }
        let target = match resolve_safe_output_path(&item.target_dir, &item.file_name, overwrite_policy) {
            Ok(p) => p,
            Err(e) => {
                errors.push(format!("{}: {e}", item.file_name));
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
            Ok(()) => processed += 1,
            Err(e) => errors.push(format!("Failed organizing '{}': {e}", item.file_name)),
        }
    }

    OrganizeApplyReport {
        processed_count: processed,
        errors,
    }
}

fn format_year_month(time: Option<SystemTime>) -> String {
    let Some(t) = time else {
        return "Unknown Date".to_string();
    };
    let Ok(dur) = t.duration_since(UNIX_EPOCH) else {
        return "Unknown Date".to_string();
    };
    // Convert epoch days to Gregorian YYYY-MM using Howard Hinnant's civil-from-days formula.
    let days = (dur.as_secs() / 86_400) as i64;
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };
    format!("{year:04}-{m:02}")
}
