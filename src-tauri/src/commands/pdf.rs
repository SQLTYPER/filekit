use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, OverwritePolicy,
};
use crate::services::pdf::{
    convert::{images_to_pdf, pdf_to_images, PageSizeMode, PdfImageFormat},
    edit::{
        add_header_footer, add_page_numbers, add_text_annotation, add_watermark,
        compress_optimize_pdf, update_metadata, HeaderFooterOptions, PageNumberOptions,
        WatermarkOptions,
    },
    inspect::{
        compare_pdfs, extract_pdf_text, inspect_pdf, ocr_pdf_with_tesseract, render_page_data_url,
    },
    organize::{merge_pdfs, split_pdf_groups, transform_pages},
    parse_page_ranges, parse_split_groups,
    security::{protect_pdf, repair_pdf, unlock_pdf},
    PagePlanItem, PdfCompareResult, PdfInfo, PdfMetadataUpdate, PdfRepairReport, PdfSizeReport,
    PdfTextPage,
};
use crate::services::processing::{
    JobFileResult, ProcessingRegistry, ProcessingStatus, ToolkitId, JOB_PROGRESS_EVENT,
};
use crate::services::temp_storage::TempStorageService;
use tauri::{AppHandle, Emitter, State};

fn emit_job(app: &AppHandle, record: &crate::services::processing::JobRecord) {
    let _ = app.emit(JOB_PROGRESS_EVENT, record);
}

#[tauri::command]
pub async fn pdf_inspect(path: String, password: Option<String>) -> Result<PdfInfo, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_pdf(&path, password.as_deref()))
        .await
        .map_err(|err| format!("PDF inspection task failed: {err}"))?
}

#[tauri::command]
pub async fn pdf_render_page(
    path: String,
    page_number: u32,
    max_width: u32,
    password: Option<String>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        render_page_data_url(&path, page_number, max_width, password.as_deref())
    })
    .await
    .map_err(|err| format!("PDF preview render failed: {err}"))?
}

#[tauri::command]
pub async fn pdf_extract_text(
    path: String,
    pages: Vec<u32>,
    password: Option<String>,
) -> Result<Vec<PdfTextPage>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        extract_pdf_text(&path, &pages, password.as_deref())
    })
    .await
    .map_err(|err| format!("PDF text extraction failed: {err}"))?
}

#[tauri::command]
pub async fn pdf_compare(
    first_path: String,
    second_path: String,
    first_password: Option<String>,
    second_password: Option<String>,
) -> Result<PdfCompareResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        compare_pdfs(
            &first_path,
            &second_path,
            first_password.as_deref(),
            second_password.as_deref(),
        )
    })
    .await
    .map_err(|err| format!("PDF comparison task failed: {err}"))?
}

