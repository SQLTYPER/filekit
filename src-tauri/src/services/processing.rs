use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

/// Toolkit identifiers reserved for future local processing engines.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ToolkitId {
    Pdf,
    Images,
    Archives,
    Developer,
    Documents,
    Inspector,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ProcessingStatus {
    Idle,
    Validating,
    Ready,
    Processing,
    Completed,
    Failed,
    Cancelled,
}

/// Shared progress payload emitted to the frontend in future processing phases.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessingProgress {
    pub job_id: String,
    pub toolkit: ToolkitId,
    pub operation: String,
    pub status: ProcessingStatus,
    pub percent: Option<f32>,
    pub message: String,
}

/// Describes the currently available local engine capabilities.
/// All file-processing toolkits remain planned during initialization.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessingCapabilities {
    pub engine_version: String,
    pub local_only: bool,
    pub active_jobs: usize,
    pub implemented_toolkits: Vec<ToolkitId>,
    pub planned_toolkits: Vec<ToolkitId>,
}

/// Thread-safe registry of cooperative cancellation tokens for future async jobs.
pub struct ProcessingRegistry {
    cancellations: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl ProcessingRegistry {
    pub fn new() -> Self {
        Self {
            cancellations: Mutex::new(HashMap::new()),
        }
    }

    pub fn register_job(&self, job_id: String) -> Arc<AtomicBool> {
        let token = Arc::new(AtomicBool::new(false));
        if let Ok(mut guard) = self.cancellations.lock() {
            guard.insert(job_id, Arc::clone(&token));
        }
        token
    }

    pub fn complete_job(&self, job_id: &str) {
        if let Ok(mut guard) = self.cancellations.lock() {
            guard.remove(job_id);
        }
    }

    pub fn cancel_job(&self, job_id: &str) -> bool {
        if let Ok(guard) = self.cancellations.lock() {
            if let Some(token) = guard.get(job_id) {
                token.store(true, Ordering::SeqCst);
                return true;
            }
        }
        false
    }

    pub fn capabilities(&self) -> ProcessingCapabilities {
        let active_jobs = self
            .cancellations
            .lock()
            .map(|guard| guard.len())
            .unwrap_or(0);

        ProcessingCapabilities {
            engine_version: env!("CARGO_PKG_VERSION").to_string(),
            local_only: true,
            active_jobs,
            implemented_toolkits: Vec::new(),
            planned_toolkits: vec![
                ToolkitId::Pdf,
                ToolkitId::Images,
                ToolkitId::Archives,
                ToolkitId::Developer,
                ToolkitId::Documents,
                ToolkitId::Inspector,
            ],
        }
    }
}

impl Default for ProcessingRegistry {
    fn default() -> Self {
        Self::new()
    }
}
