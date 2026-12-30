use super::audio::{convert_audio, edit_audio, merge_audio, split_audio, update_audio_metadata};
use super::engine::{check_engine_status, new_hidden_command, resolve_ffmpeg, validate_binary_path};
use super::probe::probe_media;
use super::video::{
    compress_video, convert_video, create_gif, edit_video, extract_frame, merge_videos,
    split_video,
};
use super::{
    AudioConvertOptions, AudioEditOptions, AudioMetadataUpdate, MediaEngineConfig,
    VideoConvertOptions, VideoEditOptions,
};
use crate::security::path_validation::OverwritePolicy;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

fn make_temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "filekit_media_test_{}_{}_{}",
        label,
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn generate_sample_mp4(ffmpeg: &Path, path: &Path, duration_secs: f32) {
    let status = new_hidden_command(ffmpeg)
        .args([
            "-y",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            &format!("testsrc=duration={duration_secs}:size=160x120:rate=10"),
            "-f",
            "lavfi",
            "-i",
            &format!("sine=frequency=440:duration={duration_secs}"),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-shortest",
        ])
        .arg(path)
        .status()
        .unwrap();
    assert!(status.success(), "Failed generating synthetic sample MP4");
}

fn generate_sample_wav(ffmpeg: &Path, path: &Path, sample_rate: u32, duration_secs: f32) {
    let status = new_hidden_command(ffmpeg)
        .args([
            "-y",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            &format!("sine=frequency=523:sample_rate={sample_rate}:duration={duration_secs}"),
            "-c:a",
            "pcm_s16le",
        ])
        .arg(path)
        .status()
        .unwrap();
    assert!(status.success(), "Failed generating synthetic sample WAV");
}

#[test]
fn engine_status_and_invalid_binary_rejection() {
    let cfg = MediaEngineConfig::default();
    let status = check_engine_status(&cfg);
    assert!(status.ffmpeg_found, "Expected FFmpeg on this machine");
    assert!(status.ffprobe_found, "Expected FFprobe on this machine");
    assert!(status.ffmpeg_version.is_some());
    assert!(status.available_video_encoders.iter().any(|e| e == "libx264"));
    assert!(validate_binary_path("C:\\definitely_missing\\ffmpeg.exe", "ffmpeg").is_err());
}

