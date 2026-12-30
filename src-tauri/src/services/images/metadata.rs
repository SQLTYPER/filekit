use super::inspect::read_exif_entries;
use super::{build_report, encode_image_bytes, open_validated_image, write_bytes_atomic, OutputImageFormat};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use img_parts::jpeg::Jpeg;
use img_parts::png::Png;
use img_parts::webp::WebP;
use img_parts::Bytes;
use serde::Serialize;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StripMetadataReport {
    pub output_path: String,
    pub original_bytes: u64,
    pub output_bytes: u64,
    pub exif_tags_before: usize,
    pub exif_tags_after: usize,
    pub gps_removed: bool,
    pub method: String,
}

/// Losslessly strips metadata containers for JPEG/PNG/WebP using `img-parts`,
/// falling back to clean pixel re-encoding for other formats.
/// Verifies post-write that EXIF tags are removed.
pub fn strip_metadata(
    input_path: &str,
    output_path: &Path,
    format_override: Option<OutputImageFormat>,
    quality: u8,
) -> Result<StripMetadataReport, String> {
    let canonical = validate_existing_file(input_path).map_err(|err| err.to_string())?;
    let raw_bytes = fs::read(&canonical)
        .map_err(|err| format!("Failed to read image bytes: {err}"))?;
    let original_bytes = raw_bytes.len() as u64;

    let (before_entries, had_gps, _) = read_exif_entries(&canonical);
    let exif_tags_before = before_entries.len();

    let mut method = "Lossless container strip (img-parts)".to_string();
    let stripped_bytes: Option<Vec<u8>> = if format_override.is_none() {
        let b = Bytes::from(raw_bytes.clone());
        if let Ok(mut jpeg) = Jpeg::from_bytes(b.clone()) {
            // Strip APP1 (EXIF/XMP), APP2 (ICC), APP12/13 (IPTC/Photoshop), COM (comments).
            jpeg.segments_mut().retain(|seg| {
                !matches!(
                    seg.marker(),
                    0xE1 | 0xE2 | 0xEC | 0xED | 0xFE
                )
            });
            let mut out = Vec::new();
            jpeg.encoder().write_to(&mut out).ok().map(|_| out)
        } else if let Ok(mut png) = Png::from_bytes(b.clone()) {
            png.chunks_mut().retain(|chunk| {
                let kind = chunk.kind();
                !matches!(
                    &kind,
                    b"eXIf" | b"tEXt" | b"zTXt" | b"iTXt" | b"iCCP" | b"tIME"
                )
            });
            let mut out = Vec::new();
            png.encoder().write_to(&mut out).ok().map(|_| out)
        } else if let Ok(mut webp) = WebP::from_bytes(b) {
            webp.chunks_mut().retain(|chunk| {
                let id = chunk.id();
                !matches!(&id, b"EXIF" | b"XMP " | b"ICCP")
            });
            let mut out = Vec::new();
            webp.encoder().write_to(&mut out).ok().map(|_| out)
        } else {
            None
        }
    } else {
        None
    };

    let output_bytes = if let Some(clean_bytes) = stripped_bytes {
        write_bytes_atomic(&clean_bytes, output_path)?
    } else {
        method = "Full pixel re-encode (metadata dropped)".to_string();
        let (img, fmt_label, _) = open_validated_image(input_path)?;
        let out_fmt = format_override.unwrap_or_else(|| match fmt_label.to_lowercase().as_str() {
            "jpeg" | "jpg" => OutputImageFormat::Jpg,
            "webp" => OutputImageFormat::Webp,
            "bmp" => OutputImageFormat::Bmp,
            "tiff" => OutputImageFormat::Tiff,
            "gif" => OutputImageFormat::Gif,
            _ => OutputImageFormat::Png,
        });
        let encoded = encode_image_bytes(&img, out_fmt, quality)?;
        let _ = build_report(
            output_path,
            original_bytes,
            encoded.len() as u64,
            img.width(),
            img.height(),
            out_fmt,
            None,
            None,
        );
        write_bytes_atomic(&encoded, output_path)?
    };

    // Re-read written file to verify real removal.
    let (after_entries, after_gps, _) = read_exif_entries(output_path);

    Ok(StripMetadataReport {
        output_path: strip_verbatim_prefix(output_path),
        original_bytes,
        output_bytes,
        exif_tags_before,
        exif_tags_after: after_entries.len(),
        gps_removed: had_gps && !after_gps,
        method,
    })
}
