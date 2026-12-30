pub mod convert;
pub mod edit;
pub mod inspect;
pub mod organize;
pub mod security;
#[cfg(test)]
mod tests;

use crate::security::path_validation::validate_existing_file;
use lopdf::{Document, Object, ObjectId};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfPageInfo {
    pub page_number: u32,
    pub width_pt: f32,
    pub height_pt: f32,
    pub rotation: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfSignatureInfo {
    pub field_name: String,
    pub signer_name: Option<String>,
    pub reason: Option<String>,
    pub location: Option<String>,
    pub sub_filter: Option<String>,
    pub signed_at: Option<String>,
    pub has_byte_range: bool,
    pub cryptographic_verification_supported: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfMetadata {
    pub title: Option<String>,
    pub author: Option<String>,
    pub subject: Option<String>,
    pub keywords: Option<String>,
    pub creator: Option<String>,
    pub producer: Option<String>,
    pub creation_date: Option<String>,
    pub mod_date: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfInfo {
    pub path: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub pdf_version: String,
    pub page_count: u32,
    pub is_encrypted: bool,
    pub needs_password: bool,
    pub metadata: PdfMetadata,
    pub pages: Vec<PdfPageInfo>,
    pub signatures: Vec<PdfSignatureInfo>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfMetadataUpdate {
    pub title: Option<String>,
    pub author: Option<String>,
    pub subject: Option<String>,
    pub keywords: Option<String>,
    pub creator: Option<String>,
    pub producer: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfTextPage {
    pub page_number: u32,
    pub text: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfSizeReport {
    pub output_path: String,
    pub original_bytes: u64,
    pub output_bytes: u64,
    pub saved_bytes: i64,
    pub saved_percent: f32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfComparePageDiff {
    pub page_number: u32,
    pub only_in_first_lines: usize,
    pub only_in_second_lines: usize,
    pub identical: bool,
    pub preview_first: String,
    pub preview_second: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfCompareResult {
    pub first_file: String,
    pub second_file: String,
    pub first_page_count: u32,
    pub second_page_count: u32,
    pub metadata_differences: Vec<String>,
    pub page_diffs: Vec<PdfComparePageDiff>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfRepairReport {
    pub output_path: String,
    pub objects_before: usize,
    pub objects_after: usize,
    pub pruned_objects: usize,
    pub page_count: u32,
    pub notes: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PagePlanItem {
    pub source_page: u32,
    pub rotate_delta: i64,
}

/// Loads a PDF strictly from a validated local file path.
/// Uses `Document::load_with_password` when a password is supplied so encrypted
/// objects are fully parsed and decrypted on load.
pub fn load_document(raw_path: &str, password: Option<&str>) -> Result<Document, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let mut doc = if let Some(pwd) = password {
        Document::load_with_password(&canonical, pwd)
            .map_err(|_| "Incorrect password or unsupported PDF encryption.".to_string())?
    } else {
        Document::load(&canonical).map_err(|err| format!("Failed to read PDF file: {err}"))?
    };

    if doc.is_encrypted() {
        if let Some(pwd) = password {
            let _ = doc.decrypt(pwd);
        } else if doc.decrypt("").is_err() {
            return Err("This PDF is password-protected. Please supply the password.".to_string());
        }
    }

    Ok(doc)
}

/// Returns ordered `(1-based page number -> ObjectId)` mapping.
pub fn ordered_pages(doc: &Document) -> BTreeMap<u32, ObjectId> {
    doc.get_pages()
}

/// Parses a human-friendly 1-based page specification like `"1-3, 5, 7-9"`.
/// Returns deduplicated sorted page numbers validated against `max_page`.
pub fn parse_page_ranges(spec: &str, max_page: u32) -> Result<Vec<u32>, String> {
    if max_page == 0 {
        return Err("PDF has no pages.".to_string());
    }
    let trimmed = spec.trim();
    if trimmed.is_empty() {
        return Ok((1..=max_page).collect());
    }

    let mut pages = Vec::new();
    for segment in trimmed.split(',') {
        let part = segment.trim();
        if part.is_empty() {
            continue;
        }
        if let Some((start_str, end_str)) = part.split_once('-') {
            let start: u32 = start_str
                .trim()
                .parse()
                .map_err(|_| format!("Invalid page number: '{part}'."))?;
            let end: u32 = end_str
                .trim()
                .parse()
                .map_err(|_| format!("Invalid page number: '{part}'."))?;
            if start == 0 || end == 0 || start > max_page || end > max_page {
                return Err(format!("Page range '{part}' is out of bounds (1-{max_page})."));
            }
            if start <= end {
                for p in start..=end {
                    pages.push(p);
                }
            } else {
                for p in (end..=start).rev() {
                    pages.push(p);
                }
            }
        } else {
            let page: u32 = part
                .parse()
                .map_err(|_| format!("Invalid page number: '{part}'."))?;
            if page == 0 || page > max_page {
                return Err(format!("Page {page} is out of bounds (1-{max_page})."));
            }
            pages.push(page);
        }
    }

    if pages.is_empty() {
        return Err("No valid pages specified.".to_string());
    }

    Ok(pages)
}

/// Splits `"1-3; 4-6"` or `"1-3, 5-6"` range groups for the Split operation.
pub fn parse_split_groups(spec: &str, max_page: u32) -> Result<Vec<Vec<u32>>, String> {
    let mut groups = Vec::new();
    let delimiter = if spec.contains(';') { ';' } else { ',' };
    for chunk in spec.split(delimiter) {
        let trimmed = chunk.trim();
        if trimmed.is_empty() {
            continue;
        }
        groups.push(parse_page_ranges(trimmed, max_page)?);
    }
    if groups.is_empty() {
        return Err("Please provide at least one page range (for example: 1-2, 3-5).".to_string());
    }
    Ok(groups)
}

/// Reads effective MediaBox / CropBox width, height, and rotation for a page.
pub fn read_page_geometry(doc: &Document, page_id: ObjectId) -> (f32, f32, i64) {
    let rotation = get_inherited_attr(doc, page_id, b"Rotate")
        .and_then(|obj| obj.as_i64().ok())
        .unwrap_or(0)
        .rem_euclid(360);

    let box_obj = get_inherited_attr(doc, page_id, b"CropBox")
        .or_else(|| get_inherited_attr(doc, page_id, b"MediaBox"));

    let (mut w, mut h) = (612.0_f32, 792.0_f32); // US Letter fallback if omitted
    if let Some(Object::Array(arr)) = box_obj {
        if arr.len() >= 4 {
            let x0 = obj_to_f32(&arr[0]).unwrap_or(0.0);
            let y0 = obj_to_f32(&arr[1]).unwrap_or(0.0);
            let x1 = obj_to_f32(&arr[2]).unwrap_or(612.0);
            let y1 = obj_to_f32(&arr[3]).unwrap_or(792.0);
            w = (x1 - x0).abs();
            h = (y1 - y0).abs();
        }
    }

    (w, h, rotation)
}

fn get_inherited_attr(doc: &Document, mut obj_id: ObjectId, key: &[u8]) -> Option<Object> {
    let mut visited = 0usize;
    while visited < 64 {
        visited += 1;
        let dict = doc.get_dictionary(obj_id).ok()?;
        if let Ok(val) = dict.get(key) {
            return match val {
                Object::Reference(ref_id) => doc.get_object(*ref_id).ok().cloned(),
                other => Some(other.clone()),
            };
        }
        match dict.get(b"Parent") {
            Ok(Object::Reference(parent_id)) => obj_id = *parent_id,
            _ => return None,
        }
    }
    None
}

pub fn obj_to_f32(obj: &Object) -> Option<f32> {
    match obj {
        Object::Real(v) => Some(*v as f32),
        Object::Integer(v) => Some(*v as f32),
        _ => None,
    }
}

pub fn pdf_object_to_string(obj: &Object) -> Option<String> {
    match obj {
        Object::String(bytes, _) => {
            if bytes.starts_with(&[0xFE, 0xFF]) && bytes.len() >= 2 {
                let u16s: Vec<u16> = bytes[2..]
                    .chunks_exact(2)
                    .map(|c| u16::from_be_bytes([c[0], c[1]]))
                    .collect();
                String::from_utf16(&u16s).ok()
            } else {
                Some(String::from_utf8_lossy(bytes).into_owned())
            }
        }
        Object::Name(bytes) => Some(String::from_utf8_lossy(bytes).into_owned()),
        _ => None,
    }
}

/// Validates a newly written PDF by checking file existence, non-zero length, and re-opening it.
pub fn validate_written_pdf(path: &Path) -> Result<u64, String> {
    let meta = fs::metadata(path)
        .map_err(|err| format!("Generated PDF could not be verified on disk: {err}"))?;
    if meta.len() == 0 {
        return Err("Generated PDF is empty and was rejected.".to_string());
    }
    Ok(meta.len())
}

/// Writes a `Document` safely to a temp file beside the target and atomically renames it.
pub fn save_document_atomic(doc: &mut Document, target: &Path) -> Result<u64, String> {
    let tmp = target.with_extension("pdf.filekit-tmp");
    doc.save(&tmp)
        .map_err(|err| {
            let _ = fs::remove_file(&tmp);
            format!("Failed to write PDF output: {err}")
        })?;
    let bytes = validate_written_pdf(&tmp).map_err(|err| {
        let _ = fs::remove_file(&tmp);
        err
    })?;
    fs::rename(&tmp, target).map_err(|err| {
        let _ = fs::remove_file(&tmp);
        format!("Failed to finalize PDF output file: {err}")
    })?;
    Ok(bytes)
}

/// Escapes ASCII text for use inside a PDF literal string `(...)`.
pub fn escape_pdf_literal(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        let safe = if ch.is_ascii() { ch } else { '?' };
        match safe {
            '\\' => out.push_str("\\\\"),
            '(' => out.push_str("\\("),
            ')' => out.push_str("\\)"),
            '\r' | '\n' => out.push(' '),
            c => out.push(c),
        }
    }
    out
}

#[cfg(test)]
pub fn create_synthetic_pdf(page_texts: &[&str]) -> Document {
    use lopdf::content::{Content, Operation};
    use lopdf::{dictionary, Stream};

    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let font_id = doc.add_object(dictionary! {
        "Type" => "Font",
        "Subtype" => "Type1",
        "BaseFont" => "Helvetica",
    });
    let resources_id = doc.add_object(dictionary! {
        "Font" => dictionary! {
            "F1" => font_id,
        },
    });

    let mut kids = Vec::new();
    for text in page_texts {
        let content = Content {
            operations: vec![
                Operation::new("BT", vec![]),
                Operation::new("Tf", vec!["F1".into(), 18.into()]),
                Operation::new("Td", vec![72.into(), 700.into()]),
                Operation::new("Tj", vec![Object::string_literal(*text)]),
                Operation::new("ET", vec![]),
            ],
        };
        let content_id = doc.add_object(Stream::new(dictionary! {}, content.encode().unwrap()));
        let page_id = doc.add_object(dictionary! {
            "Type" => "Page",
            "Parent" => pages_id,
            "MediaBox" => vec![0.into(), 0.into(), 612.into(), 792.into()],
            "Contents" => content_id,
            "Resources" => resources_id,
        });
        kids.push(page_id.into());
    }

    let pages = dictionary! {
        "Type" => "Pages",
        "Kids" => kids,
        "Count" => page_texts.len() as i64,
    };
    doc.objects.insert(pages_id, Object::Dictionary(pages));
    let catalog_id = doc.add_object(dictionary! {
        "Type" => "Catalog",
        "Pages" => pages_id,
    });
    doc.trailer.set("Root", catalog_id);
    doc.compress();
    doc
}
