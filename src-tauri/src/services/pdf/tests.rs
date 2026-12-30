use super::convert::{images_to_pdf, pdf_to_images, PageSizeMode, PdfImageFormat};
use super::edit::{
    add_header_footer, add_page_numbers, add_text_annotation, add_watermark, compress_optimize_pdf,
    update_metadata, HeaderFooterOptions, PageNumberOptions, WatermarkOptions,
};
use super::inspect::{compare_pdfs, extract_pdf_text, inspect_pdf, render_page_data_url};
use super::organize::{merge_pdfs, split_pdf_groups, transform_pages};
use super::security::{protect_pdf, repair_pdf, unlock_pdf};
use super::{create_synthetic_pdf, parse_page_ranges, PagePlanItem, PdfMetadataUpdate};
use crate::security::path_validation::OverwritePolicy;
use image::{DynamicImage, ImageFormat, Rgba, RgbaImage};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;

fn temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("filekit-pdf-{label}-{}", uuid::Uuid::new_v4()));
    fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn parses_page_ranges_cleanly() {
    assert_eq!(parse_page_ranges("1-3, 5", 6).unwrap(), vec![1, 2, 3, 5]);
    assert_eq!(parse_page_ranges("", 3).unwrap(), vec![1, 2, 3]);
    assert!(parse_page_ranges("0", 3).is_err());
    assert!(parse_page_ranges("4", 3).is_err());
}

