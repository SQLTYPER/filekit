use super::{ArchiveCreateReport, ArchiveFormat};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use zip::{AesMode, CompressionMethod, ZipArchive, ZipWriter};

fn collect_inputs(input_paths: &[String], exclude_terms: &[String]) -> Result<Vec<(PathBuf, String)>, String> {
    let mut items = Vec::new();
    for raw in input_paths {
        let p = Path::new(raw);
        if !p.exists() {
            return Err(format!("Input path does not exist: {raw}"));
        }
        let base_name = p
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| "item".to_string());

        if p.is_file() {
            if !is_excluded(&base_name, exclude_terms) {
                items.push((p.to_path_buf(), base_name));
            }
        } else if p.is_dir() {
            let parent = p.parent().unwrap_or(p);
            for entry in WalkDir::new(p).follow_links(false).into_iter().filter_map(Result::ok) {
                if entry.file_type().is_symlink() || !entry.file_type().is_file() {
                    continue;
                }
                let rel = entry
                    .path()
                    .strip_prefix(parent)
                    .unwrap_or(entry.path())
                    .to_string_lossy()
                    .replace('\\', "/");
                if !is_excluded(&rel, exclude_terms) {
                    items.push((entry.path().to_path_buf(), rel));
                }
            }
        }
    }
    if items.is_empty() {
        return Err("No files matched for archive creation.".to_string());
    }
    Ok(items)
}

fn is_excluded(rel: &str, excludes: &[String]) -> bool {
    let lower = rel.to_lowercase();
    excludes
        .iter()
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .any(|pat| lower.contains(&pat))
}

/// Creates ZIP (with optional AES-256 encryption & comment), TAR, TAR.GZ, TAR.BZ2, or TAR.XZ.
pub fn create_archive(
    input_paths: &[String],
    output_path: &Path,
    format: ArchiveFormat,
    compression_level: i64,
    password: Option<&str>,
    comment: Option<&str>,
    exclude_terms: &[String],
    cancel: &AtomicBool,
    mut on_progress: impl FnMut(usize, usize, &str),
) -> Result<ArchiveCreateReport, String> {
    let files = collect_inputs(input_paths, exclude_terms)?;
    let total = files.len();
    let mut total_input_bytes = 0u64;
    let mut encryption_label = None;

    let tmp_path = output_path.with_extension("archive.filekit-tmp");
    let result: Result<(), String> = (|| {
        match format {
            ArchiveFormat::Zip => {
                let file = File::create(&tmp_path).map_err(|e| format!("Failed creating ZIP: {e}"))?;
                let mut zip = ZipWriter::new(file);
                if let Some(c) = comment.filter(|s| !s.trim().is_empty()) {
                    let _ = zip.set_comment(c.trim());
                }

                let mut opts = SimpleFileOptions::default()
                    .compression_method(if compression_level <= 0 {
                        CompressionMethod::Stored
                    } else {
                        CompressionMethod::Deflated
                    })
                    .compression_level(Some(compression_level.clamp(0, 9)));

                if let Some(pwd) = password.filter(|p| !p.is_empty()) {
                    opts = opts.with_aes_encryption(AesMode::Aes256, pwd);
                    encryption_label = Some("ZIP AES-256 (WinZip AE-2)".to_string());
                }

                for (idx, (disk_path, rel_name)) in files.iter().enumerate() {
                    if cancel.load(Ordering::SeqCst) {
                        return Err("Archive creation cancelled.".to_string());
                    }
                    on_progress(idx, total, &format!("Adding {rel_name}"));
                    zip.start_file(rel_name, opts)
                        .map_err(|e| format!("Failed adding '{rel_name}': {e}"))?;
                    let mut src = File::open(disk_path).map_err(|e| e.to_string())?;
                    total_input_bytes += io::copy(&mut src, &mut zip).map_err(|e| e.to_string())?;
                }
                zip.finish().map_err(|e| format!("Failed finalizing ZIP: {e}"))?;
            }
            ArchiveFormat::Tar | ArchiveFormat::TarGz | ArchiveFormat::TarBz2 | ArchiveFormat::TarXz => {
                let file = File::create(&tmp_path).map_err(|e| format!("Failed creating TAR: {e}"))?;
                let level = compression_level.clamp(1, 9) as u32;
                let writer: Box<dyn Write> = match format {
                    ArchiveFormat::Tar => Box::new(file),
                    ArchiveFormat::TarGz => {
                        Box::new(flate2::write::GzEncoder::new(file, flate2::Compression::new(level)))
                    }
                    ArchiveFormat::TarBz2 => {
                        Box::new(bzip2::write::BzEncoder::new(file, bzip2::Compression::new(level)))
                    }
                    ArchiveFormat::TarXz => {
                        let opts = lzma_rust2::XzOptions::with_preset(level.min(6));
                        Box::new(lzma_rust2::XzWriter::new(file, opts).map_err(|e| e.to_string())?)
                    }
                    _ => unreachable!(),
                };
                let mut builder = tar::Builder::new(writer);
                for (idx, (disk_path, rel_name)) in files.iter().enumerate() {
                    if cancel.load(Ordering::SeqCst) {
                        return Err("Archive creation cancelled.".to_string());
                    }
                    on_progress(idx, total, &format!("Adding {rel_name}"));
                    total_input_bytes += fs::metadata(disk_path).map(|m| m.len()).unwrap_or(0);
                    builder
                        .append_path_with_name(disk_path, rel_name)
                        .map_err(|e| format!("Failed adding '{rel_name}': {e}"))?;
                }
                let mut writer = builder.into_inner().map_err(|e| e.to_string())?;
                writer.flush().map_err(|e| e.to_string())?;
            }
            _ => return Err(format!("Creating {} archives directly is not supported; use ZIP, TAR, TAR.GZ, TAR.BZ2, or TAR.XZ.", format.label())),
        }
        Ok(())
    })();

    if let Err(err) = result {
        let _ = fs::remove_file(&tmp_path);
        return Err(err);
    }

    fs::rename(&tmp_path, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!("Failed finalizing archive: {e}")
    })?;
    let archive_bytes = fs::metadata(output_path).map(|m| m.len()).unwrap_or(0);

    Ok(ArchiveCreateReport {
        output_path: strip_verbatim_prefix(output_path),
        format_label: format.label().to_string(),
        files_added: total,
        total_input_bytes,
        archive_bytes,
        encryption_label,
    })
}

