use super::{check_office_file, count_words, escape_html, read_zip_entry_string};
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, OverwritePolicy,
};
use quick_xml::events::Event;
use quick_xml::Reader;
use serde::Serialize;
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocxMetadata {
    pub title: Option<String>,
    pub author: Option<String>,
    pub subject: Option<String>,
    pub created: Option<String>,
    pub modified: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocxInspection {
    pub path: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub metadata: DocxMetadata,
    pub paragraph_count: usize,
    pub heading_count: usize,
    pub table_count: usize,
    pub embedded_image_count: usize,
    pub hyperlink_count: usize,
    pub comment_count: usize,
    pub word_count: usize,
    pub char_count: usize,
    pub headings: Vec<String>,
    pub paragraphs: Vec<String>,
    pub tables: Vec<Vec<Vec<String>>>,
    pub hyperlinks: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PptxSlide {
    pub slide_number: usize,
    pub texts: Vec<String>,
    pub notes: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PptxInspection {
    pub path: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub slide_count: usize,
    pub embedded_image_count: usize,
    pub word_count: usize,
    pub slides: Vec<PptxSlide>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocxReplaceReport {
    pub output_path: String,
    pub replacements: usize,
}

/// Inspects a DOCX document via targeted streaming XML parsing.
pub fn inspect_docx(raw_path: &str) -> Result<DocxInspection, String> {
    let canonical = check_office_file(raw_path)?;
    let size = fs::metadata(&canonical).map(|m| m.len()).unwrap_or(0);
    let file_name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();

    let file = File::open(&canonical).map_err(|e| format!("Failed opening DOCX: {e}"))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Invalid DOCX container: {e}"))?;

    let mut embedded_images = 0usize;
    let mut has_comments = false;
    for i in 0..archive.len() {
        if let Ok(entry) = archive.by_index_raw(i) {
            if let Ok(name) = entry.name() {
                if name.starts_with("word/media/") && !entry.is_dir() {
                    embedded_images += 1;
                }
                if name == "word/comments.xml" {
                    has_comments = true;
                }
            }
        }
    }

    let doc_xml = read_zip_entry_string(&mut archive, "word/document.xml")?;
    let (paragraphs, headings, tables) = parse_docx_body(&doc_xml)?;
    let core_xml = read_zip_entry_string(&mut archive, "docProps/core.xml").ok();
    let metadata = core_xml
        .as_deref()
        .map(parse_core_properties)
        .unwrap_or(DocxMetadata {
            title: None,
            author: None,
            subject: None,
            created: None,
            modified: None,
        });

    let rels_xml = read_zip_entry_string(&mut archive, "word/_rels/document.xml.rels").ok();
    let hyperlinks = rels_xml
        .as_deref()
        .map(parse_hyperlinks_from_rels)
        .unwrap_or_default();

    let comment_count = if has_comments {
        read_zip_entry_string(&mut archive, "word/comments.xml")
            .map(|xml| xml.matches("<w:comment ").count())
            .unwrap_or(0)
    } else {
        0
    };

    let all_text = paragraphs.join("\n");
    let word_count = count_words(&all_text);
    let char_count = all_text.chars().count();

    Ok(DocxInspection {
        path: strip_verbatim_prefix(&canonical),
        file_name,
        file_size_bytes: size,
        metadata,
        paragraph_count: paragraphs.len(),
        heading_count: headings.len(),
        table_count: tables.len(),
        embedded_image_count: embedded_images,
        hyperlink_count: hyperlinks.len(),
        comment_count,
        word_count,
        char_count,
        headings,
        paragraphs,
        tables,
        hyperlinks,
    })
}

/// Targeted XML text find-and-replace inside `word/document.xml`, copying all other
/// DOCX parts verbatim so styles, headers, images, and relationships remain intact.
pub fn docx_find_replace(
    raw_path: &str,
    output_path: &Path,
    find: &str,
    replace: &str,
    remove_comments: bool,
) -> Result<DocxReplaceReport, String> {
    if find.is_empty() && !remove_comments {
        return Err("Enter text to find (or enable Remove comments).".to_string());
    }

    let canonical = check_office_file(raw_path)?;
    let src_file = File::open(&canonical).map_err(|e| format!("Failed opening DOCX: {e}"))?;
    let mut reader = ZipArchive::new(src_file).map_err(|e| format!("Invalid DOCX: {e}"))?;
    let tmp = output_path.with_extension("docx.filekit-tmp");
    let mut replacements = 0usize;

    let res: Result<(), String> = (|| {
        let out_file = File::create(&tmp).map_err(|e| e.to_string())?;
        let mut writer = ZipWriter::new(out_file);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        for i in 0..reader.len() {
            let mut entry = reader.by_index(i).map_err(|e| e.to_string())?;
            let name = entry.name().map_err(|e| e.to_string())?.into_owned();
            if remove_comments && name == "word/comments.xml" {
                continue;
            }
            if entry.is_dir() {
                writer.add_directory(&name, opts).map_err(|e| e.to_string())?;
                continue;
            }
            if name == "word/document.xml" && !find.is_empty() {
                let mut xml = String::new();
                entry.read_to_string(&mut xml).map_err(|e| e.to_string())?;
                let (updated, count) = replace_in_xml_text_nodes(&xml, find, replace)?;
                replacements = count;
                writer.start_file(&name, opts).map_err(|e| e.to_string())?;
                writer.write_all(updated.as_bytes()).map_err(|e| e.to_string())?;
            } else {
                writer.start_file(&name, opts).map_err(|e| e.to_string())?;
                io::copy(&mut entry, &mut writer).map_err(|e| e.to_string())?;
            }
        }
        writer.finish().map_err(|e| e.to_string())?;
        Ok(())
    })();

    if let Err(err) = res {
        let _ = fs::remove_file(&tmp);
        return Err(err);
    }
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;

    Ok(DocxReplaceReport {
        output_path: strip_verbatim_prefix(output_path),
        replacements,
    })
}

/// Extracts all embedded media files from DOCX (`word/media/*`) or PPTX (`ppt/media/*`).
pub fn extract_office_media(
    raw_path: &str,
    output_dir: &str,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    let canonical = check_office_file(raw_path)?;
    let file = File::open(&canonical).map_err(|e| e.to_string())?;
    let mut archive = ZipArchive::new(file).map_err(|e| e.to_string())?;
    let mut outputs = Vec::new();

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        let name = entry.name().map_err(|e| e.to_string())?.into_owned();
        if entry.is_dir() || !(name.starts_with("word/media/") || name.starts_with("ppt/media/")) {
            continue;
        }
        let base = Path::new(&name)
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| format!("media_{i}.bin"));
        let target = resolve_safe_output_path(output_dir, &base, overwrite_policy)
            .map_err(|e| e.to_string())?;
        let mut out = File::create(&target).map_err(|e| e.to_string())?;
        io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
        outputs.push(strip_verbatim_prefix(&target));
    }

    Ok(outputs)
}

/// Updates `docProps/core.xml` metadata (title, author, subject) in a new DOCX copy,
/// keeping every other archive part verbatim.
pub fn docx_update_metadata(
    raw_path: &str,
    output_path: &Path,
    title: &str,
    author: &str,
    subject: &str,
) -> Result<String, String> {
    let canonical = check_office_file(raw_path)?;
    let src_file = File::open(&canonical).map_err(|e| format!("Failed opening DOCX: {e}"))?;
    let mut reader = ZipArchive::new(src_file).map_err(|e| format!("Invalid DOCX: {e}"))?;
    let tmp = output_path.with_extension("docx.filekit-tmp");

    let new_core_xml = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\
<cp:coreProperties xmlns:cp=\"http://schemas.openxmlformats.org/package/2006/metadata/core-properties\" \
xmlns:dc=\"http://purl.org/dc/elements/1.1/\" \
xmlns:dcterms=\"http://purl.org/dc/terms/\">\
<dc:title>{}</dc:title>\
<dc:creator>{}</dc:creator>\
<dc:subject>{}</dc:subject>\
</cp:coreProperties>",
        escape_html(title.trim()),
        escape_html(author.trim()),
        escape_html(subject.trim()),
    );

    let res: Result<(), String> = (|| {
        let out_file = File::create(&tmp).map_err(|e| e.to_string())?;
        let mut writer = ZipWriter::new(out_file);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        let mut wrote_core = false;

        for i in 0..reader.len() {
            let mut entry = reader.by_index(i).map_err(|e| e.to_string())?;
            let name = entry.name().map_err(|e| e.to_string())?.into_owned();
            if entry.is_dir() {
                writer.add_directory(&name, opts).map_err(|e| e.to_string())?;
                continue;
            }
            writer.start_file(&name, opts).map_err(|e| e.to_string())?;
            if name == "docProps/core.xml" {
                writer
                    .write_all(new_core_xml.as_bytes())
                    .map_err(|e| e.to_string())?;
                wrote_core = true;
            } else {
                io::copy(&mut entry, &mut writer).map_err(|e| e.to_string())?;
            }
        }
        if !wrote_core {
            writer
                .start_file("docProps/core.xml", opts)
                .map_err(|e| e.to_string())?;
            writer
                .write_all(new_core_xml.as_bytes())
                .map_err(|e| e.to_string())?;
        }
        writer.finish().map_err(|e| e.to_string())?;
        Ok(())
    })();

    if let Err(err) = res {
        let _ = fs::remove_file(&tmp);
        return Err(err);
    }
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;
    Ok(strip_verbatim_prefix(output_path))
}

/// Exports every table found in a DOCX document as separate CSV files.
pub fn docx_extract_tables_csv(
    raw_path: &str,
    output_dir: &str,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    let info = inspect_docx(raw_path)?;
    if info.tables.is_empty() {
        return Ok(Vec::new());
    }
    let stem = Path::new(&info.file_name)
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "docx".to_string());
    let mut outputs = Vec::with_capacity(info.tables.len());
    for (idx, table) in info.tables.iter().enumerate() {
        let fname = format!("{stem}_table_{}.csv", idx + 1);
        let target = resolve_safe_output_path(output_dir, &fname, overwrite_policy)
            .map_err(|e| e.to_string())?;
        let mut wtr = csv::WriterBuilder::new()
            .flexible(true)
            .from_writer(File::create(&target).map_err(|e| e.to_string())?);
        for row in table {
            wtr.write_record(row).map_err(|e| e.to_string())?;
        }
        wtr.flush().map_err(|e| e.to_string())?;
        outputs.push(strip_verbatim_prefix(&target));
    }
    Ok(outputs)
}

