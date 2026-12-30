use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file, OverwritePolicy,
};
use crate::services::documents::{
    convert::{convert_document, find_libreoffice, inspect_any_document, ConvertResult},
    office::{
        docx_extract_tables_csv, docx_extract_text_file, docx_find_replace, docx_update_metadata,
        extract_office_media, inspect_docx, inspect_pptx, DocxInspection, DocxReplaceReport,
        PptxInspection,
    },
    spreadsheet::{
        clean_csv, csv_to_xlsx, inspect_spreadsheet, merge_csv_files, parse_delim, preview_csv,
        split_csv_file, spreadsheet_to_delimited, CsvCleanOptions, CsvCleanReport, SpreadsheetInfo,
    },
    text_md::{
        analyze_markdown, compute_text_stats, convert_file_encoding, html_to_markdown,
        read_text_file_safe, transform_text, wrap_html_document, LoadedTextFile, MarkdownAnalysis,
        TextStats, TextTransformOptions,
    },
    write_text_to_pdf, UnifiedDocInfo,
};
use crate::services::processing::{
    JobFileResult, ProcessingRegistry, ProcessingStatus, ToolkitId, JOB_PROGRESS_EVENT,
};
use serde::Serialize;
use std::fs;
use std::path::Path;
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibreOfficeStatus {
    pub installed: bool,
    pub path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchConvertItem {
    pub input_path: String,
    pub output_path: Option<String>,
    pub output_bytes: u64,
    pub note: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EncodingConvertReport {
    pub output_path: String,
    pub bytes_written: usize,
    pub had_lossy_chars: bool,
}

fn emit_job(app: &AppHandle, record: &crate::services::processing::JobRecord) {
    let _ = app.emit(JOB_PROGRESS_EVENT, record);
}

#[tauri::command]
pub fn doc_check_libreoffice() -> LibreOfficeStatus {
    let found = find_libreoffice();
    LibreOfficeStatus {
        installed: found.is_some(),
        path: found.map(|p| strip_verbatim_prefix(&p)),
    }
}

#[tauri::command]
pub async fn doc_inspect_any(path: String) -> Result<UnifiedDocInfo, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_any_document(&path))
        .await
        .map_err(|e| format!("Document inspection failed: {e}"))?
}

#[tauri::command]
pub async fn doc_convert(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    paths: Vec<String>,
    target_format: String,
    output_dir: String,
    output_suffix: Option<String>,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<BatchConvertItem>, String> {
    if paths.is_empty() {
        return Err("Select at least one document to convert.".to_string());
    }
    let names: Vec<String> = paths
        .iter()
        .map(|p| {
            Path::new(p)
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| p.clone())
        })
        .collect();
    let total = paths.len();
    let (job, cancel) = registry.create_job(
        ToolkitId::Documents,
        format!("Convert to .{}", target_format.to_lowercase()),
        names,
    );
    emit_job(&app, &job);

    let dst_ext = target_format.trim().trim_start_matches('.').to_lowercase();
    let out_dir_clone = output_dir.clone();
    let dst_clone = dst_ext.clone();
    let suffix = output_suffix.unwrap_or_default();
    let job_id = job.job_id.clone();
    let job_id_inner = job_id.clone();
    let app_inner = app.clone();

    let (items, was_cancelled) = tauri::async_runtime::spawn_blocking(move || {
        let mut results = Vec::with_capacity(paths.len());
        let mut cancelled = false;
        for (idx, p) in paths.into_iter().enumerate() {
            if cancel.load(std::sync::atomic::Ordering::Relaxed) {
                cancelled = true;
                break;
            }
            let file_label = Path::new(&p)
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| p.clone());
            if let Some(progress) = app_inner.state::<ProcessingRegistry>().update_progress(
                &job_id_inner,
                ProcessingStatus::Running,
                format!("Converting {file_label}"),
                idx,
                Some((idx as f32 / total as f32) * 100.0),
            ) {
                emit_job(&app_inner, &progress);
            }
            let stem = Path::new(&p)
                .file_stem()
                .map(|s| s.to_string_lossy().into_owned())
                .unwrap_or_else(|| "document".to_string());
            let out_name = format!("{stem}{suffix}.{dst_clone}");
            match convert_document(&p, &dst_clone, &out_dir_clone, &out_name, overwrite_policy) {
                Ok(ConvertResult {
                    output_path,
                    output_bytes,
                    note,
                }) => results.push(BatchConvertItem {
                    input_path: p,
                    output_path: Some(output_path),
                    output_bytes,
                    note,
                    error: None,
                }),
                Err(err) => results.push(BatchConvertItem {
                    input_path: p,
                    output_path: None,
                    output_bytes: 0,
                    note: None,
                    error: Some(err),
                }),
            }
        }
        (results, cancelled)
    })
    .await
    .map_err(|e| format!("Document conversion task failed: {e}"))?;

    let file_results: Vec<JobFileResult> = items
        .iter()
        .map(|it| JobFileResult {
            input_name: Path::new(&it.input_path)
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| it.input_path.clone()),
            output_path: it.output_path.clone(),
            success: it.error.is_none(),
            error: it.error.clone(),
        })
        .collect();
    let ok_count = file_results.iter().filter(|f| f.success).count();
    let status = if was_cancelled {
        ProcessingStatus::Cancelled
    } else if ok_count == 0 {
        ProcessingStatus::Failed
    } else {
        ProcessingStatus::Completed
    };
    if let Some(done) = registry.finish_job(
        &job_id,
        status,
        file_results,
        Some(if was_cancelled {
            format!("Cancelled after {ok_count}/{total} document(s).")
        } else {
            format!("Converted {ok_count}/{total} document(s).")
        }),
        None,
    ) {
        emit_job(&app, &done);
    }

    Ok(items)
}