#[test]
fn inspects_merges_splits_and_transforms_pdfs() {
    let dir = temp_dir("organize");
    let a = dir.join("a.pdf");
    let b = dir.join("b.pdf");
    create_synthetic_pdf(&["Alpha Page 1", "Alpha Page 2"]).save(&a).unwrap();
    create_synthetic_pdf(&["Beta Page 1", "Beta Page 2", "Beta Page 3"]).save(&b).unwrap();

    // Inspect
    let info_a = inspect_pdf(a.to_str().unwrap(), None).unwrap();
    assert_eq!(info_a.page_count, 2);
    assert!(!info_a.is_encrypted);

    // Merge
    let merged = dir.join("merged.pdf");
    let cancel = AtomicBool::new(false);
    let (merged_pages, _) = merge_pdfs(
        &[a.to_string_lossy().into(), b.to_string_lossy().into()],
        &merged,
        &cancel,
        |_, _, _| {},
    )
    .unwrap();
    assert_eq!(merged_pages, 5);
    assert_eq!(inspect_pdf(merged.to_str().unwrap(), None).unwrap().page_count, 5);

    // Split
    let splits = split_pdf_groups(
        merged.to_str().unwrap(),
        dir.to_str().unwrap(),
        "merged",
        &[vec![1, 2], vec![3, 4, 5]],
        OverwritePolicy::Rename,
        None,
        &cancel,
        |_, _, _| {},
    )
    .unwrap();
    assert_eq!(splits.len(), 2);
    assert_eq!(inspect_pdf(&splits[0], None).unwrap().page_count, 2);
    assert_eq!(inspect_pdf(&splits[1], None).unwrap().page_count, 3);

    // Transform: reorder, duplicate, rotate
    let transformed = dir.join("transformed.pdf");
    let plan = vec![
        PagePlanItem { source_page: 5, rotate_delta: 90 },
        PagePlanItem { source_page: 1, rotate_delta: 0 },
        PagePlanItem { source_page: 1, rotate_delta: 180 },
    ];
    let (tx_count, _) = transform_pages(merged.to_str().unwrap(), &transformed, &plan, None).unwrap();
    assert_eq!(tx_count, 3);
    let tx_info = inspect_pdf(transformed.to_str().unwrap(), None).unwrap();
    assert_eq!(tx_info.pages[0].rotation, 90);
    assert_eq!(tx_info.pages[1].rotation, 0);
    assert_eq!(tx_info.pages[2].rotation, 180);

    // Text extraction
    let text_pages = extract_pdf_text(a.to_str().unwrap(), &[], None).unwrap();
    assert_eq!(text_pages.len(), 2);
    assert!(text_pages[0].text.contains("Alpha"));

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn converts_pdf_to_png_jpg_and_images_to_pdf() {
    let dir = temp_dir("convert");
    let src_pdf = dir.join("render.pdf");
    create_synthetic_pdf(&["Render One", "Render Two"]).save(&src_pdf).unwrap();

    // Live thumbnail data URL
    let data_url = render_page_data_url(src_pdf.to_str().unwrap(), 1, 200, None).unwrap();
    assert!(data_url.starts_with("data:image/jpeg;base64,"));

    let cancel = AtomicBool::new(false);
    // PDF -> PNG
    let pngs = pdf_to_images(
        src_pdf.to_str().unwrap(),
        dir.to_str().unwrap(),
        "out_png",
        PdfImageFormat::Png,
        96,
        85,
        &[1, 2],
        OverwritePolicy::Rename,
        None,
        &cancel,
        |_, _, _| {},
    )
    .unwrap();
    assert_eq!(pngs.len(), 2);
    assert!(image::open(&pngs[0]).unwrap().width() > 50);

    // PDF -> JPG
    let jpgs = pdf_to_images(
        src_pdf.to_str().unwrap(),
        dir.to_str().unwrap(),
        "out_jpg",
        PdfImageFormat::Jpg,
        72,
        80,
        &[1],
        OverwritePolicy::Rename,
        None,
        &cancel,
        |_, _, _| {},
    )
    .unwrap();
    assert_eq!(jpgs.len(), 1);
    assert!(fs::metadata(&jpgs[0]).unwrap().len() > 200);

    // Images -> PDF (create synthetic RGBA PNG to test alpha flattening too)
    let rgba_img = dir.join("badge.png");
    let img = RgbaImage::from_pixel(120, 80, Rgba([40, 120, 240, 180]));
    DynamicImage::ImageRgba8(img).save_with_format(&rgba_img, ImageFormat::Png).unwrap();

    let built_pdf = dir.join("from_images.pdf");
    let (pages, _) = images_to_pdf(
        &[rgba_img.to_string_lossy().into(), pngs[0].clone()],
        &built_pdf,
        PageSizeMode::A4,
        24.0,
        85,
        &cancel,
        |_, _, _| {},
    )
    .unwrap();
    assert_eq!(pages, 2);
    assert_eq!(inspect_pdf(built_pdf.to_str().unwrap(), None).unwrap().page_count, 2);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn edits_metadata_overlays_annotations_compresses_and_compares() {
    let dir = temp_dir("edit");
    let src = dir.join("base.pdf");
    create_synthetic_pdf(&["Page One Text", "Page Two Text"]).save(&src).unwrap();

    let meta_out = dir.join("meta.pdf");
    update_metadata(
        src.to_str().unwrap(),
        &meta_out,
        &PdfMetadataUpdate {
            title: Some("FileKit Report".into()),
            author: Some("Local User".into()),
            subject: Some("Testing".into()),
            keywords: Some("rust,pdf".into()),
            creator: None,
            producer: None,
        },
        None,
    )
    .unwrap();
    let meta_info = inspect_pdf(meta_out.to_str().unwrap(), None).unwrap();
    assert_eq!(meta_info.metadata.title.as_deref(), Some("FileKit Report"));
    assert_eq!(meta_info.metadata.author.as_deref(), Some("Local User"));

    // Watermark
    let wm_out = dir.join("wm.pdf");
    add_watermark(
        src.to_str().unwrap(),
        &wm_out,
        &WatermarkOptions {
            text: "CONFIDENTIAL".into(),
            font_size: 42.0,
            opacity: 0.25,
            angle_deg: 45.0,
        },
        &[],
        None,
    )
    .unwrap();
    assert_eq!(inspect_pdf(wm_out.to_str().unwrap(), None).unwrap().page_count, 2);

    // Page numbers
    let pn_out = dir.join("pn.pdf");
    add_page_numbers(
        src.to_str().unwrap(),
        &pn_out,
        &PageNumberOptions {
            prefix: "Page ".into(),
            font_size: 10.0,
            position: "bottom_center".into(),
            start_at: 1,
        },
        &[],
        None,
    )
    .unwrap();
    assert_eq!(inspect_pdf(pn_out.to_str().unwrap(), None).unwrap().page_count, 2);

    // Header & Footer
    let hf_out = dir.join("hf.pdf");
    add_header_footer(
        src.to_str().unwrap(),
        &hf_out,
        &HeaderFooterOptions {
            header_text: "FileKit Header".into(),
            footer_text: "Private Copy".into(),
            font_size: 9.0,
        },
        &[],
        None,
    )
    .unwrap();
    assert_eq!(inspect_pdf(hf_out.to_str().unwrap(), None).unwrap().page_count, 2);

    // Sticky-note annotation
    let ann_out = dir.join("ann.pdf");
    add_text_annotation(src.to_str().unwrap(), &ann_out, 1, "Check this value", "Reviewer", 72.0, 640.0, None).unwrap();
    let ann_doc = lopdf::Document::load(&ann_out).unwrap();
    let p1 = *ann_doc.get_pages().get(&1).unwrap();
    assert!(ann_doc.get_dictionary(p1).unwrap().has(b"Annots"));

    // Compress / optimize
    let comp_out = dir.join("compressed.pdf");
    let size_report = compress_optimize_pdf(wm_out.to_str().unwrap(), &comp_out, None).unwrap();
    assert!(size_report.output_bytes > 0);

    // Compare
    let cmp = compare_pdfs(src.to_str().unwrap(), meta_out.to_str().unwrap(), None, None).unwrap();
    assert!(!cmp.metadata_differences.is_empty());
    assert_eq!(cmp.page_diffs.len(), 2);

    // Repair
    let rep_out = dir.join("repaired.pdf");
    let report = repair_pdf(src.to_str().unwrap(), &rep_out, None).unwrap();
    assert_eq!(report.page_count, 2);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn protects_and_unlocks_pdf_with_aes256() {
    let dir = temp_dir("security");
    let src = dir.join("secret.pdf");
    create_synthetic_pdf(&["Top Secret"]).save(&src).unwrap();

    let locked = dir.join("locked.pdf");
    protect_pdf(src.to_str().unwrap(), &locked, "open123", "owner456", true, false, None).unwrap();

    let locked_info = inspect_pdf(locked.to_str().unwrap(), None).unwrap();
    assert!(locked_info.is_encrypted);
    assert!(locked_info.needs_password);

    assert!(inspect_pdf(locked.to_str().unwrap(), Some("wrong")).is_err());

    let authed_info = inspect_pdf(locked.to_str().unwrap(), Some("open123")).unwrap();
    assert_eq!(authed_info.page_count, 1);

    let unlocked = dir.join("unlocked.pdf");
    unlock_pdf(locked.to_str().unwrap(), &unlocked, "open123").unwrap();
    let unlocked_info = inspect_pdf(unlocked.to_str().unwrap(), None).unwrap();
    assert!(!unlocked_info.is_encrypted);
    assert_eq!(unlocked_info.page_count, 1);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn cancels_merge_safely() {
    let dir = temp_dir("cancel");
    let a = dir.join("a.pdf");
    let b = dir.join("b.pdf");
    create_synthetic_pdf(&["A"]).save(&a).unwrap();
    create_synthetic_pdf(&["B"]).save(&b).unwrap();

    let cancel = AtomicBool::new(true);
    let out = dir.join("should_not_exist.pdf");
    let res = merge_pdfs(
        &[a.to_string_lossy().into(), b.to_string_lossy().into()],
        &out,
        &cancel,
        |_, _, _| {},
    );
    assert!(res.is_err());
    assert!(!out.exists());

    let _ = fs::remove_dir_all(&dir);
}
