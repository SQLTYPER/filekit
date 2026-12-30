use super::engine::{atomic_commit, resolve_ffmpeg, run_ffmpeg_with_progress, temp_path_with_ext};
use super::probe::probe_media;
use super::video::build_atempo_chain;
use super::{
    build_report, AudioConvertOptions, AudioEditOptions, AudioMetadataUpdate, MediaEngineConfig,
    MediaOutputReport,
};
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file, OverwritePolicy,
};
use std::fs;
use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

pub fn convert_audio<F>(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_path: &Path,
    opts: &AudioConvertOptions,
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
    let ext = opts.format.trim().trim_start_matches('.').to_lowercase();
    let tmp = temp_path_with_ext(output_path, &ext);

    let codec = opts
        .codec
        .as_deref()
        .filter(|s| !s.is_empty())
        .unwrap_or(match ext.as_str() {
            "mp3" => "libmp3lame",
            "wav" => "pcm_s16le",
            "flac" => "flac",
            "aiff" => "pcm_s16be",
            "ogg" => "libvorbis",
            "opus" => "libopus",
            "wma" => "wmav2",
            _ => "aac",
        });

    let mut args = vec![
        "-y".into(),
        "-i".into(),
        strip_verbatim_prefix(&input),
        "-vn".into(),
        "-c:a".into(),
        codec.to_string(),
    ];

    if let Some(sr) = opts.sample_rate {
        if sr >= 8000 && sr <= 192_000 {
            args.extend(["-ar".into(), sr.to_string()]);
        }
    }
    if let Some(ch) = opts.channels {
        if ch == 1 || ch == 2 {
            args.extend(["-ac".into(), ch.to_string()]);
        }
    }
    let is_lossless = matches!(codec, "flac" | "pcm_s16le" | "pcm_s16be");
    if !is_lossless {
        if let Some(kbps) = opts.bitrate_kbps {
            if kbps > 0 {
                args.extend(["-b:a".into(), format!("{kbps}k")]);
            }
        }
    }
    if opts.preserve_metadata {
        args.extend(["-map_metadata".into(), "0".into()]);
    } else {
        args.extend(["-map_metadata".into(), "-1".into()]);
    }
    args.push(strip_verbatim_prefix(&tmp));

    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), dur, cancel, on_progress)?;
    let out_bytes = atomic_commit(&tmp, output_path)?;
    let out_str = strip_verbatim_prefix(output_path);
    let note = if is_lossless {
        Some("Lossless encoding used (bit-exact PCM/FLAC).".to_string())
    } else {
        Some("Lossy codec encoding used.".to_string())
    };
    Ok(build_report(
        &strip_verbatim_prefix(&input),
        &out_str,
        in_bytes,
        out_bytes,
        probe_media(config, &out_str).ok().and_then(|p| p.duration_secs),
        note,
    ))
}

