use super::{StructuredExtraction, UnifiedMetadataReport};
use crate::security::path_validation::{
    strip_verbatim_prefix, validate_existing_file, validate_relative_entry_path,
};
use crate::services::documents::convert::inspect_any_document;
use crate::services::documents::text_md::analyze_markdown;
use crate::services::file_detection::detect_file_type;
use crate::services::file_mgmt::{compute_file_hash, HashAlgorithm};
use crate::services::images::inspect::inspect_image;
use crate::services::media::probe::probe_media;
use crate::services::media::MediaEngineConfig;
use crate::services::pdf::inspect::inspect_pdf;
use quick_xml::events::Event;
use quick_xml::Reader;
use serde_json::Value;
use std::fs::{self, File};
use std::io::Read;
use zip::ZipArchive;

const MAX_PREVIEW_BYTES: u64 = 256 * 1024; // 256 KiB cap for archive text preview

/// Extracts structured keys/values, elements/attributes, CSV columns, or links from local files.
pub fn extract_structured_data(raw_path: &str) -> Result<StructuredExtraction, String> {
    let canonical = validate_existing_file(raw_path).map_err(|e| e.to_string())?;
    let ext = canonical
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    let raw = fs::read_to_string(&canonical)
        .map_err(|e| format!("Failed reading text content for structured extraction: {e}"))?;
    let raw_preview: String = raw.chars().take(1500).collect();

    match ext.as_str() {
        "json" => {
            let val: Value =
                serde_json::from_str(&raw).map_err(|e| format!("Invalid JSON: {e}"))?;
            let mut items = Vec::new();
            flatten_json("", &val, &mut items, 200);
            Ok(StructuredExtraction {
                format: "JSON".into(),
                summary: format!("Extracted {} key/value path(s).", items.len()),
                items,
                links: Vec::new(),
                raw_preview,
            })
        }
        "xml" => {
            let mut reader = Reader::from_str(&raw);
            let mut items = Vec::new();
            loop {
                match reader.read_event() {
                    Ok(Event::Start(e)) | Ok(Event::Empty(e)) => {
                        let name = e.name().as_ref().to_string();
                        let attrs: Vec<String> = e
                            .attributes()
                            .flatten()
                            .map(|a| format!("{}={}", a.key.as_ref(), a.value))
                            .collect();
                        if items.len() < 200 {
                            items.push((name, attrs.join(", ")));
                        }
                    }
                    Ok(Event::Eof) => break,
                    Err(e) => return Err(format!("Malformed XML: {e}")),
                    _ => {}
                }
            }
            Ok(StructuredExtraction {
                format: "XML".into(),
                summary: format!("Found {} element(s) with attributes.", items.len()),
                items,
                links: Vec::new(),
                raw_preview,
            })
        }
        "yaml" | "yml" => {
            let mut items = Vec::new();
            for line in raw.lines() {
                let trimmed = line.trim();
                if trimmed.is_empty() || trimmed.starts_with('#') {
                    continue;
                }
                if let Some((k, v)) = trimmed.split_once(':') {
                    if items.len() < 200 {
                        items.push((k.trim().to_string(), v.trim().to_string()));
                    }
                }
            }
            Ok(StructuredExtraction {
                format: "YAML".into(),
                summary: format!("Parsed {} key/value line(s).", items.len()),
                items,
                links: Vec::new(),
                raw_preview,
            })
        }
        "csv" | "tsv" => {
            let delim = if ext == "tsv" { b'\t' } else { b',' };
            let mut rdr = csv::ReaderBuilder::new()
                .has_headers(true)
                .flexible(true)
                .delimiter(delim)
                .from_reader(raw.as_bytes());
            let headers: Vec<String> = rdr
                .headers()
                .map(|h| h.iter().map(|s| s.to_string()).collect())
                .unwrap_or_default();
            let row_count = rdr.records().count();
            let items = headers
                .iter()
                .enumerate()
                .map(|(i, h)| (format!("Column {}", i + 1), h.clone()))
                .collect();
            Ok(StructuredExtraction {
                format: ext.to_uppercase(),
                summary: format!("{} column(s), {} data row(s).", headers.len(), row_count),
                items,
                links: Vec::new(),
                raw_preview,
            })
        }
        "md" | "markdown" => {
            let analysis = analyze_markdown(&raw);
            let items = analysis
                .headings
                .into_iter()
                .map(|(lvl, t)| (format!("H{lvl}"), t))
                .collect();
            Ok(StructuredExtraction {
                format: "Markdown".into(),
                summary: format!("Found {} link(s) and {} image ref(s).", analysis.links.len(), analysis.image_refs.len()),
                items,
                links: analysis.links,
                raw_preview,
            })
        }
        "html" | "htm" => {
            let mut links = Vec::new();
            let mut rest = raw.as_str();
            while let Some(pos) = rest.to_lowercase().find("href=\"") {
                rest = &rest[pos + 6..];
                if let Some(end) = rest.find('"') {
                    links.push(rest[..end].to_string());
                    rest = &rest[end + 1..];
                } else {
                    break;
                }
            }
            Ok(StructuredExtraction {
                format: "HTML".into(),
                summary: format!("Extracted {} hyperlink(s).", links.len()),
                items: Vec::new(),
                links,
                raw_preview,
            })
        }
        _ => {
            let doc = inspect_any_document(raw_path)?;
            Ok(StructuredExtraction {
                format: doc.format,
                summary: doc.notes.join(" "),
                items: Vec::new(),
                links: Vec::new(),
                raw_preview: doc.text_preview,
            })
        }
    }
}

