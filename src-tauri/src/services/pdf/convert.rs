use super::inspect::load_pdf_bytes_for_hayro;
use super::save_document_atomic;
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file, OverwritePolicy,
};
use hayro::hayro_interpret::InterpreterSettings;
use hayro::vello_cpu::color::palette::css::WHITE;
use hayro::{render, PixmapSettings, RenderCache, RenderSettings};
use hayro_syntax::Pdf as HayroPdf;
use image::codecs::jpeg::JpegEncoder;
use image::{DynamicImage, GenericImageView, ImageFormat, Rgba, RgbaImage};
use lopdf::content::{Content, Operation};
use lopdf::{dictionary, Document, Object, Stream};
use std::fs;
use std::io::Cursor;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

#[derive(Debug, Clone, Copy, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PdfImageFormat {
    Png,
    Jpg,
}

#[derive(Debug, Clone, Copy, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PageSizeMode {
    FitImage,
    A4,
    Letter,
}

/// Renders selected PDF pages to PNG or JPG files using pure-Rust `hayro` + `image`.
pub fn pdf_to_images(
    raw_path: &str,
    output_dir: &str,
    base_name: &str,
    format: PdfImageFormat,
    dpi: u32,
    jpeg_quality: u8,
    pages: &[u32],
    overwrite_policy: OverwritePolicy,
    password: Option<&str>,
    cancel: &AtomicBool,
    mut on_progress: impl FnMut(usize, usize, &str),
) -> Result<Vec<String>, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let bytes = load_pdf_bytes_for_hayro(&canonical, password)?;
    let pdf = HayroPdf::new(Arc::new(bytes))
        .map_err(|err| format!("Failed to parse PDF for image rendering: {err:?}"))?;

    let pdf_pages = pdf.pages();
    let total_pages = pdf_pages.len() as u32;
    if total_pages == 0 {
        return Err("PDF has no pages to render.".to_string());
    }

    let target_pages: Vec<u32> = if pages.is_empty() {
        (1..=total_pages).collect()
    } else {
        pages
            .iter()
            .copied()
            .filter(|p| *p >= 1 && *p <= total_pages)
            .collect()
    };
    if target_pages.is_empty() {
        return Err("No valid pages selected for rendering.".to_string());
    }

    let scale = (dpi.clamp(36, 400) as f32) / 72.0;
    let ext = match format {
        PdfImageFormat::Png => "png",
        PdfImageFormat::Jpg => "jpg",
    };
    let stem = base_name
        .trim()
        .strip_suffix(".pdf")
        .or_else(|| base_name.trim().strip_suffix(".PDF"))
        .unwrap_or(base_name.trim());
    let clean_stem = if stem.is_empty() { "page" } else { stem };

    let mut outputs = Vec::with_capacity(target_pages.len());
    let total = target_pages.len();

    let cache = RenderCache::new();
    for (idx, page_num) in target_pages.iter().enumerate() {
        if cancel.load(Ordering::SeqCst) {
            return Err("Conversion cancelled by user.".to_string());
        }
        let filename = format!("{clean_stem}_page{page_num}.{ext}");
        on_progress(idx, total, &format!("Rendering {filename}"));

        let page = &pdf_pages[(*page_num - 1) as usize];
        let pixmap_settings = PixmapSettings {
            x_scale: scale,
            y_scale: scale,
            bg_color: WHITE,
        };
        let pixmap = render(
            page,
            &cache,
            &InterpreterSettings::default(),
            &RenderSettings::default(),
            &pixmap_settings,
        );
        let rgba = RgbaImage::from_raw(
            pixmap.width() as u32,
            pixmap.height() as u32,
            pixmap.data_as_u8_slice().to_vec(),
        )
        .ok_or_else(|| "Rendered image buffer had unexpected size.".to_string())?;

        let target = resolve_safe_output_path(output_dir, &filename, overwrite_policy)
            .map_err(|err| err.to_string())?;

        match format {
            PdfImageFormat::Png => {
                DynamicImage::ImageRgba8(rgba)
                    .save_with_format(&target, ImageFormat::Png)
                    .map_err(|err| format!("Failed to save PNG page {page_num}: {err}"))?;
            }
            PdfImageFormat::Jpg => {
                let rgb = flatten_rgba_on_white(&rgba).to_rgb8();
                let mut encoded = Cursor::new(Vec::new());
                let mut encoder = JpegEncoder::new_with_quality(&mut encoded, jpeg_quality.clamp(10, 100));
                encoder
                    .encode_image(&rgb)
                    .map_err(|err| format!("Failed to encode JPG page {page_num}: {err}"))?;
                fs::write(&target, encoded.into_inner())
                    .map_err(|err| format!("Failed to write JPG page {page_num}: {err}"))?;
            }
        }
        outputs.push(strip_verbatim_prefix(&target));
    }

    on_progress(total, total, "Image export complete");
    Ok(outputs)
}

