use crate::security::path_validation::{ensure_contained_within, strip_verbatim_prefix};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

/// Summary returned to the Settings > Storage screen.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TempStorageInfo {
    pub directory: String,
    pub file_count: u64,
    pub total_bytes: u64,
    pub last_cleaned_unix_ms: Option<u64>,
    pub auto_clean_on_exit: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TempCleanupResult {
    pub removed_entries: u64,
    pub reclaimed_bytes: u64,
    pub remaining_bytes: u64,
    pub cleaned_at_unix_ms: u64,
}

/// Manages FileKit's isolated temporary directory.
/// Guarantees that cleanup operations never traverse outside `root_dir`
/// and never delete user-owned files — even if a symlink points elsewhere.
pub struct TempStorageService {
    root_dir: PathBuf,
    last_cleaned_unix_ms: Mutex<Option<u64>>,
    auto_clean_on_exit: AtomicBool,
}

impl TempStorageService {
    pub fn initialize(root_dir: PathBuf) -> Result<Self, std::io::Error> {
        fs::create_dir_all(&root_dir)?;
        let canonical = fs::canonicalize(&root_dir)?;
        Ok(Self {
            root_dir: canonical,
            last_cleaned_unix_ms: Mutex::new(None),
            auto_clean_on_exit: AtomicBool::new(true),
        })
    }

    pub fn root_dir(&self) -> &Path {
        &self.root_dir
    }

    pub fn set_auto_clean_on_exit(&self, enabled: bool) {
        self.auto_clean_on_exit.store(enabled, Ordering::SeqCst);
    }

    pub fn should_auto_clean_on_exit(&self) -> bool {
        self.auto_clean_on_exit.load(Ordering::SeqCst)
    }

    /// Creates an isolated working directory for a single processing job.
    /// Dropping the returned `TempJobGuard` cleans it up automatically on success,
    /// failure, or cancellation.
    pub fn create_job_dir(&self, job_id: &str) -> Result<TempJobGuard, String> {
        let safe_id: String = job_id
            .chars()
            .filter(|ch| ch.is_ascii_alphanumeric() || *ch == '-' || *ch == '_')
            .take(64)
            .collect();
        if safe_id.is_empty() {
            return Err("Invalid job identifier for temporary directory.".to_string());
        }

        let job_dir = self.root_dir.join(format!("job-{safe_id}"));
        fs::create_dir_all(&job_dir)
            .map_err(|err| format!("Failed to create temporary workspace: {err}"))?;
        let canonical = ensure_contained_within(&job_dir, &self.root_dir)
            .map_err(|err| err.to_string())?;

        Ok(TempJobGuard {
            path: canonical,
            root: self.root_dir.clone(),
        })
    }

    pub fn inspect(&self) -> Result<TempStorageInfo, String> {
        let (file_count, total_bytes) = measure_directory(&self.root_dir)
            .map_err(|err| format!("Failed to inspect temporary storage: {err}"))?;

        let last_cleaned = self
            .last_cleaned_unix_ms
            .lock()
            .map(|guard| *guard)
            .unwrap_or(None);

        Ok(TempStorageInfo {
            directory: strip_verbatim_prefix(&self.root_dir),
            file_count,
            total_bytes,
            last_cleaned_unix_ms: last_cleaned,
            auto_clean_on_exit: self.should_auto_clean_on_exit(),
        })
    }

