use super::engine::{atomic_commit, resolve_ffmpeg, run_ffmpeg_with_progress, temp_path_with_ext};
use super::probe::probe_media;
use super::{
    build_report, MediaEngineConfig, MediaOutputReport, VideoConvertOptions, VideoEditOptions,
};
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file, OverwritePolicy,
};
use std::fs;
use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

pub fn convert_video<F>(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_path: &Path,
    opts: &VideoConvertOptions,
    cancel: &Arc<AtomicBool>,
    on_progress: F,
) -> Result<MediaOutputReport, String>
where
    F: FnMut(f32),
{
    let input = validate_existing_file(raw_input).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected. Set its path in Settings.".to_string())?;
    let probe = probe_media(config, raw_input).ok();
    let in_bytes = fs::metadata(&input).map(|m| m.len()).unwrap_or(0);
    let dur = probe.as_ref().and_then(|p| p.duration_secs);

    let ext = opts.format.trim().trim_start_matches('.').to_lowercase();
    let tmp = temp_path_with_ext(output_path, &ext);
    let mut args = vec!["-y".to_string(), "-i".to_string(), strip_verbatim_prefix(&input)];

    let mut vf_filters = Vec::new();
    if let (Some(w), Some(h)) = (opts.width, opts.height) {
        if w > 0 && h > 0 {
            vf_filters.push(format!("scale={w}:{h}:force_original_aspect_ratio=decrease"));
        }
    } else if let Some(w) = opts.width {
        if w > 0 {
            vf_filters.push(format!("scale={w}:-2"));
        }
    } else if let Some(h) = opts.height {
        if h > 0 {
            vf_filters.push(format!("scale=-2:{h}"));
        }
    }
    if !vf_filters.is_empty() {
        args.push("-vf".to_string());
        args.push(vf_filters.join(","));
    }

    if let Some(fps) = opts.fps {
        if fps > 0.0 && fps <= 240.0 {
            args.push("-r".to_string());
            args.push(format!("{fps}"));
        }
    }

    if ext == "gif" {
        args.push("-an".to_string());
    } else {
        let vcodec = opts
            .video_codec
            .as_deref()
            .filter(|s| !s.is_empty())
            .unwrap_or(match ext.as_str() {
                "webm" => "libvpx-vp9",
                "avi" => "mpeg4",
                "mpeg" => "mpeg2video",
                "3gp" => "libx264",
                _ => "libx264",
            });
        args.push("-c:v".to_string());
        args.push(vcodec.to_string());

        if matches!(vcodec, "libx264" | "libx265" | "libvpx-vp9") {
            let crf = opts.crf.unwrap_or(if vcodec == "libvpx-vp9" { 32 } else { 23 });
            args.push("-crf".to_string());
            args.push(crf.to_string());
            if vcodec == "libvpx-vp9" && opts.video_bitrate_kbps.is_none() {
                args.push("-b:v".to_string());
                args.push("0".to_string());
            }
            if matches!(vcodec, "libx264" | "libx265") {
                args.push("-pix_fmt".to_string());
                args.push("yuv420p".to_string());
            }
        }
        if let Some(kbps) = opts.video_bitrate_kbps {
            if kbps > 0 {
                args.push("-b:v".to_string());
                args.push(format!("{kbps}k"));
            }
        }

        let acodec = opts
            .audio_codec
            .as_deref()
            .filter(|s| !s.is_empty())
            .unwrap_or(match ext.as_str() {
                "webm" => "libopus",
                "avi" | "mpeg" => "libmp3lame",
                _ => "aac",
            });
        args.push("-c:a".to_string());
        args.push(acodec.to_string());
        if let Some(ak) = opts.audio_bitrate_kbps {
            if ak > 0 {
                args.push("-b:a".to_string());
                args.push(format!("{ak}k"));
            }
        }
    }

    if opts.preserve_metadata {
        args.push("-map_metadata".to_string());
        args.push("0".to_string());
    } else {
        args.push("-map_metadata".to_string());
        args.push("-1".to_string());
    }

    args.push(strip_verbatim_prefix(&tmp));
    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), dur, cancel, on_progress)?;
    let out_bytes = atomic_commit(&tmp, output_path)?;
    let out_str = strip_verbatim_prefix(output_path);
    let out_probe = probe_media(config, &out_str).ok();
    let note = if out_bytes > in_bytes {
        Some("Output file is larger than input (try higher CRF, lower bitrate, or smaller resolution).".to_string())
    } else {
        None
    };

    Ok(build_report(
        &strip_verbatim_prefix(&input),
        &out_str,
        in_bytes,
        out_bytes,
        out_probe.and_then(|p| p.duration_secs),
        note,
    ))
}

