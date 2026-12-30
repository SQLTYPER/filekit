use crate::security::path_validation::{resolve_safe_output_path, strip_verbatim_prefix, OverwritePolicy};
use crate::services::developer::{
    base64_decode_text, base64_decode_to_file, base64_encode_file, base64_encode_text,
    format_json, generate_qr_code, generate_uuids_v4, hash_files_batch, hash_text,
    parse_url_query, url_decode, url_encode, validate_json, validate_uuid, write_qr_png_file,
    Base64Result, FileHashItem, JsonResult, QrOptions, QrOutput, TextHashResult, UrlQueryResult,
};
use std::fs;
use tauri::command;

#[command]
pub fn dev_format_json(input: String, indent: String, sort_keys: bool) -> JsonResult {
    format_json(&input, &indent, sort_keys)
}

#[command]
pub fn dev_validate_json(input: String) -> JsonResult {
    validate_json(&input)
}

#[command]
pub fn dev_base64_encode_text(input: String) -> Base64Result {
    base64_encode_text(&input)
}

#[command]
pub fn dev_base64_decode_text(input: String) -> Result<Base64Result, String> {
    base64_decode_text(&input)
}

#[command]
pub async fn dev_base64_encode_file(
    input_path: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<(String, usize, u64), String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        base64_encode_file(&input_path, &target)
            .map(|(b64_len, raw_len)| (strip_verbatim_prefix(&target), b64_len, raw_len))
    })
    .await
    .map_err(|e| format!("Base64 file encode failed: {e}"))?
}

#[command]
pub async fn dev_base64_decode_to_file(
    b64_input: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<(String, usize), String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        base64_decode_to_file(&b64_input, &target)
            .map(|bytes| (strip_verbatim_prefix(&target), bytes))
    })
    .await
    .map_err(|e| format!("Base64 file decode failed: {e}"))?
}

#[command]
pub fn dev_url_encode(input: String, form_mode: bool) -> String {
    url_encode(&input, form_mode)
}

#[command]
pub fn dev_url_decode(input: String, form_mode: bool) -> Result<String, String> {
    url_decode(&input, form_mode)
}

#[command]
pub fn dev_parse_url_query(input: String) -> Result<UrlQueryResult, String> {
    parse_url_query(&input)
}

#[command]
pub fn dev_hash_text(input: String, algorithm: String) -> Result<TextHashResult, String> {
    hash_text(&input, &algorithm)
}

#[command]
pub async fn dev_hash_files(
    paths: Vec<String>,
    expected: Option<String>,
) -> Result<Vec<FileHashItem>, String> {
    tauri::async_runtime::spawn_blocking(move || hash_files_batch(&paths, expected.as_deref()))
        .await
        .map_err(|e| format!("File hashing failed: {e}"))
}

#[command]
pub fn dev_generate_uuids(count: usize) -> Vec<String> {
    generate_uuids_v4(count)
}

#[command]
pub fn dev_validate_uuid(value: String) -> bool {
    validate_uuid(&value)
}

#[command]
pub fn dev_generate_qr(options: QrOptions) -> Result<QrOutput, String> {
    generate_qr_code(&options)
}

#[command]
pub async fn dev_export_qr(
    options: QrOptions,
    format: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    let fmt = format.to_lowercase();
    tauri::async_runtime::spawn_blocking(move || {
        match fmt.as_str() {
            "svg" => {
                let qr = generate_qr_code(&options)?;
                let tmp = target.with_extension("svg.filekit-tmp");
                fs::write(&tmp, qr.svg.as_bytes()).map_err(|e| e.to_string())?;
                fs::rename(&tmp, &target).map_err(|e| {
                    let _ = fs::remove_file(&tmp);
                    e.to_string()
                })?;
            }
            "png" => {
                let _ = write_qr_png_file(&options, &target)?;
            }
            other => return Err(format!("Unsupported QR export format: {other}")),
        }
        Ok(strip_verbatim_prefix(&target))
    })
    .await
    .map_err(|e| format!("QR export failed: {e}"))?
}

#[command]
pub async fn dev_export_text_output(
    content: String,
    output_dir: String,
    output_name: String,
    overwrite_policy: OverwritePolicy,
) -> Result<String, String> {
    let target = resolve_safe_output_path(&output_dir, &output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let tmp = target.with_extension("out.filekit-tmp");
        fs::write(&tmp, content.as_bytes()).map_err(|e| e.to_string())?;
        fs::rename(&tmp, &target).map_err(|e| {
            let _ = fs::remove_file(&tmp);
            e.to_string()
        })?;
        Ok(strip_verbatim_prefix(&target))
    })
    .await
    .map_err(|e| format!("Export failed: {e}"))?
}
