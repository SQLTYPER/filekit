use super::advanced::{create_contact_sheet, create_multi_res_ico, extract_gif_frames};
use super::inspect::{compare_images, inspect_image, render_image_preview};
use super::metadata::strip_metadata;
use super::transform::{add_border, compress_image, convert_image, edit_image, resize_image, ImageEditParams, ResizeMode, ResizeOptions};
use super::watermark::{apply_image_watermark, apply_text_watermark, ImageWatermarkOptions, TextWatermarkOptions};
use super::OutputImageFormat;
use crate::security::path_validation::OverwritePolicy;
use image::codecs::gif::{GifEncoder, Repeat};
use image::{Delay, DynamicImage, Frame, GenericImageView, ImageFormat, Rgba, RgbaImage};
use std::fs::{self, File};
use std::path::PathBuf;

fn temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("filekit-img-{label}-{}", uuid::Uuid::new_v4()));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn write_test_png(path: &std::path::Path, w: u32, h: u32, alpha: u8) {
    let mut img = RgbaImage::new(w, h);
    for (x, y, px) in img.enumerate_pixels_mut() {
        *px = Rgba([(x * 3) as u8, (y * 2) as u8, 180, alpha]);
    }
    DynamicImage::ImageRgba8(img).save_with_format(path, ImageFormat::Png).unwrap();
}