/// Exports plain text extracted from a DOCX document to a `.txt` file.
pub fn docx_extract_text_file(raw_path: &str, output_path: &Path) -> Result<String, String> {
    let info = inspect_docx(raw_path)?;
    let tmp = output_path.with_extension("txt.filekit-tmp");
    fs::write(&tmp, info.paragraphs.join("\n\n")).map_err(|e| e.to_string())?;
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;
    Ok(strip_verbatim_prefix(output_path))
}

/// Inspects a PPTX presentation: slide count, per-slide text, speaker notes, and embedded media count.
pub fn inspect_pptx(raw_path: &str) -> Result<PptxInspection, String> {
    let canonical = check_office_file(raw_path)?;
    let size = fs::metadata(&canonical).map(|m| m.len()).unwrap_or(0);
    let file_name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();

    let file = File::open(&canonical).map_err(|e| format!("Failed opening PPTX: {e}"))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Invalid PPTX container: {e}"))?;

    let mut slide_entries: Vec<(usize, String)> = Vec::new();
    let mut embedded_images = 0usize;
    for i in 0..archive.len() {
        if let Ok(entry) = archive.by_index_raw(i) {
            if let Ok(name) = entry.name() {
                if name.starts_with("ppt/media/") && !entry.is_dir() {
                    embedded_images += 1;
                }
                if let Some(num_str) = name
                    .strip_prefix("ppt/slides/slide")
                    .and_then(|s| s.strip_suffix(".xml"))
                {
                    if let Ok(n) = num_str.parse::<usize>() {
                        slide_entries.push((n, name.into_owned()));
                    }
                }
            }
        }
    }
    slide_entries.sort_by_key(|(n, _)| *n);

    let mut slides = Vec::with_capacity(slide_entries.len());
    let mut total_words = 0usize;
    for (num, path) in slide_entries {
        let xml = read_zip_entry_string(&mut archive, &path).unwrap_or_default();
        let texts = extract_xml_tag_texts(&xml, "a:t");
        let notes_path = format!("ppt/notesSlides/notesSlide{num}.xml");
        let notes = read_zip_entry_string(&mut archive, &notes_path)
            .map(|nxml| extract_xml_tag_texts(&nxml, "a:t").join(" "))
            .unwrap_or_default();
        total_words += count_words(&texts.join(" ")) + count_words(&notes);
        slides.push(PptxSlide {
            slide_number: num,
            texts,
            notes,
        });
    }

    Ok(PptxInspection {
        path: strip_verbatim_prefix(&canonical),
        file_name,
        file_size_bytes: size,
        slide_count: slides.len(),
        embedded_image_count: embedded_images,
        word_count: total_words,
        slides,
    })
}