/// Assembles PNG/JPG/WebP/BMP/TIFF/GIF images into a multi-page PDF document.
pub fn images_to_pdf(
    image_paths: &[String],
    output_path: &Path,
    page_size_mode: PageSizeMode,
    margin_pt: f32,
    jpeg_quality: u8,
    cancel: &AtomicBool,
    mut on_progress: impl FnMut(usize, usize, &str),
) -> Result<(u32, u64), String> {
    if image_paths.is_empty() {
        return Err("Select at least one image file.".to_string());
    }

    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let mut kids: Vec<Object> = Vec::with_capacity(image_paths.len());
    let total = image_paths.len();
    let margin = margin_pt.clamp(0.0, 144.0);

    for (idx, raw_path) in image_paths.iter().enumerate() {
        if cancel.load(Ordering::SeqCst) {
            return Err("Images to PDF cancelled by user.".to_string());
        }
        let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
        let name = canonical
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| format!("image-{}", idx + 1));
        on_progress(idx, total, &format!("Embedding {name}"));

        let decoded = image::open(&canonical)
            .map_err(|err| format!("Failed to decode image '{name}': {err}"))?;
        let (img_w, img_h) = decoded.dimensions();
        if img_w == 0 || img_h == 0 {
            return Err(format!("Image '{name}' has invalid dimensions."));
        }

        // Flatten alpha on white background for consistent print/PDF rendering.
        let rgb = flatten_rgba_on_white(&decoded.to_rgba8()).to_rgb8();
        let mut jpeg_bytes = Cursor::new(Vec::new());
        let mut encoder =
            JpegEncoder::new_with_quality(&mut jpeg_bytes, jpeg_quality.clamp(30, 100));
        encoder
            .encode_image(&rgb)
            .map_err(|err| format!("Failed to encode '{name}' for PDF: {err}"))?;

        let image_stream = Stream::new(
            dictionary! {
                "Type" => "XObject",
                "Subtype" => "Image",
                "Width" => img_w as i64,
                "Height" => img_h as i64,
                "ColorSpace" => "DeviceRGB",
                "BitsPerComponent" => 8,
                "Filter" => "DCTDecode",
            },
            jpeg_bytes.into_inner(),
        );
        let image_id = doc.add_object(image_stream);

        let (page_w, page_h) = match page_size_mode {
            PageSizeMode::FitImage => (img_w as f32 + margin * 2.0, img_h as f32 + margin * 2.0),
            PageSizeMode::A4 => (595.28_f32, 841.89_f32),
            PageSizeMode::Letter => (612.0_f32, 792.0_f32),
        };

        let avail_w = (page_w - margin * 2.0).max(1.0);
        let avail_h = (page_h - margin * 2.0).max(1.0);
        let ratio = (avail_w / img_w as f32).min(avail_h / img_h as f32);
        let draw_w = img_w as f32 * ratio;
        let draw_h = img_h as f32 * ratio;
        let draw_x = (page_w - draw_w) / 2.0;
        let draw_y = (page_h - draw_h) / 2.0;

        let content = Content {
            operations: vec![
                Operation::new("q", vec![]),
                Operation::new(
                    "cm",
                    vec![
                        draw_w.into(),
                        0.0.into(),
                        0.0.into(),
                        draw_h.into(),
                        draw_x.into(),
                        draw_y.into(),
                    ],
                ),
                Operation::new("Do", vec!["Im0".into()]),
                Operation::new("Q", vec![]),
            ],
        };
        let content_id = doc.add_object(Stream::new(
            dictionary! {},
            content
                .encode()
                .map_err(|err| format!("Failed to encode PDF page content: {err}"))?,
        ));
        let resources_id = doc.add_object(dictionary! {
            "XObject" => dictionary! {
                "Im0" => image_id,
            },
        });
        let page_id = doc.add_object(dictionary! {
            "Type" => "Page",
            "Parent" => pages_id,
            "MediaBox" => vec![0.0.into(), 0.0.into(), page_w.into(), page_h.into()],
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
    doc.compress();

    let bytes = save_document_atomic(&mut doc, output_path)?;
    on_progress(total, total, "PDF created from images");
    Ok((kids.len() as u32, bytes))
}

fn flatten_rgba_on_white(rgba: &RgbaImage) -> DynamicImage {
    let mut out = RgbaImage::new(rgba.width(), rgba.height());
    for (x, y, px) in rgba.enumerate_pixels() {
        let a = px[3] as f32 / 255.0;
        let r = (px[0] as f32 * a + 255.0 * (1.0 - a)).round() as u8;
        let g = (px[1] as f32 * a + 255.0 * (1.0 - a)).round() as u8;
        let b = (px[2] as f32 * a + 255.0 * (1.0 - a)).round() as u8;
        out.put_pixel(x, y, Rgba([r, g, b, 255]));
    }
    DynamicImage::ImageRgba8(out)
}
