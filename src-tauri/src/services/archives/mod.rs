pub mod create;
pub mod extract;
pub mod inspect;
#[cfg(test)]
mod tests;

use crate::security::path_validation::validate_relative_entry_path;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ArchiveFormat {
    Zip,
    SevenZ,
    Tar,
    TarGz,
    TarBz2,
    TarXz,
    Gz,
    Bz2,
    Xz,
}

impl ArchiveFormat {
    pub fn label(self) -> &'static str {
        match self {
            Self::Zip => "ZIP",
            Self::SevenZ => "7Z",
            Self::Tar => "TAR",
            Self::TarGz => "TAR.GZ",
            Self::TarBz2 => "TAR.BZ2",
            Self::TarXz => "TAR.XZ",
            Self::Gz => "GZIP",
            Self::Bz2 => "BZIP2",
            Self::Xz => "XZ",
        }
    }

    pub fn extension(self) -> &'static str {
        match self {
            Self::Zip => "zip",
            Self::SevenZ => "7z",
            Self::Tar => "tar",
            Self::TarGz => "tar.gz",
            Self::TarBz2 => "tar.bz2",
            Self::TarXz => "tar.xz",
            Self::Gz => "gz",
            Self::Bz2 => "bz2",
            Self::Xz => "xz",
        }
    }

    pub fn from_path(path: &Path) -> Option<Self> {
        let lower = path.to_string_lossy().to_lowercase();
        if lower.ends_with(".tar.gz") || lower.ends_with(".tgz") {
            Some(Self::TarGz)
        } else if lower.ends_with(".tar.bz2") || lower.ends_with(".tbz2") {
            Some(Self::TarBz2)
        } else if lower.ends_with(".tar.xz") || lower.ends_with(".txz") {
            Some(Self::TarXz)
        } else if lower.ends_with(".zip") {
            Some(Self::Zip)
        } else if lower.ends_with(".7z") {
            Some(Self::SevenZ)
        } else if lower.ends_with(".tar") {
            Some(Self::Tar)
        } else if lower.ends_with(".gz") {
            Some(Self::Gz)
        } else if lower.ends_with(".bz2") {
            Some(Self::Bz2)
        } else if lower.ends_with(".xz") {
            Some(Self::Xz)
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveEntryInfo {
    pub path: String,
    pub is_dir: bool,
    pub is_symlink: bool,
    pub uncompressed_size: u64,
    pub compressed_size: u64,
    pub encrypted: bool,
    pub unsafe_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveInfo {
    pub path: String,
    pub file_name: String,
    pub format: ArchiveFormat,
    pub format_label: String,
    pub compressed_size: u64,
    pub total_uncompressed_size: u64,
    pub compression_ratio_percent: f32,
    pub entry_count: usize,
    pub is_encrypted: bool,
    pub comment: Option<String>,
    pub security_warnings: Vec<String>,
    pub entries: Vec<ArchiveEntryInfo>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractionLimits {
    pub max_total_bytes: u64,
    pub max_single_file_bytes: u64,
    pub max_entries: usize,
    pub max_depth: usize,
}

impl Default for ExtractionLimits {
    fn default() -> Self {
        Self {
            max_total_bytes: 2 * 1024 * 1024 * 1024, // 2 GiB
            max_single_file_bytes: 512 * 1024 * 1024, // 512 MiB
            max_entries: 25_000,
            max_depth: 32,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractionReport {
    pub destination: String,
    pub extracted_files: usize,
    pub extracted_bytes: u64,
    pub skipped_unsafe_entries: usize,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveCreateReport {
    pub output_path: String,
    pub format_label: String,
    pub files_added: usize,
    pub total_input_bytes: u64,
    pub archive_bytes: u64,
    pub encryption_label: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IntegrityReport {
    pub path: String,
    pub format_label: String,
    pub valid: bool,
    pub checked_entries: usize,
    pub corrupted_entries: Vec<String>,
    pub message: String,
}

/// Checks an entry name for traversal, drive prefixes, UNC paths, depth, or suspicious nesting.
pub fn audit_entry_path(raw: &str, max_depth: usize) -> Result<PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Empty archive entry path.".to_string());
    }
    if trimmed.starts_with(r"\\") || trimmed.starts_with("//") {
        return Err("UNC network path blocked.".to_string());
    }
    if trimmed.len() >= 2 && trimmed.as_bytes()[1] == b':' && trimmed.as_bytes()[0].is_ascii_alphabetic() {
        return Err("Windows drive-letter path blocked.".to_string());
    }
    let rel = validate_relative_entry_path(trimmed).map_err(|err| err.to_string())?;
    let depth = rel.components().count();
    if depth > max_depth {
        return Err(format!("Path depth ({depth}) exceeds limit ({max_depth})."));
    }
    Ok(rel)
}

/// Safely resolves an archive entry path inside `dest_root` and checks case-insensitive collisions.
pub fn resolve_safe_extract_path(
    dest_root: &Path,
    raw_entry: &str,
    limits: &ExtractionLimits,
    seen_lower: &mut HashSet<String>,
) -> Result<PathBuf, String> {
    let rel = audit_entry_path(raw_entry, limits.max_depth)?;
    let lower_key = rel.to_string_lossy().replace('\\', "/").to_lowercase();
    if !seen_lower.insert(lower_key) {
        return Err(format!("Duplicate or case-insensitive collision detected: {raw_entry}"));
    }

    let candidate = dest_root.join(&rel);
    if !candidate.starts_with(dest_root) {
        return Err(format!("Path escapes destination root: {raw_entry}"));
    }
    Ok(candidate)
}

/// Streams bytes from `reader` to `writer` while enforcing per-file and total extraction limits
/// to defeat zip bombs before filling disk.
pub fn copy_bounded<R: Read + ?Sized, W: Write>(
    reader: &mut R,
    writer: &mut W,
    max_single: u64,
    remaining_total: u64,
) -> Result<u64, String> {
    let limit = max_single.min(remaining_total);
    let mut buf = [0u8; 64 * 1024];
    let mut written = 0u64;

    loop {
        let n = reader
            .read(&mut buf)
            .map_err(|err| format!("Decompression read failed: {err}"))?;
        if n == 0 {
            break;
        }
        written = written.saturating_add(n as u64);
        if written > limit {
            return Err("Extraction halted: archive exceeded configured size safety limit (possible bomb).".to_string());
        }
        writer
            .write_all(&buf[..n])
            .map_err(|err| format!("Extraction write failed: {err}"))?;
    }

    Ok(written)
}

/// Ensures `path` is not a symlink/junction before writing extracted data into it.
pub fn reject_existing_symlink(path: &Path) -> Result<(), String> {
    if let Ok(meta) = std::fs::symlink_metadata(path) {
        if meta.file_type().is_symlink() {
            return Err("Blocked write through an existing symbolic link.".to_string());
        }
    }
    Ok(())
}

/// Helper to read a TAR stream regardless of compression wrapper.
pub fn open_tar_reader(path: &Path, format: ArchiveFormat) -> Result<Box<dyn Read>, String> {
    let file = std::fs::File::open(path).map_err(|err| format!("Failed to open archive: {err}"))?;
    let buf = io::BufReader::new(file);
    match format {
        ArchiveFormat::Tar => Ok(Box::new(buf)),
        ArchiveFormat::TarGz => Ok(Box::new(flate2::read::GzDecoder::new(buf))),
        ArchiveFormat::TarBz2 => Ok(Box::new(bzip2::read::BzDecoder::new(buf))),
        ArchiveFormat::TarXz => Ok(Box::new(lzma_rust2::XzReader::new(buf, false))),
        _ => Err("Not a TAR archive format.".to_string()),
    }
}
