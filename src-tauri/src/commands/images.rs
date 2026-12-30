use crate::security::path_validation::{resolve_safe_output_path, strip_verbatim_prefix, OverwritePolicy};
use crate::services::images::{
    advanced::{create_contact_sheet, create_multi_res_ico, extract_gif_frames},
    inspect::{compare_images, inspect_image, render_image_preview},
    metadata::{strip_metadata, StripMetadataReport},
    transform::{add_border, compress_image, convert_image, edit_image, resize_image, ImageEditParams, ResizeOptions},
    watermark::{apply_image_watermark, apply_text_watermark, ImageWatermarkOptions, TextWatermarkOptions},
    ImageCompareReport, ImageInfo, ImageProcessReport, OutputImageFormat,
};
use crate::services::processing::{
    JobFileResult, ProcessingRegistry, ProcessingStatus, ToolkitId, JOB_PROGRESS_EVENT,
};
use std::path::Path;
use tauri::{AppHandle, Emitter, State};

fn emit_job(app: &AppHandle, record: &crate::services::processing::JobRecord) {
    let _ = app.emit(JOB_PROGRESS_EVENT, record);
}

#[tauri::command]
pub async fn img_inspect(path: String) -> Result<ImageInfo, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_image(&path))
        .await
        .map_err(|err| format!("Image inspection task failed: {err}"))?
}

#[tauri::command]
pub async fn img_preview(path: String, max_dim: u32) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || render_image_preview(&path, max_dim))
        .await
        .map_err(|err| format!("Image preview task failed: {err}"))?
}

#[tauri::command]
pub async fn img_compare(first_path: String, second_path: String) -> Result<ImageCompareReport, String> {
    tauri::async_runtime::spawn_blocking(move || compare_images(&first_path, &second_path))
        .await
        .map_err(|err| format!("Image comparison task failed: {err}"))?
}

#[tauri::command]
pub async fn img_convert_batch(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_paths: Vec<String>,
    output_dir: String,
    format: OutputImageFormat,
    quality: u8,
    preserve_animation: bool,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<ImageProcessReport>, String> {
    let names: Vec<String> = input_paths
        .iter()
        .map(|p| Path::new(p).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default())
        .collect();
    let (job, cancel) = registry.create_job(ToolkitId::Images, "Convert Images", names);
    emit_job(&app, &job);

    let mut reports = Vec::new();
    let mut results = Vec::new();
    for (idx, path) in input_paths.into_iter().enumerate() {
        if cancel.load(std::sync::atomic::Ordering::SeqCst) {
            break;
        }
        let stem = Path::new(&path)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| format!("image-{}", idx + 1));
        let filename = format!("{stem}.{}", format.extension());
        let target = resolve_safe_output_path(&output_dir, &filename, overwrite_policy)
            .map_err(|err| err.to_string())?;
        let p_clone = path.clone();
        let res = tauri::async_runtime::spawn_blocking(move || {
            convert_image(&p_clone, &target, format, quality, preserve_animation)
        })
        .await
        .map_err(|err| format!("Convert task failed: {err}"))?;
        match res {
            Ok(rep) => {
                results.push(JobFileResult {
                    input_name: filename,
                    output_path: Some(rep.output_path.clone()),
                    success: true,
                    error: None,
                });
                reports.push(rep);
            }
            Err(err) => {
                results.push(JobFileResult {
                    input_name: filename,
                    output_path: None,
                    success: false,
                    error: Some(err),
                });
            }
        }
    }

    let status = if reports.is_empty() && !results.is_empty() {
        ProcessingStatus::Failed
    } else {
        ProcessingStatus::Completed
    };
    if let Some(done) = registry.finish_job(&job.job_id, status, results, None, None) {
        emit_job(&app, &done);
    }
    Ok(reports)
}