#[tauri::command]
pub async fn doc_docx_inspect(path: String) -> Result<DocxInspection, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_docx(&path))
        .await
        .map_err(|e| format!("DOCX inspection failed: {e}"))?
}

#[tauri::command]
pub async fn doc_docx_find_replace(
    path: String,
    output_dir: String,
    output_name: String,
    find: String,
    replace: String,
    remove_comments: bool,
    overwrite_policy: OverwritePolicy,
) -> Result<DocxReplaceReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        docx_find_replace(&path, &target, &find, &replace, remove_comments)
    })
    .await
    .map_err(|e| format!("DOCX find & replace failed: {e}"))?
}

#[tauri::command]
pub async fn doc_extract_office_media(
    path: String,
    output_dir: String,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        extract_office_media(&path, &output_dir, overwrite_policy)
    })
    .await
    .map_err(|e| format!("Media extraction failed: {e}"))?
}

#[tauri::command]
pub async fn doc_pptx_inspect(path: String) -> Result<PptxInspection, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_pptx(&path))
        .await
        .map_err(|e| format!("PPTX inspection failed: {e}"))?
}

#[tauri::command]
pub async fn doc_spreadsheet_inspect(path: String) -> Result<SpreadsheetInfo, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_spreadsheet(&path))
        .await
        .map_err(|e| format!("Spreadsheet inspection failed: {e}"))?
}

#[tauri::command]
pub async fn doc_spreadsheet_to_delimited(
    path: String,
    sheet_name: Option<String>,
    output_dir: String,
    output_name: String,
    delimiter: String,
    overwrite_policy: OverwritePolicy,
) -> Result<(String, usize), String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let d = parse_delim(&delimiter);
    let rows = tauri::async_runtime::spawn_blocking(move || {
        spreadsheet_to_delimited(&path, sheet_name.as_deref(), &target, d)
            .map(|count| (strip_verbatim_prefix(&target), count))
    })
    .await
    .map_err(|e| format!("Spreadsheet export failed: {e}"))??;
    Ok(rows)
}

#[tauri::command]
pub async fn doc_csv_to_xlsx(
    path: String,
    delimiter: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<(String, usize, usize), String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let d = parse_delim(&delimiter);
    tauri::async_runtime::spawn_blocking(move || {
        csv_to_xlsx(&path, d, &target).map(|(r, c)| (strip_verbatim_prefix(&target), r, c))
    })
    .await
    .map_err(|e| format!("CSV to XLSX conversion failed: {e}"))?
}

#[tauri::command]
pub async fn doc_csv_clean(
    path: String,
    output_dir: String,
    output_name: String,
    options: CsvCleanOptions,
    overwrite_policy: OverwritePolicy,
) -> Result<CsvCleanReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || clean_csv(&path, &target, &options))
        .await
        .map_err(|e| format!("CSV cleaning failed: {e}"))?
}

#[tauri::command]
pub async fn doc_csv_merge(
    paths: Vec<String>,
    output_dir: String,
    output_name: String,
    delimiter: String,
    overwrite_policy: OverwritePolicy,
) -> Result<(String, usize), String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let d = parse_delim(&delimiter);
    tauri::async_runtime::spawn_blocking(move || {
        merge_csv_files(&paths, &target, d).map(|n| (strip_verbatim_prefix(&target), n))
    })
    .await
    .map_err(|e| format!("CSV merge failed: {e}"))?
}

