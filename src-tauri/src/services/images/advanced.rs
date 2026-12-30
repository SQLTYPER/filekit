use super::{
    build_report, encode_image_bytes, open_validated_image, parse_hex_color, write_bytes_atomic,
    ImageProcessReport, OutputImageFormat,
};
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, validate_existing_file, OverwritePolicy,
};
use image::codecs::gif::GifDecoder;
use image::imageops::{self, FilterType};
use image::{AnimationDecoder, DynamicImage, ImageFormat, Rgba, RgbaImage};
use std::fs::{self, File};
use std::io::{BufReader, Cursor};
use std::path::Path;

/// Extracts every frame of an animated GIF to individual PNG files.
pub fn extract_gif_frames(
    input_path: &str,
    output_dir: &str,
    base_name: &str,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    let canonical = validate_existing_file(input_path).map_err(|err| err.to_string())?;
    let file = File::open(&canonical).map_err(|err| format!("Failed to open GIF: {err}"))?;
    let decoder = GifDecoder::new(BufReader::new(file))
        .map_err(|err| format!("File is not a valid GIF image: {err}"))?;

    let frames = decoder
        .into_frames()
        .collect_frames()
        .map_err(|err| format!("Failed to decode GIF frames: {err}"))?;
    if frames.is_empty() {
        return Err("GIF contains no decodable frames.".to_string());
    }

    let stem = base_name.trim().trim_end_matches(".gif").trim_end_matches(".GIF");
    let clean_stem = if stem.is_empty() { "frame" } else { stem };

    let mut outputs = Vec::with_capacity(frames.len());
    for (idx, frame) in frames.into_iter().enumerate() {
        let filename = format!("{clean_stem}_frame{:03}.png", idx + 1);
        let target = resolve_safe_output_path(output_dir, &filename, overwrite_policy)
            .map_err(|err| err.to_string())?;
        let rgba = frame.into_buffer();
        let bytes = encode_image_bytes(&DynamicImage::ImageRgba8(rgba), OutputImageFormat::Png, 95)?;
        write_bytes_atomic(&bytes, &target)?;
        outputs.push(strip_verbatim_prefix(&target));
    }

    Ok(outputs)
}

/// Creates a genuine multi-resolution Windows `.ico` file wrapping crisp PNG payloads.
pub fn create_multi_res_ico(
    input_path: &str,
    output_path: &Path,
    sizes: &[u32],
) -> Result<ImageProcessReport, String> {
    let (img, _, original_bytes) = open_validated_image(input_path)?;
    let mut unique_sizes: Vec<u32> = if sizes.is_empty() {
        vec![16, 32, 48, 64, 128, 256]
    } else {
        sizes
            .iter()
            .copied()
            .filter(|s| (16..=256).contains(s))
            .collect()
    };
    unique_sizes.sort_unstable();
    unique_sizes.dedup();
    if unique_sizes.is_empty() {
        return Err("Select at least one ICO resolution between 16 and 256.".to_string());
    }

    let mut payloads: Vec<(u32, Vec<u8>)> = Vec::with_capacity(unique_sizes.len());
    for sz in &unique_sizes {
        let resized = img.resize_exact(*sz, *sz, FilterType::Lanczos3);
        let mut png_bytes = Cursor::new(Vec::new());
        resized
            .write_to(&mut png_bytes, ImageFormat::Png)
            .map_err(|err| format!("Failed to encode {sz}px ICO layer: {err}"))?;
        payloads.push((*sz, png_bytes.into_inner()));
    }

    // Standard ICO container header + directory entries + PNG payloads.
    let mut ico = Vec::new();
    ico.extend_from_slice(&0u16.to_le_bytes()); // reserved
    ico.extend_from_slice(&1u16.to_le_bytes()); // type = icon
    ico.extend_from_slice(&(payloads.len() as u16).to_le_bytes());

    let mut offset = 6u32 + (payloads.len() as u32) * 16;
    for (sz, data) in &payloads {
        let byte_dim = if *sz >= 256 { 0u8 } else { *sz as u8 };
        ico.push(byte_dim);
        ico.push(byte_dim);
        ico.push(0); // palette count
        ico.push(0); // reserved
        ico.extend_from_slice(&1u16.to_le_bytes()); // color planes
        ico.extend_from_slice(&32u16.to_le_bytes()); // bpp
        ico.extend_from_slice(&(data.len() as u32).to_le_bytes());
        ico.extend_from_slice(&offset.to_le_bytes());
        offset += data.len() as u32;
    }
    for (_, data) in payloads {
        ico.extend_from_slice(&data);
    }

    let output_bytes = write_bytes_atomic(&ico, output_path)?;
    let max_sz = *unique_sizes.last().unwrap_or(&256);
    Ok(build_report(
        output_path,
        original_bytes,
        output_bytes,
        max_sz,
        max_sz,
        OutputImageFormat::Ico,
        None,
        Some(format!("Generated {} resolutions: {:?} px", unique_sizes.len(), unique_sizes)),
    ))
}

/// Generates a tiled contact sheet / collage from multiple selected images.
pub fn create_contact_sheet(
    input_paths: &[String],
    output_path: &Path,
    columns: u32,
    cell_width: u32,
    cell_height: u32,
    gap: u32,
    bg_hex: &str,
    format: OutputImageFormat,
    quality: u8,
) -> Result<ImageProcessReport, String> {
    if input_paths.is_empty() {
        return Err("Select at least one image to build a contact sheet or collage.".to_string());
    }

    let cols = columns.clamp(1, 10).min(input_paths.len() as u32);
    let rows = (input_paths.len() as u32).div_ceil(cols);
    let cw = cell_width.clamp(64, 1600);
    let ch = cell_height.clamp(64, 1600);
    let g = gap.min(100);

    let canvas_w = cols * cw + (cols + 1) * g;
    let canvas_h = rows * ch + (rows + 1) * g;
    if canvas_w > super::MAX_IMAGE_DIMENSION || canvas_h > super::MAX_IMAGE_DIMENSION {
        return Err("Contact sheet dimensions exceed safe limits. Reduce cell size or columns.".to_string());
    }

    let [r, gr, b] = parse_hex_color(bg_hex, [21, 24, 32]);
    let mut canvas = RgbaImage::from_pixel(canvas_w, canvas_h, Rgba([r, gr, b, 255]));
    let mut total_src_bytes = 0u64;

    for (idx, raw_path) in input_paths.iter().enumerate() {
        let (img, _, sz) = open_validated_image(raw_path)?;
        total_src_bytes += sz;
        let thumb = img.resize_to_fill(cw, ch, FilterType::Lanczos3).to_rgba8();
        let col = (idx as u32) % cols;
        let row = (idx as u32) / cols;
        let x = g + col * (cw + g);
        let y = g + row * (ch + g);
        imageops::overlay(&mut canvas, &thumb, x as i64, y as i64);
    }

    let out = DynamicImage::ImageRgba8(canvas);
    let bytes = encode_image_bytes(&out, format, quality)?;
    let output_bytes = write_bytes_atomic(&bytes, output_path)?;
    let _ = fs::metadata(output_path);
    Ok(build_report(
        output_path,
        total_src_bytes,
        output_bytes,
        canvas_w,
        canvas_h,
        format,
        None,
        None,
    ))
}
