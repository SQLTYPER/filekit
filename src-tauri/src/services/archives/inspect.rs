use super::{
    audit_entry_path, open_tar_reader, ArchiveEntryInfo, ArchiveFormat, ArchiveInfo,
    ExtractionLimits, IntegrityReport,
};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use std::fs::{self, File};
use std::io::{self, Read};
use std::path::Path;
use zip::ZipArchive;

/// Inspects entries, compression ratios, encryption flags, and security warnings without extracting.
pub fn inspect_archive(raw_path: &str, password: Option<&str>) -> Result<ArchiveInfo, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let format = ArchiveFormat::from_path(&canonical).ok_or_else(|| {
        "Unsupported archive format. Supported: ZIP, 7Z, TAR, TAR.GZ, TAR.BZ2, TAR.XZ, GZ, BZ2, XZ."
            .to_string()
    })?;
    let compressed_size = fs::metadata(&canonical)
        .map_err(|err| format!("Failed to read archive size: {err}"))?
        .len();
    let file_name = canonical
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default();

    let limits = ExtractionLimits::default();
    let mut entries = Vec::new();
    let mut total_uncompressed = 0u64;
    let mut is_encrypted = false;
    let mut comment: Option<String> = None;
    let mut warnings = Vec::new();

    match format {
        ArchiveFormat::Zip => {
            let file = File::open(&canonical).map_err(|err| format!("Failed to open ZIP: {err}"))?;
            let mut archive =
                ZipArchive::new(file).map_err(|err| format!("Invalid or corrupted ZIP archive: {err}"))?;
            let c = String::from_utf8_lossy(archive.comment()).trim().to_string();
            if !c.is_empty() {
                comment = Some(c);
            }

            for idx in 0..archive.len() {
                let entry_res = archive.by_index_raw(idx);
                let entry = entry_res.map_err(|err| format!("Failed reading ZIP entry: {err}"))?;
                let name = entry.name().map_err(|err| format!("Invalid ZIP entry name: {err}"))?.into_owned();
                let is_symlink = entry
                    .unix_mode()
                    .map(|m| (m & 0o170000) == 0o120000)
                    .unwrap_or(false);
                let unsafe_reason = if is_symlink {
                    Some("Symbolic link entry (blocked in safe mode)".to_string())
                } else {
                    audit_entry_path(&name, limits.max_depth).err()
                };
                if unsafe_reason.is_some() {
                    warnings.push(format!("Suspicious entry skipped in safe mode: {name}"));
                }
                if entry.encrypted() {
                    is_encrypted = true;
                }
                total_uncompressed = total_uncompressed.saturating_add(entry.size());
                entries.push(ArchiveEntryInfo {
                    path: name,
                    is_dir: entry.is_dir(),
                    is_symlink,
                    uncompressed_size: entry.size(),
                    compressed_size: entry.compressed_size(),
                    encrypted: entry.encrypted(),
                    unsafe_reason,
                });
            }
            let _ = password;
        }
        ArchiveFormat::SevenZ => {
            let pwd = sevenz_rust2::Password::from(password.unwrap_or(""));
            let reader = sevenz_rust2::ArchiveReader::open(&canonical, pwd)
                .map_err(|err| format!("Failed to open 7Z archive (wrong password or corrupt): {err}"))?;
            for entry in &reader.archive().files {
                let name = entry.name.clone();
                let unsafe_reason = audit_entry_path(&name, limits.max_depth).err();
                if unsafe_reason.is_some() {
                    warnings.push(format!("Suspicious entry skipped in safe mode: {name}"));
                }
                total_uncompressed = total_uncompressed.saturating_add(entry.size);
                entries.push(ArchiveEntryInfo {
                    path: name,
                    is_dir: entry.is_directory,
                    is_symlink: false,
                    uncompressed_size: entry.size,
                    compressed_size: 0,
                    encrypted: password.is_some(),
                    unsafe_reason,
                });
            }
        }
        ArchiveFormat::Tar | ArchiveFormat::TarGz | ArchiveFormat::TarBz2 | ArchiveFormat::TarXz => {
            let reader = open_tar_reader(&canonical, format)?;
            let mut archive = tar::Archive::new(reader);
            for item in archive
                .entries()
                .map_err(|err| format!("Failed to read TAR entries: {err}"))?
            {
                let entry = item.map_err(|err| format!("Corrupted TAR entry: {err}"))?;
                let name = entry
                    .path()
                    .map(|p| p.to_string_lossy().into_owned())
                    .unwrap_or_default();
                let etype = entry.header().entry_type();
                let is_symlink = etype.is_symlink() || etype.is_hard_link();
                let unsafe_reason = if is_symlink {
                    Some("Link entry (blocked in safe mode)".to_string())
                } else {
                    audit_entry_path(&name, limits.max_depth).err()
                };
                if unsafe_reason.is_some() {
                    warnings.push(format!("Suspicious entry skipped in safe mode: {name}"));
                }
                let sz = entry.size();
                total_uncompressed = total_uncompressed.saturating_add(sz);
                entries.push(ArchiveEntryInfo {
                    path: name,
                    is_dir: etype.is_dir(),
                    is_symlink,
                    uncompressed_size: sz,
                    compressed_size: 0,
                    encrypted: false,
                    unsafe_reason,
                });
            }
        }
        ArchiveFormat::Gz | ArchiveFormat::Bz2 | ArchiveFormat::Xz => {
            let single_name = file_name
                .strip_suffix(".gz")
                .or_else(|| file_name.strip_suffix(".bz2"))
                .or_else(|| file_name.strip_suffix(".xz"))
                .unwrap_or("output")
                .to_string();
            entries.push(ArchiveEntryInfo {
                path: single_name,
                is_dir: false,
                is_symlink: false,
                uncompressed_size: 0,
                compressed_size,
                encrypted: false,
                unsafe_reason: None,
            });
        }
    }

    if total_uncompressed > limits.max_total_bytes {
        warnings.push("Total uncompressed size exceeds the default 2 GiB safety limit.".to_string());
    }
    if entries.len() > limits.max_entries {
        warnings.push("Entry count exceeds the default 25,000 entry safety limit.".to_string());
    }

    let ratio = if total_uncompressed > 0 {
        ((1.0 - (compressed_size as f32 / total_uncompressed as f32)) * 100.0).clamp(-100.0, 100.0)
    } else {
        0.0
    };

    Ok(ArchiveInfo {
        path: strip_verbatim_prefix(&canonical),
        file_name,
        format,
        format_label: format.label().to_string(),
        compressed_size,
        total_uncompressed_size: total_uncompressed,
        compression_ratio_percent: ratio,
        entry_count: entries.len(),
        is_encrypted,
        comment,
        security_warnings: warnings,
        entries,
    })
}

