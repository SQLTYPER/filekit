use super::office::{
    docx_to_html, docx_to_markdown, extract_epub_text, extract_odt_text, extract_rtf_text,
    inspect_docx, inspect_pptx, strip_html_tags,
};
use super::spreadsheet::{csv_to_xlsx, inspect_spreadsheet, parse_delim, spreadsheet_to_delimited};
use super::text_md::{analyze_markdown, html_to_markdown, wrap_html_document};
use super::{check_office_file, count_words, write_text_to_pdf, UnifiedDocInfo};
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, OverwritePolicy,
};
use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConvertResult {
    pub output_path: String,
    pub output_bytes: u64,
    pub note: Option<String>,
}

/// Unified read-only inspector across DOCX, PPTX, ODT, EPUB, RTF, XLSX/XLS/ODS, CSV/TSV, MD, HTML, TXT.
pub fn inspect_any_document(raw_path: &str) -> Result<UnifiedDocInfo, String> {
    let canonical = check_office_file(raw_path)?;
    let size = fs::metadata(&canonical).map(|m| m.len()).unwrap_or(0);
    let file_name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let ext = canonical
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    let base = UnifiedDocInfo {
        path: strip_verbatim_prefix(&canonical),
        file_name: file_name.clone(),
        format: ext.to_uppercase(),
        file_size_bytes: size,
        title: None,
        author: None,
        created_at: None,
        modified_at: None,
        word_count: None,
        char_count: None,
        page_count: None,
        sheet_count: None,
        slide_count: None,
        embedded_image_count: None,
        hyperlink_count: None,
        text_preview: String::new(),
        notes: Vec::new(),
    };

    match ext.as_str() {
        "docx" => {
            let info = inspect_docx(raw_path)?;
            Ok(UnifiedDocInfo {
                title: info.metadata.title,
                author: info.metadata.author,
                created_at: info.metadata.created,
                modified_at: info.metadata.modified,
                word_count: Some(info.word_count),
                char_count: Some(info.char_count),
                embedded_image_count: Some(info.embedded_image_count),
                hyperlink_count: Some(info.hyperlink_count),
                text_preview: info.paragraphs.join("\n").chars().take(1200).collect(),
                notes: vec![
                    format!("{} paragraphs, {} headings, {} tables, {} comments.", info.paragraph_count, info.heading_count, info.table_count, info.comment_count),
                ],
                ..base
            })
        }
        "pptx" => {
            let info = inspect_pptx(raw_path)?;
            let preview: String = info
                .slides
                .iter()
                .map(|s| format!("[Slide {}] {}", s.slide_number, s.texts.join(" ")))
                .collect::<Vec<_>>()
                .join("\n");
            Ok(UnifiedDocInfo {
                slide_count: Some(info.slide_count),
                embedded_image_count: Some(info.embedded_image_count),
                word_count: Some(info.word_count),
                text_preview: preview.chars().take(1200).collect(),
                ..base
            })
        }
        "xlsx" | "xls" | "ods" => {
            let info = inspect_spreadsheet(raw_path)?;
            Ok(UnifiedDocInfo {
                sheet_count: Some(info.sheet_count),
                notes: info
                    .sheets
                    .iter()
                    .map(|s| format!("Sheet '{}': {} rows × {} cols ({} formulas)", s.name, s.rows, s.cols, s.formula_count))
                    .collect(),
                ..base
            })
        }
        "odt" => {
            let text = extract_odt_text(raw_path)?;
            Ok(UnifiedDocInfo {
                word_count: Some(count_words(&text)),
                char_count: Some(text.chars().count()),
                text_preview: text.chars().take(1200).collect(),
                ..base
            })
        }
        "epub" => {
            let (text, chapters) = extract_epub_text(raw_path)?;
            Ok(UnifiedDocInfo {
                word_count: Some(count_words(&text)),
                char_count: Some(text.chars().count()),
                text_preview: text.chars().take(1200).collect(),
                notes: vec![format!("{chapters} XHTML chapter file(s) extracted.")],
                ..base
            })
        }
        "rtf" => {
            let text = extract_rtf_text(raw_path)?;
            Ok(UnifiedDocInfo {
                word_count: Some(count_words(&text)),
                char_count: Some(text.chars().count()),
                text_preview: text.chars().take(1200).collect(),
                notes: vec!["Basic RTF control-word stripping.".to_string()],
                ..base
            })
        }
        _ => {
            let text = fs::read_to_string(&canonical)
                .map_err(|e| format!("Unable to read document as UTF-8 text: {e}"))?;
            Ok(UnifiedDocInfo {
                word_count: Some(count_words(&text)),
                char_count: Some(text.chars().count()),
                text_preview: text.chars().take(1200).collect(),
                ..base
            })
        }
    }
}

