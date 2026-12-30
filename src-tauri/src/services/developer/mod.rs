#[cfg(test)]
mod tests;

use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use crate::services::file_mgmt::{compute_file_hash, HashAlgorithm};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use image::{Luma, Rgb, RgbImage};
use qrcode::render::svg;
use qrcode::{EcLevel, QrCode};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use sha2::{Digest, Sha256, Sha512};
use std::fs;
use std::path::Path;
use uuid::Uuid;

pub const MAX_BASE64_FILE_BYTES: u64 = 4 * 1024 * 1024; // 4 MiB safe binary→Base64 cap

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JsonResult {
    pub valid: bool,
    pub output: String,
    pub error: Option<String>,
    pub line: Option<usize>,
    pub column: Option<usize>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Base64Result {
    pub output: String,
    pub is_valid_utf8: bool,
    pub byte_len: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UrlQueryResult {
    pub decoded: String,
    pub params: Vec<(String, String)>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextHashResult {
    pub algorithm: String,
    pub digest: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileHashItem {
    pub path: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub sha256: Option<String>,
    pub sha512: Option<String>,
    pub verified: Option<bool>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QrOptions {
    pub content: String,
    pub ec_level: String, // "L" | "M" | "Q" | "H"
    pub size_px: u32,
    pub fg_hex: String,
    pub bg_hex: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QrOutput {
    pub svg: String,
    pub png_data_url: String,
    pub module_count: usize,
}

// ── A & B. JSON Formatter & Validator ────────────────────────────────────────

pub fn format_json(input: &str, indent: &str, sort_keys: bool) -> JsonResult {
    let parsed: Value = match serde_json::from_str(input) {
        Ok(v) => v,
        Err(err) => {
            return JsonResult {
                valid: false,
                output: String::new(),
                error: Some(err.to_string()),
                line: Some(err.line()),
                column: Some(err.column()),
            };
        }
    };
    let val = if sort_keys {
        sort_json_value(parsed)
    } else {
        parsed
    };
    let formatted = match indent {
        "minify" => serde_json::to_string(&val),
        "4" => pretty_with_indent(&val, b"    "),
        "tab" => pretty_with_indent(&val, b"\t"),
        _ => pretty_with_indent(&val, b"  "),
    };
    match formatted {
        Ok(output) => JsonResult {
            valid: true,
            output,
            error: None,
            line: None,
            column: None,
        },
        Err(err) => JsonResult {
            valid: false,
            output: String::new(),
            error: Some(err.to_string()),
            line: None,
            column: None,
        },
    }
}

pub fn validate_json(input: &str) -> JsonResult {
    match serde_json::from_str::<Value>(input) {
        Ok(_) => JsonResult {
            valid: true,
            output: "Valid JSON.".to_string(),
            error: None,
            line: None,
            column: None,
        },
        Err(err) => JsonResult {
            valid: false,
            output: String::new(),
            error: Some(err.to_string()),
            line: Some(err.line()),
            column: Some(err.column()),
        },
    }
}

fn pretty_with_indent(val: &Value, indent: &[u8]) -> Result<String, serde_json::Error> {
    let mut buf = Vec::new();
    let formatter = serde_json::ser::PrettyFormatter::with_indent(indent);
    let mut ser = serde_json::Serializer::with_formatter(&mut buf, formatter);
    val.serialize(&mut ser)?;
    Ok(String::from_utf8_lossy(&buf).into_owned())
}

fn sort_json_value(val: Value) -> Value {
    match val {
        Value::Object(map) => {
            let mut entries: Vec<(String, Value)> = map.into_iter().collect();
            entries.sort_by(|a, b| a.0.cmp(&b.0));
            let mut sorted = Map::new();
            for (k, v) in entries {
                sorted.insert(k, sort_json_value(v));
            }
            Value::Object(sorted)
        }
        Value::Array(arr) => Value::Array(arr.into_iter().map(sort_json_value).collect()),
        other => other,
    }
}

// ── C. Base64 Encode / Decode ────────────────────────────────────────────────

pub fn base64_encode_text(input: &str) -> Base64Result {
    let bytes = input.as_bytes();
    Base64Result {
        output: STANDARD.encode(bytes),
        is_valid_utf8: true,
        byte_len: bytes.len(),
    }
}

pub fn base64_decode_text(input: &str) -> Result<Base64Result, String> {
    let cleaned: String = input.chars().filter(|c| !c.is_whitespace()).collect();
    let bytes = STANDARD
        .decode(cleaned.as_bytes())
        .map_err(|e| format!("Invalid Base64 input: {e}"))?;
    match std::str::from_utf8(&bytes) {
        Ok(s) => Ok(Base64Result {
            output: s.to_string(),
            is_valid_utf8: true,
            byte_len: bytes.len(),
        }),
        Err(_) => Err(format!(
            "Decoded {} bytes, but they are not valid UTF-8 text. Use 'Decode Base64 to File' for binary payloads so no bytes are corrupted.",
            bytes.len()
        )),
    }
}

pub fn base64_encode_file(raw_path: &str, output_path: &Path) -> Result<(usize, u64), String> {
    let canonical = validate_existing_file(raw_path).map_err(|e| e.to_string())?;
    let size = fs::metadata(&canonical).map(|m| m.len()).unwrap_or(0);
    if size > MAX_BASE64_FILE_BYTES {
        return Err(format!(
            "File exceeds the 4 MiB Base64 export limit ({size} bytes). Use checksum/inspection for large binaries."
        ));
    }
    let bytes = fs::read(&canonical).map_err(|e| format!("Failed reading file: {e}"))?;
    let encoded = STANDARD.encode(&bytes);
    let tmp = output_path.with_extension("b64.filekit-tmp");
    fs::write(&tmp, encoded.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;
    Ok((encoded.len(), size))
}

pub fn base64_decode_to_file(b64_input: &str, output_path: &Path) -> Result<usize, String> {
    let cleaned: String = b64_input.chars().filter(|c| !c.is_whitespace()).collect();
    let bytes = STANDARD
        .decode(cleaned.as_bytes())
        .map_err(|e| format!("Invalid Base64 input: {e}"))?;
    let tmp = output_path.with_extension("bin.filekit-tmp");
    fs::write(&tmp, &bytes).map_err(|e| e.to_string())?;
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;
    Ok(bytes.len())
}

// ── D. URL Encode / Decode & Query Inspector ─────────────────────────────────

/// Encodes using RFC-3986 component encoding (`%20` for spaces) or form-style (`+` for spaces).
pub fn url_encode(input: &str, form_mode: bool) -> String {
    let mut out = String::with_capacity(input.len() * 2);
    for byte in input.bytes() {
        let unreserved = byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~');
        if unreserved {
            out.push(byte as char);
        } else if form_mode && byte == b' ' {
            out.push('+');
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

pub fn url_decode(input: &str, form_mode: bool) -> Result<String, String> {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0usize;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            if i + 2 >= bytes.len() {
                return Err(format!("Truncated percent-escape at byte offset {i}."));
            }
            let hi = from_hex(bytes[i + 1])
                .ok_or_else(|| format!("Invalid hex digit in percent-escape at offset {i}."))?;
            let lo = from_hex(bytes[i + 2])
                .ok_or_else(|| format!("Invalid hex digit in percent-escape at offset {i}."))?;
            out.push((hi << 4) | lo);
            i += 3;
        } else if form_mode && bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).map_err(|e| format!("Decoded URL bytes are not valid UTF-8: {e}"))
}

pub fn parse_url_query(input: &str) -> Result<UrlQueryResult, String> {
    let raw = input.trim();
    let query_part = raw
        .split_once('?')
        .map(|(_, q)| q)
        .unwrap_or(raw)
        .split('#')
        .next()
        .unwrap_or("");
    let decoded = url_decode(query_part, true)?;
    let mut params = Vec::new();
    for pair in query_part.split('&').filter(|p| !p.is_empty()) {
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        params.push((url_decode(k, true)?, url_decode(v, true)?));
    }
    Ok(UrlQueryResult { decoded, params })
}

fn from_hex(b: u8) -> Option<u8> {
    match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        b'A'..=b'F' => Some(b - b'A' + 10),
        _ => None,
    }
}

// ── E. SHA-256 & SHA-512 Checksum Hashing ────────────────────────────────────

pub fn hash_text(input: &str, algorithm: &str) -> Result<TextHashResult, String> {
    match algorithm.to_lowercase().as_str() {
        "sha256" | "sha-256" => {
            let mut h = Sha256::new();
            h.update(input.as_bytes());
            Ok(TextHashResult {
                algorithm: "SHA-256".to_string(),
                digest: hex::encode(h.finalize()),
            })
        }
        "sha512" | "sha-512" => {
            let mut h = Sha512::new();
            h.update(input.as_bytes());
            Ok(TextHashResult {
                algorithm: "SHA-512".to_string(),
                digest: hex::encode(h.finalize()),
            })
        }
        other => Err(format!("Unsupported hash algorithm: {other}")),
    }
}

pub fn hash_files_batch(paths: &[String], expected: Option<&str>) -> Vec<FileHashItem> {
    let expected_norm = expected.map(str::trim).filter(|s| !s.is_empty());
    paths
        .iter()
        .map(|raw| {
            let canonical = match validate_existing_file(raw) {
                Ok(p) => p,
                Err(e) => {
                    return FileHashItem {
                        path: raw.clone(),
                        file_name: Path::new(raw)
                            .file_name()
                            .map(|n| n.to_string_lossy().into_owned())
                            .unwrap_or_else(|| raw.clone()),
                        file_size_bytes: 0,
                        sha256: None,
                        sha512: None,
                        verified: None,
                        error: Some(e.to_string()),
                    };
                }
            };
            let file_size_bytes = fs::metadata(&canonical).map(|m| m.len()).unwrap_or(0);
            let file_name = canonical
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_default();
            let sha256 = compute_file_hash(&canonical, HashAlgorithm::Sha256).ok();
            let sha512 = compute_file_hash(&canonical, HashAlgorithm::Sha512).ok();
            let verified = expected_norm.map(|exp| {
                sha256
                    .as_deref()
                    .map(|d| d.eq_ignore_ascii_case(exp))
                    .unwrap_or(false)
                    || sha512
                        .as_deref()
                        .map(|d| d.eq_ignore_ascii_case(exp))
                        .unwrap_or(false)
            });
            FileHashItem {
                path: strip_verbatim_prefix(&canonical),
                file_name,
                file_size_bytes,
                sha256,
                sha512,
                verified,
                error: None,
            }
        })
        .collect()
}

// ── F. UUID v4 Generator & Validator ─────────────────────────────────────────

pub fn generate_uuids_v4(count: usize) -> Vec<String> {
    let n = count.clamp(1, 1000);
    (0..n).map(|_| Uuid::new_v4().to_string()).collect()
}

pub fn validate_uuid(raw: &str) -> bool {
    Uuid::parse_str(raw.trim()).is_ok()
}

// ── G. Local QR Code Generator (SVG + PNG) ───────────────────────────────────

pub fn generate_qr_code(opts: &QrOptions) -> Result<QrOutput, String> {
    if opts.content.trim().is_empty() {
        return Err("Enter text, URL, Wi-Fi, or contact data to encode.".to_string());
    }
    let ec = match opts.ec_level.to_uppercase().as_str() {
        "L" => EcLevel::L,
        "Q" => EcLevel::Q,
        "H" => EcLevel::H,
        _ => EcLevel::M,
    };
    let fg = parse_hex_rgb(&opts.fg_hex, [0, 0, 0]);
    let bg = parse_hex_rgb(&opts.bg_hex, [255, 255, 255]);
    let fg_css = format!("#{:02x}{:02x}{:02x}", fg[0], fg[1], fg[2]);
    let bg_css = format!("#{:02x}{:02x}{:02x}", bg[0], bg[1], bg[2]);
    let size = opts.size_px.clamp(128, 1024);

    let code = QrCode::with_error_correction_level(opts.content.as_bytes(), ec)
        .map_err(|e| format!("Content could not be encoded as QR code: {e}"))?;
    let module_count = code.width();

    let svg_str = code
        .render()
        .min_dimensions(size, size)
        .dark_color(svg::Color(&fg_css))
        .light_color(svg::Color(&bg_css))
        .build();

    let png_bytes = render_qr_png_bytes(&code, size, fg, bg)?;
    let png_data_url = format!("data:image/png;base64,{}", STANDARD.encode(&png_bytes));

    Ok(QrOutput {
        svg: svg_str,
        png_data_url,
        module_count,
    })
}

pub fn render_qr_png_bytes(
    code: &QrCode,
    size_px: u32,
    fg: [u8; 3],
    bg: [u8; 3],
) -> Result<Vec<u8>, String> {
    let raw_luma = code
        .render::<Luma<u8>>()
        .quiet_zone(true)
        .min_dimensions(size_px, size_px)
        .build();
    let (w, h) = raw_luma.dimensions();
    let mut rgb = RgbImage::new(w, h);
    for (x, y, px) in raw_luma.enumerate_pixels() {
        let color = if px[0] < 128 { Rgb(fg) } else { Rgb(bg) };
        rgb.put_pixel(x, y, color);
    }
    let mut buf = Vec::new();
    let mut cursor = std::io::Cursor::new(&mut buf);
    rgb.write_to(&mut cursor, image::ImageFormat::Png)
        .map_err(|e| format!("Failed encoding QR PNG: {e}"))?;
    Ok(buf)
}

pub fn write_qr_png_file(opts: &QrOptions, output_path: &Path) -> Result<usize, String> {
    let ec = match opts.ec_level.to_uppercase().as_str() {
        "L" => EcLevel::L,
        "Q" => EcLevel::Q,
        "H" => EcLevel::H,
        _ => EcLevel::M,
    };
    let fg = parse_hex_rgb(&opts.fg_hex, [0, 0, 0]);
    let bg = parse_hex_rgb(&opts.bg_hex, [255, 255, 255]);
    let size = opts.size_px.clamp(128, 2048);
    let code = QrCode::with_error_correction_level(opts.content.as_bytes(), ec)
        .map_err(|e| format!("QR encode error: {e}"))?;
    let bytes = render_qr_png_bytes(&code, size, fg, bg)?;
    let tmp = output_path.with_extension("png.filekit-tmp");
    fs::write(&tmp, &bytes).map_err(|e| e.to_string())?;
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;
    Ok(bytes.len())
}

fn parse_hex_rgb(raw: &str, fallback: [u8; 3]) -> [u8; 3] {
    let s = raw.trim().trim_start_matches('#');
    if s.len() != 6 {
        return fallback;
    }
    let r = u8::from_str_radix(&s[0..2], 16).ok();
    let g = u8::from_str_radix(&s[2..4], 16).ok();
    let b = u8::from_str_radix(&s[4..6], 16).ok();
    match (r, g, b) {
        (Some(r), Some(g), Some(b)) => [r, g, b],
        _ => fallback,
    }
}