/// Extracts plain text from ODT (`content.xml`).
pub fn extract_odt_text(raw_path: &str) -> Result<String, String> {
    let canonical = check_office_file(raw_path)?;
    let file = File::open(&canonical).map_err(|e| e.to_string())?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Invalid ODT container: {e}"))?;
    let xml = read_zip_entry_string(&mut archive, "content.xml")?;
    Ok(extract_xml_tag_texts(&xml, "text:p").join("\n"))
}

/// Extracts plain text from EPUB spine XHTML files.
pub fn extract_epub_text(raw_path: &str) -> Result<(String, usize), String> {
    let canonical = check_office_file(raw_path)?;
    let file = File::open(&canonical).map_err(|e| e.to_string())?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Invalid EPUB container: {e}"))?;
    let mut html_entries = Vec::new();
    for i in 0..archive.len() {
        if let Ok(entry) = archive.by_index_raw(i) {
            if let Ok(name) = entry.name() {
                if name.ends_with(".xhtml") || name.ends_with(".html") {
                    html_entries.push(name.into_owned());
                }
            }
        }
    }
    html_entries.sort();
    let count = html_entries.len();
    let mut chunks = Vec::new();
    for name in html_entries {
        if let Ok(html) = read_zip_entry_string(&mut archive, &name) {
            let txt = strip_html_tags(&html);
            if !txt.trim().is_empty() {
                chunks.push(txt);
            }
        }
    }
    Ok((chunks.join("\n\n"), count))
}