/// Converts between supported document formats honestly, reusing the Phase 2 `lopdf` engine for PDFs.
pub fn convert_document(
    raw_path: &str,
    target_format: &str,
    output_dir: &str,
    output_name: &str,
    overwrite_policy: OverwritePolicy,
) -> Result<ConvertResult, String> {
    let canonical = check_office_file(raw_path)?;
    let src_ext = canonical
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let dst = target_format.trim().trim_start_matches('.').to_lowercase();
    let target = resolve_safe_output_path(output_dir, output_name, overwrite_policy)
        .map_err(|e| e.to_string())?;

    let mut note: Option<String> = None;

    match (src_ext.as_str(), dst.as_str()) {
        ("docx", "txt") => {
            let info = inspect_docx(raw_path)?;
            fs::write(&target, info.paragraphs.join("\n\n")).map_err(|e| e.to_string())?;
        }
        ("docx", "html") => {
            let info = inspect_docx(raw_path)?;
            fs::write(&target, docx_to_html(&info)).map_err(|e| e.to_string())?;
            note = Some("Basic structure & tables preserved; complex Word styling omitted.".into());
        }
        ("docx", "md") => {
            let info = inspect_docx(raw_path)?;
            fs::write(&target, docx_to_markdown(&info)).map_err(|e| e.to_string())?;
        }
        ("docx", "pdf") => {
            if try_libreoffice_pdf(&canonical, &target).is_ok() {
                note = Some("High-fidelity conversion via local LibreOffice.".into());
            } else {
                let info = inspect_docx(raw_path)?;
                write_text_to_pdf(
                    info.metadata.title.as_deref().unwrap_or(&info.file_name),
                    &info.paragraphs.join("\n\n"),
                    &target,
                )?;
                note = Some("Text-layout PDF generated via pure Rust (install LibreOffice for full visual layout).".into());
            }
        }
        ("pptx", "txt") => {
            let info = inspect_pptx(raw_path)?;
            let text = info
                .slides
                .iter()
                .map(|s| format!("--- Slide {} ---\n{}\n{}", s.slide_number, s.texts.join("\n"), if s.notes.is_empty() { "".into() } else { format!("Notes: {}", s.notes) }))
                .collect::<Vec<_>>()
                .join("\n\n");
            fs::write(&target, text).map_err(|e| e.to_string())?;
        }
        ("pptx", "md") => {
            let info = inspect_pptx(raw_path)?;
            let md = info
                .slides
                .iter()
                .map(|s| format!("## Slide {}\n\n{}\n", s.slide_number, s.texts.join("\n\n")))
                .collect::<Vec<_>>()
                .join("\n");
            fs::write(&target, md).map_err(|e| e.to_string())?;
        }
        ("pptx", "pdf") => {
            if try_libreoffice_pdf(&canonical, &target).is_ok() {
                note = Some("High-fidelity conversion via local LibreOffice.".into());
            } else {
                let info = inspect_pptx(raw_path)?;
                let text = info
                    .slides
                    .iter()
                    .map(|s| format!("Slide {}\n{}", s.slide_number, s.texts.join("\n")))
                    .collect::<Vec<_>>()
                    .join("\n\n");
                write_text_to_pdf(&info.file_name, &text, &target)?;
                note = Some("Text-only slide PDF generated (install LibreOffice for visual slides).".into());
            }
        }
        ("md" | "markdown", "html") => {
            let raw = fs::read_to_string(&canonical).map_err(|e| e.to_string())?;
            let analysis = analyze_markdown(&raw);
            fs::write(&target, wrap_html_document("Document", &analysis.safe_html)).map_err(|e| e.to_string())?;
        }
        ("md" | "markdown", "txt") => {
            let raw = fs::read_to_string(&canonical).map_err(|e| e.to_string())?;
            let analysis = analyze_markdown(&raw);
            fs::write(&target, strip_html_tags(&analysis.safe_html)).map_err(|e| e.to_string())?;
        }
        ("md" | "markdown", "pdf") => {
            let raw = fs::read_to_string(&canonical).map_err(|e| e.to_string())?;
            write_text_to_pdf("Markdown Export", &raw, &target)?;
            note = Some("Clean text PDF via pure-Rust lopdf.".into());
        }
        ("html" | "htm", "md") => {
            let raw = fs::read_to_string(&canonical).map_err(|e| e.to_string())?;
            fs::write(&target, html_to_markdown(&raw)).map_err(|e| e.to_string())?;
        }
        ("html" | "htm", "txt") => {
            let raw = fs::read_to_string(&canonical).map_err(|e| e.to_string())?;
            fs::write(&target, strip_html_tags(&raw)).map_err(|e| e.to_string())?;
        }
        ("html" | "htm", "pdf") => {
            let raw = fs::read_to_string(&canonical).map_err(|e| e.to_string())?;
            write_text_to_pdf("HTML Export", &strip_html_tags(&raw), &target)?;
            note = Some("Plain-text PDF via pure-Rust lopdf (CSS layouts omitted).".into());
        }
        ("txt", "pdf") => {
            let raw = fs::read_to_string(&canonical).map_err(|e| e.to_string())?;
            write_text_to_pdf("Text Export", &raw, &target)?;
        }
        ("odt", "txt") => {
            fs::write(&target, extract_odt_text(raw_path)?).map_err(|e| e.to_string())?;
        }
        ("rtf", "txt") => {
            fs::write(&target, extract_rtf_text(raw_path)?).map_err(|e| e.to_string())?;
        }
        ("epub", "txt") => {
            let (text, _) = extract_epub_text(raw_path)?;
            fs::write(&target, text).map_err(|e| e.to_string())?;
        }
        ("xlsx" | "xls" | "ods", "csv") => {
            spreadsheet_to_delimited(raw_path, None, &target, b',')?;
        }
        ("xlsx" | "xls" | "ods", "tsv") => {
            spreadsheet_to_delimited(raw_path, None, &target, b'\t')?;
        }
        ("xlsx" | "xls" | "ods", "pdf") => {
            if try_libreoffice_pdf(&canonical, &target).is_ok() {
                note = Some("High-fidelity conversion via local LibreOffice.".into());
            } else {
                let info = inspect_spreadsheet(raw_path)?;
                let mut text = String::new();
                for sheet in &info.sheets {
                    text.push_str(&format!("=== Sheet: {} ({} rows x {} cols) ===\n", sheet.name, sheet.rows, sheet.cols));
                    for row in &sheet.preview_rows {
                        text.push_str(&row.join(" | "));
                        text.push('\n');
                    }
                    if sheet.rows > sheet.preview_rows.len() {
                        text.push_str(&format!("... ({} additional rows omitted in preview PDF)\n", sheet.rows - sheet.preview_rows.len()));
                    }
                    text.push('\n');
                }
                write_text_to_pdf(&info.file_name, &text, &target)?;
                note = Some("Tabular preview PDF generated (up to 50 rows/sheet; install LibreOffice for full grid layout).".into());
            }
        }
        ("csv", "xlsx") => {
            csv_to_xlsx(raw_path, b',', &target)?;
        }
        ("tsv", "xlsx") => {
            csv_to_xlsx(raw_path, parse_delim("tsv"), &target)?;
        }
        _ => {
            return Err(format!(
                "Conversion from .{} to .{} is not supported locally yet.",
                src_ext, dst
            ));
        }
    }

    let output_bytes = fs::metadata(&target).map(|m| m.len()).unwrap_or(0);
    Ok(ConvertResult {
        output_path: strip_verbatim_prefix(&target),
        output_bytes,
        note,
    })
}

