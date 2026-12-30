pub mod convert;
pub mod office;
pub mod spreadsheet;
pub mod text_md;
#[cfg(test)]
mod tests;

use crate::security::path_validation::validate_existing_file;
use crate::services::pdf::{escape_pdf_literal, save_document_atomic};
use lopdf::content::{Content, Operation};
use lopdf::{dictionary, Document, Object, Stream};
use serde::Serialize;
use std::fs::File;
use std::io::Read;
use std::path::Path;
use zip::ZipArchive;

pub const MAX_XML_ENTRY_BYTES: u64 = 32 * 1024 * 1024; // 32 MiB XML bomb guard

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UnifiedDocInfo {
    pub path: String,
    pub file_name: String,
    pub format: String,
    pub file_size_bytes: u64,
    pub title: Option<String>,
    pub author: Option<String>,
    pub created_at: Option<String>,
    pub modified_at: Option<String>,
    pub word_count: Option<usize>,
    pub char_count: Option<usize>,
    pub page_count: Option<usize>,
    pub sheet_count: Option<usize>,
    pub slide_count: Option<usize>,
    pub embedded_image_count: Option<usize>,
    pub hyperlink_count: Option<usize>,
    pub text_preview: String,
    pub notes: Vec<String>,
}

/// Safely reads a UTF-8 XML/text entry from a ZIP-based Office/EPUB archive with size limit.
pub fn read_zip_entry_string(archive: &mut ZipArchive<File>, name: &str) -> Result<String, String> {
    let entry = archive
        .by_name(name)
        .map_err(|_| format!("Entry '{name}' not found in document container."))?;
    if entry.size() > MAX_XML_ENTRY_BYTES {
        return Err(format!("XML entry '{name}' exceeds safe 32 MiB size limit."));
    }
    let mut limited = entry.take(MAX_XML_ENTRY_BYTES + 1);
    let mut buf = String::new();
    limited
        .read_to_string(&mut buf)
        .map_err(|e| format!("Failed reading UTF-8 entry '{name}': {e}"))?;
    if buf.len() as u64 > MAX_XML_ENTRY_BYTES {
        return Err(format!("Entry '{name}' exceeded safe decompression limit."));
    }
    Ok(buf)
}

pub fn count_words(text: &str) -> usize {
    text.split_whitespace().count()
}

pub fn escape_html(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            c => out.push(c),
        }
    }
    out
}

/// Renders plain text lines into a clean multi-page PDF reusing `lopdf` (shared Phase 2 engine).
pub fn write_text_to_pdf(title: &str, text: &str, output_path: &Path) -> Result<u64, String> {
    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let font_id = doc.add_object(dictionary! {
        "Type" => "Font",
        "Subtype" => "Type1",
        "BaseFont" => "Helvetica",
    });
    let resources_id = doc.add_object(dictionary! {
        "Font" => dictionary! { "F1" => font_id },
    });

    // Word-wrap to ~86 ASCII chars per line for A4 margins.
    let mut lines = Vec::new();
    for para in text.lines() {
        if para.trim().is_empty() {
            lines.push(String::new());
            continue;
        }
        let mut current = String::new();
        for word in para.split_whitespace() {
            if current.is_empty() {
                current.push_str(word);
            } else if current.len() + 1 + word.len() <= 86 {
                current.push(' ');
                current.push_str(word);
            } else {
                lines.push(current);
                current = word.to_string();
            }
        }
        if !current.is_empty() {
            lines.push(current);
        }
    }
    if lines.is_empty() {
        lines.push(String::new());
    }

    let lines_per_page = 50usize;
    let mut kids = Vec::new();
    for chunk in lines.chunks(lines_per_page) {
        let mut ops = vec![
            Operation::new("BT", vec![]),
            Operation::new("Tf", vec!["F1".into(), 10.5.into()]),
            Operation::new("Td", vec![50.into(), 785.into()]),
            Operation::new("TL", vec![14.0.into()]),
        ];
        for line in chunk {
            let escaped = escape_pdf_literal(line);
            ops.push(Operation::new("Tj", vec![Object::string_literal(escaped)]));
            ops.push(Operation::new("T*", vec![]));
        }
        ops.push(Operation::new("ET", vec![]));

        let content = Content { operations: ops };
        let content_id = doc.add_object(Stream::new(
            dictionary! {},
            content.encode().map_err(|e| e.to_string())?,
        ));
        let page_id = doc.add_object(dictionary! {
            "Type" => "Page",
            "Parent" => pages_id,
            "MediaBox" => vec![0.into(), 0.into(), 595.28.into(), 841.89.into()],
            "Contents" => content_id,
            "Resources" => resources_id,
        });
        kids.push(page_id.into());
    }

    doc.objects.insert(
        pages_id,
        Object::Dictionary(dictionary! {
            "Type" => "Pages",
            "Kids" => kids.clone(),
            "Count" => kids.len() as i64,
        }),
    );
    let catalog_id = doc.add_object(dictionary! {
        "Type" => "Catalog",
        "Pages" => pages_id,
    });
    doc.trailer.set("Root", catalog_id);
    if !title.trim().is_empty() {
        let info_id = doc.add_object(dictionary! {
            "Title" => Object::string_literal(escape_pdf_literal(title.trim())),
            "Creator" => Object::string_literal("FileKit Document Toolkit"),
        });
        doc.trailer.set("Info", info_id);
    }
    doc.compress();
    save_document_atomic(&mut doc, output_path)
}

pub fn check_office_file(raw_path: &str) -> Result<std::path::PathBuf, String> {
    validate_existing_file(raw_path).map_err(|e| e.to_string())
}
