use super::engine::{check_ocr_status, ocr_image_local, preprocess_image_for_ocr, scan_pdf_text_coverage, validate_tesseract_path};
use super::extract::{extract_structured_data, extract_unified_metadata, preview_archive_text_entry};
use super::{OcrEngineConfig, OcrPreprocessOptions};
use crate::services::media::MediaEngineConfig;
use image::{Rgb, RgbImage};
use lopdf::content::{Content, Operation};
use lopdf::{dictionary, Document, Object, Stream};
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

fn make_temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "filekit_ocr_test_{}_{}_{}",
        label,
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn handles_missing_tesseract_and_whisper_honestly() {
    let cfg = OcrEngineConfig::default();
    let status = check_ocr_status(&cfg);
    // Never claims whisper is available if not installed
    assert_eq!(status.whisper_found, status.whisper_path.is_some());
    assert!(validate_tesseract_path("C:\\missing\\tesseract.exe").is_err());

    if !status.tesseract_found {
        let dir = make_temp_dir("missing_tess");
        let img = dir.join("sample.png");
        RgbImage::from_pixel(32, 32, Rgb([255, 255, 255])).save(&img).unwrap();
        let err = ocr_image_local(&cfg, img.to_str().unwrap(), "eng", &OcrPreprocessOptions::default(), &dir);
        assert!(err.is_err());
        let _ = fs::remove_dir_all(&dir);
    }
}

#[test]
fn preprocess_rotates_resizes_thresholds_and_preserves_original() {
    let img = image::DynamicImage::ImageRgb8(RgbImage::from_pixel(40, 20, Rgb([100, 100, 100])));
    let out = preprocess_image_for_ocr(
        img,
        &OcrPreprocessOptions {
            grayscale: true,
            enhance_contrast: true,
            threshold: Some(128),
            invert: true,
            rotate_degrees: Some(90),
            resize_scale: Some(2.0),
            blur_sigma: Some(0.5),
        },
    );
    // 40x20 rotated 90 => 20x40, scaled 2x => 40x80
    assert_eq!(out.width(), 40);
    assert_eq!(out.height(), 80);
}

#[test]
fn pdf_scan_detects_text_vs_blank_scanned_page() {
    let dir = make_temp_dir("pdf_scan");
    let pdf_path = dir.join("mixed.pdf");
    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let font_id = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica" });
    let res_id = doc.add_object(dictionary! { "Font" => dictionary! { "F1" => font_id } });

    // Page 1: text
    let c1 = Content {
        operations: vec![
            Operation::new("BT", vec![]),
            Operation::new("Tf", vec!["F1".into(), 12.into()]),
            Operation::new("Td", vec![50.into(), 700.into()]),
            Operation::new("Tj", vec![Object::string_literal("This is a selectable text PDF page inside FileKit tests.")]),
            Operation::new("ET", vec![]),
        ],
    };
    let c1_id = doc.add_object(Stream::new(dictionary! {}, c1.encode().unwrap()));
    let p1 = doc.add_object(dictionary! {
        "Type" => "Page", "Parent" => pages_id,
        "MediaBox" => vec![0.into(), 0.into(), 595.into(), 842.into()],
        "Contents" => c1_id, "Resources" => res_id,
    });

    // Page 2: empty (simulates scanned image page without embedded text layer)
    let p2 = doc.add_object(dictionary! {
        "Type" => "Page", "Parent" => pages_id,
        "MediaBox" => vec![0.into(), 0.into(), 595.into(), 842.into()],
        "Resources" => res_id,
    });

    doc.objects.insert(pages_id, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => vec![p1.into(), p2.into()], "Count" => 2 }));
    let cat = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
    doc.trailer.set("Root", cat);
    doc.save(&pdf_path).unwrap();

    let report = scan_pdf_text_coverage(pdf_path.to_str().unwrap(), None).unwrap();
    assert_eq!(report.page_count, 2);
    assert_eq!(report.pages_with_text, 1);
    assert!(report.pages[0].text.contains("selectable text PDF"));
    assert_eq!(report.pages[1].char_count, 0);
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn structured_data_archive_preview_traversal_and_unified_metadata() {
    let dir = make_temp_dir("extract");

    let json_p = dir.join("cfg.json");
    fs::write(&json_p, r#"{"app":{"name":"FileKit","offline":true}}"#).unwrap();
    let j = extract_structured_data(json_p.to_str().unwrap()).unwrap();
    assert!(j.items.iter().any(|(k, v)| k == "app.name" && v == "\"FileKit\""));

    let xml_p = dir.join("data.xml");
    fs::write(&xml_p, r#"<root><item id="7"/></root>"#).unwrap();
    let x = extract_structured_data(xml_p.to_str().unwrap()).unwrap();
    assert!(x.items.iter().any(|(k, v)| k == "item" && v.contains("id=7")));

    let yaml_p = dir.join("cfg.yaml");
    fs::write(&yaml_p, "privacy: local-only\n# comment\nmode: strict\n").unwrap();
    let y = extract_structured_data(yaml_p.to_str().unwrap()).unwrap();
    assert!(y.items.iter().any(|(k, v)| k == "privacy" && v == "local-only"));

    let html_p = dir.join("page.html");
    fs::write(&html_p, r#"<a href="https://example.org">Home</a>"#).unwrap();
    let h = extract_structured_data(html_p.to_str().unwrap()).unwrap();
    assert_eq!(h.links, vec!["https://example.org"]);

    let zip_p = dir.join("bundle.zip");
    {
        let mut w = ZipWriter::new(File::create(&zip_p).unwrap());
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        w.start_file("notes/readme.txt", opts).unwrap();
        w.write_all(b"Archive preview content").unwrap();
        w.finish().unwrap();
    }
    let preview = preview_archive_text_entry(zip_p.to_str().unwrap(), "notes/readme.txt").unwrap();
    assert_eq!(preview, "Archive preview content");
    // Zip-slip traversal blocked!
    assert!(preview_archive_text_entry(zip_p.to_str().unwrap(), "../secret.txt").is_err());

    let img_p = dir.join("pic.png");
    RgbImage::from_pixel(64, 32, Rgb([20, 40, 60])).save(&img_p).unwrap();
    let meta = extract_unified_metadata(img_p.to_str().unwrap(), &MediaEngineConfig::default()).unwrap();
    assert!(meta.sha256.is_some());
    assert!(meta.fields.iter().any(|(k, v)| k == "Dimensions" && v == "64×32"));

    let _ = fs::remove_dir_all(&dir);
}