#[tauri::command]
pub async fn img_compress_batch(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_paths: Vec<String>,
    output_dir: String,
    format: OutputImageFormat,
    quality: u8,
    target_bytes: Option<u64>,
    max_width: Option<u32>,
    max_height: Option<u32>,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<ImageProcessReport>, String> {
    let names: Vec<String> = input_paths
        .iter()
        .map(|p| Path::new(p).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default())
        .collect();
    let (job, cancel) = registry.create_job(ToolkitId::Images, "Compress Images", names);
    emit_job(&app, &job);

    let mut reports = Vec::new();
    let mut results = Vec::new();
    for (idx, path) in input_paths.into_iter().enumerate() {
        if cancel.load(std::sync::atomic::Ordering::SeqCst) {
            break;
        }
        let stem = Path::new(&path)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| format!("image-{}", idx + 1));
        let filename = format!("{stem}_compressed.{}", format.extension());
        let target = resolve_safe_output_path(&output_dir, &filename, overwrite_policy)
            .map_err(|err| err.to_string())?;
        let res = tauri::async_runtime::spawn_blocking(move || {
            compress_image(&path, &target, format, quality, target_bytes, max_width, max_height)
        })
        .await
        .map_err(|err| format!("Compress task failed: {err}"))?;
        match res {
            Ok(rep) => {
                results.push(JobFileResult {
                    input_name: filename,
                    output_path: Some(rep.output_path.clone()),
                    success: true,
                    error: None,
                });
                reports.push(rep);
            }
            Err(err) => {
                results.push(JobFileResult {
                    input_name: filename,
                    output_path: None,
                    success: false,
                    error: Some(err),
                });
            }
        }
    }

    let status = if reports.is_empty() && !results.is_empty() {
        ProcessingStatus::Failed
    } else {
        ProcessingStatus::Completed
    };
    if let Some(done) = registry.finish_job(&job.job_id, status, results, None, None) {
        emit_job(&app, &done);
    }
    Ok(reports)
}

#[tauri::command]
pub async fn img_resize_batch(
    app: AppHandle,
    registry: State<'_, ProcessingRegistry>,
    input_paths: Vec<String>,
    output_dir: String,
    options: ResizeOptions,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<ImageProcessReport>, String> {
    let names: Vec<String> = input_paths
        .iter()
        .map(|p| Path::new(p).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default())
        .collect();
    let (job, _) = registry.create_job(ToolkitId::Images, "Resize Images", names);
    emit_job(&app, &job);

    let mut reports = Vec::new();
    let mut results = Vec::new();
    for (idx, path) in input_paths.into_iter().enumerate() {
        let stem = Path::new(&path)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| format!("image-{}", idx + 1));
        let filename = format!("{stem}_resized.{}", options.format.extension());
        let target = resolve_safe_output_path(&output_dir, &filename, overwrite_policy)
            .map_err(|err| err.to_string())?;
        let opts = options.clone();
        let res = tauri::async_runtime::spawn_blocking(move || resize_image(&path, &target, &opts))
            .await
            .map_err(|err| format!("Resize task failed: {err}"))?;
        match res {
            Ok(rep) => {
                results.push(JobFileResult {
                    input_name: filename,
                    output_path: Some(rep.output_path.clone()),
                    success: true,
                    error: None,
                });
                reports.push(rep);
            }
            Err(err) => results.push(JobFileResult {
                input_name: filename,
                output_path: None,
                success: false,
                error: Some(err),
            }),
        }
    }

    if let Some(done) = registry.finish_job(&job.job_id, ProcessingStatus::Completed, results, None, None) {
        emit_job(&app, &done);
    }
    Ok(reports)
}

#[tauri::command]
pub async fn img_edit(
    input_path: String,
    output_dir: String,
    output_name: String,
    params: ImageEditParams,
    overwrite_policy: OverwritePolicy,
) -> Result<ImageProcessReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || edit_image(&input_path, &target, &params))
        .await
        .map_err(|err| format!("Edit task failed: {err}"))?
}