/// Safely rebuilds a ZIP archive into a new file with entries added, removed, or renamed.
/// Original archive is never mutated directly.
pub fn modify_zip_archive(
    source_zip: &str,
    output_path: &Path,
    remove_entries: &[String],
    rename_map: &HashMap<String, String>,
    add_files: &[String],
    password: Option<&str>,
) -> Result<ArchiveCreateReport, String> {
    let canonical = validate_existing_file(source_zip).map_err(|err| err.to_string())?;
    let src_file = File::open(&canonical).map_err(|e| format!("Failed opening ZIP: {e}"))?;
    let mut reader = ZipArchive::new(src_file).map_err(|e| format!("Invalid ZIP: {e}"))?;

    let tmp_path = output_path.with_extension("zip.filekit-tmp");
    let mut files_added = 0usize;
    let mut total_bytes = 0u64;

    let res: Result<(), String> = (|| {
        let out_file = File::create(&tmp_path).map_err(|e| e.to_string())?;
        let mut writer = ZipWriter::new(out_file);
        let _ = writer.set_comment(String::from_utf8_lossy(reader.comment()));

        for idx in 0..reader.len() {
            let mut entry = if let Some(pwd) = password {
                reader.by_index_decrypt(idx, pwd.as_bytes()).map_err(|e| e.to_string())?
            } else {
                reader.by_index(idx).map_err(|e| e.to_string())?
            };
            let orig_name = entry.name().map_err(|e| e.to_string())?.into_owned();
            if remove_entries.contains(&orig_name) {
                continue;
            }
            let new_name = rename_map.get(&orig_name).cloned().unwrap_or(orig_name);
            let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
            if entry.is_dir() {
                writer.add_directory(&new_name, opts).map_err(|e| e.to_string())?;
            } else {
                writer.start_file(&new_name, opts).map_err(|e| e.to_string())?;
                total_bytes += io::copy(&mut entry, &mut writer).map_err(|e| e.to_string())?;
                files_added += 1;
            }
        }

        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        for add_path in add_files {
            let p = validate_existing_file(add_path).map_err(|e| e.to_string())?;
            let name = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
            writer.start_file(&name, opts).map_err(|e| e.to_string())?;
            let mut src = File::open(&p).map_err(|e| e.to_string())?;
            total_bytes += io::copy(&mut src, &mut writer).map_err(|e| e.to_string())?;
            files_added += 1;
        }
        writer.finish().map_err(|e| e.to_string())?;
        Ok(())
    })();

    if let Err(err) = res {
        let _ = fs::remove_file(&tmp_path);
        return Err(err);
    }

    fs::rename(&tmp_path, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        e.to_string()
    })?;

    Ok(ArchiveCreateReport {
        output_path: strip_verbatim_prefix(output_path),
        format_label: "ZIP".to_string(),
        files_added,
        total_input_bytes: total_bytes,
        archive_bytes: fs::metadata(output_path).map(|m| m.len()).unwrap_or(0),
        encryption_label: None,
    })
}
