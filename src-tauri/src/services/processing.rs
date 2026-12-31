use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

pub const JOB_PROGRESS_EVENT: &str = "filekit://job-progress";
const MAX_HISTORY_ENTRIES: usize = 200;

/// All ten major toolkits defined in FileKit's master roadmap.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ToolkitId {
    Pdf,
    Images,
    Archives,
    Documents,
    Developer,
    Media,
    FileManagement,
    Inspector,
    Ocr,
    Advanced,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ProcessingStatus {
    Queued,
    Validating,
    Running,
    Completed,
    Failed,
    Cancelled,
}

impl ProcessingStatus {
    pub fn is_terminal(self) -> bool {
        matches!(self, Self::Completed | Self::Failed | Self::Cancelled)
    }
}

/// Per-file outcome inside a batch job so individual failures stay isolated.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JobFileResult {
    pub input_name: String,
    pub output_path: Option<String>,
    pub success: bool,
    pub error: Option<String>,
}

/// Persistent and live representation of a unified FileKit processing job.
/// Stores filenames and summaries only — never user file contents.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JobRecord {
    pub job_id: String,
    pub toolkit: ToolkitId,
    pub operation: String,
    pub status: ProcessingStatus,
    pub progress_percent: Option<f32>,
    pub current_stage: String,
    pub files_processed: usize,
    pub total_files: usize,
    pub input_names: Vec<String>,
    pub output_paths: Vec<String>,
    pub file_results: Vec<JobFileResult>,
    pub error_summary: Option<String>,
    pub error_detail: Option<String>,
    pub created_at_unix_ms: u64,
    pub started_at_unix_ms: Option<u64>,
    pub completed_at_unix_ms: Option<u64>,
    pub duration_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessingCapabilities {
    pub engine_version: String,
    pub local_only: bool,
    pub active_jobs: usize,
    pub history_count: usize,
    pub implemented_toolkits: Vec<ToolkitId>,
    pub planned_toolkits: Vec<ToolkitId>,
}

struct ActiveJobEntry {
    record: JobRecord,
    cancel_token: Arc<AtomicBool>,
}

/// Unified, thread-safe job queue, cancellation coordinator, and persisted history engine
/// shared by all future FileKit toolkits.
pub struct ProcessingRegistry {
    active_jobs: Mutex<HashMap<String, ActiveJobEntry>>,
    history: Mutex<Vec<JobRecord>>,
    history_path: Option<PathBuf>,
}

impl ProcessingRegistry {
    pub fn new() -> Self {
        Self {
            active_jobs: Mutex::new(HashMap::new()),
            history: Mutex::new(Vec::new()),
            history_path: None,
        }
    }

    pub fn with_history_file(path: PathBuf) -> Self {
        let loaded = load_history_from_disk(&path);
        Self {
            active_jobs: Mutex::new(HashMap::new()),
            history: Mutex::new(loaded),
            history_path: Some(path),
        }
    }

    /// Creates a new queued job and returns its ID alongside a cooperative cancel token.
    pub fn create_job(
        &self,
        toolkit: ToolkitId,
        operation: impl Into<String>,
        input_names: Vec<String>,
    ) -> (JobRecord, Arc<AtomicBool>) {
        let job_id = Uuid::new_v4().to_string();
        let now = current_unix_ms();
        let total_files = input_names.len();
        let record = JobRecord {
            job_id: job_id.clone(),
            toolkit,
            operation: operation.into(),
            status: ProcessingStatus::Queued,
            progress_percent: Some(0.0),
            current_stage: "Queued".to_string(),
            files_processed: 0,
            total_files,
            input_names,
            output_paths: Vec::new(),
            file_results: Vec::new(),
            error_summary: None,
            error_detail: None,
            created_at_unix_ms: now,
            started_at_unix_ms: None,
            completed_at_unix_ms: None,
            duration_ms: None,
        };
        let token = Arc::new(AtomicBool::new(false));
        if let Ok(mut guard) = self.active_jobs.lock() {
            guard.insert(
                job_id,
                ActiveJobEntry {
                    record: record.clone(),
                    cancel_token: Arc::clone(&token),
                },
            );
        }
        (record, token)
    }

