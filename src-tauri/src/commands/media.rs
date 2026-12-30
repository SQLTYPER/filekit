use crate::security::path_validation::{resolve_safe_output_path, OverwritePolicy};
use crate::services::media::{
    audio::{convert_audio, edit_audio, merge_audio, split_audio, update_audio_metadata},
    engine::{check_engine_status, validate_binary_path},
    probe::probe_media,
    video::{
        add_or_strip_subtitles, compress_video, convert_video, create_gif, edit_video,
        extract_frame, extract_subtitle, merge_videos, replace_audio_track, split_video,
    },
    AudioConvertOptions, AudioEditOptions, AudioMetadataUpdate, MediaEngineConfig,
    MediaEngineStatus, MediaOutputReport, MediaProbeInfo, VideoConvertOptions, VideoEditOptions,
};
use crate::services::processing::{
    JobFileResult, ProcessingRegistry, ProcessingStatus, ToolkitId, JOB_PROGRESS_EVENT,
};
use std::path::Path;
use tauri::{AppHandle, Emitter, Manager, State};

fn emit_job(app: &AppHandle, record: &crate::services::processing::JobRecord) {
    let _ = app.emit(JOB_PROGRESS_EVENT, record);
}

#[tauri::command]
pub async fn media_engine_status(
    config: State<'_, MediaEngineConfig>,
) -> Result<MediaEngineStatus, String> {
    let cfg = config.inner().clone();
    tauri::async_runtime::spawn_blocking(move || check_engine_status(&cfg))
        .await
        .map_err(|e| format!("Failed checking media engine status: {e}"))
}

#[tauri::command]
pub async fn media_set_engine_paths(
    config: State<'_, MediaEngineConfig>,
    ffmpeg_path: Option<String>,
    ffprobe_path: Option<String>,
) -> Result<MediaEngineStatus, String> {
    if let Some(ref ff) = ffmpeg_path {
        if !ff.trim().is_empty() {
            validate_binary_path(ff, "ffmpeg")?;
        }
    }
    if let Some(ref fp) = ffprobe_path {
        if !fp.trim().is_empty() {
            validate_binary_path(fp, "ffprobe")?;
        }
    }
    config.set_paths(ffmpeg_path, ffprobe_path);
    let cfg = config.inner().clone();
    tauri::async_runtime::spawn_blocking(move || check_engine_status(&cfg))
        .await
        .map_err(|e| format!("Failed refreshing media engine status: {e}"))
}

#[tauri::command]
pub async fn media_probe(
    config: State<'_, MediaEngineConfig>,
    path: String,
) -> Result<MediaProbeInfo, String> {
    let cfg = config.inner().clone();
    tauri::async_runtime::spawn_blocking(move || probe_media(&cfg, &path))
        .await
        .map_err(|e| format!("Media probe failed: {e}"))?
}

#[tauri::command]
pub async fn media_video_convert(
    app: AppHandle,
    config: State<'_, MediaEngineConfig>,
    registry: State<'_, ProcessingRegistry>,
    input_path: String,
    output_dir: String,
    output_name: String,
    options: VideoConvertOptions,
    overwrite_policy: OverwritePolicy,
) -> Result<MediaOutputReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let name = Path::new(&input_path)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let (job, cancel) = registry.create_job(ToolkitId::Media, format!("Video → .{}", options.format), vec![name.clone()]);
    emit_job(&app, &job);

    let cfg = config.inner().clone();
    let app_c = app.clone();
    let job_id = job.job_id.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        convert_video(&cfg, &input_path, &target, &options, &cancel, |pct| {
            if let Some(rec) = app_c.state::<ProcessingRegistry>().update_progress(
                &job_id,
                ProcessingStatus::Running,
                "Encoding video",
                0,
                Some(pct),
            ) {
                emit_job(&app_c, &rec);
            }
        })
    })
    .await
    .map_err(|e| format!("Video conversion task failed: {e}"))?;

    finish_single_job(&app, &registry, &job.job_id, name, res)
}