#[tauri::command]
pub async fn doc_csv_split(
    path: String,
    output_dir: String,
    rows_per_file: usize,
    delimiter: String,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    let d = parse_delim(&delimiter);
    tauri::async_runtime::spawn_blocking(move || {
        split_csv_file(&path, &output_dir, rows_per_file, d, overwrite_policy)
    })
    .await
    .map_err(|e| format!("CSV split failed: {e}"))?
}

#[tauri::command]
pub fn doc_text_stats(text: String) -> TextStats {
    compute_text_stats(&text)
}

#[tauri::command]
pub fn doc_text_transform(text: String, options: TextTransformOptions) -> String {
    transform_text(&text, &options)
}

#[tauri::command]
pub async fn doc_convert_encoding(
    input_path: String,
    output_dir: String,
    output_name: String,
    from_encoding: String,
    to_encoding: String,
    overwrite_policy: OverwritePolicy,
) -> Result<EncodingConvertReport, String> {
    let src = validate_existing_file(&input_path).map_err(|e| e.to_string())?;
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let (bytes_written, had_lossy_chars) =
            convert_file_encoding(&src, &target, &from_encoding, &to_encoding)?;
        Ok(EncodingConvertReport {
            output_path: strip_verbatim_prefix(&target),
            bytes_written,
            had_lossy_chars,
        })
    })
    .await
    .map_err(|e| format!("Encoding conversion failed: {e}"))?
}

#[tauri::command]
pub fn doc_analyze_markdown(markdown: String) -> MarkdownAnalysis {
    analyze_markdown(&markdown)
}

#[tauri::command]
pub async fn doc_export_markdown(
    markdown: String,
    title: String,
    format: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let fmt = format.to_lowercase();
    tauri::async_runtime::spawn_blocking(move || {
        match fmt.as_str() {
            "html" => {
                let analysis = analyze_markdown(&markdown);
                let doc = wrap_html_document(&title, &analysis.safe_html);
                fs::write(&target, doc).map_err(|e| e.to_string())?;
            }
            "pdf" => {
                write_text_to_pdf(&title, &markdown, &target)?;
            }
            other => return Err(format!("Unsupported Markdown export format: {other}")),
        }
        Ok(strip_verbatim_prefix(&target))
    })
    .await
    .map_err(|e| format!("Markdown export failed: {e}"))?
}

#[tauri::command]
pub fn doc_html_to_markdown(html: String) -> String {
    html_to_markdown(&html)
}

#[tauri::command]
pub async fn doc_docx_update_metadata(
    path: String,
    output_dir: String,
    output_name: String,
    title: String,
    author: String,
    subject: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        docx_update_metadata(&path, &target, &title, &author, &subject)
    })
    .await
    .map_err(|e| format!("DOCX metadata update failed: {e}"))?
}

#[tauri::command]
pub async fn doc_docx_extract_tables_csv(
    path: String,
    output_dir: String,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        docx_extract_tables_csv(&path, &output_dir, overwrite_policy)
    })
    .await
    .map_err(|e| format!("DOCX table export failed: {e}"))?
}

#[tauri::command]
pub async fn doc_docx_extract_text(
    path: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || docx_extract_text_file(&path, &target))
        .await
        .map_err(|e| format!("DOCX text export failed: {e}"))?
}

#[tauri::command]
pub async fn doc_csv_preview(
    path: String,
    delimiter: String,
    max_rows: Option<usize>,
) -> Result<Vec<Vec<String>>, String> {
    let d = parse_delim(&delimiter);
    let cap = max_rows.unwrap_or(20);
    tauri::async_runtime::spawn_blocking(move || preview_csv(&path, d, cap))
        .await
        .map_err(|e| format!("CSV preview failed: {e}"))?
}

#[tauri::command]
pub async fn doc_read_text_file(path: String) -> Result<LoadedTextFile, String> {
    tauri::async_runtime::spawn_blocking(move || read_text_file_safe(&path, 512 * 1024))
        .await
        .map_err(|e| format!("Reading text file failed: {e}"))?
}

#[tauri::command]
pub async fn doc_export_inspection_json(
    info: serde_json::Value,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let json = serde_json::to_string_pretty(&info).map_err(|e| e.to_string())?;
        let tmp = target.with_extension("json.filekit-tmp");
        fs::write(&tmp, json).map_err(|e| e.to_string())?;
        fs::rename(&tmp, &target).map_err(|e| {
            let _ = fs::remove_file(&tmp);
            e.to_string()
        })?;
        Ok(strip_verbatim_prefix(&target))
    })
    .await
    .map_err(|e| format!("Inspection export failed: {e}"))?
}