    pub fn update_progress(
        &self,
        job_id: &str,
        status: ProcessingStatus,
        stage: impl Into<String>,
        files_processed: usize,
        percent: Option<f32>,
    ) -> Option<JobRecord> {
        let mut guard = self.active_jobs.lock().ok()?;
        let entry = guard.get_mut(job_id)?;
        entry.record.status = status;
        entry.record.current_stage = stage.into();
        entry.record.files_processed = files_processed;
        entry.record.progress_percent = percent.map(|p| p.clamp(0.0, 100.0));
        if status == ProcessingStatus::Running && entry.record.started_at_unix_ms.is_none() {
            entry.record.started_at_unix_ms = Some(current_unix_ms());
        }
        Some(entry.record.clone())
    }

    pub fn finish_job(
        &self,
        job_id: &str,
        status: ProcessingStatus,
        file_results: Vec<JobFileResult>,
        error_summary: Option<String>,
        error_detail: Option<String>,
    ) -> Option<JobRecord> {
        let final_status = if status.is_terminal() {
            status
        } else {
            ProcessingStatus::Completed
        };

        let mut record = {
            let mut guard = self.active_jobs.lock().ok()?;
            guard.remove(job_id)?.record
        };

        let now = current_unix_ms();
        let output_paths: Vec<String> = file_results
            .iter()
            .filter_map(|res| if res.success { res.output_path.clone() } else { None })
            .collect();
        let succeeded = file_results.iter().filter(|res| res.success).count();

        record.status = final_status;
        record.files_processed = if file_results.is_empty() {
            record.files_processed
        } else {
            succeeded
        };
        record.progress_percent = match final_status {
            ProcessingStatus::Completed => Some(100.0),
            _ => record.progress_percent,
        };
        record.current_stage = match final_status {
            ProcessingStatus::Completed => "Completed".to_string(),
            ProcessingStatus::Failed => "Failed".to_string(),
            ProcessingStatus::Cancelled => "Cancelled".to_string(),
            _ => record.current_stage,
        };
        record.output_paths = output_paths;
        record.file_results = file_results;
        record.error_summary = error_summary;
        record.error_detail = error_detail;
        record.completed_at_unix_ms = Some(now);
        record.duration_ms = Some(
            now.saturating_sub(record.started_at_unix_ms.unwrap_or(record.created_at_unix_ms)),
        );

        let snapshot = if let Ok(mut history) = self.history.lock() {
            history.insert(0, record.clone());
            history.truncate(MAX_HISTORY_ENTRIES);
            self.history_path.as_ref().map(|p| (p.clone(), history.clone()))
        } else {
            None
        };
        if let Some((path, records)) = snapshot {
            let _ = save_history_to_disk(&path, &records);
        }

        Some(record)
    }

    pub fn cancel_job(&self, job_id: &str) -> bool {
        if let Ok(guard) = self.active_jobs.lock() {
            if let Some(entry) = guard.get(job_id) {
                entry.cancel_token.store(true, Ordering::SeqCst);
                return true;
            }
        }
        false
    }

    pub fn list_active_jobs(&self) -> Vec<JobRecord> {
        self.active_jobs
            .lock()
            .map(|guard| {
                let mut jobs: Vec<JobRecord> =
                    guard.values().map(|entry| entry.record.clone()).collect();
                jobs.sort_by(|a, b| b.created_at_unix_ms.cmp(&a.created_at_unix_ms));
                jobs
            })
            .unwrap_or_default()
    }

    pub fn get_history(&self) -> Vec<JobRecord> {
        self.history
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }

    pub fn clear_history(&self) -> Result<(), String> {
        if let Ok(mut guard) = self.history.lock() {
            guard.clear();
            if let Some(ref path) = self.history_path {
                save_history_to_disk(path, &guard)?;
            }
        }
        Ok(())
    }

    pub fn capabilities(&self) -> ProcessingCapabilities {
        let active_jobs = self
            .active_jobs
            .lock()
            .map(|guard| guard.len())
            .unwrap_or(0);
        let history_count = self
            .history
            .lock()
            .map(|guard| guard.len())
            .unwrap_or(0);

        ProcessingCapabilities {
            engine_version: env!("CARGO_PKG_VERSION").to_string(),
            local_only: true,
            active_jobs,
            history_count,
            implemented_toolkits: vec![
                ToolkitId::Pdf,
                ToolkitId::Images,
                ToolkitId::Archives,
                ToolkitId::Documents,
                ToolkitId::Developer,
                ToolkitId::Media,
                ToolkitId::FileManagement,
                ToolkitId::Inspector,
                ToolkitId::Ocr,
            ],
            planned_toolkits: vec![ToolkitId::Advanced],
        }
    }

