use super::engine::{new_hidden_command, resolve_ffprobe};
use super::{MediaEngineConfig, MediaProbeInfo, MediaStreamInfo};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use serde_json::Value;
use std::fs;
use std::process::Stdio;

/// Inspects a media file via FFprobe JSON output. Never fabricates missing metadata.
pub fn probe_media(config: &MediaEngineConfig, raw_path: &str) -> Result<MediaProbeInfo, String> {
    let canonical = validate_existing_file(raw_path).map_err(|e| e.to_string())?;
    let ffprobe = resolve_ffprobe(config)
        .ok_or_else(|| "FFprobe is not configured or detected. Set its path in Settings.".to_string())?;

    let out = new_hidden_command(&ffprobe)
        .args([
            "-v",
            "error",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
        ])
        .arg(&canonical)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .map_err(|e| format!("Failed running FFprobe: {e}"))?;

    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(format!(
            "FFprobe could not inspect file (corrupt or unsupported): {}",
            err.trim()
        ));
    }

    let json: Value = serde_json::from_slice(&out.stdout)
        .map_err(|e| format!("Failed parsing FFprobe JSON: {e}"))?;

    let format = json.get("format");
    let container_format = format
        .and_then(|f| f.get("format_name"))
        .and_then(Value::as_str)
        .unwrap_or("unknown")
        .to_string();
    let duration_secs = format
        .and_then(|f| f.get("duration"))
        .and_then(Value::as_str)
        .and_then(|s| s.parse::<f64>().ok());
    let bit_rate = format
        .and_then(|f| f.get("bit_rate"))
        .and_then(Value::as_str)
        .and_then(|s| s.parse::<u64>().ok());

    let mut tags = Vec::new();
    if let Some(obj) = format.and_then(|f| f.get("tags")).and_then(Value::as_object) {
        for (k, v) in obj {
            if let Some(s) = v.as_str() {
                tags.push((k.clone(), s.to_string()));
            }
        }
        tags.sort_by(|a, b| a.0.cmp(&b.0));
    }

    let mut video_streams = Vec::new();
    let mut audio_streams = Vec::new();
    let mut subtitle_streams = Vec::new();
    let mut attachment_count = 0usize;
    let mut stream_count = 0usize;

    if let Some(streams) = json.get("streams").and_then(Value::as_array) {
        stream_count = streams.len();
        for s in streams {
            let codec_type = s
                .get("codec_type")
                .and_then(Value::as_str)
                .unwrap_or("unknown")
                .to_string();
            let stags = s.get("tags").and_then(Value::as_object);
            let info = MediaStreamInfo {
                index: s.get("index").and_then(Value::as_u64).unwrap_or(0) as usize,
                codec_type: codec_type.clone(),
                codec_name: s
                    .get("codec_name")
                    .and_then(Value::as_str)
                    .unwrap_or("unknown")
                    .to_string(),
                width: s.get("width").and_then(Value::as_u64).map(|v| v as u32),
                height: s.get("height").and_then(Value::as_u64).map(|v| v as u32),
                display_aspect_ratio: s
                    .get("display_aspect_ratio")
                    .and_then(Value::as_str)
                    .map(|v| v.to_string()),
                frame_rate: s
                    .get("avg_frame_rate")
                    .and_then(Value::as_str)
                    .and_then(parse_fraction),
                bit_rate: s
                    .get("bit_rate")
                    .and_then(Value::as_str)
                    .and_then(|b| b.parse::<u64>().ok()),
                sample_rate: s
                    .get("sample_rate")
                    .and_then(Value::as_str)
                    .and_then(|b| b.parse::<u32>().ok()),
                channels: s.get("channels").and_then(Value::as_u64).map(|v| v as u32),
                channel_layout: s
                    .get("channel_layout")
                    .and_then(Value::as_str)
                    .map(|v| v.to_string()),
                language: stags
                    .and_then(|t| t.get("language"))
                    .and_then(Value::as_str)
                    .map(|v| v.to_string()),
                title: stags
                    .and_then(|t| t.get("title"))
                    .and_then(Value::as_str)
                    .map(|v| v.to_string()),
            };
            match codec_type.as_str() {
                "video" => video_streams.push(info),
                "audio" => audio_streams.push(info),
                "subtitle" => subtitle_streams.push(info),
                "attachment" => attachment_count += 1,
                _ => {}
            }
        }
    }

    let file_size_bytes = fs::metadata(&canonical).map(|m| m.len()).unwrap_or(0);
    let file_name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();

    Ok(MediaProbeInfo {
        path: strip_verbatim_prefix(&canonical),
        file_name,
        file_size_bytes,
        container_format,
        duration_secs,
        bit_rate,
        stream_count,
        video_streams,
        audio_streams,
        subtitle_streams,
        attachment_count,
        tags,
    })
}

fn parse_fraction(raw: &str) -> Option<f64> {
    if let Some((num, den)) = raw.split_once('/') {
        let n: f64 = num.parse().ok()?;
        let d: f64 = den.parse().ok()?;
        if d > 0.0 && n > 0.0 {
            return Some((n / d * 100.0).round() / 100.0);
        }
        None
    } else {
        raw.parse::<f64>().ok().filter(|v| *v > 0.0)
    }
}
