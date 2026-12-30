use super::{
    escape_pdf_literal, load_document, ordered_pages, read_page_geometry, save_document_atomic,
    PdfMetadataUpdate, PdfSizeReport,
};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use lopdf::{dictionary, Document, Object, ObjectId, Stream};
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WatermarkOptions {
    pub text: String,
    pub font_size: f32,
    pub opacity: f32,
    pub angle_deg: f32,
}

#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageNumberOptions {
    pub prefix: String,
    pub font_size: f32,
    pub position: String, // "bottom_center" | "bottom_right" | "bottom_left" | "top_center" | "top_right"
    pub start_at: u32,
}

#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HeaderFooterOptions {
    pub header_text: String,
    pub footer_text: String,
    pub font_size: f32,
}

/// Structural PDF optimization & stream compression with honest before/after sizes.
pub fn compress_optimize_pdf(
    input_path: &str,
    output_path: &Path,
    password: Option<&str>,
) -> Result<PdfSizeReport, String> {
    let canonical = validate_existing_file(input_path).map_err(|err| err.to_string())?;
    let original_bytes = fs::metadata(&canonical)
        .map_err(|err| format!("Unable to read source size: {err}"))?
        .len();

    let mut doc = load_document(input_path, password)?;
    doc.prune_objects();
    doc.delete_zero_length_streams();
    doc.renumber_objects();
    doc.compress();

    let output_bytes = save_document_atomic(&mut doc, output_path)?;
    let saved_bytes = original_bytes as i64 - output_bytes as i64;
    let saved_percent = if original_bytes > 0 {
        (saved_bytes as f32 / original_bytes as f32) * 100.0
    } else {
        0.0
    };

    Ok(PdfSizeReport {
        output_path: strip_verbatim_prefix(output_path),
        original_bytes,
        output_bytes,
        saved_bytes,
        saved_percent,
    })
}

/// Updates standard PDF `/Info` dictionary metadata fields.
pub fn update_metadata(
    input_path: &str,
    output_path: &Path,
    update: &PdfMetadataUpdate,
    password: Option<&str>,
) -> Result<u64, String> {
    let mut doc = load_document(input_path, password)?;
    let info_id = match doc.trailer.get(b"Info") {
        Ok(Object::Reference(id)) => *id,
        _ => {
            let id = doc.add_object(Object::Dictionary(dictionary! {}));
            doc.trailer.set("Info", id);
            id
        }
    };

    let info_dict = doc
        .get_object_mut(info_id)
        .and_then(Object::as_dict_mut)
        .map_err(|_| "Failed to access PDF Info metadata dictionary.".to_string())?;

    let apply = |dict: &mut lopdf::Dictionary, key: &str, val: &Option<String>| {
        if let Some(s) = val {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                dict.remove(key.as_bytes());
            } else {
                dict.set(key, Object::string_literal(trimmed));
            }
        }
    };

    apply(info_dict, "Title", &update.title);
    apply(info_dict, "Author", &update.author);
    apply(info_dict, "Subject", &update.subject);
    apply(info_dict, "Keywords", &update.keywords);
    apply(info_dict, "Creator", &update.creator);
    apply(info_dict, "Producer", &update.producer);

    save_document_atomic(&mut doc, output_path)
}

/// Draws a diagonal/horizontal watermark on selected pages using a real Helvetica stream + ExtGState opacity.
pub fn add_watermark(
    input_path: &str,
    output_path: &Path,
    options: &WatermarkOptions,
    pages: &[u32],
    password: Option<&str>,
) -> Result<u64, String> {
    let text = options.text.trim();
    if text.is_empty() {
        return Err("Watermark text cannot be empty.".to_string());
    }

    let mut doc = load_document(input_path, password)?;
    let pages_map = ordered_pages(&doc);
    let targets: Vec<(u32, ObjectId)> = filter_pages(&pages_map, pages);

    let font_id = doc.add_object(dictionary! {
        "Type" => "Font",
        "Subtype" => "Type1",
        "BaseFont" => "Helvetica-Bold",
    });
    let opacity = options.opacity.clamp(0.05, 1.0);
    let gs_id = doc.add_object(dictionary! {
        "Type" => "ExtGState",
        "ca" => opacity,
        "CA" => opacity,
    });

    let font_size = options.font_size.clamp(10.0, 140.0);
    let rad = options.angle_deg.to_radians();
    let (cos_a, sin_a) = (rad.cos(), rad.sin());
    let escaped = escape_pdf_literal(text);

    for (_, page_id) in targets {
        let (w, h, _) = read_page_geometry(&doc, page_id);
        let approx_text_w = text.len() as f32 * font_size * 0.5;
        let cx = w / 2.0 - (approx_text_w / 2.0) * cos_a;
        let cy = h / 2.0 - (approx_text_w / 2.0) * sin_a;

        let overlay = format!(
            "q /FKGS gs 0.45 0.49 0.58 rg BT /FKFont {font_size:.1} Tf {cos_a:.4} {sin_a:.4} {neg_sin:.4} {cos_a:.4} {cx:.1} {cy:.1} Tm ({escaped}) Tj ET Q\n",
            neg_sin = -sin_a
        );
        append_page_overlay(&mut doc, page_id, font_id, Some(gs_id), overlay.into_bytes())?;
    }

    save_document_atomic(&mut doc, output_path)
}

