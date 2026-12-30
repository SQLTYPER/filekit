use super::{
    build_report, encode_image_bytes, open_validated_image, parse_hex_color, write_bytes_atomic,
    ImageProcessReport, OutputImageFormat,
};
use crate::security::path_validation::validate_existing_file;
use image::codecs::gif::{GifDecoder, GifEncoder, Repeat};
use image::imageops::{self, FilterType};
use image::{AnimationDecoder, DynamicImage, GenericImageView, Rgba, RgbaImage};
use serde::Deserialize;
use std::fs::{self, File};
use std::io::BufReader;
use std::path::Path;

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ResizeMode {
    Fit,
    Fill,
    Stretch,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResizeOptions {
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub percent: Option<f32>,
    pub keep_aspect: bool,
    pub mode: ResizeMode,
    pub prevent_upscale: bool,
    pub format: OutputImageFormat,
    pub quality: u8,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageEditParams {
    pub crop_x: Option<u32>,
    pub crop_y: Option<u32>,
    pub crop_width: Option<u32>,
    pub crop_height: Option<u32>,
    pub rotate_deg: i32, // 0, 90, 180, 270
    pub flip_horizontal: bool,
    pub flip_vertical: bool,
    pub brightness: i32,   // -100..100
    pub contrast: f32,     // -100..100
    pub saturation: f32,   // -100..100
    pub exposure: f32,     // -2.0..2.0 EV
    pub grayscale: bool,
    pub blur_sigma: f32,   // 0..20
    pub sharpen_sigma: f32, // 0..10
    pub format: OutputImageFormat,
    pub quality: u8,
}

/// Converts an image into any supported format, preserving animation for GIF -> GIF.
pub fn convert_image(
    input_path: &str,
    output_path: &Path,
    format: OutputImageFormat,
    quality: u8,
    preserve_animation: bool,
) -> Result<ImageProcessReport, String> {
    let canonical = validate_existing_file(input_path).map_err(|err| err.to_string())?;
    let original_bytes = fs::metadata(&canonical)
        .map_err(|err| format!("Unable to read source file size: {err}"))?
        .len();

    // Preserve multi-frame animated GIF when converting GIF -> GIF.
    if format == OutputImageFormat::Gif && preserve_animation {
        if let Ok(file) = File::open(&canonical) {
            if let Ok(decoder) = GifDecoder::new(BufReader::new(file)) {
                let frames: Vec<_> = decoder.into_frames().filter_map(Result::ok).collect();
                if frames.len() > 1 {
                    let (w, h) = frames[0].buffer().dimensions();
                    let tmp = output_path.with_extension("gif.filekit-tmp");
                    {
                        let out_file = File::create(&tmp)
                            .map_err(|err| format!("Failed to create animated GIF: {err}"))?;
                        let mut encoder = GifEncoder::new(out_file);
                        encoder
                            .set_repeat(Repeat::Infinite)
                            .map_err(|err| format!("Failed to set GIF loop: {err}"))?;
                        encoder
                            .encode_frames(frames)
                            .map_err(|err| format!("Failed to encode animated GIF: {err}"))?;
                    }
                    fs::rename(&tmp, output_path)
                        .map_err(|err| format!("Failed to finalize animated GIF: {err}"))?;
                    let output_bytes = fs::metadata(output_path).map(|m| m.len()).unwrap_or(0);
                    return Ok(build_report(
                        output_path,
                        original_bytes,
                        output_bytes,
                        w,
                        h,
                        format,
                        None,
                        Some("Animated GIF frames and timing preserved.".to_string()),
                    ));
                }
            }
        }
    }

    let (img, fmt_label, _) = open_validated_image(input_path)?;
    let (w, h) = img.dimensions();
    let mut warning = None;
    if !format.supports_alpha() && img.color().has_alpha() {
        warning = Some(format!(
            "{} does not support transparency; alpha flattened onto white.",
            format.extension().to_uppercase()
        ));
    } else if format == OutputImageFormat::Webp {
        warning = Some(
            "Pure-Rust WebP encoder writes lossless WebP (quality slider applies to JPEG).".to_string(),
        );
    } else if fmt_label.eq_ignore_ascii_case("gif") && format != OutputImageFormat::Gif {
        warning = Some("Only the first frame is exported when converting away from GIF.".to_string());
    }

    let bytes = encode_image_bytes(&img, format, quality)?;
    let output_bytes = write_bytes_atomic(&bytes, output_path)?;
    Ok(build_report(
        output_path,
        original_bytes,
        output_bytes,
        w,
        h,
        format,
        None,
        warning,
    ))
}

/// Compresses an image with optional max-dimension resize and honest target-byte search.
pub fn compress_image(
    input_path: &str,
    output_path: &Path,
    format: OutputImageFormat,
    quality: u8,
    target_bytes: Option<u64>,
    max_width: Option<u32>,
    max_height: Option<u32>,
) -> Result<ImageProcessReport, String> {
    let (mut img, _, original_bytes) = open_validated_image(input_path)?;

    if let (Some(mw), Some(mh)) = (max_width, max_height) {
        if mw > 0 && mh > 0 && (img.width() > mw || img.height() > mh) {
            img = img.resize(mw, mh, FilterType::Lanczos3);
        }
    } else if let Some(mw) = max_width {
        if mw > 0 && img.width() > mw {
            img = img.resize(mw, img.height(), FilterType::Lanczos3);
        }
    } else if let Some(mh) = max_height {
        if mh > 0 && img.height() > mh {
            img = img.resize(img.width(), mh, FilterType::Lanczos3);
        }
    }

    let mut chosen_bytes = encode_image_bytes(&img, format, quality)?;
    let mut target_met: Option<bool> = None;
    let mut warning: Option<String> = None;

    if let Some(goal) = target_bytes.filter(|g| *g > 0) {
        if format == OutputImageFormat::Jpg && chosen_bytes.len() as u64 > goal {
            // Binary search JPEG quality down to 12 to meet target honestly.
            let mut low = 12u8;
            let mut high = quality.clamp(12, 95);
            let mut best: Option<Vec<u8>> = None;
            while low <= high {
                let mid = low + (high - low) / 2;
                let attempt = encode_image_bytes(&img, OutputImageFormat::Jpg, mid)?;
                if attempt.len() as u64 <= goal {
                    best = Some(attempt);
                    if mid == 100 {
                        break;
                    }
                    low = mid.saturating_add(1);
                } else {
                    if mid <= 12 {
                        break;
                    }
                    high = mid.saturating_sub(1);
                }
            }
            if let Some(b) = best {
                chosen_bytes = b;
                target_met = Some(true);
            } else {
                chosen_bytes = encode_image_bytes(&img, OutputImageFormat::Jpg, 12)?;
                target_met = Some(chosen_bytes.len() as u64 <= goal);
                if target_met == Some(false) {
                    warning = Some(
                        "Target size could not be met at minimum quality (12). Consider resizing."
                            .to_string(),
                    );
                }
            }
        } else {
            target_met = Some(chosen_bytes.len() as u64 <= goal);
            if target_met == Some(false) && format != OutputImageFormat::Jpg {
                warning = Some(
                    "Exact target-size tuning requires lossy JPEG output; lossless format exceeded target."
                        .to_string(),
                );
            }
        }
    }

    let output_bytes = write_bytes_atomic(&chosen_bytes, output_path)?;
    let (w, h) = img.dimensions();
    Ok(build_report(
        output_path,
        original_bytes,
        output_bytes,
        w,
        h,
        format,
        target_met,
        warning,
    ))
}

/// Resizes an image by pixels, percentage, or fit/fill/stretch rules.
pub fn resize_image(
    input_path: &str,
    output_path: &Path,
    opts: &ResizeOptions,
) -> Result<ImageProcessReport, String> {
    let (img, _, original_bytes) = open_validated_image(input_path)?;
    let (src_w, src_h) = img.dimensions();

    let (mut dst_w, mut dst_h) = if let Some(pct) = opts.percent {
        let factor = (pct / 100.0).clamp(0.01, 10.0);
        (
            ((src_w as f32) * factor).round().max(1.0) as u32,
            ((src_h as f32) * factor).round().max(1.0) as u32,
        )
    } else {
        match (opts.width, opts.height) {
            (Some(w), Some(h)) => (w.max(1), h.max(1)),
            (Some(w), None) => {
                let ratio = w as f32 / src_w as f32;
                (w.max(1), ((src_h as f32) * ratio).round().max(1.0) as u32)
            }
            (None, Some(h)) => {
                let ratio = h as f32 / src_h as f32;
                (((src_w as f32) * ratio).round().max(1.0) as u32, h.max(1))
            }
            (None, None) => return Err("Provide width, height, or percentage to resize.".to_string()),
        }
    };

    if opts.prevent_upscale && (dst_w > src_w || dst_h > src_h) {
        let scale = (src_w as f32 / dst_w as f32).min(src_h as f32 / dst_h as f32);
        if scale < 1.0 {
            dst_w = ((dst_w as f32) * scale).round().max(1.0) as u32;
            dst_h = ((dst_h as f32) * scale).round().max(1.0) as u32;
        }
    }

    let resized = match opts.mode {
        ResizeMode::Fit => img.resize(dst_w, dst_h, FilterType::Lanczos3),
        ResizeMode::Fill => img.resize_to_fill(dst_w, dst_h, FilterType::Lanczos3),
        ResizeMode::Stretch => {
            if opts.keep_aspect {
                img.resize(dst_w, dst_h, FilterType::Lanczos3)
            } else {
                img.resize_exact(dst_w, dst_h, FilterType::Lanczos3)
            }
        }
    };

    let (w, h) = resized.dimensions();
    let bytes = encode_image_bytes(&resized, opts.format, opts.quality)?;
    let output_bytes = write_bytes_atomic(&bytes, output_path)?;
    Ok(build_report(
        output_path,
        original_bytes,
        output_bytes,
        w,
        h,
        opts.format,
        None,
        None,
    ))
}

/// Applies real crop, rotate, flip, tonal adjustments, blur, and sharpen.
pub fn edit_image(
    input_path: &str,
    output_path: &Path,
    params: &ImageEditParams,
) -> Result<ImageProcessReport, String> {
    let (mut img, _, original_bytes) = open_validated_image(input_path)?;

    // Crop
    if let (Some(cw), Some(ch)) = (params.crop_width, params.crop_height) {
        let cx = params.crop_x.unwrap_or(0).min(img.width().saturating_sub(1));
        let cy = params.crop_y.unwrap_or(0).min(img.height().saturating_sub(1));
        let valid_w = cw.min(img.width().saturating_sub(cx)).max(1);
        let valid_h = ch.min(img.height().saturating_sub(cy)).max(1);
        img = img.crop_imm(cx, cy, valid_w, valid_h);
    }

    // Rotate
    img = match params.rotate_deg.rem_euclid(360) {
        90 => img.rotate90(),
        180 => img.rotate180(),
        270 => img.rotate270(),
        _ => img,
    };

    // Flip
    if params.flip_horizontal {
        img = img.fliph();
    }
    if params.flip_vertical {
        img = img.flipv();
    }

    // Exposure (EV multiply)
    if params.exposure.abs() > 0.01 {
        let factor = 2.0_f32.powf(params.exposure.clamp(-2.0, 2.0));
        let mut rgba = img.to_rgba8();
        for px in rgba.pixels_mut() {
            px[0] = ((px[0] as f32 * factor).clamp(0.0, 255.0)) as u8;
            px[1] = ((px[1] as f32 * factor).clamp(0.0, 255.0)) as u8;
            px[2] = ((px[2] as f32 * factor).clamp(0.0, 255.0)) as u8;
        }
        img = DynamicImage::ImageRgba8(rgba);
    }

    if params.brightness != 0 {
        img = img.brighten(params.brightness.clamp(-100, 100));
    }

    if params.contrast.abs() > 0.01 {
        img = img.adjust_contrast(params.contrast.clamp(-100.0, 100.0));
    }

    if params.saturation.abs() > 0.01 {
        let sat_factor = (1.0 + params.saturation.clamp(-100.0, 100.0) / 100.0).max(0.0);
        let mut rgba = img.to_rgba8();
        for px in rgba.pixels_mut() {
            let luma = 0.2126 * px[0] as f32 + 0.7152 * px[1] as f32 + 0.0722 * px[2] as f32;
            px[0] = (luma + (px[0] as f32 - luma) * sat_factor).clamp(0.0, 255.0) as u8;
            px[1] = (luma + (px[1] as f32 - luma) * sat_factor).clamp(0.0, 255.0) as u8;
            px[2] = (luma + (px[2] as f32 - luma) * sat_factor).clamp(0.0, 255.0) as u8;
        }
        img = DynamicImage::ImageRgba8(rgba);
    }

    if params.grayscale {
        img = img.grayscale();
    }

    if params.blur_sigma > 0.05 {
        img = img.blur(params.blur_sigma.clamp(0.1, 20.0));
    }

    if params.sharpen_sigma > 0.05 {
        img = img.unsharpen(params.sharpen_sigma.clamp(0.1, 10.0), 1);
    }

    let (w, h) = img.dimensions();
    let bytes = encode_image_bytes(&img, params.format, params.quality)?;
    let output_bytes = write_bytes_atomic(&bytes, output_path)?;
    Ok(build_report(
        output_path,
        original_bytes,
        output_bytes,
        w,
        h,
        params.format,
        None,
        None,
    ))
}

/// Adds solid-color borders / padding around an image.
pub fn add_border(
    input_path: &str,
    output_path: &Path,
    top: u32,
    right: u32,
    bottom: u32,
    left: u32,
    color_hex: &str,
    format: OutputImageFormat,
    quality: u8,
) -> Result<ImageProcessReport, String> {
    let (img, _, original_bytes) = open_validated_image(input_path)?;
    let [r, g, b] = parse_hex_color(color_hex, [17, 19, 24]);
    let new_w = img.width().saturating_add(left).saturating_add(right);
    let new_h = img.height().saturating_add(top).saturating_add(bottom);
    if new_w > super::MAX_IMAGE_DIMENSION || new_h > super::MAX_IMAGE_DIMENSION {
        return Err("Resulting image dimensions with border exceed safe limits.".to_string());
    }

    let mut canvas = RgbaImage::from_pixel(new_w, new_h, Rgba([r, g, b, 255]));
    imageops::overlay(&mut canvas, &img.to_rgba8(), left as i64, top as i64);
    let out = DynamicImage::ImageRgba8(canvas);
    let bytes = encode_image_bytes(&out, format, quality)?;
    let output_bytes = write_bytes_atomic(&bytes, output_path)?;
    Ok(build_report(
        output_path,
        original_bytes,
        output_bytes,
        new_w,
        new_h,
        format,
        None,
        None,
    ))
}