#[tauri::command]
pub async fn media_video_compress(
    app: AppHandle,
    config: State<'_, MediaEngineConfig>,
    registry: State<'_, ProcessingRegistry>,
    input_path: String,
    output_dir: String,
    output_name: String,
    preset: String,
    max_height: Option<u32>,
    overwrite_policy: OverwritePolicy,
) -> Result<MediaOutputReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let name = Path::new(&input_path)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let (job, cancel) = registry.create_job(ToolkitId::Media, format!("Compress Video ({preset})"), vec![name.clone()]);
    emit_job(&app, &job);

    let cfg = config.inner().clone();
    let app_c = app.clone();
    let job_id = job.job_id.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        compress_video(&cfg, &input_path, &target, &preset, max_height, &cancel, |pct| {
            if let Some(rec) = app_c.state::<ProcessingRegistry>().update_progress(
                &job_id,
                ProcessingStatus::Running,
                "Compressing video",
                0,
                Some(pct),
            ) {
                emit_job(&app_c, &rec);
            }
        })
    })
    .await
    .map_err(|e| format!("Video compression task failed: {e}"))?;

    finish_single_job(&app, &registry, &job.job_id, name, res)
}

#[tauri::command]
pub async fn media_video_edit(
    app: AppHandle,
    config: State<'_, MediaEngineConfig>,
    registry: State<'_, ProcessingRegistry>,
    input_path: String,
    output_dir: String,
    output_name: String,
    options: VideoEditOptions,
    overwrite_policy: OverwritePolicy,
) -> Result<MediaOutputReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let name = Path::new(&input_path)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let (job, cancel) = registry.create_job(ToolkitId::Media, "Edit Video", vec![name.clone()]);
    emit_job(&app, &job);

    let cfg = config.inner().clone();
    let app_c = app.clone();
    let job_id = job.job_id.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        edit_video(&cfg, &input_path, &target, &options, &cancel, |pct| {
            if let Some(rec) = app_c.state::<ProcessingRegistry>().update_progress(
                &job_id,
                ProcessingStatus::Running,
                "Processing video edit",
                0,
                Some(pct),
            ) {
                emit_job(&app_c, &rec);
            }
        })
    })
    .await
    .map_err(|e| format!("Video edit task failed: {e}"))?;

    finish_single_job(&app, &registry, &job.job_id, name, res)
}

#[tauri::command]
pub async fn media_video_merge(
    config: State<'_, MediaEngineConfig>,
    input_paths: Vec<String>,
    output_dir: String,
    output_name: String,
    reencode: bool,
    overwrite_policy: OverwritePolicy,
) -> Result<MediaOutputReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        merge_videos(&cfg, &input_paths, &target, reencode, &cancel, |_| {})
    })
    .await
    .map_err(|e| format!("Video merge failed: {e}"))?
}

#[tauri::command]
pub async fn media_video_split(
    config: State<'_, MediaEngineConfig>,
    input_path: String,
    output_dir: String,
    segment_secs: f64,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        split_video(&cfg, &input_path, &output_dir, segment_secs, overwrite_policy, &cancel)
    })
    .await
    .map_err(|e| format!("Video split failed: {e}"))?
}

#[tauri::command]
pub async fn media_extract_frame(
    config: State<'_, MediaEngineConfig>,
    input_path: String,
    output_dir: String,
    output_name: String,
    timestamp_secs: f64,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        extract_frame(&cfg, &input_path, &target, timestamp_secs, &cancel)
    })
    .await
    .map_err(|e| format!("Frame extraction failed: {e}"))?
}

#[tauri::command]
pub async fn media_create_gif(
    config: State<'_, MediaEngineConfig>,
    input_path: String,
    output_dir: String,
    output_name: String,
    start_secs: f64,
    duration_secs: f64,
    width: u32,
    fps: u32,
    overwrite_policy: OverwritePolicy,
) -> Result<MediaOutputReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        create_gif(&cfg, &input_path, &target, start_secs, duration_secs, width, fps, &cancel)
    })
    .await
    .map_err(|e| format!("GIF creation failed: {e}"))?
}

#[tauri::command]
pub async fn media_extract_subtitle(
    config: State<'_, MediaEngineConfig>,
    input_path: String,
    stream_index: usize,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        extract_subtitle(&cfg, &input_path, stream_index, &target, &cancel)
    })
    .await
    .map_err(|e| format!("Subtitle extraction failed: {e}"))?
}

#[tauri::command]
pub async fn media_add_or_strip_subtitles(
    config: State<'_, MediaEngineConfig>,
    input_path: String,
    subtitle_file: Option<String>,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        add_or_strip_subtitles(&cfg, &input_path, subtitle_file.as_deref(), &target, &cancel)
    })
    .await
    .map_err(|e| format!("Subtitle mux/strip failed: {e}"))?
}