    /// Runs a batch of per-file operations with cooperative cancellation and failure isolation.
    /// Individual file errors do not abort the rest of the batch unless cancelled.
    pub fn execute_batch<F, OnProgress>(
        &self,
        toolkit: ToolkitId,
        operation: &str,
        input_names: Vec<String>,
        mut handler: F,
        mut on_progress: OnProgress,
    ) -> JobRecord
    where
        F: FnMut(usize, &str, &AtomicBool) -> Result<String, String>,
        OnProgress: FnMut(&JobRecord),
    {
        let total = input_names.len();
        let (initial, cancel_token) = self.create_job(toolkit, operation, input_names.clone());
        on_progress(&initial);

        if let Some(running) = self.update_progress(
            &initial.job_id,
            ProcessingStatus::Running,
            "Starting",
            0,
            Some(0.0),
        ) {
            on_progress(&running);
        }

        let mut results = Vec::with_capacity(total);
        let mut was_cancelled = false;

        for (idx, name) in input_names.iter().enumerate() {
            if cancel_token.load(Ordering::SeqCst) {
                was_cancelled = true;
                break;
            }

            let pct = if total == 0 {
                100.0
            } else {
                (idx as f32 / total as f32) * 100.0
            };
            if let Some(progress) = self.update_progress(
                &initial.job_id,
                ProcessingStatus::Running,
                format!("Processing {name}"),
                idx,
                Some(pct),
            ) {
                on_progress(&progress);
            }

            match handler(idx, name, &cancel_token) {
                Ok(output_path) => results.push(JobFileResult {
                    input_name: name.clone(),
                    output_path: Some(output_path),
                    success: true,
                    error: None,
                }),
                Err(err) => {
                    if cancel_token.load(Ordering::SeqCst) {
                        was_cancelled = true;
                        break;
                    }
                    results.push(JobFileResult {
                        input_name: name.clone(),
                        output_path: None,
                        success: false,
                        error: Some(err),
                    });
                }
            }
        }

        let failure_count = results.iter().filter(|r| !r.success).count();
        let final_status = if was_cancelled {
            ProcessingStatus::Cancelled
        } else if total > 0 && failure_count == total {
            ProcessingStatus::Failed
        } else {
            ProcessingStatus::Completed
        };

        let error_summary = if was_cancelled {
            Some("Operation cancelled by user.".to_string())
        } else if failure_count > 0 {
            Some(format!("{failure_count} of {total} file(s) failed."))
        } else {
            None
        };

        let finished = self
            .finish_job(&initial.job_id, final_status, results, error_summary, None)
            .expect("job must exist when finishing");
        on_progress(&finished);
        finished
    }
}

impl Default for ProcessingRegistry {
    fn default() -> Self {
        Self::new()
    }
}

fn load_history_from_disk(path: &PathBuf) -> Vec<JobRecord> {
    let Ok(raw) = fs::read_to_string(path) else {
        return Vec::new();
    };
    let mut records = serde_json::from_str::<Vec<JobRecord>>(&raw).unwrap_or_default();
    // Never claim a previously running/queued job is still active after restart,
    // and never auto-restart potentially destructive operations.
    for rec in &mut records {
        if !rec.status.is_terminal() {
            rec.status = ProcessingStatus::Cancelled;
            rec.current_stage = "Interrupted".to_string();
            rec.error_summary = Some("Interrupted by application restart.".to_string());
        }
    }
    records
}

