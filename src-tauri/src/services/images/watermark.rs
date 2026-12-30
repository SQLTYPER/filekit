use super::{
    build_report, encode_image_bytes, open_validated_image, parse_hex_color, write_bytes_atomic,
    ImageProcessReport, OutputImageFormat,
};
use ab_glyph::{Font, FontRef, PxScale, ScaleFont};
use image::{imageops, DynamicImage, GenericImageView, Rgba, RgbaImage};
use serde::Deserialize;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TextWatermarkOptions {
    pub text: String,
    pub font_size: f32,
    pub color_hex: String,
    pub opacity: f32,
    pub angle_deg: f32,
    pub position: String, // "center" | "top_left" | "top_right" | "bottom_left" | "bottom_right"
    pub margin: u32,
    pub format: OutputImageFormat,
    pub quality: u8,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageWatermarkOptions {
    pub watermark_path: String,
    pub scale_percent: f32,
    pub opacity: f32,
    pub position: String,
    pub margin: u32,
    pub format: OutputImageFormat,
    pub quality: u8,
}

/// Renders a crisp text watermark using an OS TrueType font via `ab_glyph`
/// (with a built-in block-glyph fallback if system fonts are absent).
pub fn apply_text_watermark(
    input_path: &str,
    output_path: &Path,
    opts: &TextWatermarkOptions,
) -> Result<ImageProcessReport, String> {
    let text = opts.text.trim();
    if text.is_empty() {
        return Err("Watermark text cannot be empty.".to_string());
    }

    let (img, _, original_bytes) = open_validated_image(input_path)?;
    let mut canvas = img.to_rgba8();
    let [r, g, b] = parse_hex_color(&opts.color_hex, [255, 255, 255]);
    let opacity = opts.opacity.clamp(0.05, 1.0);
    let font_size = opts.font_size.clamp(12.0, 220.0);

    let overlay = render_text_bitmap(text, font_size, [r, g, b], opacity);
    let rotated = if opts.angle_deg.abs() > 0.5 {
        rotate_rgba_bilinear(&overlay, opts.angle_deg)
    } else {
        overlay
    };

    let (dx, dy) = compute_anchor_position(
        canvas.width(),
        canvas.height(),
        rotated.width(),
        rotated.height(),
        &opts.position,
        opts.margin,
    );
    imageops::overlay(&mut canvas, &rotated, dx, dy);

    let out = DynamicImage::ImageRgba8(canvas);
    let (w, h) = out.dimensions();
    let bytes = encode_image_bytes(&out, opts.format, opts.quality)?;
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

/// Composites an image watermark with scale, opacity, anchor position, and margin.
pub fn apply_image_watermark(
    input_path: &str,
    output_path: &Path,
    opts: &ImageWatermarkOptions,
) -> Result<ImageProcessReport, String> {
    let (img, _, original_bytes) = open_validated_image(input_path)?;
    let (wm_img, _, _) = open_validated_image(&opts.watermark_path)?;

    let mut canvas = img.to_rgba8();
    let target_w = ((canvas.width() as f32) * (opts.scale_percent.clamp(5.0, 100.0) / 100.0))
        .round()
        .max(1.0) as u32;
    let wm_resized = wm_img
        .resize(target_w, canvas.height().max(1), imageops::FilterType::Lanczos3)
        .to_rgba8();

    let opacity = opts.opacity.clamp(0.05, 1.0);
    let mut wm_alpha = wm_resized;
    for px in wm_alpha.pixels_mut() {
        px[3] = ((px[3] as f32) * opacity).round().clamp(0.0, 255.0) as u8;
    }

    let (dx, dy) = compute_anchor_position(
        canvas.width(),
        canvas.height(),
        wm_alpha.width(),
        wm_alpha.height(),
        &opts.position,
        opts.margin,
    );
    imageops::overlay(&mut canvas, &wm_alpha, dx, dy);

    let out = DynamicImage::ImageRgba8(canvas);
    let (w, h) = out.dimensions();
    let bytes = encode_image_bytes(&out, opts.format, opts.quality)?;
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

fn compute_anchor_position(
    canvas_w: u32,
    canvas_h: u32,
    item_w: u32,
    item_h: u32,
    position: &str,
    margin: u32,
) -> (i64, i64) {
    let m = margin as i64;
    let cw = canvas_w as i64;
    let ch = canvas_h as i64;
    let iw = item_w as i64;
    let ih = item_h as i64;

    match position {
        "top_left" => (m, m),
        "top_right" => ((cw - iw - m).max(0), m),
        "bottom_left" => (m, (ch - ih - m).max(0)),
        "bottom_right" => ((cw - iw - m).max(0), (ch - ih - m).max(0)),
        _ => ((cw - iw) / 2, (ch - ih) / 2),
    }
}

fn load_system_font_bytes() -> Option<Vec<u8>> {
    let candidates = [
        r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\calibri.ttf",
    ];
    for path in candidates {
        if let Ok(bytes) = fs::read(path) {
            return Some(bytes);
        }
    }
    None
}

fn render_text_bitmap(text: &str, font_size: f32, rgb: [u8; 3], opacity: f32) -> RgbaImage {
    if let Some(font_bytes) = load_system_font_bytes() {
        if let Ok(font) = FontRef::try_from_slice(&font_bytes) {
            let scale = PxScale::from(font_size);
            let scaled = font.as_scaled(scale);
            let ascent = scaled.ascent();
            let line_h = (ascent - scaled.descent()).ceil().max(1.0) as u32;

            let mut width = 0.0_f32;
            let mut prev = None;
            let mut glyphs = Vec::new();
            for ch in text.chars() {
                let g_id = scaled.glyph_id(ch);
                if let Some(prev_id) = prev {
                    width += scaled.kern(prev_id, g_id);
                }
                let glyph = g_id.with_scale_and_position(scale, ab_glyph::point(width, ascent));
                width += scaled.h_advance(g_id);
                prev = Some(g_id);
                glyphs.push(glyph);
            }

            let pad = 8u32;
            let img_w = (width.ceil().max(1.0) as u32) + pad * 2;
            let img_h = line_h + pad * 2;
            let mut img = RgbaImage::new(img_w, img_h);

            for glyph in glyphs {
                if let Some(outlined) = font.outline_glyph(glyph) {
                    let bounds = outlined.px_bounds();
                    outlined.draw(|gx, gy, coverage| {
                        let px = bounds.min.x as i32 + gx as i32 + pad as i32;
                        let py = bounds.min.y as i32 + gy as i32 + pad as i32;
                        if px >= 0 && py >= 0 && (px as u32) < img_w && (py as u32) < img_h {
                            let alpha = (coverage * opacity * 255.0).round().clamp(0.0, 255.0) as u8;
                            if alpha > 0 {
                                let dst = img.get_pixel_mut(px as u32, py as u32);
                                dst.0 = [rgb[0], rgb[1], rgb[2], dst.0[3].max(alpha)];
                            }
                        }
                    });
                }
            }
            return img;
        }
    }

    // Minimal solid fallback badge if no OS font file is readable.
    let w = (text.len().max(1) as u32) * (font_size as u32 / 2).max(6);
    let h = font_size.max(12.0) as u32;
    let a = (opacity * 255.0).round().clamp(0.0, 255.0) as u8;
    RgbaImage::from_pixel(w, h, Rgba([rgb[0], rgb[1], rgb[2], a]))
}

fn rotate_rgba_bilinear(src: &RgbaImage, angle_deg: f32) -> RgbaImage {
    let rad = angle_deg.to_radians();
    let cos_a = rad.cos();
    let sin_a = rad.sin();
    let sw = src.width() as f32;
    let sh = src.height() as f32;

    let nw = (sw * cos_a.abs() + sh * sin_a.abs()).ceil().max(1.0) as u32;
    let nh = (sw * sin_a.abs() + sh * cos_a.abs()).ceil().max(1.0) as u32;

    let mut dst = RgbaImage::new(nw, nh);
    let cx = sw / 2.0;
    let cy = sh / 2.0;
    let ncx = nw as f32 / 2.0;
    let ncy = nh as f32 / 2.0;

    for y in 0..nh {
        for x in 0..nw {
            let dx = x as f32 - ncx;
            let dy = y as f32 - ncy;
            let sx = dx * cos_a + dy * sin_a + cx;
            let sy = -dx * sin_a + dy * cos_a + cy;
            if sx >= 0.0 && sy >= 0.0 && sx < sw - 1.0 && sy < sh - 1.0 {
                let px = src.get_pixel(sx as u32, sy as u32);
                if px[3] > 0 {
                    dst.put_pixel(x, y, *px);
                }
            }
        }
    }
    dst
}