pub fn compress_video<F>(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_path: &Path,
    preset: &str, // "high" | "balanced" | "small"
    max_height: Option<u32>,
    cancel: &Arc<AtomicBool>,
    on_progress: F,
) -> Result<MediaOutputReport, String>
where
    F: FnMut(f32),
{
    let (crf, ab) = match preset {
        "high" => (20, 192),
        "small" => (30, 96),
        _ => (24, 128),
    };
    convert_video(
        config,
        raw_input,
        output_path,
        &VideoConvertOptions {
            format: output_path
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_else(|| "mp4".to_string()),
            video_codec: Some("libx264".to_string()),
            audio_codec: Some("aac".to_string()),
            width: None,
            height: max_height,
            fps: None,
            crf: Some(crf),
            video_bitrate_kbps: None,
            audio_bitrate_kbps: Some(ab),
            preserve_metadata: true,
        },
        cancel,
        on_progress,
    )
}

pub fn edit_video<F>(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_path: &Path,
    opts: &VideoEditOptions,
    cancel: &Arc<AtomicBool>,
    on_progress: F,
) -> Result<MediaOutputReport, String>
where
    F: FnMut(f32),
{
    let input = validate_existing_file(raw_input).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let in_bytes = fs::metadata(&input).map(|m| m.len()).unwrap_or(0);
    let dur = probe_media(config, raw_input).ok().and_then(|p| p.duration_secs);

    let ext = output_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "mp4".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);
    let mut args = vec!["-y".to_string()];

    if let Some(st) = opts.start_secs {
        if st > 0.0 {
            args.push("-ss".to_string());
            args.push(format!("{st:.3}"));
        }
    }
    args.push("-i".to_string());
    args.push(strip_verbatim_prefix(&input));
    if let (Some(st), Some(en)) = (opts.start_secs, opts.end_secs) {
        if en > st {
            args.push("-t".to_string());
            args.push(format!("{:.3}", en - st));
        }
    } else if let Some(en) = opts.end_secs {
        if en > 0.0 {
            args.push("-to".to_string());
            args.push(format!("{en:.3}"));
        }
    }

    let mut vf = Vec::new();
    match opts.rotate_degrees {
        Some(90) => vf.push("transpose=1".to_string()),
        Some(180) => vf.push("transpose=2,transpose=2".to_string()),
        Some(270) => vf.push("transpose=2".to_string()),
        _ => {}
    }
    if opts.flip_h {
        vf.push("hflip".to_string());
    }
    if opts.flip_v {
        vf.push("vflip".to_string());
    }
    if let Some(aspect) = opts.crop_aspect.as_deref() {
        let ratio = match aspect {
            "16:9" => Some("16/9"),
            "9:16" => Some("9/16"),
            "1:1" => Some("1"),
            "4:3" => Some("4/3"),
            _ => None,
        };
        if let Some(r) = ratio {
            vf.push(format!(
                "crop=w='if(gt(iw/ih,{r}),ih*{r},iw)':h='if(gt(iw/ih,{r}),ih,iw/({r}))'"
            ));
        }
    }
    if let (Some(w), Some(h)) = (opts.width, opts.height) {
        if w > 0 && h > 0 {
            vf.push(format!("scale={w}:{h}"));
        }
    }
    let mut af = Vec::new();
    if let Some(spd) = opts.speed {
        let clamped = spd.clamp(0.25, 4.0);
        if (clamped - 1.0).abs() > 0.01 {
            vf.push(format!("setpts={}*PTS", 1.0 / clamped));
            af.push(build_atempo_chain(clamped));
        }
    }

    if !vf.is_empty() {
        args.push("-vf".to_string());
        args.push(vf.join(","));
    }
    if opts.remove_audio {
        args.push("-an".to_string());
    } else if !af.is_empty() {
        args.push("-af".to_string());
        args.push(af.join(","));
    }

    args.push("-c:v".to_string());
    args.push("libx264".to_string());
    args.push("-pix_fmt".to_string());
    args.push("yuv420p".to_string());
    if !opts.remove_audio {
        args.push("-c:a".to_string());
        args.push("aac".to_string());
    }
    args.push(strip_verbatim_prefix(&tmp));

    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), dur, cancel, on_progress)?;
    let out_bytes = atomic_commit(&tmp, output_path)?;
    let out_str = strip_verbatim_prefix(output_path);
    Ok(build_report(
        &strip_verbatim_prefix(&input),
        &out_str,
        in_bytes,
        out_bytes,
        probe_media(config, &out_str).ok().and_then(|p| p.duration_secs),
        None,
    ))
}

