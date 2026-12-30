use crate::security::path_validation::{resolve_safe_output_path, OverwritePolicy};
use crate::services::media::MediaEngineConfig;
use crate::services::ocr::{
    engine::{
        check_ocr_status, ocr_image_local, ocr_image_to_searchable_pdf, ocr_pdf_pages,
        scan_pdf_text_coverage, validate_tesseract_path,
    },
    extract::{extract_structured_data, extract_unified_metadata, preview_archive_text_entry},
    OcrEngineConfig, OcrEngineStatus, OcrPreprocessOptions, OcrResult, PdfScanReport,
    StructuredExtraction, UnifiedMetadataReport,
};
use crate::services::temp_storage::TempStorageService;
use std::fs;
use tauri::{command, State};

#[command]
pub fn ocr_engine_status(config: State<'_, OcrEngineConfig>) -> OcrEngineStatus {
    check_ocr_status(&config)
}

#[command]
pub fn ocr_set_engine_config(
    config: State<'_, OcrEngineConfig>,
    tesseract_path: Option<String>,
    tessdata_dir: Option<String>,
    whisper_path: Option<String>,
) -> Result<OcrEngineStatus, String> {
    if let Some(ref t) = tesseract_path {
        if !t.trim().is_empty() {
            validate_tesseract_path(t)?;
        }
    }
    config.set(tesseract_path, tessdata_dir, whisper_path);
    Ok(check_ocr_status(&config))
}

#[command]
pub async fn ocr_recognize_image(
    config: State<'_, OcrEngineConfig>,
    temp: State<'_, TempStorageService>,
    path: String,
    language: String,
    preprocess: OcrPreprocessOptions,
) -> Result<OcrResult, String> {
    let cfg = config.inner().clone();
    let temp_dir = temp.root_dir().to_path_buf();
    tauri::async_runtime::spawn_blocking(move || {
        ocr_image_local(&cfg, &path, &language, &preprocess, &temp_dir)
    })
    .await
    .map_err(|e| format!("Image OCR task failed: {e}"))?
}

#[command]
pub async fn ocr_image_to_pdf(
    config: State<'_, OcrEngineConfig>,
    path: String,
    language: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        ocr_image_to_searchable_pdf(&cfg, &path, &language, &target)
    })
    .await
    .map_err(|e| format!("Searchable PDF OCR failed: {e}"))?
}

#[command]
pub async fn ocr_scan_pdf(path: String, password: Option<String>) -> Result<PdfScanReport, String> {
    tauri::async_runtime::spawn_blocking(move || scan_pdf_text_coverage(&path, password.as_deref()))
        .await
        .map_err(|e| format!("PDF scan failed: {e}"))?
}

#[command]
pub async fn ocr_recognize_pdf_pages(
    config: State<'_, OcrEngineConfig>,
    temp: State<'_, TempStorageService>,
    path: String,
    pages: Vec<u32>,
    dpi: u32,
    language: String,
    preprocess: OcrPreprocessOptions,
) -> Result<Vec<OcrResult>, String> {
    let cfg = config.inner().clone();
    let temp_dir = temp.root_dir().to_path_buf();
    tauri::async_runtime::spawn_blocking(move || {
        ocr_pdf_pages(&cfg, &path, &pages, dpi, &language, &preprocess, &temp_dir)
    })
    .await
    .map_err(|e| format!("PDF OCR task failed: {e}"))?
}

#[command]
pub async fn extract_structured(path: String) -> Result<StructuredExtraction, String> {
    tauri::async_runtime::spawn_blocking(move || extract_structured_data(&path))
        .await
        .map_err(|e| format!("Structured extraction failed: {e}"))?
}

#[command]
pub async fn extract_archive_entry_preview(
    archive_path: String,
    entry_name: String,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || preview_archive_text_entry(&archive_path, &entry_name))
        .await
        .map_err(|e| format!("Archive entry preview failed: {e}"))?
}

#[command]
pub async fn extract_metadata_report(
    media_cfg: State<'_, MediaEngineConfig>,
    path: String,
) -> Result<UnifiedMetadataReport, String> {
    let cfg = media_cfg.inner().clone();
    tauri::async_runtime::spawn_blocking(move || extract_unified_metadata(&path, &cfg))
        .await
        .map_err(|e| format!("Metadata extraction failed: {e}"))?
}

#[command]
pub async fn extract_export_json(
    data: serde_json::Value,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let pretty = serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?;
        let tmp = target.with_extension("json.filekit-tmp");
        fs::write(&tmp, pretty).map_err(|e| e.to_string())?;
        fs::rename(&tmp, &target).map_err(|e| {
            let _ = fs::remove_file(&tmp);
            e.to_string()
        })?;
        Ok(crate::security::path_validation::strip_verbatim_prefix(&target))
    })
    .await
    .map_err(|e| format!("Export failed: {e}"))?
}