#[test]
fn converts_all_formats_and_preserves_alpha_and_immutability() {
    let dir = temp_dir("convert");
    let src = dir.join("source.png");
    write_test_png(&src, 96, 64, 160);
    let src_bytes_before = fs::read(&src).unwrap();

    for fmt in [
        OutputImageFormat::Png,
        OutputImageFormat::Jpg,
        OutputImageFormat::Webp,
        OutputImageFormat::Bmp,
        OutputImageFormat::Tiff,
        OutputImageFormat::Gif,
        OutputImageFormat::Ico,
    ] {
        let out = dir.join(format!("out.{}", fmt.extension()));
        let rep = convert_image(src.to_str().unwrap(), &out, fmt, 85, true).unwrap();
        assert!(out.exists());
        assert!(rep.output_bytes > 0);
        let decoded = image::open(&out).unwrap();
        assert_eq!(decoded.width(), 96);
        assert_eq!(decoded.height(), 64);
        if fmt == OutputImageFormat::Png {
            assert!(decoded.color().has_alpha());
        }
        if fmt == OutputImageFormat::Jpg {
            assert!(rep.warning.is_some());
        }
    }

    assert_eq!(fs::read(&src).unwrap(), src_bytes_before);
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn preserves_animated_gif_and_extracts_frames() {
    let dir = temp_dir("gif");
    let src_gif = dir.join("anim.gif");
    {
        let file = File::create(&src_gif).unwrap();
        let mut enc = GifEncoder::new(file);
        enc.set_repeat(Repeat::Infinite).unwrap();
        let f1 = Frame::from_parts(RgbaImage::from_pixel(40, 40, Rgba([255, 0, 0, 255])), 0, 0, Delay::from_numer_denom_ms(100, 1));
        let f2 = Frame::from_parts(RgbaImage::from_pixel(40, 40, Rgba([0, 255, 0, 255])), 0, 0, Delay::from_numer_denom_ms(100, 1));
        enc.encode_frame(f1).unwrap();
        enc.encode_frame(f2).unwrap();
    }

    let info = inspect_image(src_gif.to_str().unwrap()).unwrap();
    assert!(info.is_animated);
    assert_eq!(info.frame_count, 2);

    let copy_gif = dir.join("copy.gif");
    convert_image(src_gif.to_str().unwrap(), &copy_gif, OutputImageFormat::Gif, 90, true).unwrap();
    let copy_info = inspect_image(copy_gif.to_str().unwrap()).unwrap();
    assert_eq!(copy_info.frame_count, 2);

    let frames = extract_gif_frames(src_gif.to_str().unwrap(), dir.to_str().unwrap(), "anim", OverwritePolicy::Rename).unwrap();
    assert_eq!(frames.len(), 2);
    assert!(image::open(&frames[0]).unwrap().width() == 40);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn compresses_resizes_and_edits_images_accurately() {
    let dir = temp_dir("ops");
    let src = dir.join("big.png");
    write_test_png(&src, 320, 240, 255);

    // Compress with honest target check
    let comp = dir.join("comp.jpg");
    let rep = compress_image(src.to_str().unwrap(), &comp, OutputImageFormat::Jpg, 85, Some(50_000), Some(200), Some(200)).unwrap();
    assert_eq!(rep.target_met, Some(true));
    assert!(rep.output_bytes <= 50_000);
    assert!(image::open(&comp).unwrap().width() <= 200);

    // Resize Fit / Fill / Stretch / no-upscale
    let r_fit = dir.join("fit.png");
    resize_image(src.to_str().unwrap(), &r_fit, &ResizeOptions {
        width: Some(100), height: Some(100), percent: None, keep_aspect: true,
        mode: ResizeMode::Fit, prevent_upscale: true, format: OutputImageFormat::Png, quality: 90,
    }).unwrap();
    let fit_img = image::open(&r_fit).unwrap();
    assert!(fit_img.width() <= 100 && fit_img.height() <= 100);

    let r_noup = dir.join("noup.png");
    resize_image(src.to_str().unwrap(), &r_noup, &ResizeOptions {
        width: Some(1200), height: Some(1200), percent: None, keep_aspect: true,
        mode: ResizeMode::Fit, prevent_upscale: true, format: OutputImageFormat::Png, quality: 90,
    }).unwrap();
    let noup_img = image::open(&r_noup).unwrap();
    assert!(noup_img.width() <= 320 && noup_img.height() <= 240);

    // Edit: crop + rotate90 + flip + tonal + blur + sharpen
    let edited = dir.join("edited.png");
    edit_image(src.to_str().unwrap(), &edited, &ImageEditParams {
        crop_x: Some(10), crop_y: Some(10), crop_width: Some(100), crop_height: Some(60),
        rotate_deg: 90, flip_horizontal: true, flip_vertical: false,
        brightness: 10, contrast: 12.0, saturation: 20.0, exposure: 0.25,
        grayscale: false, blur_sigma: 0.5, sharpen_sigma: 0.8,
        format: OutputImageFormat::Png, quality: 90,
    }).unwrap();
    let ed_img = image::open(&edited).unwrap();
    assert_eq!(ed_img.dimensions(), (60, 100)); // rotated 90°!

    // Border
    let bordered = dir.join("bordered.png");
    add_border(edited.to_str().unwrap(), &bordered, 10, 10, 10, 10, "#111318", OutputImageFormat::Png, 90).unwrap();
    assert_eq!(image::open(&bordered).unwrap().dimensions(), (80, 120));

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn applies_watermarks_compares_strips_metadata_and_builds_ico_sheet() {
    let dir = temp_dir("adv");
    let src = dir.join("photo.png");
    let logo = dir.join("logo.png");
    write_test_png(&src, 240, 180, 255);
    write_test_png(&logo, 48, 48, 220);

    // Text watermark
    let wm_txt = dir.join("wm_txt.png");
    apply_text_watermark(src.to_str().unwrap(), &wm_txt, &TextWatermarkOptions {
        text: "FILEKIT".into(), font_size: 28.0, color_hex: "#FFFFFF".into(),
        opacity: 0.6, angle_deg: 15.0, position: "center".into(), margin: 12,
        format: OutputImageFormat::Png, quality: 90,
    }).unwrap();
    assert!(wm_txt.exists());

    // Image watermark
    let wm_img = dir.join("wm_img.png");
    apply_image_watermark(src.to_str().unwrap(), &wm_img, &ImageWatermarkOptions {
        watermark_path: logo.to_string_lossy().into(), scale_percent: 25.0,
        opacity: 0.7, position: "bottom_right".into(), margin: 8,
        format: OutputImageFormat::Png, quality: 90,
    }).unwrap();
    assert!(wm_img.exists());

    // Compare (must show pixel diff between original & watermarked!)
    let cmp = compare_images(src.to_str().unwrap(), wm_img.to_str().unwrap()).unwrap();
    assert!(cmp.percent_pixels_differing > 0.0);
    assert!(cmp.diff_preview_data_url.unwrap().starts_with("data:image/"));

    // Preview data URL
    let prev = render_image_preview(src.to_str().unwrap(), 160).unwrap();
    assert!(prev.starts_with("data:image/"));

    // Metadata strip (lossless container strip)
    let stripped = dir.join("stripped.png");
    let srep = strip_metadata(src.to_str().unwrap(), &stripped, None, 90).unwrap();
    assert_eq!(srep.exif_tags_after, 0);

    // Multi-res ICO
    let ico = dir.join("app.ico");
    let ico_rep = create_multi_res_ico(logo.to_str().unwrap(), &ico, &[16, 32, 64, 256]).unwrap();
    assert!(ico_rep.output_bytes > 100);
    assert!(ico.exists());

    // Contact sheet / collage
    let sheet = dir.join("sheet.png");
    create_contact_sheet(
        &[src.to_string_lossy().into(), logo.to_string_lossy().into()],
        &sheet, 2, 100, 100, 8, "#111318", OutputImageFormat::Png, 90,
    ).unwrap();
    let sheet_img = image::open(&sheet).unwrap();
    assert_eq!(sheet_img.dimensions(), (224, 116));

    // Corrupt image rejected cleanly
    let bad = dir.join("corrupt.png");
    fs::write(&bad, b"not an image at all").unwrap();
    assert!(inspect_image(bad.to_str().unwrap()).is_err());

    let _ = fs::remove_dir_all(&dir);
}