#[tauri::command]
pub async fn pdf_merge(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_paths: Vec<String>,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);

    let names: Vec<String> = input_paths
        .iter()
        .map(|p| {
            std::path::Path::new(p)
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_default()
        })
        .collect();
    let (job, cancel) = registry.create_job(ToolkitId::Pdf, "Merge PDFs", names);
    emit_job(&app, &job);

    let app_clone = app.clone();
    let job_id = job.job_id.clone();
    let target_clone = target.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        merge_pdfs(&input_paths, &target_clone, &cancel, |done, total, stage| {
            let pct = if total > 0 { (done as f32 / total as f32) * 100.0 } else { 100.0 };
            let _ = app_clone.emit(
                JOB_PROGRESS_EVENT,
                serde_json::json!({
                    "jobId": job_id,
                    "toolkit": "pdf",
                    "operation": "Merge PDFs",
                    "status": "running",
                    "progressPercent": pct,
                    "currentStage": stage,
                    "filesProcessed": done,
                    "totalFiles": total,
                    "inputNames": [],
                    "outputPaths": [],
                    "fileResults": [],
                    "createdAtUnixMs": 0
                }),
            );
        })
    })
    .await
    .map_err(|err| format!("PDF merge task failed: {err}"))?;

    match res {
        Ok((pages, _)) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Completed,
                vec![JobFileResult {
                    input_name: output_name,
                    output_path: Some(target_str.clone()),
                    success: true,
                    error: None,
                }],
                Some(format!("Merged {pages} page(s).")),
                None,
            ) {
                emit_job(&app, &done);
            }
            Ok(target_str)
        }
        Err(err) => {
            let status = if err.to_lowercase().contains("cancel") {
                ProcessingStatus::Cancelled
            } else {
                ProcessingStatus::Failed
            };
            if let Some(done) =
                registry.finish_job(&job.job_id, status, vec![], Some(err.clone()), None)
            {
                emit_job(&app, &done);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn pdf_split(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_path: String,
    output_dir: String,
    base_name: String,
    mode: String, // "ranges" | "every_n" | "single"
    range_spec: String,
    every_n: u32,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<Vec<String>, String> {
    let info = inspect_pdf(&input_path, password.as_deref())?;
    if info.needs_password {
        return Err("PDF is password-protected. Provide the password first.".to_string());
    }
    let groups: Vec<Vec<u32>> = match mode.as_str() {
        "single" => (1..=info.page_count).map(|p| vec![p]).collect(),
        "every_n" => {
            let step = every_n.max(1) as usize;
            (1..=info.page_count)
                .collect::<Vec<_>>()
                .chunks(step)
                .map(|c| c.to_vec())
                .collect()
        }
        _ => parse_split_groups(&range_spec, info.page_count)?,
    };

    let (job, cancel) = registry.create_job(ToolkitId::Pdf, "Split PDF", vec![info.file_name]);
    emit_job(&app, &job);

    let res = tauri::async_runtime::spawn_blocking(move || {
        split_pdf_groups(
            &input_path,
            &output_dir,
            &base_name,
            &groups,
            overwrite_policy,
            password.as_deref(),
            &cancel,
            |_done, _total, _stage| {},
        )
    })
    .await
    .map_err(|err| format!("PDF split task failed: {err}"))?;

    match res {
        Ok(outputs) => {
            let file_results = outputs
                .iter()
                .map(|p| JobFileResult {
                    input_name: std::path::Path::new(p)
                        .file_name()
                        .map(|n| n.to_string_lossy().into_owned())
                        .unwrap_or_default(),
                    output_path: Some(p.clone()),
                    success: true,
                    error: None,
                })
                .collect();
            if let Some(done) =
                registry.finish_job(&job.job_id, ProcessingStatus::Completed, file_results, None, None)
            {
                emit_job(&app, &done);
            }
            Ok(outputs)
        }
        Err(err) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Failed,
                vec![],
                Some(err.clone()),
                None,
            ) {
                emit_job(&app, &done);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn pdf_transform_pages(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_path: String,
    output_dir: String,
    output_name: String,
    page_plan: Vec<PagePlanItem>,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);

    let (job, _) = registry.create_job(ToolkitId::Pdf, "Organize Pages", vec![output_name.clone()]);
    emit_job(&app, &job);

    let target_clone = target.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        transform_pages(&input_path, &target_clone, &page_plan, password.as_deref())
    })
    .await
    .map_err(|err| format!("PDF page transform failed: {err}"))?;

    match res {
        Ok((pages, _)) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Completed,
                vec![JobFileResult {
                    input_name: output_name,
                    output_path: Some(target_str.clone()),
                    success: true,
                    error: None,
                }],
                Some(format!("Saved {pages} page(s).")),
                None,
            ) {
                emit_job(&app, &done);
            }
            Ok(target_str)
        }
        Err(err) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Failed,
                vec![],
                Some(err.clone()),
                None,
            ) {
                emit_job(&app, &done);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn pdf_to_images_cmd(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_path: String,
    output_dir: String,
    base_name: String,
    format: PdfImageFormat,
    dpi: u32,
    jpeg_quality: u8,
    range_spec: String,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<Vec<String>, String> {
    let info = inspect_pdf(&input_path, password.as_deref())?;
    let pages = parse_page_ranges(&range_spec, info.page_count)?;
    let (job, cancel) = registry.create_job(ToolkitId::Pdf, "PDF to Images", vec![info.file_name]);
    emit_job(&app, &job);

    let res = tauri::async_runtime::spawn_blocking(move || {
        pdf_to_images(
            &input_path,
            &output_dir,
            &base_name,
            format,
            dpi,
            jpeg_quality,
            &pages,
            overwrite_policy,
            password.as_deref(),
            &cancel,
            |_d, _t, _s| {},
        )
    })
    .await
    .map_err(|err| format!("PDF to images failed: {err}"))?;

    match res {
        Ok(outputs) => {
            let file_results = outputs
                .iter()
                .map(|p| JobFileResult {
                    input_name: std::path::Path::new(p)
                        .file_name()
                        .map(|n| n.to_string_lossy().into_owned())
                        .unwrap_or_default(),
                    output_path: Some(p.clone()),
                    success: true,
                    error: None,
                })
                .collect();
            if let Some(done) =
                registry.finish_job(&job.job_id, ProcessingStatus::Completed, file_results, None, None)
            {
                emit_job(&app, &done);
            }
            Ok(outputs)
        }
        Err(err) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Failed,
                vec![],
                Some(err.clone()),
                None,
            ) {
                emit_job(&app, &done);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn pdf_from_images(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    image_paths: Vec<String>,
    output_dir: String,
    output_name: String,
    page_size_mode: PageSizeMode,
    margin_pt: f32,
    jpeg_quality: u8,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);

    let (job, cancel) = registry.create_job(ToolkitId::Pdf, "Images to PDF", vec![output_name.clone()]);
    emit_job(&app, &job);

    let target_clone = target.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        images_to_pdf(
            &image_paths,
            &target_clone,
            page_size_mode,
            margin_pt,
            jpeg_quality,
            &cancel,
            |_d, _t, _s| {},
        )
    })
    .await
    .map_err(|err| format!("Images to PDF failed: {err}"))?;

    match res {
        Ok((pages, _)) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Completed,
                vec![JobFileResult {
                    input_name: output_name,
                    output_path: Some(target_str.clone()),
                    success: true,
                    error: None,
                }],
                Some(format!("Created {pages}-page PDF.")),
                None,
            ) {
                emit_job(&app, &done);
            }
            Ok(target_str)
        }
        Err(err) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Failed,
                vec![],
                Some(err.clone()),
                None,
            ) {
                emit_job(&app, &done);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn pdf_compress(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_path: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<PdfSizeReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let (job, _) = registry.create_job(ToolkitId::Pdf, "Compress PDF", vec![output_name.clone()]);
    emit_job(&app, &job);

    let res = tauri::async_runtime::spawn_blocking(move || {
        compress_optimize_pdf(&input_path, &target, password.as_deref())
    })
    .await
    .map_err(|err| format!("PDF compression failed: {err}"))?;

    match res {
        Ok(report) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Completed,
                vec![JobFileResult {
                    input_name: output_name,
                    output_path: Some(report.output_path.clone()),
                    success: true,
                    error: None,
                }],
                None,
                None,
            ) {
                emit_job(&app, &done);
            }
            Ok(report)
        }
        Err(err) => {
            if let Some(done) = registry.finish_job(
                &job.job_id,
                ProcessingStatus::Failed,
                vec![],
                Some(err.clone()),
                None,
            ) {
                emit_job(&app, &done);
            }
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn pdf_update_metadata(
    input_path: String,
    output_dir: String,
    output_name: String,
    metadata: PdfMetadataUpdate,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);
    tauri::async_runtime::spawn_blocking(move || {
        update_metadata(&input_path, &target, &metadata, password.as_deref())
    })
    .await
    .map_err(|err| format!("PDF metadata update failed: {err}"))??;
    Ok(target_str)
}

#[tauri::command]
pub async fn pdf_add_watermark(
    input_path: String,
    output_dir: String,
    output_name: String,
    options: WatermarkOptions,
    pages: Vec<u32>,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);
    tauri::async_runtime::spawn_blocking(move || {
        add_watermark(&input_path, &target, &options, &pages, password.as_deref())
    })
    .await
    .map_err(|err| format!("Watermark task failed: {err}"))??;
    Ok(target_str)
}

#[tauri::command]
pub async fn pdf_add_page_numbers(
    input_path: String,
    output_dir: String,
    output_name: String,
    options: PageNumberOptions,
    pages: Vec<u32>,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);
    tauri::async_runtime::spawn_blocking(move || {
        add_page_numbers(&input_path, &target, &options, &pages, password.as_deref())
    })
    .await
    .map_err(|err| format!("Page numbering failed: {err}"))??;
    Ok(target_str)
}