/// Basic RTF control-word stripper returning plain text.
pub fn extract_rtf_text(raw_path: &str) -> Result<String, String> {
    let canonical = check_office_file(raw_path)?;
    let raw = fs::read_to_string(&canonical)
        .map_err(|e| format!("Failed reading RTF file: {e}"))?;
    let mut out = String::new();
    let mut chars = raw.chars().peekable();
    let mut depth = 0i32;

    while let Some(ch) = chars.next() {
        match ch {
            '{' => depth += 1,
            '}' => depth = (depth - 1).max(0),
            '\\' => {
                if let Some(&next) = chars.peek() {
                    if matches!(next, '\\' | '{' | '}') {
                        out.push(next);
                        chars.next();
                    } else if next == '\'' {
                        chars.next();
                        let _ = chars.next();
                        let _ = chars.next();
                    } else {
                        let mut word = String::new();
                        while let Some(&c) = chars.peek() {
                            if c.is_ascii_alphabetic() {
                                word.push(c);
                                chars.next();
                            } else {
                                break;
                            }
                        }
                        while let Some(&c) = chars.peek() {
                            if c.is_ascii_digit() || c == '-' {
                                chars.next();
                            } else {
                                break;
                            }
                        }
                        if chars.peek() == Some(&' ') {
                            chars.next();
                        }
                        if word == "par" || word == "line" {
                            out.push('\n');
                        } else if word == "tab" {
                            out.push('\t');
                        }
                    }
                }
            }
            '\r' | '\n' => {}
            other => {
                if depth <= 1 {
                    out.push(other);
                }
            }
        }
    }
    Ok(out.trim().to_string())
}