pub fn find_libreoffice() -> Option<PathBuf> {
    let candidates = [
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
    ];
    for c in candidates {
        let p = PathBuf::from(c);
        if p.is_file() {
            return Some(p);
        }
    }
    None
}

fn try_libreoffice_pdf(input: &PathBuf, target: &PathBuf) -> Result<(), String> {
    let soffice = find_libreoffice().ok_or_else(|| "LibreOffice not installed".to_string())?;
    let parent = target.parent().ok_or_else(|| "Missing output dir".to_string())?;
    let stage_dir = parent.join(".filekit-lo-tmp");
    let _ = fs::remove_dir_all(&stage_dir);
    fs::create_dir_all(&stage_dir).map_err(|e| e.to_string())?;

    let status = Command::new(soffice)
        .arg("--headless")
        .arg("--convert-to")
        .arg("pdf")
        .arg("--outdir")
        .arg(&stage_dir)
        .arg(input)
        .status()
        .map_err(|e| {
            let _ = fs::remove_dir_all(&stage_dir);
            e.to_string()
        })?;
    if !status.success() {
        let _ = fs::remove_dir_all(&stage_dir);
        return Err("LibreOffice conversion exited non-zero.".to_string());
    }

    let produced = input
        .file_stem()
        .map(|s| stage_dir.join(format!("{}.pdf", s.to_string_lossy())))
        .filter(|p| p.is_file());
    let Some(pdf_path) = produced else {
        let _ = fs::remove_dir_all(&stage_dir);
        return Err("LibreOffice did not produce expected PDF output.".to_string());
    };
    let rename_res = fs::rename(&pdf_path, target).map_err(|e| e.to_string());
    let _ = fs::remove_dir_all(&stage_dir);
    rename_res
}
