pub mod advanced;
pub mod inspect;
pub mod metadata;
pub mod transform;
pub mod watermark;
#[cfg(test)]
mod tests;

use crate::security::path_validation::validate_existing_file;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use image::codecs::jpeg::JpegEncoder;
use image::{DynamicImage, GenericImageView, ImageFormat, ImageReader, Rgba, RgbaImage};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Cursor;
use std::path::Path;

pub const MAX_IMAGE_DIMENSION: u32 = 20_000;
pub const MAX_IMAGE_PIXELS: u64 = 100_000_000; // ~400 MB RGBA safety guard

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OutputImageFormat {
    Png,
    Jpg,
    Webp,
    Bmp,
    Tiff,
    Gif,
    Ico,
}

impl OutputImageFormat {
    pub fn extension(self) -> &'static str {
        match self {
            Self::Png => "png",
            Self::Jpg => "jpg",
            Self::Webp => "webp",
            Self::Bmp => "bmp",
            Self::Tiff => "tiff",
            Self::Gif => "gif",
            Self::Ico => "ico",
        }
    }

    pub fn supports_alpha(self) -> bool {
        matches!(self, Self::Png | Self::Webp | Self::Tiff | Self::Gif | Self::Ico)
    }

    pub fn to_image_format(self) -> ImageFormat {
        match self {
            Self::Png => ImageFormat::Png,
            Self::Jpg => ImageFormat::Jpeg,
            Self::Webp => ImageFormat::WebP,
            Self::Bmp => ImageFormat::Bmp,
            Self::Tiff => ImageFormat::Tiff,
            Self::Gif => ImageFormat::Gif,
            Self::Ico => ImageFormat::Ico,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExifEntry {
    pub tag: String,
    pub value: String,
    pub is_gps: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageInfo {
    pub path: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub detected_format: String,
    pub width: u32,
    pub height: u32,
    pub color_model: String,
    pub has_alpha: bool,
    pub is_animated: bool,
    pub frame_count: usize,
    pub has_gps_metadata: bool,
    pub exif_entries: Vec<ExifEntry>,
    pub camera_summary: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageProcessReport {
    pub output_path: String,
    pub original_bytes: u64,
    pub output_bytes: u64,
    pub saved_bytes: i64,
    pub saved_percent: f32,
    pub width: u32,
    pub height: u32,
    pub format: String,
    pub target_met: Option<bool>,
    pub warning: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageCompareReport {
    pub first_name: String,
    pub second_name: String,
    pub first_width: u32,
    pub first_height: u32,
    pub second_width: u32,
    pub second_height: u32,
    pub first_bytes: u64,
    pub second_bytes: u64,
    pub dimensions_match: bool,
    pub mean_abs_diff: f32,
    pub rmse: f32,
    pub percent_pixels_differing: f32,
    pub max_channel_diff: u8,
    pub diff_preview_data_url: Option<String>,
}

/// Opens and decodes an image using content-based format guessing with memory limits.
pub fn open_validated_image(raw_path: &str) -> Result<(DynamicImage, String, u64), String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let file_size = fs::metadata(&canonical)
        .map_err(|err| format!("Unable to read image file size: {err}"))?
        .len();

    let mut reader = ImageReader::open(&canonical)
        .map_err(|err| format!("Unable to open image file: {err}"))?
        .with_guessed_format()
        .map_err(|err| format!("Unable to detect image format from file contents: {err}"))?;

    let format_label = reader
        .format()
        .map(|f| format!("{f:?}"))
        .unwrap_or_else(|| "Unknown".to_string());

    let mut limits = image::Limits::default();
    limits.max_image_width = Some(MAX_IMAGE_DIMENSION);
    limits.max_image_height = Some(MAX_IMAGE_DIMENSION);
    limits.max_alloc = Some(MAX_IMAGE_PIXELS * 4);
    reader.limits(limits);

    let img = reader
        .decode()
        .map_err(|err| format!("Failed to decode image (corrupted or unsupported): {err}"))?;

    let (w, h) = img.dimensions();
    if w == 0 || h == 0 || (w as u64) * (h as u64) > MAX_IMAGE_PIXELS {
        return Err("Image dimensions exceed FileKit's safe memory limit.".to_string());
    }

    Ok((img, format_label, file_size))
}

/// Flattens an RGBA image onto a solid RGB background (default white).
pub fn flatten_rgba(rgba: &RgbaImage, bg: [u8; 3]) -> DynamicImage {
    let mut out = RgbaImage::new(rgba.width(), rgba.height());
    for (x, y, px) in rgba.enumerate_pixels() {
        let a = px[3] as f32 / 255.0;
        let r = (px[0] as f32 * a + bg[0] as f32 * (1.0 - a)).round() as u8;
        let g = (px[1] as f32 * a + bg[1] as f32 * (1.0 - a)).round() as u8;
        let b = (px[2] as f32 * a + bg[2] as f32 * (1.0 - a)).round() as u8;
        out.put_pixel(x, y, Rgba([r, g, b, 255]));
    }
    DynamicImage::ImageRgba8(out)
}

/// Encodes `img` into `format` bytes in memory.
pub fn encode_image_bytes(
    img: &DynamicImage,
    format: OutputImageFormat,
    quality: u8,
) -> Result<Vec<u8>, String> {
    let mut buf = Cursor::new(Vec::new());
    match format {
        OutputImageFormat::Jpg => {
            let rgb = flatten_rgba(&img.to_rgba8(), [255, 255, 255]).to_rgb8();
            let mut encoder = JpegEncoder::new_with_quality(&mut buf, quality.clamp(10, 100));
            encoder
                .encode_image(&rgb)
                .map_err(|err| format!("Failed to encode JPEG: {err}"))?;
        }
        OutputImageFormat::Bmp => {
            let rgb = flatten_rgba(&img.to_rgba8(), [255, 255, 255]);
            rgb.write_to(&mut buf, ImageFormat::Bmp)
                .map_err(|err| format!("Failed to encode BMP: {err}"))?;
        }
        OutputImageFormat::Png => {
            img.write_to(&mut buf, ImageFormat::Png)
                .map_err(|err| format!("Failed to encode PNG: {err}"))?;
        }
        OutputImageFormat::Webp => {
            // Pure-Rust `image-webp` encodes lossless WebP cleanly.
            img.write_to(&mut buf, ImageFormat::WebP)
                .map_err(|err| format!("Failed to encode WebP: {err}"))?;
        }
        OutputImageFormat::Tiff => {
            img.write_to(&mut buf, ImageFormat::Tiff)
                .map_err(|err| format!("Failed to encode TIFF: {err}"))?;
        }
        OutputImageFormat::Gif => {
            img.write_to(&mut buf, ImageFormat::Gif)
                .map_err(|err| format!("Failed to encode GIF: {err}"))?;
        }
        OutputImageFormat::Ico => {
            let (w, h) = img.dimensions();
            let resized = if w > 256 || h > 256 {
                img.resize(256, 256, image::imageops::FilterType::Lanczos3)
            } else {
                img.clone()
            };
            resized
                .write_to(&mut buf, ImageFormat::Ico)
                .map_err(|err| format!("Failed to encode ICO: {err}"))?;
        }
    }
    Ok(buf.into_inner())
}

/// Writes bytes atomically to a sibling temp file, validates non-empty, and renames.
pub fn write_bytes_atomic(bytes: &[u8], target: &Path) -> Result<u64, String> {
    if bytes.is_empty() {
        return Err("Generated image output was empty and rejected.".to_string());
    }
    let tmp = target.with_extension("img.filekit-tmp");
    fs::write(&tmp, bytes).map_err(|err| {
        let _ = fs::remove_file(&tmp);
        format!("Failed to write image output: {err}")
    })?;
    let len = fs::metadata(&tmp).map(|m| m.len()).unwrap_or(0);
    if len == 0 {
        let _ = fs::remove_file(&tmp);
        return Err("Generated image file is empty.".to_string());
    }
    fs::rename(&tmp, target).map_err(|err| {
        let _ = fs::remove_file(&tmp);
        format!("Failed to finalize image file: {err}")
    })?;
    Ok(len)
}

/// Encodes a compact preview data URL (PNG if transparent, JPEG otherwise).
pub fn encode_preview_data_url(img: &DynamicImage, max_dim: u32) -> Result<String, String> {
    let (w, h) = img.dimensions();
    let max_edge = max_dim.clamp(64, 1280);
    let preview: std::borrow::Cow<'_, DynamicImage> = if w > max_edge || h > max_edge {
        std::borrow::Cow::Owned(img.resize(max_edge, max_edge, image::imageops::FilterType::Triangle))
    } else {
        std::borrow::Cow::Borrowed(img)
    };

    if preview.color().has_alpha() {
        let bytes = encode_image_bytes(&preview, OutputImageFormat::Png, 90)?;
        Ok(format!("data:image/png;base64,{}", BASE64.encode(bytes)))
    } else {
        let bytes = encode_image_bytes(&preview, OutputImageFormat::Jpg, 82)?;
        Ok(format!("data:image/jpeg;base64,{}", BASE64.encode(bytes)))
    }
}

pub fn build_report(
    output_path: &Path,
    original_bytes: u64,
    output_bytes: u64,
    width: u32,
    height: u32,
    format: OutputImageFormat,
    target_met: Option<bool>,
    warning: Option<String>,
) -> ImageProcessReport {
    let saved_bytes = original_bytes as i64 - output_bytes as i64;
    let saved_percent = if original_bytes > 0 {
        (saved_bytes as f32 / original_bytes as f32) * 100.0
    } else {
        0.0
    };
    ImageProcessReport {
        output_path: crate::security::path_validation::strip_verbatim_prefix(output_path),
        original_bytes,
        output_bytes,
        saved_bytes,
        saved_percent,
        width,
        height,
        format: format.extension().to_uppercase(),
        target_met,
        warning,
    }
}

pub fn parse_hex_color(raw: &str, fallback: [u8; 3]) -> [u8; 3] {
    let clean = raw.trim().trim_start_matches('#');
    if clean.len() == 6 {
        let r = u8::from_str_radix(&clean[0..2], 16).ok();
        let g = u8::from_str_radix(&clean[2..4], 16).ok();
        let b = u8::from_str_radix(&clean[4..6], 16).ok();
        if let (Some(r), Some(g), Some(b)) = (r, g, b) {
            return [r, g, b];
        }
    }
    fallback
}
