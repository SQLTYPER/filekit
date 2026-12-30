use super::{MediaEngineConfig, MediaEngineStatus};
use crate::security::path_validation::strip_verbatim_prefix;
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Creates a non-shell Command hidden on Windows.
pub fn new_hidden_command(exe: &Path) -> Command {
    let mut cmd = Command::new(exe);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

/// Resolves FFmpeg executable from custom config first, then PATH.
pub fn resolve_ffmpeg(config: &MediaEngineConfig) -> Option<PathBuf> {
    let (custom, _) = config.get_paths();
    if let Some(p) = custom {
        let candidate = PathBuf::from(&p);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    find_on_path("ffmpeg")
}

/// Resolves FFprobe executable from custom config first, then sibling of FFmpeg, then PATH.
pub fn resolve_ffprobe(config: &MediaEngineConfig) -> Option<PathBuf> {
    let (custom_ff, custom_fp) = config.get_paths();
    if let Some(p) = custom_fp {
        let candidate = PathBuf::from(&p);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    if let Some(ff) = custom_ff {
        if let Some(parent) = Path::new(&ff).parent() {
            let sibling = parent.join(if cfg!(windows) { "ffprobe.exe" } else { "ffprobe" });
            if sibling.is_file() {
                return Some(sibling);
            }
        }
    }
    find_on_path("ffprobe")
}

fn find_on_path(binary: &str) -> Option<PathBuf> {
    let path_var = std::env::var_os("PATH")?;
    let names: Vec<String> = if cfg!(windows) {
        vec![format!("{binary}.exe"), binary.to_string()]
    } else {
        vec![binary.to_string()]
    };
    for dir in std::env::split_paths(&path_var) {
        for name in &names {
            let p = dir.join(name);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

/// Validates a user-configured executable path actually runs `-version`.
pub fn validate_binary_path(raw: &str, expected_token: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Executable path is empty.".to_string());
    }
    let path = PathBuf::from(trimmed);
    if !path.is_file() {
        return Err(format!("Executable file not found: {trimmed}"));
    }
    let out = new_hidden_command(&path)
        .arg("-version")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .map_err(|e| format!("Failed executing binary: {e}"))?;
    if !out.status.success() {
        return Err("Binary exited non-zero on -version check.".to_string());
    }
    let stdout = String::from_utf8_lossy(&out.stdout);
    let first = stdout.lines().next().unwrap_or_default();
    if !first.to_lowercase().contains(expected_token) {
        return Err(format!("Binary does not report itself as {expected_token}."));
    }
    Ok(first.to_string())
}

pub fn check_engine_status(config: &MediaEngineConfig) -> MediaEngineStatus {
    let ffmpeg = resolve_ffmpeg(config);
    let ffprobe = resolve_ffprobe(config);

    let (ffmpeg_version, ffmpeg_license_note, video_encs, audio_encs) = match &ffmpeg {
        Some(exe) => {
            let ver_out = new_hidden_command(exe)
                .arg("-version")
                .stdout(Stdio::piped())
                .stderr(Stdio::null())
                .output()
                .ok();
            let full = ver_out
                .map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
                .unwrap_or_default();
            let first = full.lines().next().map(|s| s.to_string());
            let license = if full.contains("--enable-gpl") && full.contains("--enable-version3") {
                Some("GPLv3 build detected (user-installed; not bundled by FileKit).".to_string())
            } else if full.contains("--enable-gpl") {
                Some("GPL build detected (user-installed; not bundled by FileKit).".to_string())
            } else if first.is_some() {
                Some("LGPL/custom build detected (user-installed; not bundled by FileKit).".to_string())
            } else {
                None
            };
            let (v, a) = list_key_encoders(exe);
            (first, license, v, a)
        }
        None => (None, None, Vec::new(), Vec::new()),
    };

    let ffprobe_version = ffprobe.as_ref().and_then(|exe| {
        new_hidden_command(exe)
            .arg("-version")
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .output()
            .ok()
            .and_then(|o| {
                String::from_utf8_lossy(&o.stdout)
                    .lines()
                    .next()
                    .map(|s| s.to_string())
            })
    });

    MediaEngineStatus {
        ffmpeg_found: ffmpeg.is_some(),
        ffmpeg_path: ffmpeg.map(|p| strip_verbatim_prefix(&p)),
        ffmpeg_version,
        ffmpeg_license_note,
        ffprobe_found: ffprobe.is_some(),
        ffprobe_path: ffprobe.map(|p| strip_verbatim_prefix(&p)),
        ffprobe_version,
        available_video_encoders: video_encs,
        available_audio_encoders: audio_encs,
    }
}

fn list_key_encoders(exe: &Path) -> (Vec<String>, Vec<String>) {
    let Ok(out) = new_hidden_command(exe)
        .args(["-hide_banner", "-encoders"])
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .output()
    else {
        return (Vec::new(), Vec::new());
    };
    let text = String::from_utf8_lossy(&out.stdout);
    let want_video = [
        "libx264", "libx265", "libvpx-vp9", "libvpx", "libsvtav1", "libaom-av1", "mpeg4",
        "mpeg2video", "h263", "gif",
    ];
    let want_audio = [
        "libmp3lame", "aac", "libopus", "libvorbis", "flac", "pcm_s16le", "pcm_s16be", "wmav2",
    ];
    let mut found_v = Vec::new();
    let mut found_a = Vec::new();
    for line in text.lines() {
        let mut parts = line.split_whitespace();
        let Some(_flags) = parts.next() else { continue };
        let Some(name) = parts.next() else { continue };
        if want_video.contains(&name) {
            found_v.push(name.to_string());
        } else if want_audio.contains(&name) {
            found_a.push(name.to_string());
        }
    }
    found_v.sort();
    found_a.sort();
    (found_v, found_a)
}

/// Executes FFmpeg safely without a shell, streams `-progress pipe:1`, honors cooperative
/// cancellation by terminating the child process, and cleans up partial temp output.
pub fn run_ffmpeg_with_progress<F>(
    ffmpeg: &Path,
    args: &[String],
    temp_output: Option<&Path>,
    duration_secs: Option<f64>,
    cancel: &Arc<AtomicBool>,
    mut on_progress: F,
) -> Result<(), String>
where
    F: FnMut(f32),
{
    if cancel.load(Ordering::Relaxed) {
        return Err("Operation cancelled before start.".to_string());
    }

    let mut cmd = new_hidden_command(ffmpeg);
    cmd.args(["-nostdin", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1"]);
    cmd.args(args);
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed launching FFmpeg: {e}"))?;

    let stderr_handle = child.stderr.take().map(|mut stderr| {
        thread::spawn(move || {
            let mut buf = String::new();
            let _ = stderr.read_to_string(&mut buf);
            buf
        })
    });

    if let Some(stdout) = child.stdout.take() {
        let reader = BufReader::new(stdout);
        for line in reader.lines().map_while(Result::ok) {
            if cancel.load(Ordering::Relaxed) {
                let _ = child.kill();
                let _ = child.wait();
                if let Some(tmp) = temp_output {
                    let _ = fs::remove_file(tmp);
                }
                return Err("Media operation cancelled.".to_string());
            }
            if let Some(us_str) = line.strip_prefix("out_time_us=") {
                if let (Ok(us), Some(dur)) = (us_str.trim().parse::<f64>(), duration_secs) {
                    if dur > 0.0 {
                        let pct = ((us / 1_000_000.0) / dur * 100.0).clamp(0.0, 99.5) as f32;
                        on_progress(pct);
                    }
                }
            }
        }
    }

    let status = child
        .wait()
        .map_err(|e| format!("Failed waiting for FFmpeg: {e}"))?;
    let stderr_text = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    if cancel.load(Ordering::Relaxed) {
        if let Some(tmp) = temp_output {
            let _ = fs::remove_file(tmp);
        }
        return Err("Media operation cancelled.".to_string());
    }

    if !status.success() {
        if let Some(tmp) = temp_output {
            let _ = fs::remove_file(tmp);
        }
        let msg = stderr_text.trim();
        return Err(if msg.is_empty() {
            format!("FFmpeg failed with exit code {:?}.", status.code())
        } else {
            let short: String = msg.chars().take(480).collect();
            format!("FFmpeg error: {short}")
        });
    }

    on_progress(100.0);
    Ok(())
}

/// Builds a temporary path preserving the container extension so FFmpeg picks the right muxer.
pub fn temp_path_with_ext(target: &Path, ext: &str) -> PathBuf {
    let parent = target.parent().unwrap_or_else(|| Path::new("."));
    let stem = target
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "output".to_string());
    let clean_ext = ext.trim().trim_start_matches('.');
    parent.join(format!("{stem}.filekit-tmp.{clean_ext}"))
}

pub fn atomic_commit(temp: &Path, target: &Path) -> Result<u64, String> {
    if !temp.is_file() {
        return Err("Expected output file was not created.".to_string());
    }
    let meta = fs::metadata(temp).map_err(|e| e.to_string())?;
    if meta.len() == 0 {
        let _ = fs::remove_file(temp);
        return Err("FFmpeg produced an empty output file.".to_string());
    }
    fs::rename(temp, target).map_err(|e| {
        let _ = fs::remove_file(temp);
        format!("Failed finalizing output file: {e}")
    })?;
    Ok(meta.len())
}