pub fn merge_videos<F>(
    config: &MediaEngineConfig,
    inputs: &[String],
    output_path: &Path,
    reencode: bool,
    cancel: &Arc<AtomicBool>,
    on_progress: F,
) -> Result<MediaOutputReport, String>
where
    F: FnMut(f32),
{
    if inputs.len() < 2 {
        return Err("Select at least two videos to merge.".to_string());
    }
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let mut in_bytes = 0u64;
    let mut canonical = Vec::with_capacity(inputs.len());
    for raw in inputs {
        let p = validate_existing_file(raw).map_err(|e| e.to_string())?;
        in_bytes += fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
        canonical.push(p);
    }

    let ext = output_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "mp4".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);
    let list_path = output_path.with_extension("concat.filekit-tmp.txt");

    let list_body = canonical
        .iter()
        .map(|p| {
            let clean = strip_verbatim_prefix(p).replace('\\', "/").replace('\'', "'\\''");
            format!("file '{clean}'")
        })
        .collect::<Vec<_>>()
        .join("\n");
    fs::write(&list_path, list_body).map_err(|e| e.to_string())?;

    let mut args = vec![
        "-y".to_string(),
        "-f".to_string(),
        "concat".to_string(),
        "-safe".to_string(),
        "0".to_string(),
        "-i".to_string(),
        strip_verbatim_prefix(&list_path),
    ];
    if reencode {
        args.extend([
            "-c:v".into(),
            "libx264".into(),
            "-pix_fmt".into(),
            "yuv420p".into(),
            "-c:a".into(),
            "aac".into(),
        ]);
    } else {
        args.extend(["-c".into(), "copy".into()]);
    }
    args.push(strip_verbatim_prefix(&tmp));

    let res = run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), None, cancel, on_progress);
    let _ = fs::remove_file(&list_path);
    res?;

    let out_bytes = atomic_commit(&tmp, output_path)?;
    let out_str = strip_verbatim_prefix(output_path);
    Ok(build_report(
        &inputs[0],
        &out_str,
        in_bytes,
        out_bytes,
        probe_media(config, &out_str).ok().and_then(|p| p.duration_secs),
        None,
    ))
}

pub fn split_video(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_dir: &str,
    segment_secs: f64,
    overwrite_policy: OverwritePolicy,
    cancel: &Arc<AtomicBool>,
) -> Result<Vec<String>, String> {
    let input = validate_existing_file(raw_input).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let probe = probe_media(config, raw_input)?;
    let total_dur = probe
        .duration_secs
        .ok_or_else(|| "Could not determine video duration for splitting.".to_string())?;
    let step = segment_secs.max(0.5);
    let stem = input
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "clip".to_string());
    let ext = input
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "mp4".to_string());

    let mut outputs = Vec::new();
    let mut start = 0.0;
    let mut idx = 1usize;
    while start < total_dur - 0.05 {
        let out_name = format!("{stem}_part{idx:02}.{ext}");
        let target = resolve_safe_output_path(output_dir, &out_name, overwrite_policy)
            .map_err(|e| e.to_string())?;
        let tmp = temp_path_with_ext(&target, &ext);
        let args = vec![
            "-y".into(),
            "-ss".into(),
            format!("{start:.3}"),
            "-i".into(),
            strip_verbatim_prefix(&input),
            "-t".into(),
            format!("{step:.3}"),
            "-c:v".into(),
            "libx264".into(),
            "-pix_fmt".into(),
            "yuv420p".into(),
            "-c:a".into(),
            "aac".into(),
            strip_verbatim_prefix(&tmp),
        ];
        run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), Some(step), cancel, |_| {})?;
        let _ = atomic_commit(&tmp, &target)?;
        outputs.push(strip_verbatim_prefix(&target));
        start += step;
        idx += 1;
    }
    Ok(outputs)
}

pub fn extract_frame(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_path: &Path,
    timestamp_secs: f64,
    cancel: &Arc<AtomicBool>,
) -> Result<String, String> {
    let input = validate_existing_file(raw_input).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let ext = output_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "png".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);
    let args = vec![
        "-y".into(),
        "-ss".into(),
        format!("{:.3}", timestamp_secs.max(0.0)),
        "-i".into(),
        strip_verbatim_prefix(&input),
        "-frames:v".into(),
        "1".into(),
        strip_verbatim_prefix(&tmp),
    ];
    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), None, cancel, |_| {})?;
    let _ = atomic_commit(&tmp, output_path)?;
    Ok(strip_verbatim_prefix(output_path))
}