pub fn edit_audio<F>(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_path: &Path,
    opts: &AudioEditOptions,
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
        .unwrap_or_else(|| "mp3".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);

    let mut args = vec!["-y".into()];
    if let Some(st) = opts.start_secs {
        if st > 0.0 {
            args.extend(["-ss".into(), format!("{st:.3}")]);
        }
    }
    args.extend(["-i".into(), strip_verbatim_prefix(&input), "-vn".into()]);
    if let (Some(st), Some(en)) = (opts.start_secs, opts.end_secs) {
        if en > st {
            args.extend(["-t".into(), format!("{:.3}", en - st)]);
        }
    } else if let Some(en) = opts.end_secs {
        if en > 0.0 {
            args.extend(["-to".into(), format!("{en:.3}")]);
        }
    }

    let mut af = Vec::new();
    if opts.remove_silence {
        af.push("silenceremove=stop_periods=-1:stop_duration=0.4:stop_threshold=-45dB".to_string());
    }
    if opts.reverse {
        af.push("areverse".to_string());
    }
    if let Some(db) = opts.volume_db {
        if db.abs() > 0.05 {
            af.push(format!("volume={db:.2}dB"));
        }
    }
    if opts.normalize_loudness {
        af.push("loudnorm".to_string());
    }
    if let Some(fi) = opts.fade_in_secs {
        if fi > 0.0 {
            af.push(format!("afade=t=in:st=0:d={fi:.2}"));
        }
    }
    if let Some(fo) = opts.fade_out_secs {
        if fo > 0.0 {
            if let Some(d) = dur {
                let effective = match (opts.start_secs, opts.end_secs) {
                    (Some(s), Some(e)) if e > s => e - s,
                    _ => d,
                };
                let start_fade = (effective - fo).max(0.0);
                af.push(format!("afade=t=out:st={start_fade:.2}:d={fo:.2}"));
            }
        }
    }
    if let Some(spd) = opts.speed {
        if (spd - 1.0).abs() > 0.01 {
            af.push(build_atempo_chain(spd));
        }
    }
    if !af.is_empty() {
        args.extend(["-af".into(), af.join(",")]);
    }
    if let Some(ch) = opts.channels {
        if ch == 1 || ch == 2 {
            args.extend(["-ac".into(), ch.to_string()]);
        }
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

/// Merges multiple audio files even when sample rates or channel layouts differ via `concat` filter.
pub fn merge_audio<F>(
    config: &MediaEngineConfig,
    inputs: &[String],
    output_path: &Path,
    cancel: &Arc<AtomicBool>,
    on_progress: F,
) -> Result<MediaOutputReport, String>
where
    F: FnMut(f32),
{
    if inputs.len() < 2 {
        return Err("Select at least two audio files to merge.".to_string());
    }
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let mut in_bytes = 0u64;
    let mut args = vec!["-y".to_string()];
    let mut filter_inputs = String::new();
    for (i, raw) in inputs.iter().enumerate() {
        let p = validate_existing_file(raw).map_err(|e| e.to_string())?;
        in_bytes += fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
        args.extend(["-i".into(), strip_verbatim_prefix(&p)]);
        filter_inputs.push_str(&format!("[{i}:a]"));
    }
    let filter = format!("{filter_inputs}concat=n={}:v=0:a=1[out]", inputs.len());
    let ext = output_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "mp3".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);
    args.extend([
        "-filter_complex".into(),
        filter,
        "-map".into(),
        "[out]".into(),
        strip_verbatim_prefix(&tmp),
    ]);
    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), None, cancel, on_progress)?;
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

pub fn split_audio(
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
    let dur = probe_media(config, raw_input)?
        .duration_secs
        .ok_or_else(|| "Could not determine audio duration.".to_string())?;
    let step = segment_secs.max(0.5);
    let stem = input
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "audio".to_string());
    let ext = input
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "mp3".to_string());

    let mut outputs = Vec::new();
    let mut start = 0.0;
    let mut idx = 1usize;
    while start < dur - 0.05 {
        let name = format!("{stem}_part{idx:02}.{ext}");
        let target = resolve_safe_output_path(output_dir, &name, overwrite_policy)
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

pub fn update_audio_metadata(
    config: &MediaEngineConfig,
    raw_input: &str,
    output_path: &Path,
    meta: &AudioMetadataUpdate,
    cancel: &Arc<AtomicBool>,
) -> Result<String, String> {
    let input = validate_existing_file(raw_input).map_err(|e| e.to_string())?;
    let ffmpeg = resolve_ffmpeg(config)
        .ok_or_else(|| "FFmpeg is not configured or detected.".to_string())?;
    let ext = output_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_else(|| "mp3".to_string());
    let tmp = temp_path_with_ext(output_path, &ext);

    let mut args = vec![
        "-y".into(),
        "-i".into(),
        strip_verbatim_prefix(&input),
        "-c".into(),
        "copy".into(),
    ];
    if meta.strip_all_existing {
        args.extend(["-map_metadata".into(), "-1".into()]);
    }
    if let Some(t) = meta.title.as_deref().filter(|s| !s.trim().is_empty()) {
        args.extend(["-metadata".into(), format!("title={}", t.trim())]);
    }
    if let Some(a) = meta.artist.as_deref().filter(|s| !s.trim().is_empty()) {
        args.extend(["-metadata".into(), format!("artist={}", a.trim())]);
    }
    if let Some(al) = meta.album.as_deref().filter(|s| !s.trim().is_empty()) {
        args.extend(["-metadata".into(), format!("album={}", al.trim())]);
    }
    if let Some(y) = meta.year.as_deref().filter(|s| !s.trim().is_empty()) {
        args.extend(["-metadata".into(), format!("date={}", y.trim())]);
    }
    args.push(strip_verbatim_prefix(&tmp));

    run_ffmpeg_with_progress(&ffmpeg, &args, Some(&tmp), None, cancel, |_| {})?;
    let _ = atomic_commit(&tmp, output_path)?;
    Ok(strip_verbatim_prefix(output_path))
}