/// Adds sequential page numbers to selected pages.
pub fn add_page_numbers(
    input_path: &str,
    output_path: &Path,
    options: &PageNumberOptions,
    pages: &[u32],
    password: Option<&str>,
) -> Result<u64, String> {
    let mut doc = load_document(input_path, password)?;
    let pages_map = ordered_pages(&doc);
    let targets: Vec<(u32, ObjectId)> = filter_pages(&pages_map, pages);

    let font_id = doc.add_object(dictionary! {
        "Type" => "Font",
        "Subtype" => "Type1",
        "BaseFont" => "Helvetica",
    });
    let font_size = options.font_size.clamp(7.0, 32.0);
    let total_pages = targets.len();

    for (idx, (_, page_id)) in targets.into_iter().enumerate() {
        let (w, h, _) = read_page_geometry(&doc, page_id);
        let num = options.start_at + idx as u32;
        let label = format!("{}{num} / {}", options.prefix, options.start_at + total_pages as u32 - 1);
        let approx_w = label.len() as f32 * font_size * 0.5;
        let (x, y) = match options.position.as_str() {
            "bottom_left" => (36.0, 24.0),
            "bottom_right" => ((w - approx_w - 36.0).max(24.0), 24.0),
            "top_center" => ((w - approx_w) / 2.0, (h - 28.0).max(24.0)),
            "top_right" => ((w - approx_w - 36.0).max(24.0), (h - 28.0).max(24.0)),
            _ => ((w - approx_w) / 2.0, 24.0),
        };
        let escaped = escape_pdf_literal(&label);
        let overlay = format!(
            "q 0.28 0.33 0.41 rg BT /FKFont {font_size:.1} Tf {x:.1} {y:.1} Td ({escaped}) Tj ET Q\n"
        );
        append_page_overlay(&mut doc, page_id, font_id, None, overlay.into_bytes())?;
    }

    save_document_atomic(&mut doc, output_path)
}

/// Adds header and/or footer text lines to selected pages.
pub fn add_header_footer(
    input_path: &str,
    output_path: &Path,
    options: &HeaderFooterOptions,
    pages: &[u32],
    password: Option<&str>,
) -> Result<u64, String> {
    let header = options.header_text.trim();
    let footer = options.footer_text.trim();
    if header.is_empty() && footer.is_empty() {
        return Err("Enter header text, footer text, or both.".to_string());
    }

    let mut doc = load_document(input_path, password)?;
    let pages_map = ordered_pages(&doc);
    let targets: Vec<(u32, ObjectId)> = filter_pages(&pages_map, pages);
    let font_id = doc.add_object(dictionary! {
        "Type" => "Font",
        "Subtype" => "Type1",
        "BaseFont" => "Helvetica",
    });
    let font_size = options.font_size.clamp(7.0, 28.0);

    for (_, page_id) in targets {
        let (w, h, _) = read_page_geometry(&doc, page_id);
        let mut cmd = String::from("q 0.28 0.33 0.41 rg ");
        if !header.is_empty() {
            let approx_w = header.len() as f32 * font_size * 0.5;
            let x = ((w - approx_w) / 2.0).max(24.0);
            let y = (h - 28.0).max(24.0);
            cmd.push_str(&format!(
                "BT /FKFont {font_size:.1} Tf {x:.1} {y:.1} Td ({}) Tj ET ",
                escape_pdf_literal(header)
            ));
        }
        if !footer.is_empty() {
            let approx_w = footer.len() as f32 * font_size * 0.5;
            let x = ((w - approx_w) / 2.0).max(24.0);
            cmd.push_str(&format!(
                "BT /FKFont {font_size:.1} Tf {x:.1} 24.0 Td ({}) Tj ET ",
                escape_pdf_literal(footer)
            ));
        }
        cmd.push_str("Q\n");
        append_page_overlay(&mut doc, page_id, font_id, None, cmd.into_bytes())?;
    }

    save_document_atomic(&mut doc, output_path)
}

