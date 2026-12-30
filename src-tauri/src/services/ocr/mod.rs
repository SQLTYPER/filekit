pub mod engine;
pub mod extract;
#[cfg(test)]
mod tests;

use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Default)]
pub struct OcrEngineConfig {
    pub tesseract_path: Arc<Mutex<Option<String>>>,
    pub tessdata_dir: Arc<Mutex<Option<String>>>,
    pub whisper_path: Arc<Mutex<Option<String>>>,
}

impl OcrEngineConfig {
    pub fn set(&self, tesseract: Option<String>, tessdata: Option<String>, whisper: Option<String>) {
        if let Ok(mut g) = self.tesseract_path.lock() {
            *g = tesseract.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        }
        if let Ok(mut g) = self.tessdata_dir.lock() {
            *g = tessdata.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        }
        if let Ok(mut g) = self.whisper_path.lock() {
            *g = whisper.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        }
    }

    pub fn get(&self) -> (Option<String>, Option<String>, Option<String>) {
        let t = self.tesseract_path.lock().ok().and_then(|g| g.clone());
        let d = self.tessdata_dir.lock().ok().and_then(|g| g.clone());
        let w = self.whisper_path.lock().ok().and_then(|g| g.clone());
        (t, d, w)
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OcrEngineStatus {
    pub tesseract_found: bool,
    pub tesseract_path: Option<String>,
    pub tesseract_version: Option<String>,
    pub tesseract_license_note: Option<String>,
    pub installed_languages: Vec<String>,
    pub tessdata_dir: Option<String>,
    pub whisper_found: bool,
    pub whisper_path: Option<String>,
    pub whisper_note: String,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OcrPreprocessOptions {
    pub grayscale: bool,
    pub enhance_contrast: bool,
    pub threshold: Option<u8>,
    pub invert: bool,
    pub rotate_degrees: Option<u32>, // 90 | 180 | 270
    pub resize_scale: Option<f32>,   // 1.0..3.0
    pub blur_sigma: Option<f32>,     // light denoise
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OcrResult {
    pub source_path: String,
    pub language: String,
    pub text: String,
    pub word_count: usize,
    pub mean_confidence: Option<f32>,
    pub preprocessed: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfScanReport {
    pub path: String,
    pub page_count: usize,
    pub pages_with_text: usize,
    pub likely_scanned: bool,
    pub pages: Vec<PdfPageTextStatus>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfPageTextStatus {
    pub page_number: u32,
    pub char_count: usize,
    pub text: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StructuredExtraction {
    pub format: String,
    pub summary: String,
    pub items: Vec<(String, String)>,
    pub links: Vec<String>,
    pub raw_preview: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UnifiedMetadataReport {
    pub path: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub detected_kind: String,
    pub detected_mime: String,
    pub extension_mismatch: bool,
    pub sha256: Option<String>,
    pub fields: Vec<(String, String)>,
    pub privacy_alerts: Vec<String>,
}