/// Tests archive integrity by streaming/verifying every entry without writing to disk.
pub fn test_archive_integrity(raw_path: &str, password: Option<&str>) -> Result<IntegrityReport, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let format = ArchiveFormat::from_path(&canonical)
        .ok_or_else(|| "Unsupported archive format.".to_string())?;
    let mut corrupted = Vec::new();
    let mut checked = 0usize;

    match format {
        ArchiveFormat::Zip => {
            let file = File::open(&canonical).map_err(|err| format!("Failed to open ZIP: {err}"))?;
            let mut archive =
                ZipArchive::new(file).map_err(|err| format!("Corrupted ZIP header: {err}"))?;
            for idx in 0..archive.len() {
                let res = if let Some(pwd) = password {
                    archive.by_index_decrypt(idx, pwd.as_bytes())
                } else {
                    archive.by_index(idx)
                };
                match res {
                    Ok(mut entry) => {
                        let name = entry.name().map(|n| n.into_owned()).unwrap_or_else(|_| format!("entry #{idx}"));
                        checked += 1;
                        if !entry.is_dir() && io::copy(&mut entry, &mut io::sink()).is_err() {
                            corrupted.push(name);
                        }
                    }
                    Err(err) => corrupted.push(format!("entry #{idx}: {err}")),
                }
            }
        }
        ArchiveFormat::SevenZ => {
            let pwd = sevenz_rust2::Password::from(password.unwrap_or(""));
            let mut reader = sevenz_rust2::ArchiveReader::open(&canonical, pwd)
                .map_err(|err| format!("Corrupted or locked 7Z archive: {err}"))?;
            let res = reader.for_each_entries(|entry, r| {
                checked += 1;
                if !entry.is_directory {
                    let _ = io::copy(r, &mut io::sink())?;
                }
                Ok(true)
            });
            if let Err(err) = res {
                corrupted.push(err.to_string());
            }
        }
        ArchiveFormat::Tar | ArchiveFormat::TarGz | ArchiveFormat::TarBz2 | ArchiveFormat::TarXz => {
            let reader = open_tar_reader(&canonical, format)?;
            let mut archive = tar::Archive::new(reader);
            match archive.entries() {
                Ok(iter) => {
                    for entry_res in iter {
                        checked += 1;
                        match entry_res {
                            Ok(mut entry) => {
                                let name = entry
                                    .path()
                                    .map(|p| p.to_string_lossy().into_owned())
                                    .unwrap_or_default();
                                if io::copy(&mut entry, &mut io::sink()).is_err() {
                                    corrupted.push(name);
                                }
                            }
                            Err(err) => corrupted.push(err.to_string()),
                        }
                    }
                }
                Err(err) => corrupted.push(err.to_string()),
            }
        }
        ArchiveFormat::Gz | ArchiveFormat::Bz2 | ArchiveFormat::Xz => {
            checked = 1;
            if verify_single_stream(&canonical, format).is_err() {
                corrupted.push("compressed stream".to_string());
            }
        }
    }

    let valid = corrupted.is_empty();
    Ok(IntegrityReport {
        path: strip_verbatim_prefix(&canonical),
        format_label: format.label().to_string(),
        valid,
        checked_entries: checked,
        message: if valid {
            format!("Archive passed integrity check ({checked} entries verified).")
        } else {
            format!("Integrity check failed on {} item(s).", corrupted.len())
        },
        corrupted_entries: corrupted,
    })
}

fn verify_single_stream(path: &Path, format: ArchiveFormat) -> io::Result<u64> {
    let file = io::BufReader::new(File::open(path)?);
    let mut reader: Box<dyn Read> = match format {
        ArchiveFormat::Gz => Box::new(flate2::read::GzDecoder::new(file)),
        ArchiveFormat::Bz2 => Box::new(bzip2::read::BzDecoder::new(file)),
        ArchiveFormat::Xz => Box::new(lzma_rust2::XzReader::new(file, false)),
        _ => return Ok(0),
    };
    io::copy(&mut reader, &mut io::sink())
}