/// Adds a standard PDF `/Annot /Subtype /Text` sticky-note annotation on a page.
pub fn add_text_annotation(
    input_path: &str,
    output_path: &Path,
    page_number: u32,
    text: &str,
    author: &str,
    x_pt: f32,
    y_pt: f32,
    password: Option<&str>,
) -> Result<u64, String> {
    let body = text.trim();
    if body.is_empty() {
        return Err("Annotation text cannot be empty.".to_string());
    }

    let mut doc = load_document(input_path, password)?;
    let pages_map = ordered_pages(&doc);
    let page_id = *pages_map
        .get(&page_number)
        .ok_or_else(|| format!("Page {page_number} does not exist."))?;

    let annot_dict = dictionary! {
        "Type" => "Annot",
        "Subtype" => "Text",
        "Rect" => vec![x_pt.into(), y_pt.into(), (x_pt + 24.0).into(), (y_pt + 24.0).into()],
        "Contents" => Object::string_literal(body),
        "T" => Object::string_literal(if author.trim().is_empty() { "FileKit" } else { author.trim() }),
        "Name" => "Comment",
        "Open" => false,
    };
    let annot_id = doc.add_object(annot_dict);

    let page_dict = doc
        .get_object_mut(page_id)
        .and_then(Object::as_dict_mut)
        .map_err(|_| "Failed to access target page dictionary.".to_string())?;

    let mut annots = match page_dict.get(b"Annots") {
        Ok(Object::Array(arr)) => arr.clone(),
        _ => Vec::new(),
    };
    annots.push(annot_id.into());
    page_dict.set("Annots", Object::Array(annots));

    save_document_atomic(&mut doc, output_path)
}

fn filter_pages(
    pages_map: &std::collections::BTreeMap<u32, ObjectId>,
    selected: &[u32],
) -> Vec<(u32, ObjectId)> {
    if selected.is_empty() {
        return pages_map.iter().map(|(&n, &id)| (n, id)).collect();
    }
    selected
        .iter()
        .filter_map(|&n| pages_map.get(&n).map(|&id| (n, id)))
        .collect()
}

fn append_page_overlay(
    doc: &mut Document,
    page_id: ObjectId,
    font_id: ObjectId,
    gs_id: Option<ObjectId>,
    overlay_bytes: Vec<u8>,
) -> Result<(), String> {
    let overlay_stream_id = doc.add_object(Stream::new(dictionary! {}, overlay_bytes));

    // Read existing Resources object (referenced or inline) without losing fonts/images.
    let existing_res_ref = doc
        .get_dictionary(page_id)
        .ok()
        .and_then(|d| d.get(b"Resources").ok().cloned());

    let mut resources = match existing_res_ref {
        Some(Object::Reference(res_id)) => doc.get_dictionary(res_id).cloned().unwrap_or_else(|_| dictionary! {}),
        Some(Object::Dictionary(d)) => d,
        _ => dictionary! {},
    };

    let mut fonts = match resources.get(b"Font") {
        Ok(Object::Reference(fid)) => doc.get_dictionary(*fid).cloned().unwrap_or_else(|_| dictionary! {}),
        Ok(Object::Dictionary(d)) => d.clone(),
        _ => dictionary! {},
    };
    fonts.set("FKFont", font_id);
    resources.set("Font", Object::Dictionary(fonts));

    if let Some(ext_gs_id) = gs_id {
        let mut ext_gs = match resources.get(b"ExtGState") {
            Ok(Object::Reference(gid)) => doc.get_dictionary(*gid).cloned().unwrap_or_else(|_| dictionary! {}),
            Ok(Object::Dictionary(d)) => d.clone(),
            _ => dictionary! {},
        };
        ext_gs.set("FKGS", ext_gs_id);
        resources.set("ExtGState", Object::Dictionary(ext_gs));
    }

    let resources_id = doc.add_object(Object::Dictionary(resources));

    let existing_contents = doc
        .get_dictionary(page_id)
        .ok()
        .and_then(|d| d.get(b"Contents").ok().cloned());

    let new_contents = match existing_contents {
        Some(Object::Array(mut arr)) => {
            arr.push(overlay_stream_id.into());
            Object::Array(arr)
        }
        Some(other) => Object::Array(vec![other, overlay_stream_id.into()]),
        None => overlay_stream_id.into(),
    };

    let page_dict = doc
        .get_object_mut(page_id)
        .and_then(Object::as_dict_mut)
        .map_err(|_| "Failed to update PDF page content.".to_string())?;
    page_dict.set("Resources", resources_id);
    page_dict.set("Contents", new_contents);
    Ok(())
}