#[tauri::command]
pub async fn pdf_add_header_footer(
    input_path: String,
    output_dir: String,
    output_name: String,
    options: HeaderFooterOptions,
    pages: Vec<u32>,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);
    tauri::async_runtime::spawn_blocking(move || {
        add_header_footer(&input_path, &target, &options, &pages, password.as_deref())
    })
    .await
    .map_err(|err| format!("Header/footer task failed: {err}"))??;
    Ok(target_str)
}

#[tauri::command]
pub async fn pdf_add_annotation(
    input_path: String,
    output_dir: String,
    output_name: String,
    page_number: u32,
    text: String,
    author: String,
    x_pt: f32,
    y_pt: f32,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);
    tauri::async_runtime::spawn_blocking(move || {
        add_text_annotation(
            &input_path,
            &target,
            page_number,
            &text,
            &author,
            x_pt,
            y_pt,
            password.as_deref(),
        )
    })
    .await
    .map_err(|err| format!("Annotation task failed: {err}"))??;
    Ok(target_str)
}

#[tauri::command]
pub async fn pdf_protect(
    input_path: String,
    output_dir: String,
    output_name: String,
    user_password: String,
    owner_password: String,
    allow_print: bool,
    allow_copy: bool,
    overwrite_policy: OverwritePolicy,
    existing_password: Option<String>,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);
    tauri::async_runtime::spawn_blocking(move || {
        protect_pdf(
            &input_path,
            &target,
            &user_password,
            &owner_password,
            allow_print,
            allow_copy,
            existing_password.as_deref(),
        )
    })
    .await
    .map_err(|err| format!("PDF protection failed: {err}"))??;
    Ok(target_str)
}