#[tauri::command]
pub async fn media_replace_audio_track(
    config: State<'_, MediaEngineConfig>,
    video_path: String,
    audio_path: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        replace_audio_track(&cfg, &video_path, &audio_path, &target, &cancel)
    })
    .await
    .map_err(|e| format!("Replacing audio track failed: {e}"))?
}

#[tauri::command]
pub async fn media_audio_convert(
    app: AppHandle,
    config: State<'_, MediaEngineConfig>,
    registry: State<'_, ProcessingRegistry>,
    input_path: String,
    output_dir: String,
    output_name: String,
    options: AudioConvertOptions,
    overwrite_policy: OverwritePolicy,
) -> Result<MediaOutputReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let name = Path::new(&input_path)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let (job, cancel) = registry.create_job(ToolkitId::Media, format!("Audio → .{}", options.format), vec![name.clone()]);
    emit_job(&app, &job);

    let cfg = config.inner().clone();
    let app_c = app.clone();
    let job_id = job.job_id.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        convert_audio(&cfg, &input_path, &target, &options, &cancel, |pct| {
            if let Some(rec) = app_c.state::<ProcessingRegistry>().update_progress(
                &job_id,
                ProcessingStatus::Running,
                "Converting audio",
                0,
                Some(pct),
            ) {
                emit_job(&app_c, &rec);
            }
        })
    })
    .await
    .map_err(|e| format!("Audio conversion failed: {e}"))?;

    finish_single_job(&app, &registry, &job.job_id, name, res)
}

#[tauri::command]
pub async fn media_audio_edit(
    config: State<'_, MediaEngineConfig>,
    input_path: String,
    output_dir: String,
    output_name: String,
    options: AudioEditOptions,
    overwrite_policy: OverwritePolicy,
) -> Result<MediaOutputReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        edit_audio(&cfg, &input_path, &target, &options, &cancel, |_| {})
    })
    .await
    .map_err(|e| format!("Audio edit failed: {e}"))?
}

#[tauri::command]
pub async fn media_audio_merge(
    config: State<'_, MediaEngineConfig>,
    input_paths: Vec<String>,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<MediaOutputReport, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        merge_audio(&cfg, &input_paths, &target, &cancel, |_| {})
    })
    .await
    .map_err(|e| format!("Audio merge failed: {e}"))?
}

#[tauri::command]
pub async fn media_audio_split(
    config: State<'_, MediaEngineConfig>,
    input_path: String,
    output_dir: String,
    segment_secs: f64,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        split_audio(&cfg, &input_path, &output_dir, segment_secs, overwrite_policy, &cancel)
    })
    .await
    .map_err(|e| format!("Audio split failed: {e}"))?
}

#[tauri::command]
pub async fn media_audio_update_metadata(
    config: State<'_, MediaEngineConfig>,
    input_path: String,
    output_dir: String,
    output_name: String,
    metadata: AudioMetadataUpdate,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let cfg = config.inner().clone();
    let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    tauri::async_runtime::spawn_blocking(move || {
        update_audio_metadata(&cfg, &input_path, &target, &metadata, &cancel)
    })
    .await
    .map_err(|e| format!("Updating audio metadata failed: {e}"))?
}

fn finish_single_job(
    app: &AppHandle,
    registry: &State<'_, ProcessingRegistry>,
    job_id: &str,
    input_name: String,
    res: Result<MediaOutputReport, String>,
) -> Result<MediaOutputReport, String> {
    match res {
        Ok(rep) => {
            if let Some(done) = registry.finish_job(
                job_id,
                ProcessingStatus::Completed,
                vec![JobFileResult {
                    input_name,
                    output_path: Some(rep.output_path.clone()),
                    success: true,
                    error: None,
                }],
                None,
                None,
            ) {
                emit_job(app, &done);
            }
            Ok(rep)
        }
        Err(err) => {
            let status = if err.to_lowercase().contains("cancel") {
                ProcessingStatus::Cancelled
            } else {
                ProcessingStatus::Failed
            };
            if let Some(done) = registry.finish_job(job_id, status, vec![], Some(err.clone()), None) {
                emit_job(app, &done);
            }
            Err(err)
        }
    }
}
