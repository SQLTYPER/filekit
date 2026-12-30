use super::{compute_file_hash, HashAlgorithm};
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file, OverwritePolicy,
};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Read, Write};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SplitPartInfo {
    pub index: u32,
    pub file_name: String,
    pub size_bytes: u64,
    pub sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SplitManifest {
    pub original_name: String,
    pub original_size_bytes: u64,
    pub original_sha256: String,
    pub parts: Vec<SplitPartInfo>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SplitResult {
    pub manifest_path: String,
    pub part_paths: Vec<String>,
    pub original_sha256: String,
    pub part_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JoinResult {
    pub output_path: String,
    pub size_bytes: u64,
    pub sha256: String,
    pub hash_verified: bool,
}

/// Splits a file into fixed-size chunks or N equal parts, writing a verified SHA-256 manifest.
pub fn split_file(
    raw_path: &str,
    output_dir: &str,
    chunk_bytes: Option<u64>,
    part_count: Option<u32>,
    overwrite_policy: OverwritePolicy,
) -> Result<SplitResult, String> {
    let canonical = validate_existing_file(raw_path).map_err(|e| e.to_string())?;
    let total_size = fs::metadata(&canonical)
        .map_err(|e| format!("Failed reading file metadata: {e}"))?
        .len();
    if total_size == 0 {
        return Err("Cannot split an empty file.".to_string());
    }

    let original_name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "file".to_string());

    let per_part = match (chunk_bytes, part_count) {
        (Some(bytes), _) if bytes > 0 => bytes.max(1024),
        (_, Some(parts)) if parts >= 2 => total_size.div_ceil(parts as u64).max(1),
        _ => return Err("Specify a valid chunk size or at least 2 parts.".to_string()),
    };

    if total_size.div_ceil(per_part) > 500 {
        return Err("Split would generate more than 500 parts. Increase chunk size.".to_string());
    }

    let original_sha256 = compute_file_hash(&canonical, HashAlgorithm::Sha256)?;
    let mut reader = File::open(&canonical).map_err(|e| e.to_string())?;
    let mut buf = vec![0u8; 64 * 1024];
    let mut part_paths = Vec::new();
    let mut parts = Vec::new();
    let mut idx = 1u32;
    let mut remaining_file = total_size;

    while remaining_file > 0 {
        let part_name = format!("{original_name}.part{idx:03}");
        let target = resolve_safe_output_path(output_dir, &part_name, overwrite_policy)
            .map_err(|e| e.to_string())?;
        let actual_name = target
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or(part_name);
        let mut out = File::create(&target).map_err(|e| e.to_string())?;

        let mut to_write = per_part.min(remaining_file);
        let mut written = 0u64;
        while to_write > 0 {
            let max_read = (buf.len() as u64).min(to_write) as usize;
            let n = reader.read(&mut buf[..max_read]).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            out.write_all(&buf[..n]).map_err(|e| e.to_string())?;
            to_write -= n as u64;
            written += n as u64;
            remaining_file -= n as u64;
        }
        out.flush().map_err(|e| e.to_string())?;
        drop(out);

        let part_hash = compute_file_hash(&target, HashAlgorithm::Sha256)?;
        parts.push(SplitPartInfo {
            index: idx,
            file_name: actual_name,
            size_bytes: written,
            sha256: part_hash,
        });
        part_paths.push(strip_verbatim_prefix(&target));
        idx += 1;
    }

    let manifest = SplitManifest {
        original_name: original_name.clone(),
        original_size_bytes: total_size,
        original_sha256: original_sha256.clone(),
        parts,
    };

    let manifest_name = format!("{original_name}.filekit-split.json");
    let manifest_target = resolve_safe_output_path(output_dir, &manifest_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let json = serde_json::to_string_pretty(&manifest).map_err(|e| e.to_string())?;
    fs::write(&manifest_target, json).map_err(|e| e.to_string())?;

    Ok(SplitResult {
        manifest_path: strip_verbatim_prefix(&manifest_target),
        part_count: part_paths.len(),
        part_paths,
        original_sha256,
    })
}

/// Joins split files referenced by a `.filekit-split.json` manifest and verifies SHA-256 integrity.
pub fn join_files(
    manifest_raw_path: &str,
    output_dir: &str,
    output_name: Option<&str>,
    overwrite_policy: OverwritePolicy,
) -> Result<JoinResult, String> {
    let manifest_path = validate_existing_file(manifest_raw_path).map_err(|e| e.to_string())?;
    let manifest_dir = manifest_path
        .parent()
        .ok_or_else(|| "Manifest directory could not be determined.".to_string())?;

    let raw = fs::read_to_string(&manifest_path)
        .map_err(|e| format!("Failed reading split manifest: {e}"))?;
    let mut manifest: SplitManifest = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid split manifest format: {e}"))?;
    manifest.parts.sort_by_key(|p| p.index);

    if manifest.parts.is_empty() {
        return Err("Manifest contains no split parts.".to_string());
    }

    // Verify every part exists and matches its recorded SHA-256 before writing output.
    let mut verified_paths = Vec::with_capacity(manifest.parts.len());
    for part in &manifest.parts {
        let part_path = manifest_dir.join(&part.file_name);
        if !part_path.is_file() {
            return Err(format!("Missing split part: {}", part.file_name));
        }
        let actual_hash = compute_file_hash(&part_path, HashAlgorithm::Sha256)?;
        if !actual_hash.eq_ignore_ascii_case(&part.sha256) {
            return Err(format!("Split part is corrupted (hash mismatch): {}", part.file_name));
        }
        verified_paths.push(part_path);
    }

    let final_name = output_name
        .filter(|s| !s.trim().is_empty())
        .unwrap_or(&manifest.original_name);
    let target = resolve_safe_output_path(output_dir, final_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let tmp = target.with_extension("join.filekit-tmp");

    {
        let mut out = File::create(&tmp).map_err(|e| e.to_string())?;
        for part_path in verified_paths {
            let mut src = File::open(&part_path).map_err(|e| e.to_string())?;
            std::io::copy(&mut src, &mut out).map_err(|e| e.to_string())?;
        }
        out.flush().map_err(|e| e.to_string())?;
    }

    let final_hash = compute_file_hash(&tmp, HashAlgorithm::Sha256)?;
    let size_bytes = fs::metadata(&tmp).map(|m| m.len()).unwrap_or(0);
    let hash_verified = final_hash.eq_ignore_ascii_case(&manifest.original_sha256);

    if !hash_verified {
        let _ = fs::remove_file(&tmp);
        return Err("Reconstructed file SHA-256 did not match original manifest hash.".to_string());
    }

    fs::rename(&tmp, &target).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;

    Ok(JoinResult {
        output_path: strip_verbatim_prefix(&target),
        size_bytes,
        sha256: final_hash,
        hash_verified,
    })
}