#[tauri::command]
pub async fn pdf_unlock(
    input_path: String,
    output_dir: String,
    output_name: String,
    password: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let target_str = strip_verbatim_prefix(&target);
    tauri::async_runtime::spawn_blocking(move || unlock_pdf(&input_path, &target, &password))
        .await
        .map_err(|err| format!("PDF unlock failed: {err}"))??;
    Ok(target_str)
}

#[tauri::command]
pub async fn pdf_repair(
    input_path: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
    password: Option<String>,
) -> Result<PdfRepairReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        repair_pdf(&input_path, &target, password.as_deref())
    })
    .await
    .map_err(|err| format!("PDF repair failed: {err}"))?
}

#[tauri::command]
pub async fn pdf_ocr(
    temp_storage: State<'_, TempStorageService>,
    input_path: String,
    pages: Vec<u32>,
    language: String,
    password: Option<String>,
) -> Result<Vec<PdfTextPage>, String> {
    // Pass temp storage root safely into blocking OCR worker.
    let temp_root = temp_storage.root_dir().to_path_buf();
    tauri::async_runtime::spawn_blocking(move || {
        let local_temp = TempStorageService::initialize(temp_root)
            .map_err(|err| format!("Failed to access temporary OCR workspace: {err}"))?;
        ocr_pdf_with_tesseract(&input_path, &pages, &language, password.as_deref(), &local_temp)
    })
    .await
    .map_err(|err| format!("OCR task failed: {err}"))?
}