pub fn create_gif(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_path: &Path,
    start_secs: f64,
    duration_secs: f64,
    width: u32,
    fps: u32,
    cancel: &Arc<AtomicBool>,
) -> Result<MediaOutputReport, String> {
    let input = validate_existing_file(raw_input).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let in_bytes = fs::metadata(&input).map(|m| m.len()).unwrap_or(0);
    let tmp = temp_path_with_ext(output_path, "gif");
    let w = width.clamp(120, 1280);
    let f = fps.clamp(1, 30);
    let filter = format!("fps={f},scale={w}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse");
    let args = vec![
        "-y".into(),
        "-ss".into(),
        format!("{:.3}", start_secs.max(0.0)),
        "-t".into(),
        format!("{:.3}", duration_secs.clamp(0.2, 60.0)),
        "-i".into(),
        strip_verbatim_prefix(&input),
        "-vf".into(),
        filter,
        strip_verbatim_prefix(&tmp),
    ];
    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), Some(duration_secs), cancel, |_| {})?;
    let out_bytes = atomic_commit(&tmp, output_path)?;
    Ok(build_report(
        &strip_verbatim_prefix(&input),
        &strip_verbatim_prefix(output_path),
        in_bytes,
        out_bytes,
        Some(duration_secs),
        None,
    ))
}

pub fn extract_subtitle(
    config: &MediaEngineConfig,
    raw_input: &str,
    stream_index: usize,
    output_path: &Path,
    cancel: &Arc<AtomicBool>,
) -> Result<String, String> {
    let input = validate_existing_file(raw_input).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let ext = output_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "srt".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);
    let args = vec![
        "-y".into(),
        "-i".into(),
        strip_verbatim_prefix(&input),
        "-map".into(),
        format!("0:{stream_index}"),
        strip_verbatim_prefix(&tmp),
    ];
    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), None, cancel, |_| {})?;
    let _ = atomic_commit(&tmp, output_path)?;
    Ok(strip_verbatim_prefix(output_path))
}

pub fn add_or_strip_subtitles(
    config: &MediaEngineConfig,
    raw_input: &str,
    subtitle_file: Option<&str>,
    output_path: &Path,
    cancel: &Arc<AtomicBool>,
) -> Result<String, String> {
    let input = validate_existing_file(raw_input).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let ext = output_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "mkv".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);

    let mut args = vec!["-y".into(), "-i".into(), strip_verbatim_prefix(&input)];
    if let Some(sub) = subtitle_file {
        let sub_path = validate_existing_file(sub).map_err(|e| e.to_string())?;
        args.extend([
            "-i".into(),
            strip_verbatim_prefix(&sub_path),
            "-map".into(),
            "0".into(),
            "-map".into(),
            "1".into(),
            "-c".into(),
            "copy".into(),
        ]);
        if ext == "mp4" {
            args.extend(["-c:s".into(), "mov_text".into()]);
        }
    } else {
        args.extend(["-map".into(), "0".into(), "-sn".into(), "-c".into(), "copy".into()]);
    }
    args.push(strip_verbatim_prefix(&tmp));

    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), None, cancel, |_| {})?;
    let _ = atomic_commit(&tmp, output_path)?;
    Ok(strip_verbatim_prefix(output_path))
}

pub fn replace_audio_track(
    config: &MediaEngineConfig,
    raw_video: &str,
    raw_audio: &str,
    output_path: &Path,
    cancel: &Arc<AtomicBool>,
) -> Result<String, String> {
    let video = validate_existing_file(raw_video).map_err(|e| e.to_string())?;
    let audio = validate_existing_file(raw_audio).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let ext = output_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "mp4".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);
    let args = vec![
        "-y".into(),
        "-i".into(),
        strip_verbatim_prefix(&video),
        "-i".into(),
        strip_verbatim_prefix(&audio),
        "-map".into(),
        "0:v:0".into(),
        "-map".into(),
        "1:a:0".into(),
        "-c:v".into(),
        "copy".into(),
        "-c:a".into(),
        "aac".into(),
        "-shortest".into(),
        strip_verbatim_prefix(&tmp),
    ];
    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), None, cancel, |_| {})?;
    let _ = atomic_commit(&tmp, output_path)?;
    Ok(strip_verbatim_prefix(output_path))
}

/// Builds a valid chained FFmpeg `atempo` filter (each stage must be in `[0.5, 2.0]`).
pub fn build_atempo_chain(speed: f64) -> String {
    let mut s = speed.clamp(0.25, 4.0);
    let mut parts = Vec::new();
    while s > 2.0 {
        parts.push("atempo=2.0".to_string());
        s /= 2.0;
    }
    while s < 0.5 {
        parts.push("atempo=0.5".to_string());
        s /= 0.5;
    }
    parts.push(format!("atempo={s:.4}"));
    parts.join(",")
}
