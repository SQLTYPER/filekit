use super::{
    copy_bounded, open_tar_reader, reject_existing_symlink, resolve_safe_extract_path,
    ArchiveFormat, ExtractionLimits, ExtractionReport,
};
use crate::security::path_validation::{
    strip_verbatim_prefix, validate_existing_file, validate_output_directory, OverwritePolicy,
};
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::BufReader;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use zip::ZipArchive;

/// Safely extracts an archive enforcing traversal, symlink, collision, and bomb protections.
pub fn extract_archive(
    raw_path: &str,
    dest_dir: &str,
    selected_entries: &[String],
    create_subfolder: bool,
    password: Option<&str>,
    limits: &ExtractionLimits,
    overwrite_policy: OverwritePolicy,
    cancel: &AtomicBool,
    mut on_progress: impl FnMut(usize, &str),
) -> Result<ExtractionReport, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let format = ArchiveFormat::from_path(&canonical)
        .ok_or_else(|| "Unsupported archive format.".to_string())?;
    let base_dest = validate_output_directory(dest_dir).map_err(|err| err.to_string())?;

    let final_dest = if create_subfolder {
        let stem = canonical
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| "extracted".to_string());
        let folder = stem
            .strip_suffix(".tar.gz")
            .or_else(|| stem.strip_suffix(".tar.bz2"))
            .or_else(|| stem.strip_suffix(".tar.xz"))
            .or_else(|| stem.strip_suffix(".zip"))
            .or_else(|| stem.strip_suffix(".7z"))
            .or_else(|| stem.strip_suffix(".tar"))
            .or_else(|| stem.strip_suffix(".gz"))
            .or_else(|| stem.strip_suffix(".bz2"))
            .or_else(|| stem.strip_suffix(".xz"))
            .unwrap_or("extracted");
        let sub = base_dest.join(folder);
        fs::create_dir_all(&sub)
            .map_err(|err| format!("Failed to create extraction subfolder: {err}"))?;
        fs::canonicalize(&sub).map_err(|err| err.to_string())?
    } else {
        base_dest
    };

    let filter: HashSet<String> = selected_entries
        .iter()
        .map(|s| s.replace('\\', "/"))
        .collect();
    let mut seen_lower = HashSet::new();
    let mut extracted_files = 0usize;
    let mut extracted_bytes = 0u64;
    let mut skipped_unsafe = 0usize;
    let mut warnings = Vec::new();

    match format {
        ArchiveFormat::Zip => {
            let file = File::open(&canonical).map_err(|err| format!("Failed to open ZIP: {err}"))?;
            let mut archive =
                ZipArchive::new(file).map_err(|err| format!("Invalid ZIP archive: {err}"))?;
            if archive.len() > limits.max_entries {
                return Err(format!(
                    "Archive entry count ({}) exceeds safety limit ({}).",
                    archive.len(),
                    limits.max_entries
                ));
            }

            for idx in 0..archive.len() {
                if cancel.load(Ordering::SeqCst) {
                    return Err("Extraction cancelled by user.".to_string());
                }
                let mut entry = if let Some(pwd) = password {
                    archive
                        .by_index_decrypt(idx, pwd.as_bytes())
                        .map_err(|_| "Incorrect ZIP password or unsupported encryption.".to_string())?
                } else {
                    archive
                        .by_index(idx)
                        .map_err(|err| format!("Failed to read ZIP entry #{idx}: {err}"))?
                };

                let raw_name = entry.name().map_err(|err| format!("Invalid ZIP entry name: {err}"))?.into_owned();
                let normalized = raw_name.replace('\\', "/");
                if !filter.is_empty()
                    && !filter.contains(&normalized)
                    && !filter.iter().any(|f| normalized.starts_with(&format!("{f}/")))
                {
                    continue;
                }

                let is_symlink = entry
                    .unix_mode()
                    .map(|m| (m & 0o170000) == 0o120000)
                    .unwrap_or(false);
                if is_symlink {
                    skipped_unsafe += 1;
                    warnings.push(format!("Blocked symlink entry: {raw_name}"));
                    continue;
                }

                let target = match resolve_safe_extract_path(
                    &final_dest,
                    &raw_name,
                    limits,
                    &mut seen_lower,
                ) {
                    Ok(p) => p,
                    Err(reason) => {
                        skipped_unsafe += 1;
                        warnings.push(format!("Blocked entry '{raw_name}': {reason}"));
                        continue;
                    }
                };

                if entry.is_dir() {
                    fs::create_dir_all(&target).map_err(|err| err.to_string())?;
                    continue;
                }

                if let Some(parent) = target.parent() {
                    fs::create_dir_all(parent).map_err(|err| err.to_string())?;
                }
                reject_existing_symlink(&target)?;
                if target.exists() && overwrite_policy == OverwritePolicy::Fail {
                    return Err(format!("Destination file already exists: {raw_name}"));
                }

                on_progress(extracted_files, &format!("Extracting {raw_name}"));
                let mut out_file =
                    File::create(&target).map_err(|err| format!("Failed to create output: {err}"))?;
                let remaining = limits.max_total_bytes.saturating_sub(extracted_bytes);
                let written = copy_bounded(&mut entry, &mut out_file, limits.max_single_file_bytes, remaining)?;
                extracted_bytes = extracted_bytes.saturating_add(written);
                extracted_files += 1;
            }
        }
        ArchiveFormat::SevenZ => {
            let pwd = sevenz_rust2::Password::from(password.unwrap_or(""));
            let mut reader = sevenz_rust2::ArchiveReader::open(&canonical, pwd)
                .map_err(|err| format!("Failed to open 7Z archive: {err}"))?;

            let mut entry_count = 0usize;
            reader
                .for_each_entries(|entry, r| {
                    if cancel.load(Ordering::SeqCst) {
                        return Ok(false);
                    }
                    entry_count += 1;
                    if entry_count > limits.max_entries {
                        return Err(sevenz_rust2::Error::Other("Entry limit exceeded".into()));
                    }
                    let raw_name = entry.name.clone();
                    let normalized = raw_name.replace('\\', "/");
                    if !filter.is_empty() && !filter.contains(&normalized) {
                        return Ok(true);
                    }
                    let target = match resolve_safe_extract_path(
                        &final_dest,
                        &raw_name,
                        limits,
                        &mut seen_lower,
                    ) {
                        Ok(p) => p,
                        Err(reason) => {
                            skipped_unsafe += 1;
                            warnings.push(format!("Blocked entry '{raw_name}': {reason}"));
                            return Ok(true);
                        }
                    };

                    if entry.is_directory {
                        let _ = fs::create_dir_all(&target);
                        return Ok(true);
                    }
                    if let Some(parent) = target.parent() {
                        let _ = fs::create_dir_all(parent);
                    }
                    if reject_existing_symlink(&target).is_err() {
                        skipped_unsafe += 1;
                        return Ok(true);
                    }
                    if target.exists() && overwrite_policy == OverwritePolicy::Fail {
                        return Err(sevenz_rust2::Error::Other(
                            format!("Destination exists: {raw_name}").into(),
                        ));
                    }
                    on_progress(extracted_files, &format!("Extracting {raw_name}"));
                    let mut out_file = File::create(&target).map_err(|e| sevenz_rust2::Error::Other(e.to_string().into()))?;
                    let remaining = limits.max_total_bytes.saturating_sub(extracted_bytes);
                    let written =
                        copy_bounded(r, &mut out_file, limits.max_single_file_bytes, remaining)
                            .map_err(|e| sevenz_rust2::Error::Other(e.into()))?;
                    extracted_bytes = extracted_bytes.saturating_add(written);
                    extracted_files += 1;
                    Ok(true)
                })
                .map_err(|err| format!("7Z extraction failed: {err}"))?;
        }
        ArchiveFormat::Tar | ArchiveFormat::TarGz | ArchiveFormat::TarBz2 | ArchiveFormat::TarXz => {
            let reader = open_tar_reader(&canonical, format)?;
            let mut archive = tar::Archive::new(reader);
            for (idx, item) in archive
                .entries()
                .map_err(|err| format!("Failed reading TAR entries: {err}"))?
                .enumerate()
            {
                if cancel.load(Ordering::SeqCst) {
                    return Err("Extraction cancelled by user.".to_string());
                }
                if idx >= limits.max_entries {
                    return Err("Archive entry limit exceeded.".to_string());
                }
                let mut entry = item.map_err(|err| format!("Corrupted TAR entry: {err}"))?;
                let raw_name = entry
                    .path()
                    .map(|p| p.to_string_lossy().into_owned())
                    .unwrap_or_default();
                let etype = entry.header().entry_type();
                if etype.is_symlink() || etype.is_hard_link() {
                    skipped_unsafe += 1;
                    warnings.push(format!("Blocked link entry: {raw_name}"));
                    continue;
                }
                let normalized = raw_name.replace('\\', "/");
                if !filter.is_empty() && !filter.contains(&normalized) {
                    continue;
                }
                let target = match resolve_safe_extract_path(
                    &final_dest,
                    &raw_name,
                    limits,
                    &mut seen_lower,
                ) {
                    Ok(p) => p,
                    Err(reason) => {
                        skipped_unsafe += 1;
                        warnings.push(format!("Blocked entry '{raw_name}': {reason}"));
                        continue;
                    }
                };
                if etype.is_dir() {
                    fs::create_dir_all(&target).map_err(|err| err.to_string())?;
                    continue;
                }
                if let Some(parent) = target.parent() {
                    fs::create_dir_all(parent).map_err(|err| err.to_string())?;
                }
                reject_existing_symlink(&target)?;
                if target.exists() && overwrite_policy == OverwritePolicy::Fail {
                    return Err(format!("Destination file already exists: {raw_name}"));
                }
                on_progress(extracted_files, &format!("Extracting {raw_name}"));
                let mut out_file =
                    File::create(&target).map_err(|err| format!("Failed creating output: {err}"))?;
                let remaining = limits.max_total_bytes.saturating_sub(extracted_bytes);
                let written = copy_bounded(&mut entry, &mut out_file, limits.max_single_file_bytes, remaining)?;
                extracted_bytes = extracted_bytes.saturating_add(written);
                extracted_files += 1;
            }
        }
        ArchiveFormat::Gz | ArchiveFormat::Bz2 | ArchiveFormat::Xz => {
            let base = canonical
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| "output".to_string());
            let out_name = base
                .strip_suffix(".gz")
                .or_else(|| base.strip_suffix(".bz2"))
                .or_else(|| base.strip_suffix(".xz"))
                .unwrap_or("decompressed");
            let target = final_dest.join(Path::new(out_name).file_name().unwrap_or_default());
            let buf = BufReader::new(File::open(&canonical).map_err(|e| e.to_string())?);
            let mut reader: Box<dyn std::io::Read> = match format {
                ArchiveFormat::Gz => Box::new(flate2::read::GzDecoder::new(buf)),
                ArchiveFormat::Bz2 => Box::new(bzip2::read::BzDecoder::new(buf)),
                ArchiveFormat::Xz => Box::new(lzma_rust2::XzReader::new(buf, false)),
                _ => unreachable!(),
            };
            let mut out_file = File::create(&target).map_err(|e| e.to_string())?;
            let written = copy_bounded(&mut reader, &mut out_file, limits.max_single_file_bytes, limits.max_total_bytes)?;
            extracted_files = 1;
            extracted_bytes = written;
        }
    }

    Ok(ExtractionReport {
        destination: strip_verbatim_prefix(&final_dest),
        extracted_files,
        extracted_bytes,
        skipped_unsafe_entries: skipped_unsafe,
        warnings,
    })
}
