use crate::security::path_validation::{sanitize_output_filename, strip_verbatim_prefix, validate_existing_file};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameRules {
    pub prefix: String,
    pub suffix: String,
    pub find_text: String,
    pub replace_text: String,
    pub use_regex: bool,
    pub remove_text: String,
    pub add_numbering: bool,
    pub start_number: u32,
    pub padding: usize,
    pub case_mode: String, // "none" | "lower" | "upper" | "title"
    pub clean_spaces: bool,
    pub new_extension: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenamePreviewItem {
    pub original_path: String,
    pub original_name: String,
    pub new_name: String,
    pub new_path: String,
    pub changed: bool,
    pub collision: bool,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameUndoEntry {
    pub from_path: String,
    pub to_path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameApplyReport {
    pub renamed_count: usize,
    pub skipped_count: usize,
    pub errors: Vec<String>,
    pub undo_entries: Vec<RenameUndoEntry>,
}

/// Computes a safe before/after rename preview without touching disk.
pub fn preview_batch_rename(paths: &[String], rules: &RenameRules) -> Result<Vec<RenamePreviewItem>, String> {
    let compiled_regex = if rules.use_regex && !rules.find_text.is_empty() {
        Some(Regex::new(&rules.find_text).map_err(|e| format!("Invalid regular expression: {e}"))?)
    } else {
        None
    };

    let mut seen_targets = HashSet::new();
    let mut items = Vec::with_capacity(paths.len());

    for (idx, raw) in paths.iter().enumerate() {
        let canonical = match validate_existing_file(raw) {
            Ok(p) => p,
            Err(e) => {
                items.push(RenamePreviewItem {
                    original_path: raw.clone(),
                    original_name: raw.clone(),
                    new_name: raw.clone(),
                    new_path: raw.clone(),
                    changed: false,
                    collision: false,
                    error: Some(e.to_string()),
                });
                continue;
            }
        };

        let parent = canonical.parent().unwrap_or(Path::new("."));
        let original_name = canonical
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default();
        let orig_stem = canonical
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| original_name.clone());
        let orig_ext = canonical
            .extension()
            .map(|e| e.to_string_lossy().into_owned())
            .unwrap_or_default();

        let mut stem = orig_stem;
        if !rules.remove_text.is_empty() {
            stem = stem.replace(&rules.remove_text, "");
        }
        if let Some(ref re) = compiled_regex {
            stem = re.replace_all(&stem, rules.replace_text.as_str()).into_owned();
        } else if !rules.find_text.is_empty() {
            stem = stem.replace(&rules.find_text, &rules.replace_text);
        }
        if rules.clean_spaces {
            stem = stem.split_whitespace().collect::<Vec<_>>().join(" ");
        }
        stem = match rules.case_mode.as_str() {
            "lower" => stem.to_lowercase(),
            "upper" => stem.to_uppercase(),
            "title" => stem
                .split_whitespace()
                .map(|w| {
                    let mut chars = w.chars();
                    match chars.next() {
                        Some(first) => first.to_uppercase().collect::<String>() + &chars.as_str().to_lowercase(),
                        None => String::new(),
                    }
                })
                .collect::<Vec<_>>()
                .join(" "),
            _ => stem,
        };

        stem = format!("{}{}{}", rules.prefix, stem, rules.suffix);
        if rules.add_numbering {
            let num = rules.start_number.saturating_add(idx as u32);
            let pad = rules.padding.clamp(1, 10);
            stem = format!("{stem}_{num:0pad$}");
        }

        let ext = match &rules.new_extension {
            Some(e) if !e.trim().is_empty() => e.trim().trim_start_matches('.').to_string(),
            _ => orig_ext,
        };
        let candidate_name = if ext.is_empty() {
            stem
        } else {
            format!("{stem}.{ext}")
        };

        let mut error = sanitize_output_filename(&candidate_name).err().map(|e| e.to_string());
        let new_path = parent.join(&candidate_name);
        let lower_key = strip_verbatim_prefix(&new_path).to_lowercase();
        let changed = candidate_name != original_name;
        let collision = !seen_targets.insert(lower_key) || (changed && new_path.exists());
        if collision && error.is_none() {
            error = Some("Filename collision detected.".to_string());
        }

        items.push(RenamePreviewItem {
            original_path: strip_verbatim_prefix(&canonical),
            original_name,
            new_name: candidate_name,
            new_path: strip_verbatim_prefix(&new_path),
            changed,
            collision,
            error,
        });
    }

    Ok(items)
}

/// Applies validated non-colliding rename operations and emits an undo manifest.
pub fn apply_batch_rename(items: &[RenamePreviewItem]) -> RenameApplyReport {
    let mut renamed = 0usize;
    let mut skipped = 0usize;
    let mut errors = Vec::new();
    let mut undo_entries = Vec::new();

    for item in items {
        if !item.changed || item.collision || item.error.is_some() {
            skipped += 1;
            continue;
        }
        let from = Path::new(&item.original_path);
        let to = Path::new(&item.new_path);
        if to.exists() {
            errors.push(format!("Skipped '{}' because destination already exists.", item.new_name));
            skipped += 1;
            continue;
        }
        match fs::rename(from, to) {
            Ok(()) => {
                renamed += 1;
                undo_entries.push(RenameUndoEntry {
                    from_path: item.new_path.clone(),
                    to_path: item.original_path.clone(),
                });
            }
            Err(err) => {
                errors.push(format!("Failed renaming '{}': {err}", item.original_name));
                skipped += 1;
            }
        }
    }

    RenameApplyReport {
        renamed_count: renamed,
        skipped_count: skipped,
        errors,
        undo_entries,
    }
}

/// Reverts a previous batch rename safely without overwriting new files.
pub fn undo_batch_rename(entries: &[RenameUndoEntry]) -> RenameApplyReport {
    let mut restored = 0usize;
    let mut skipped = 0usize;
    let mut errors = Vec::new();

    for entry in entries.iter().rev() {
        let from = Path::new(&entry.from_path);
        let to = Path::new(&entry.to_path);
        if !from.exists() || to.exists() {
            skipped += 1;
            continue;
        }
        match fs::rename(from, to) {
            Ok(()) => restored += 1,
            Err(err) => {
                errors.push(format!("Failed reverting '{}': {err}", entry.from_path));
                skipped += 1;
            }
        }
    }

    RenameApplyReport {
        renamed_count: restored,
        skipped_count: skipped,
        errors,
        undo_entries: Vec::new(),
    }
}