pub fn docx_to_html(info: &DocxInspection) -> String {
    let mut body = String::new();
    for p in &info.paragraphs {
        if info.headings.contains(p) {
            body.push_str(&format!("<h2>{}</h2>\n", escape_html(p)));
        } else {
            body.push_str(&format!("<p>{}</p>\n", escape_html(p)));
        }
    }
    for tbl in &info.tables {
        body.push_str("<table>\n");
        for row in tbl {
            body.push_str("<tr>");
            for cell in row {
                body.push_str(&format!("<td>{}</td>", escape_html(cell)));
            }
            body.push_str("</tr>\n");
        }
        body.push_str("</table>\n");
    }
    format!(
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>{}</title></head><body>\n{body}</body></html>",
        escape_html(info.metadata.title.as_deref().unwrap_or(&info.file_name))
    )
}

pub fn docx_to_markdown(info: &DocxInspection) -> String {
    let mut out = String::new();
    for p in &info.paragraphs {
        if info.headings.contains(p) {
            out.push_str(&format!("## {p}\n\n"));
        } else {
            out.push_str(&format!("{p}\n\n"));
        }
    }
    for tbl in &info.tables {
        for (ri, row) in tbl.iter().enumerate() {
            out.push_str(&format!("| {} |\n", row.join(" | ")));
            if ri == 0 {
                out.push_str(&format!("| {} |\n", vec!["---"; row.len()].join(" | ")));
            }
        }
        out.push('\n');
    }
    out
}

pub fn strip_html_tags(html: &str) -> String {
    let mut out = String::with_capacity(html.len());
    let mut in_tag = false;
    let mut in_script = false;
    let lower = html.to_lowercase();
    let bytes = html.as_bytes();
    let mut i = 0;

    while i < bytes.len() {
        if !in_tag && lower[i..].starts_with("<script") {
            in_script = true;
            in_tag = true;
        } else if in_script && lower[i..].starts_with("</script>") {
            in_script = false;
            i += "</script>".len();
            continue;
        } else if bytes[i] == b'<' {
            in_tag = true;
        } else if bytes[i] == b'>' {
            in_tag = false;
            out.push(' ');
        } else if !in_tag && !in_script {
            if let Some(ch) = html[i..].chars().next() {
                out.push(ch);
                i += ch.len_utf8();
                continue;
            }
        }
        i += 1;
    }

    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn parse_docx_body(xml: &str) -> Result<(Vec<String>, Vec<String>, Vec<Vec<Vec<String>>>), String> {
    let mut reader = Reader::from_str(xml);
    let mut paragraphs = Vec::new();
    let mut headings = Vec::new();
    let mut tables = Vec::new();

    let mut cur_para = String::new();
    let mut in_para = false;
    let mut is_heading = false;
    let mut in_text = false;

    let mut in_table = false;
    let mut cur_table: Vec<Vec<String>> = Vec::new();
    let mut cur_row: Vec<String> = Vec::new();
    let mut cur_cell = String::new();
    let mut in_cell = false;

    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) => match e.name().as_ref() {
                "w:p" => {
                    in_para = true;
                    is_heading = false;
                    cur_para.clear();
                }
                "w:t" => in_text = true,
                "w:tbl" => {
                    in_table = true;
                    cur_table.clear();
                }
                "w:tr" if in_table => cur_row.clear(),
                "w:tc" if in_table => {
                    in_cell = true;
                    cur_cell.clear();
                }
                _ => {}
            },
            Ok(Event::Empty(e)) if e.name().as_ref() == "w:pStyle" && in_para => {
                for attr in e.attributes().flatten() {
                    if attr.key.as_ref() == "w:val" {
                        let val = attr.value.to_lowercase();
                        if val.starts_with("heading") || val == "title" {
                            is_heading = true;
                        }
                    }
                }
            }
            Ok(Event::Text(e)) if in_text => {
                let decoded = e.as_ref();
                if in_para {
                    cur_para.push_str(decoded);
                }
                if in_cell {
                    cur_cell.push_str(decoded);
                }
            }
            Ok(Event::End(e)) => match e.name().as_ref() {
                "w:t" => in_text = false,
                "w:p" => {
                    in_para = false;
                    let trimmed = cur_para.trim().to_string();
                    if !trimmed.is_empty() && !in_table {
                        if is_heading {
                            headings.push(trimmed.clone());
                        }
                        paragraphs.push(trimmed);
                    }
                }
                "w:tc" if in_table => {
                    in_cell = false;
                    cur_row.push(cur_cell.trim().to_string());
                }
                "w:tr" if in_table => {
                    if !cur_row.is_empty() {
                        cur_table.push(cur_row.clone());
                    }
                }
                "w:tbl" => {
                    in_table = false;
                    if !cur_table.is_empty() {
                        tables.push(cur_table.clone());
                    }
                }
                _ => {}
            },
            Ok(Event::Eof) => break,
            Err(err) => return Err(format!("Malformed DOCX XML: {err}")),
            _ => {}
        }
    }

    Ok((paragraphs, headings, tables))
}