fn save_history_to_disk(path: &PathBuf, history: &[JobRecord]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|err| format!("Failed to prepare history directory: {err}"))?;
    }
    let json = serde_json::to_string_pretty(history)
        .map_err(|err| format!("Failed to serialize processing history: {err}"))?;
    let temp_path = path.with_extension("json.tmp");
    {
        use std::io::Write;
        let file = fs::File::create(&temp_path)
            .map_err(|err| format!("Failed to create processing history temp file: {err}"))?;
        let mut writer = std::io::BufWriter::new(file);
        writer
            .write_all(json.as_bytes())
            .and_then(|_| writer.flush())
            .map_err(|err| format!("Failed to write processing history: {err}"))?;
    }
    fs::rename(&temp_path, path)
        .map_err(|err| format!("Failed to finalize processing history: {err}"))?;
    Ok(())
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
    fn batch_isolates_per_file_failures_and_persists_history() {
        let history_file = std::env::temp_dir().join(format!(
            "filekit-history-{}.json",
            Uuid::new_v4()
        ));
        let engine = ProcessingRegistry::with_history_file(history_file.clone());
        let mut updates = 0usize;

        let job = engine.execute_batch(
            ToolkitId::Images,
            "convert",
            vec!["a.png".into(), "corrupt.png".into(), "b.png".into()],
            |_idx, name, _cancel| {
                if name == "corrupt.png" {
                    Err("Corrupt image header".to_string())
                } else {
                    Ok(format!("out/{name}"))
                }
            },
            |_progress| updates += 1,
        );

        assert_eq!(job.status, ProcessingStatus::Completed);
        assert_eq!(job.files_processed, 2);
        assert_eq!(job.output_paths.len(), 2);
        assert_eq!(job.file_results.len(), 3);
        assert!(job.error_summary.unwrap_or_default().contains("1 of 3"));
        assert!(updates >= 5);
        assert!(engine.list_active_jobs().is_empty());

        // Reload from disk to verify persistence.
        let reloaded = ProcessingRegistry::with_history_file(history_file.clone());
        assert_eq!(reloaded.get_history().len(), 1);
        reloaded.clear_history().unwrap();
        assert!(reloaded.get_history().is_empty());

        let _ = fs::remove_file(history_file);
    }

    #[test]
    fn supports_cooperative_cancellation() {
        let engine = ProcessingRegistry::new();
        let mut saw_cancelled = false;

        let job = engine.execute_batch(
            ToolkitId::Pdf,
            "compress",
            vec!["one.pdf".into(), "two.pdf".into()],
            |idx, name, cancel| {
                if idx == 0 {
                    cancel.store(true, Ordering::SeqCst);
                    return Err("Cancelled mid-operation".to_string());
                }
                Ok(format!("out/{name}"))
            },
            |progress| {
                if progress.status == ProcessingStatus::Cancelled {
                    saw_cancelled = true;
                }
            },
        );

        assert_eq!(job.status, ProcessingStatus::Cancelled);
        assert!(saw_cancelled);
    }

    #[test]
    fn recovers_interrupted_jobs_safely_on_restart() {
        let history_file = std::env::temp_dir().join(format!(
            "filekit-recover-{}.json",
            Uuid::new_v4()
        ));
        let stale = vec![JobRecord {
            job_id: "stale-1".into(),
            toolkit: ToolkitId::Pdf,
            operation: "Compress PDF".into(),
            status: ProcessingStatus::Running,
            progress_percent: Some(42.0),
            current_stage: "Compressing".into(),
            files_processed: 0,
            total_files: 1,
            input_names: vec!["doc.pdf".into()],
            output_paths: vec![],
            file_results: vec![],
            error_summary: None,
            error_detail: None,
            created_at_unix_ms: 100,
            started_at_unix_ms: Some(101),
            completed_at_unix_ms: None,
            duration_ms: None,
        }];
        save_history_to_disk(&history_file, &stale).unwrap();

        let reloaded = ProcessingRegistry::with_history_file(history_file.clone());
        let recovered = reloaded.get_history();
        assert_eq!(recovered.len(), 1);
        assert_eq!(recovered[0].status, ProcessingStatus::Cancelled);
        assert_eq!(recovered[0].current_stage, "Interrupted");
        assert!(recovered[0]
            .error_summary
            .as_deref()
            .unwrap_or_default()
            .contains("restart"));

        let caps = reloaded.capabilities();
        assert!(caps.implemented_toolkits.contains(&ToolkitId::Pdf));
        assert!(caps.implemented_toolkits.contains(&ToolkitId::Developer));
        assert_eq!(caps.planned_toolkits, vec![ToolkitId::Advanced]);

        let _ = fs::remove_file(history_file);
    }
}