#[test]
fn video_convert_compress_edit_merge_split_frame_gif() {
    let cfg = MediaEngineConfig::default();
    let Some(ffmpeg) = resolve_ffmpeg(&cfg) else {
        return;
    };
    let dir = make_temp_dir("video");
    let src = dir.join("sample.mp4");
    generate_sample_mp4(&ffmpeg, &src, 2.0);
    let orig_bytes = fs::read(&src).unwrap();
    let cancel = Arc::new(AtomicBool::new(false));

    // Probe
    let info = probe_media(&cfg, src.to_str().unwrap()).unwrap();
    assert_eq!(info.video_streams.len(), 1);
    assert_eq!(info.audio_streams.len(), 1);
    assert_eq!(info.video_streams[0].width, Some(160));
    assert!(info.duration_secs.unwrap_or(0.0) > 1.5);

    // Invalid file probe rejection
    let bad = dir.join("bad.mp4");
    fs::write(&bad, b"not media").unwrap();
    assert!(probe_media(&cfg, bad.to_str().unwrap()).is_err());

    // Convert MP4 -> MKV
    let mkv = dir.join("out.mkv");
    let rep_mkv = convert_video(
        &cfg,
        src.to_str().unwrap(),
        &mkv,
        &VideoConvertOptions {
            format: "mkv".into(),
            video_codec: Some("libx264".into()),
            audio_codec: Some("aac".into()),
            width: None,
            height: None,
            fps: None,
            crf: Some(26),
            video_bitrate_kbps: None,
            audio_bitrate_kbps: Some(96),
            preserve_metadata: true,
        },
        &cancel,
        |_| {},
    )
    .unwrap();
    assert!(rep_mkv.output_bytes > 0);
    assert!(probe_media(&cfg, mkv.to_str().unwrap()).is_ok());

    // Compress
    let cmp = dir.join("compressed.mp4");
    let rep_cmp = compress_video(&cfg, src.to_str().unwrap(), &cmp, "small", Some(96), &cancel, |_| {}).unwrap();
    assert!(rep_cmp.output_bytes > 0);

    // Edit: trim + rotate 90 + remove audio
    let edited = dir.join("edited.mp4");
    edit_video(
        &cfg,
        src.to_str().unwrap(),
        &edited,
        &VideoEditOptions {
            start_secs: Some(0.2),
            end_secs: Some(1.2),
            rotate_degrees: Some(90),
            flip_h: false,
            flip_v: false,
            width: None,
            height: None,
            crop_aspect: None,
            speed: Some(1.0),
            remove_audio: true,
        },
        &cancel,
        |_| {},
    )
    .unwrap();
    let e_info = probe_media(&cfg, edited.to_str().unwrap()).unwrap();
    assert_eq!(e_info.audio_streams.len(), 0);
    assert_eq!(e_info.video_streams[0].width, Some(120)); // rotated from 160x120

    // Merge 2 clips
    let merged = dir.join("merged.mp4");
    merge_videos(
        &cfg,
        &[src.to_str().unwrap().into(), src.to_str().unwrap().into()],
        &merged,
        false,
        &cancel,
        |_| {},
    )
    .unwrap();
    assert!(probe_media(&cfg, merged.to_str().unwrap()).unwrap().duration_secs.unwrap() > 3.5);

    // Split
    let parts = split_video(&cfg, src.to_str().unwrap(), dir.to_str().unwrap(), 1.0, OverwritePolicy::Rename, &cancel).unwrap();
    assert!(parts.len() >= 2);

    // Extract Frame
    let frame = dir.join("frame.png");
    extract_frame(&cfg, src.to_str().unwrap(), &frame, 0.5, &cancel).unwrap();
    assert!(fs::metadata(&frame).unwrap().len() > 0);

    // GIF Creator
    let gif = dir.join("clip.gif");
    create_gif(&cfg, src.to_str().unwrap(), &gif, 0.0, 1.0, 120, 8, &cancel).unwrap();
    assert!(fs::read(&gif).unwrap().starts_with(b"GIF8"));

    // Cancelled job refuses cleanly before starting
    let pre_cancel = Arc::new(AtomicBool::new(true));
    let cancelled_out = dir.join("never.mp4");
    assert!(compress_video(&cfg, src.to_str().unwrap(), &cancelled_out, "balanced", None, &pre_cancel, |_| {}).is_err());
    assert!(!cancelled_out.exists());

    // Original unchanged
    assert_eq!(fs::read(&src).unwrap(), orig_bytes);
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn audio_convert_edit_merge_split_and_metadata() {
    let cfg = MediaEngineConfig::default();
    let Some(ffmpeg) = resolve_ffmpeg(&cfg) else {
        return;
    };
    let dir = make_temp_dir("audio");
    let wav1 = dir.join("a1.wav");
    let wav2 = dir.join("a2.wav");
    generate_sample_wav(&ffmpeg, &wav1, 44100, 1.5);
    generate_sample_wav(&ffmpeg, &wav2, 22050, 1.0); // differing sample rate!
    let cancel = Arc::new(AtomicBool::new(false));

    // WAV -> MP3
    let mp3 = dir.join("track.mp3");
    convert_audio(
        &cfg,
        wav1.to_str().unwrap(),
        &mp3,
        &AudioConvertOptions {
            format: "mp3".into(),
            codec: Some("libmp3lame".into()),
            sample_rate: Some(44100),
            channels: Some(2),
            bitrate_kbps: Some(128),
            preserve_metadata: true,
        },
        &cancel,
        |_| {},
    )
    .unwrap();
    let mp3_info = probe_media(&cfg, mp3.to_str().unwrap()).unwrap();
    assert_eq!(mp3_info.audio_streams[0].codec_name, "mp3");

    // WAV -> FLAC (lossless)
    let flac = dir.join("track.flac");
    let rep_flac = convert_audio(
        &cfg,
        wav1.to_str().unwrap(),
        &flac,
        &AudioConvertOptions {
            format: "flac".into(),
            codec: None,
            sample_rate: None,
            channels: None,
            bitrate_kbps: None,
            preserve_metadata: true,
        },
        &cancel,
        |_| {},
    )
    .unwrap();
    assert!(rep_flac.note.unwrap_or_default().contains("Lossless"));

    // Edit: trim + normalize + mono
    let edited = dir.join("edited.mp3");
    edit_audio(
        &cfg,
        wav1.to_str().unwrap(),
        &edited,
        &AudioEditOptions {
            start_secs: Some(0.1),
            end_secs: Some(1.1),
            normalize_loudness: true,
            volume_db: None,
            fade_in_secs: Some(0.1),
            fade_out_secs: Some(0.1),
            speed: Some(1.0),
            reverse: false,
            remove_silence: false,
            channels: Some(1),
        },
        &cancel,
        |_| {},
    )
    .unwrap();
    assert_eq!(probe_media(&cfg, edited.to_str().unwrap()).unwrap().audio_streams[0].channels, Some(1));

    // Merge differing sample rates
    let merged = dir.join("merged.mp3");
    merge_audio(
        &cfg,
        &[wav1.to_str().unwrap().into(), wav2.to_str().unwrap().into()],
        &merged,
        &cancel,
        |_| {},
    )
    .unwrap();
    assert!(probe_media(&cfg, merged.to_str().unwrap()).unwrap().duration_secs.unwrap() > 2.0);

    // Split
    let parts = split_audio(&cfg, wav1.to_str().unwrap(), dir.to_str().unwrap(), 0.7, OverwritePolicy::Rename, &cancel).unwrap();
    assert!(parts.len() >= 2);

    // Metadata update & verify via FFprobe
    let tagged = dir.join("tagged.mp3");
    update_audio_metadata(
        &cfg,
        mp3.to_str().unwrap(),
        &tagged,
        &AudioMetadataUpdate {
            title: Some("FileKit Test Tone".into()),
            artist: Some("Local Synth".into()),
            album: Some("Diagnostics".into()),
            year: Some("2026".into()),
            strip_all_existing: true,
        },
        &cancel,
    )
    .unwrap();
    let tag_info = probe_media(&cfg, tagged.to_str().unwrap()).unwrap();
    assert!(tag_info.tags.iter().any(|(k, v)| k == "title" && v == "FileKit Test Tone"));
    assert!(tag_info.tags.iter().any(|(k, v)| k == "artist" && v == "Local Synth"));

    let _ = fs::remove_dir_all(&dir);
}