fn parse_core_properties(xml: &str) -> DocxMetadata {
    let read_tag = |tag: &str| -> Option<String> {
        let texts = extract_xml_tag_texts(xml, tag);
        texts.into_iter().next().filter(|s| !s.trim().is_empty())
    };
    DocxMetadata {
        title: read_tag("dc:title"),
        author: read_tag("dc:creator"),
        subject: read_tag("dc:subject"),
        created: read_tag("dcterms:created"),
        modified: read_tag("dcterms:modified"),
    }
}

fn parse_hyperlinks_from_rels(xml: &str) -> Vec<String> {
    let mut reader = Reader::from_str(xml);
    let mut links = Vec::new();
    loop {
        match reader.read_event() {
            Ok(Event::Empty(e)) | Ok(Event::Start(e)) if e.name().as_ref() == "Relationship" => {
                let mut is_link = false;
                let mut target = None;
                for attr in e.attributes().flatten() {
                    if attr.key.as_ref() == "Type" {
                        is_link = attr.value.ends_with("/hyperlink");
                    } else if attr.key.as_ref() == "Target" {
                        target = Some(attr.value.into_owned());
                    }
                }
                if is_link {
                    if let Some(t) = target {
                        links.push(t);
                    }
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    links
}

fn extract_xml_tag_texts(xml: &str, target_tag: &str) -> Vec<String> {
    let mut reader = Reader::from_str(xml);
    let mut inside = false;
    let mut out = Vec::new();
    let mut current = String::new();
    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) if e.name().as_ref() == target_tag => {
                inside = true;
                current.clear();
            }
            Ok(Event::Text(e)) if inside => {
                current.push_str(e.as_ref());
            }
            Ok(Event::End(e)) if e.name().as_ref() == target_tag => {
                inside = false;
                let trimmed = current.trim().to_string();
                if !trimmed.is_empty() {
                    out.push(trimmed);
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    out
}

fn replace_in_xml_text_nodes(xml: &str, find: &str, replace: &str) -> Result<(String, usize), String> {
    let mut reader = Reader::from_str(xml);
    let mut writer = quick_xml::Writer::new(Vec::new());
    let mut in_text = false;
    let mut count = 0usize;

    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) => {
                if e.name().as_ref() == "w:t" {
                    in_text = true;
                }
                writer.write_event(Event::Start(e)).map_err(|e| e.to_string())?;
            }
            Ok(Event::End(e)) => {
                if e.name().as_ref() == "w:t" {
                    in_text = false;
                }
                writer.write_event(Event::End(e)).map_err(|e| e.to_string())?;
            }
            Ok(Event::Text(e)) if in_text => {
                let text = e.as_ref();
                let matches = text.matches(find).count();
                if matches > 0 {
                    count += matches;
                    let replaced = text.replace(find, replace);
                    writer
                        .write_event(Event::Text(quick_xml::events::BytesText::new(&replaced)))
                        .map_err(|e| e.to_string())?;
                } else {
                    writer.write_event(Event::Text(e)).map_err(|e| e.to_string())?;
                }
            }
            Ok(Event::Eof) => break,
            Ok(other) => writer.write_event(other).map_err(|e| e.to_string())?,
            Err(err) => return Err(format!("XML parse error during replace: {err}")),
        }
    }

    let out = String::from_utf8(writer.into_inner()).map_err(|e| e.to_string())?;
    Ok((out, count))
}