    /// Safely deletes only entries strictly contained within FileKit's temp directory.
    /// Inspects `symlink_metadata` first so symlinks pointing outside the temp root
    /// are unlinked cleanly without following them or aborting cleanup.
    pub fn cleanup_all(&self) -> Result<TempCleanupResult, String> {
        fs::create_dir_all(&self.root_dir)
            .map_err(|err| format!("Failed to ensure temporary directory exists: {err}"))?;

        let mut removed_entries: u64 = 0;
        let mut reclaimed_bytes: u64 = 0;

        let read_dir = fs::read_dir(&self.root_dir)
            .map_err(|err| format!("Failed to read temporary directory: {err}"))?;

        for entry_result in read_dir {
            let entry = entry_result
                .map_err(|err| format!("Failed to read temporary entry: {err}"))?;
            let entry_path = entry.path();

            // Check symlink status BEFORE canonicalizing so we never follow an escaping link.
            let metadata = fs::symlink_metadata(&entry_path)
                .map_err(|err| format!("Failed to read temporary entry metadata: {err}"))?;

            if metadata.file_type().is_symlink() {
                if entry_path.parent() != Some(self.root_dir.as_path()) {
                    continue;
                }
                #[cfg(windows)]
                {
                    if fs::remove_file(&entry_path).is_err() {
                        fs::remove_dir(&entry_path)
                            .map_err(|err| format!("Failed to remove temp link: {err}"))?;
                    }
                }
                #[cfg(not(windows))]
                {
                    fs::remove_file(&entry_path)
                        .map_err(|err| format!("Failed to remove temp link: {err}"))?;
                }
                removed_entries += 1;
                continue;
            }

            // Double-check strict containment before any recursive removal.
            let canonical_entry = ensure_contained_within(&entry_path, &self.root_dir)
                .map_err(|err| err.to_string())?;

            if canonical_entry.is_dir() {
                let (_, bytes) = measure_directory(&canonical_entry).unwrap_or((0, 0));
                fs::remove_dir_all(&canonical_entry)
                    .map_err(|err| format!("Failed to remove temp directory: {err}"))?;
                reclaimed_bytes = reclaimed_bytes.saturating_add(bytes);
                removed_entries += 1;
            } else if canonical_entry.is_file() {
                let size = metadata.len();
                fs::remove_file(&canonical_entry)
                    .map_err(|err| format!("Failed to remove temp file: {err}"))?;
                reclaimed_bytes = reclaimed_bytes.saturating_add(size);
                removed_entries += 1;
            }
        }

        let (_, remaining_bytes) = measure_directory(&self.root_dir).unwrap_or((0, 0));
        let cleaned_at = current_unix_ms();

        if let Ok(mut guard) = self.last_cleaned_unix_ms.lock() {
            *guard = Some(cleaned_at);
        }

        Ok(TempCleanupResult {
            removed_entries,
            reclaimed_bytes,
            remaining_bytes,
            cleaned_at_unix_ms: cleaned_at,
        })
    }
}

/// RAII guard for a single job's temporary directory.
pub struct TempJobGuard {
    path: PathBuf,
    root: PathBuf,
}

impl TempJobGuard {
    pub fn path(&self) -> &Path {
        &self.path
    }
}

impl Drop for TempJobGuard {
    fn drop(&mut self) {
        if let Ok(canonical) = ensure_contained_within(&self.path, &self.root) {
            let _ = fs::remove_dir_all(canonical);
        }
    }
}

fn measure_directory(dir: &Path) -> Result<(u64, u64), std::io::Error> {
    let mut files: u64 = 0;
    let mut bytes: u64 = 0;

    if !dir.exists() {
        return Ok((0, 0));
    }

    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let metadata = fs::symlink_metadata(entry.path())?;
        if metadata.file_type().is_symlink() {
            continue;
        }
        if metadata.is_dir() {
            let (sub_files, sub_bytes) = measure_directory(&entry.path())?;
            files = files.saturating_add(sub_files);
            bytes = bytes.saturating_add(sub_bytes);
        } else if metadata.is_file() {
            files = files.saturating_add(1);
            bytes = bytes.saturating_add(metadata.len());
        }
    }

    Ok((files, bytes))
}

fn current_unix_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_and_cleans_job_directory_safely() {
        let base = std::env::temp_dir().join(format!("filekit-unit-{}", uuid::Uuid::new_v4()));
        let service = TempStorageService::initialize(base.clone()).expect("init temp service");

        {
            let guard = service.create_job_dir("abc123").expect("create job dir");
            fs::write(guard.path().join("sample.tmp"), b"hello").expect("write temp file");
            let info = service.inspect().expect("inspect");
            assert_eq!(info.file_count, 1);
            assert_eq!(info.total_bytes, 5);
        }

        // Guard drop cleans up automatically.
        let after_drop = service.inspect().expect("inspect after drop");
        assert_eq!(after_drop.file_count, 0);
        assert_eq!(after_drop.total_bytes, 0);

        let _ = fs::remove_dir_all(base);
    }

    #[test]
    fn toggles_auto_clean_on_exit_preference() {
        let base = std::env::temp_dir().join(format!("filekit-pref-{}", uuid::Uuid::new_v4()));
        let service = TempStorageService::initialize(base.clone()).expect("init temp service");
        assert!(service.should_auto_clean_on_exit());
        service.set_auto_clean_on_exit(false);
        assert!(!service.should_auto_clean_on_exit());
        let info = service.inspect().expect("inspect");
        assert!(!info.auto_clean_on_exit);
        let _ = fs::remove_dir_all(base);
    }
}