/// Safely previews a single text entry inside a ZIP archive without extracting the entire archive.
pub fn preview_archive_text_entry(raw_archive: &str, entry_name: &str) -> Result<String, String> {
    validate_relative_entry_path(entry_name).map_err(|e| format!("Blocked unsafe archive entry: {e}"))?;
    let canonical = validate_existing_file(raw_archive).map_err(|e| e.to_string())?;
    let file = File::open(&canonical).map_err(|e| e.to_string())?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Invalid ZIP archive: {e}"))?;
    let entry = archive
        .by_name(entry_name)
        .map_err(|_| format!("Entry '{entry_name}' not found in archive."))?;
    if entry.size() > MAX_PREVIEW_BYTES {
        return Err("Selected entry exceeds the 256 KiB safe preview limit.".to_string());
    }
    let mut buf = String::new();
    entry
        .take(MAX_PREVIEW_BYTES + 1)
        .read_to_string(&mut buf)
        .map_err(|e| format!("Entry is not valid UTF-8 text: {e}"))?;
    Ok(buf)
}

/// Unified metadata extractor reusing Phases 1–7 inspectors; only reports verified fields.
pub fn extract_unified_metadata(
    raw_path: &str,
    media_cfg: &MediaEngineConfig,
) -> Result<UnifiedMetadataReport, String> {
    let canonical = validate_existing_file(raw_path).map_err(|e| e.to_string())?;
    let file_size_bytes = fs::metadata(&canonical).map(|m| m.len()).unwrap_or(0);
    let file_name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let ext = canonical
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    let det = detect_file_type(&canonical, &ext);
    let sha256 = compute_file_hash(&canonical, HashAlgorithm::Sha256).ok();
    let mut fields: Vec<(String, String)> = Vec::new();
    let mut privacy_alerts: Vec<String> = Vec::new();

    if det.extension_mismatch {
        privacy_alerts.push(format!(
            "Extension mismatch: .{ext} file actually matches {} ({}).",
            det.detected_kind, det.signature_label
        ));
    }

    match ext.as_str() {
        "png" | "jpg" | "jpeg" | "webp" | "bmp" | "tif" | "tiff" | "gif" | "ico" => {
            if let Ok(img) = inspect_image(raw_path) {
                fields.push(("Dimensions".into(), format!("{}×{}", img.width, img.height)));
                fields.push(("Format".into(), img.detected_format));
                fields.push(("Color Model".into(), img.color_model));
                fields.push(("EXIF Tags".into(), img.exif_entries.len().to_string()));
                if img.has_gps_metadata {
                    fields.push(("GPS".into(), "Present".into()));
                    privacy_alerts.push("Embedded GPS location metadata detected!".into());
                }
                if let Some(cam) = img.camera_summary {
                    fields.push(("Camera".into(), cam));
                }
            }
        }
        "pdf" => {
            if let Ok(pdf) = inspect_pdf(raw_path, None) {
                fields.push(("PDF Version".into(), pdf.pdf_version));
                fields.push(("Pages".into(), pdf.page_count.to_string()));
                fields.push(("Encrypted".into(), pdf.is_encrypted.to_string()));
                if let Some(t) = pdf.metadata.title {
                    fields.push(("Title".into(), t));
                }
                if let Some(a) = pdf.metadata.author {
                    fields.push(("Author".into(), a));
                    privacy_alerts.push("Embedded PDF author metadata present.".into());
                }
            }
        }
        "docx" | "pptx" | "xlsx" | "xls" | "ods" | "odt" | "epub" | "rtf" | "md" | "txt" | "html" => {
            if let Ok(doc) = inspect_any_document(raw_path) {
                if let Some(t) = doc.title {
                    fields.push(("Title".into(), t));
                }
                if let Some(a) = doc.author {
                    fields.push(("Author".into(), a));
                    privacy_alerts.push("Embedded document author metadata present.".into());
                }
                if let Some(w) = doc.word_count {
                    fields.push(("Words".into(), w.to_string()));
                }
                if let Some(s) = doc.sheet_count {
                    fields.push(("Sheets".into(), s.to_string()));
                }
                if let Some(sl) = doc.slide_count {
                    fields.push(("Slides".into(), sl.to_string()));
                }
                if let Some(im) = doc.embedded_image_count {
                    fields.push(("Embedded Media".into(), im.to_string()));
                }
            }
        }
        "mp4" | "mkv" | "mov" | "avi" | "webm" | "mp3" | "wav" | "flac" | "aac" | "m4a" | "ogg" | "opus" => {
            if let Ok(m) = probe_media(media_cfg, raw_path) {
                fields.push(("Container".into(), m.container_format));
                if let Some(d) = m.duration_secs {
                    fields.push(("Duration".into(), format!("{d:.2}s")));
                }
                if let Some(v) = m.video_streams.first() {
                    fields.push(("Video Codec".into(), v.codec_name.clone()));
                    if let (Some(w), Some(h)) = (v.width, v.height) {
                        fields.push(("Resolution".into(), format!("{w}×{h}")));
                    }
                }
                if let Some(a) = m.audio_streams.first() {
                    fields.push(("Audio Codec".into(), a.codec_name.clone()));
                }
                fields.push(("Subtitles".into(), m.subtitle_streams.len().to_string()));
            }
        }
        _ => {}
    }

    Ok(UnifiedMetadataReport {
        path: strip_verbatim_prefix(&canonical),
        file_name,
        file_size_bytes,
        detected_kind: det.detected_kind,
        detected_mime: det.detected_mime,
        extension_mismatch: det.extension_mismatch,
        sha256,
        fields,
        privacy_alerts,
    })
}

fn flatten_json(prefix: &str, val: &Value, out: &mut Vec<(String, String)>, limit: usize) {
    if out.len() >= limit {
        return;
    }
    match val {
        Value::Object(map) => {
            for (k, v) in map {
                let next = if prefix.is_empty() {
                    k.clone()
                } else {
                    format!("{prefix}.{k}")
                };
                flatten_json(&next, v, out, limit);
            }
        }
        Value::Array(arr) => {
            for (i, v) in arr.iter().enumerate() {
                let next = format!("{prefix}[{i}]");
                flatten_json(&next, v, out, limit);
            }
        }
        other => out.push((prefix.to_string(), other.to_string())),
    }
}