#[tauri::command]
pub async fn img_watermark_text_batch(
    input_paths: Vec<String>,
    output_dir: String,
    options: TextWatermarkOptions,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<ImageProcessReport>, String> {
    let mut reports = Vec::new();
    for (idx, path) in input_paths.into_iter().enumerate() {
        let stem = Path::new(&path)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| format!("image-{}", idx + 1));
        let filename = format!("{stem}_wm.{}", options.format.extension());
        let target = resolve_safe_output_path(&output_dir, &filename, overwrite_policy)
            .map_err(|err| err.to_string())?;
        let opts = options.clone();
        let rep = tauri::async_runtime::spawn_blocking(move || {
            apply_text_watermark(&path, &target, &opts)
        })
        .await
        .map_err(|err| format!("Text watermark task failed: {err}"))??;
        reports.push(rep);
    }
    Ok(reports)
}

#[tauri::command]
pub async fn img_watermark_image_batch(
    input_paths: Vec<String>,
    output_dir: String,
    options: ImageWatermarkOptions,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<ImageProcessReport>, String> {
    let mut reports = Vec::new();
    for (idx, path) in input_paths.into_iter().enumerate() {
        let stem = Path::new(&path)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| format!("image-{}", idx + 1));
        let filename = format!("{stem}_wm.{}", options.format.extension());
        let target = resolve_safe_output_path(&output_dir, &filename, overwrite_policy)
            .map_err(|err| err.to_string())?;
        let opts = options.clone();
        let rep = tauri::async_runtime::spawn_blocking(move || {
            apply_image_watermark(&path, &target, &opts)
        })
        .await
        .map_err(|err| format!("Image watermark task failed: {err}"))??;
        reports.push(rep);
    }
    Ok(reports)
}

#[tauri::command]
pub async fn img_strip_metadata(
    input_path: String,
    output_dir: String,
    output_name: String,
    format_override: Option<OutputImageFormat>,
    quality: u8,
    overwrite_policy: OverwritePolicy,
) -> Result<StripMetadataReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        strip_metadata(&input_path, &target, format_override, quality)
    })
    .await
    .map_err(|err| format!("Metadata strip task failed: {err}"))?
}

#[tauri::command]
pub async fn img_extract_gif_frames(
    input_path: String,
    output_dir: String,
    base_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        extract_gif_frames(&input_path, &output_dir, &base_name, overwrite_policy)
    })
    .await
    .map_err(|err| format!("GIF frame extraction failed: {err}"))?
}

#[tauri::command]
pub async fn img_create_ico(
    input_path: String,
    output_dir: String,
    output_name: String,
    sizes: Vec<u32>,
    overwrite_policy: OverwritePolicy,
) -> Result<ImageProcessReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || create_multi_res_ico(&input_path, &target, &sizes))
        .await
        .map_err(|err| format!("ICO creation failed: {err}"))?
}

#[tauri::command]
pub async fn img_create_contact_sheet(
    input_paths: Vec<String>,
    output_dir: String,
    output_name: String,
    columns: u32,
    cell_width: u32,
    cell_height: u32,
    gap: u32,
    bg_hex: String,
    format: OutputImageFormat,
    quality: u8,
    overwrite_policy: OverwritePolicy,
) -> Result<ImageProcessReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    let _ = strip_verbatim_prefix(&target);
    tauri::async_runtime::spawn_blocking(move || {
        create_contact_sheet(
            &input_paths,
            &target,
            columns,
            cell_width,
            cell_height,
            gap,
            &bg_hex,
            format,
            quality,
        )
    })
    .await
    .map_err(|err| format!("Contact sheet creation failed: {err}"))?
}

#[tauri::command]
pub async fn img_add_border(
    input_path: String,
    output_dir: String,
    output_name: String,
    top: u32,
    right: u32,
    bottom: u32,
    left: u32,
    color_hex: String,
    format: OutputImageFormat,
    quality: u8,
    overwrite_policy: OverwritePolicy,
) -> Result<ImageProcessReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        add_border(&input_path, &target, top, right, bottom, left, &color_hex, format, quality)
    })
    .await
    .map_err(|err| format!("Border task failed: {err}"))?
}
