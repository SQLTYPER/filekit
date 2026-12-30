use super::{
    encode_preview_data_url, open_validated_image, ExifEntry, ImageCompareReport, ImageInfo,
};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use image::codecs::gif::GifDecoder;
use image::{AnimationDecoder, GenericImageView, ImageFormat, ImageReader, Rgba, RgbaImage};
use std::fs::{self, File};
use std::io::BufReader;

/// Inspects image dimensions, real signature format, color model, alpha, GIF animation, and EXIF/GPS tags.
pub fn inspect_image(raw_path: &str) -> Result<ImageInfo, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let file_size_bytes = fs::metadata(&canonical)
        .map_err(|err| format!("Unable to read image size: {err}"))?
        .len();
    let file_name = canonical
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default();

    let (img, detected_format, _) = open_validated_image(raw_path)?;
    let (width, height) = img.dimensions();
    let color = img.color();

    let (is_animated, frame_count) = check_gif_frames(&canonical, &detected_format);
    let (exif_entries, has_gps_metadata, camera_summary) = read_exif_entries(&canonical);

    Ok(ImageInfo {
        path: strip_verbatim_prefix(&canonical),
        file_name,
        file_size_bytes,
        detected_format,
        width,
        height,
        color_model: format!("{color:?}"),
        has_alpha: color.has_alpha(),
        is_animated,
        frame_count,
        has_gps_metadata,
        exif_entries,
        camera_summary,
    })
}

pub fn render_image_preview(raw_path: &str, max_dim: u32) -> Result<String, String> {
    let (img, _, _) = open_validated_image(raw_path)?;
    encode_preview_data_url(&img, max_dim)
}

/// Real pixel-level comparison between two images with heatmap visualization.
pub fn compare_images(path_a: &str, path_b: &str) -> Result<ImageCompareReport, String> {
    let (img_a, _, bytes_a) = open_validated_image(path_a)?;
    let (img_b, _, bytes_b) = open_validated_image(path_b)?;

    let name_a = std::path::Path::new(path_a)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let name_b = std::path::Path::new(path_b)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();

    let (wa, ha) = img_a.dimensions();
    let (wb, hb) = img_b.dimensions();
    let dimensions_match = wa == wb && ha == hb;

    // Normalize both to a common comparison grid capped at 1024px edge for responsive diffing.
    let cmp_w = wa.min(wb).min(1024).max(1);
    let cmp_h = ha.min(hb).min(1024).max(1);
    let buf_a = img_a
        .resize_exact(cmp_w, cmp_h, image::imageops::FilterType::Triangle)
        .to_rgba8();
    let buf_b = img_b
        .resize_exact(cmp_w, cmp_h, image::imageops::FilterType::Triangle)
        .to_rgba8();

    let mut diff_img = RgbaImage::new(cmp_w, cmp_h);
    let mut sum_abs: f64 = 0.0;
    let mut sum_sq: f64 = 0.0;
    let mut differing_pixels: u64 = 0;
    let mut max_channel_diff: u8 = 0;

    for y in 0..cmp_h {
        for x in 0..cmp_w {
            let pa = buf_a.get_pixel(x, y);
            let pb = buf_b.get_pixel(x, y);
            let dr = (pa[0] as i16 - pb[0] as i16).unsigned_abs() as u8;
            let dg = (pa[1] as i16 - pb[1] as i16).unsigned_abs() as u8;
            let db = (pa[2] as i16 - pb[2] as i16).unsigned_abs() as u8;
            let da = (pa[3] as i16 - pb[3] as i16).unsigned_abs() as u8;

            let px_max = dr.max(dg).max(db).max(da);
            if px_max > max_channel_diff {
                max_channel_diff = px_max;
            }
            if px_max > 0 {
                differing_pixels += 1;
            }

            sum_abs += (dr as f64 + dg as f64 + db as f64) / 3.0;
            sum_sq += (dr as f64 * dr as f64 + dg as f64 * dg as f64 + db as f64 * db as f64) / 3.0;

            // Amplified difference heatmap (violet-magenta glow on differing pixels).
            let boost = (px_max as u16 * 3).min(255) as u8;
            if px_max == 0 {
                let lum = ((pa[0] as u16 + pa[1] as u16 + pa[2] as u16) / 6) as u8;
                diff_img.put_pixel(x, y, Rgba([lum, lum, lum, 255]));
            } else {
                diff_img.put_pixel(x, y, Rgba([255, 255 - boost.min(200), boost, 255]));
            }
        }
    }

    let total_px = (cmp_w as f64) * (cmp_h as f64);
    let mean_abs_diff = (sum_abs / total_px) as f32;
    let rmse = (sum_sq / total_px).sqrt() as f32;
    let percent_pixels_differing = ((differing_pixels as f64 / total_px) * 100.0) as f32;

    let diff_preview_data_url =
        encode_preview_data_url(&image::DynamicImage::ImageRgba8(diff_img), 640).ok();

    Ok(ImageCompareReport {
        first_name: name_a,
        second_name: name_b,
        first_width: wa,
        first_height: ha,
        second_width: wb,
        second_height: hb,
        first_bytes: bytes_a,
        second_bytes: bytes_b,
        dimensions_match,
        mean_abs_diff,
        rmse,
        percent_pixels_differing,
        max_channel_diff,
        diff_preview_data_url,
    })
}

fn check_gif_frames(path: &std::path::Path, detected_format: &str) -> (bool, usize) {
    let is_gif = detected_format.eq_ignore_ascii_case("gif")
        || ImageReader::open(path)
            .ok()
            .and_then(|r| r.with_guessed_format().ok())
            .and_then(|r| r.format())
            == Some(ImageFormat::Gif);
    if !is_gif {
        return (false, 1);
    }

    let Ok(file) = File::open(path) else {
        return (false, 1);
    };
    let Ok(decoder) = GifDecoder::new(BufReader::new(file)) else {
        return (false, 1);
    };
    let count = decoder.into_frames().count();
    (count > 1, count.max(1))
}

pub(crate) fn read_exif_entries(path: &std::path::Path) -> (Vec<ExifEntry>, bool, Option<String>) {
    let Ok(file) = File::open(path) else {
        return (Vec::new(), false, None);
    };
    let mut reader = BufReader::new(&file);
    let Ok(exif) = exif::Reader::new().read_from_container(&mut reader) else {
        return (Vec::new(), false, None);
    };

    let mut entries = Vec::new();
    let mut has_gps = false;
    let mut make: Option<String> = None;
    let mut model: Option<String> = None;

    for field in exif.fields() {
        let tag_name = field.tag.to_string();
        let value = field.display_value().with_unit(&exif).to_string();
        let is_gps = tag_name.starts_with("GPS");
        if is_gps {
            has_gps = true;
        }
        if tag_name == "Make" {
            make = Some(value.trim_matches('"').to_string());
        } else if tag_name == "Model" {
            model = Some(value.trim_matches('"').to_string());
        }
        entries.push(ExifEntry {
            tag: tag_name,
            value,
            is_gps,
        });
    }

    let camera_summary = match (make, model) {
        (Some(mk), Some(md)) => Some(if md.to_lowercase().starts_with(&mk.to_lowercase()) {
            md
        } else {
            format!("{mk} {md}")
        }),
        (Some(mk), None) => Some(mk),
        (None, Some(md)) => Some(md),
        (None, None) => None,
    };

    (entries, has_gps, camera_summary)
}
