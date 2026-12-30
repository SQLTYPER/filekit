pub mod audio;
pub mod engine;
pub mod probe;
pub mod video;
#[cfg(test)]
mod tests;

use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Default)]
pub struct MediaEngineConfig {
    pub custom_ffmpeg_path: Arc<Mutex<Option<String>>>,
    pub custom_ffprobe_path: Arc<Mutex<Option<String>>>,
}

impl MediaEngineConfig {
    pub fn set_paths(&self, ffmpeg: Option<String>, ffprobe: Option<String>) {
        if let Ok(mut g) = self.custom_ffmpeg_path.lock() {
            *g = ffmpeg.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        }
        if let Ok(mut g) = self.custom_ffprobe_path.lock() {
            *g = ffprobe.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        }
    }

    pub fn get_paths(&self) -> (Option<String>, Option<String>) {
        let ff = self.custom_ffmpeg_path.lock().ok().and_then(|g| g.clone());
        let fp = self.custom_ffprobe_path.lock().ok().and_then(|g| g.clone());
        (ff, fp)
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaEngineStatus {
    pub ffmpeg_found: bool,
    pub ffmpeg_path: Option<String>,
    pub ffmpeg_version: Option<String>,
    pub ffmpeg_license_note: Option<String>,
    pub ffprobe_found: bool,
    pub ffprobe_path: Option<String>,
    pub ffprobe_version: Option<String>,
    pub available_video_encoders: Vec<String>,
    pub available_audio_encoders: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaStreamInfo {
    pub index: usize,
    pub codec_type: String,
    pub codec_name: String,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub display_aspect_ratio: Option<String>,
    pub frame_rate: Option<f64>,
    pub bit_rate: Option<u64>,
    pub sample_rate: Option<u32>,
    pub channels: Option<u32>,
    pub channel_layout: Option<String>,
    pub language: Option<String>,
    pub title: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaProbeInfo {
    pub path: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub container_format: String,
    pub duration_secs: Option<f64>,
    pub bit_rate: Option<u64>,
    pub stream_count: usize,
    pub video_streams: Vec<MediaStreamInfo>,
    pub audio_streams: Vec<MediaStreamInfo>,
    pub subtitle_streams: Vec<MediaStreamInfo>,
    pub attachment_count: usize,
    pub tags: Vec<(String, String)>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaOutputReport {
    pub input_path: String,
    pub output_path: String,
    pub input_bytes: u64,
    pub output_bytes: u64,
    pub size_change_percent: f64,
    pub duration_secs: Option<f64>,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoConvertOptions {
    pub format: String,
    pub video_codec: Option<String>,
    pub audio_codec: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub fps: Option<f64>,
    pub crf: Option<u32>,
    pub video_bitrate_kbps: Option<u32>,
    pub audio_bitrate_kbps: Option<u32>,
    pub preserve_metadata: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoEditOptions {
    pub start_secs: Option<f64>,
    pub end_secs: Option<f64>,
    pub rotate_degrees: Option<u32>, // 90 | 180 | 270
    pub flip_h: bool,
    pub flip_v: bool,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub crop_aspect: Option<String>, // "16:9" | "9:16" | "1:1" | "4:3"
    pub speed: Option<f64>,          // 0.25..4.0
    pub remove_audio: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioConvertOptions {
    pub format: String,
    pub codec: Option<String>,
    pub sample_rate: Option<u32>,
    pub channels: Option<u32>, // 1 | 2
    pub bitrate_kbps: Option<u32>,
    pub preserve_metadata: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioEditOptions {
    pub start_secs: Option<f64>,
    pub end_secs: Option<f64>,
    pub normalize_loudness: bool,
    pub volume_db: Option<f64>,
    pub fade_in_secs: Option<f64>,
    pub fade_out_secs: Option<f64>,
    pub speed: Option<f64>,
    pub reverse: bool,
    pub remove_silence: bool,
    pub channels: Option<u32>, // 1 = mono, 2 = stereo
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioMetadataUpdate {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub year: Option<String>,
    pub strip_all_existing: bool,
}

pub fn build_report(
    input_path: &str,
    output_path: &str,
    input_bytes: u64,
    output_bytes: u64,
    duration_secs: Option<f64>,
    note: Option<String>,
) -> MediaOutputReport {
    let pct = if input_bytes > 0 {
        ((output_bytes as f64 - input_bytes as f64) / input_bytes as f64) * 100.0
    } else {
        0.0
    };
    MediaOutputReport {
        input_path: input_path.to_string(),
        output_path: output_path.to_string(),
        input_bytes,
        output_bytes,
        size_change_percent: (pct * 10.0).round() / 10.0,
        duration_secs,
        note,
    }
}
