use super::convert::{convert_document, inspect_any_document};
use super::office::{
    docx_extract_tables_csv, docx_extract_text_file, docx_find_replace, docx_update_metadata,
    extract_office_media, inspect_docx, inspect_pptx,
};
use super::spreadsheet::{
    clean_csv, csv_to_xlsx, inspect_spreadsheet, merge_csv_files, preview_csv, split_csv_file,
    spreadsheet_to_delimited, CsvCleanOptions,
};
use super::text_md::{
    analyze_markdown, compute_text_stats, convert_file_encoding, html_to_markdown,
    read_text_file_safe, transform_text, TextTransformOptions,
};
use crate::security::path_validation::OverwritePolicy;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

fn make_temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "filekit_doc_test_{}_{}_{}",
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

fn write_zip(path: &Path, entries: &[(&str, &[u8])]) {
    let file = File::create(path).unwrap();
    let mut writer = ZipWriter::new(file);
    let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    for (name, data) in entries {
        writer.start_file(*name, opts).unwrap();
        writer.write_all(data).unwrap();
    }
    writer.finish().unwrap();
}

fn create_sample_docx(path: &Path) {
    let document_xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Quarterly Report</w:t></w:r></w:p>
    <w:p><w:r><w:t>Hello Acme team, welcome to FileKit.</w:t></w:r></w:p>
    <w:tbl>
      <w:tr><w:tc><w:p><w:r><w:t>Metric</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Value</w:t></w:r></w:p></w:tc></w:tr>
      <w:tr><w:tc><w:p><w:r><w:t>Revenue</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>42</w:t></w:r></w:p></w:tc></w:tr>
    </w:tbl>
  </w:body>
</w:document>"#;
    let core_xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
 xmlns:dc="http://purl.org/dc/elements/1.1/"
 xmlns:dcterms="http://purl.org/dc/terms/">
  <dc:title>Q4 Summary</dc:title>
  <dc:creator>Ada Lovelace</dc:creator>
  <dcterms:created>2026-01-01T00:00:00Z</dcterms:created>
</cp:coreProperties>"#;
    let rels_xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.org" TargetMode="External"/>
</Relationships>"#;
    let comments_xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<w:comments xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:comment w:id="0"><w:p><w:r><w:t>Review me</w:t></w:r></w:p></w:comment>
</w:comments>"#;
    let fake_png: &[u8] = &[137, 80, 78, 71, 13, 10, 26, 10];

    write_zip(
        path,
        &[
            ("word/document.xml", document_xml.as_bytes()),
            ("docProps/core.xml", core_xml.as_bytes()),
            ("word/_rels/document.xml.rels", rels_xml.as_bytes()),
            ("word/comments.xml", comments_xml.as_bytes()),
            ("word/media/image1.png", fake_png),
        ],
    );
}

fn create_sample_pptx(path: &Path) {
    let slide1 = r#"<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Slide One Title</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld>
</p:sld>"#;
    let notes1 = r#"<?xml version="1.0" encoding="UTF-8"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Remember to mention privacy.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld>
</p:notes>"#;
    let fake_png: &[u8] = &[137, 80, 78, 71, 13, 10, 26, 10];

    write_zip(
        path,
        &[
            ("ppt/slides/slide1.xml", slide1.as_bytes()),
            ("ppt/notesSlides/notesSlide1.xml", notes1.as_bytes()),
            ("ppt/media/logo.png", fake_png),
        ],
    );
}

#[test]
fn docx_inspect_replace_media_and_conversions() {
    let dir = make_temp_dir("docx");
    let docx = dir.join("sample.docx");
    create_sample_docx(&docx);
    let original_bytes = fs::read(&docx).unwrap();

    let info = inspect_docx(docx.to_str().unwrap()).unwrap();
    assert_eq!(info.metadata.title.as_deref(), Some("Q4 Summary"));
    assert_eq!(info.metadata.author.as_deref(), Some("Ada Lovelace"));
    assert_eq!(info.heading_count, 1);
    assert_eq!(info.table_count, 1);
    assert_eq!(info.embedded_image_count, 1);
    assert_eq!(info.hyperlink_count, 1);
    assert_eq!(info.comment_count, 1);
    assert!(info.word_count >= 6);

    let replaced = dir.join("replaced.docx");
    let rep = docx_find_replace(docx.to_str().unwrap(), &replaced, "Acme", "Globex", true).unwrap();
    assert_eq!(rep.replacements, 1);
    let info2 = inspect_docx(replaced.to_str().unwrap()).unwrap();
    assert_eq!(info2.comment_count, 0);
    assert!(info2.paragraphs.iter().any(|p| p.contains("Globex")));
    assert_eq!(info2.embedded_image_count, 1);

    let media_out = dir.join("media");
    fs::create_dir_all(&media_out).unwrap();
    let extracted = extract_office_media(
        docx.to_str().unwrap(),
        media_out.to_str().unwrap(),
        OverwritePolicy::Rename,
    )
    .unwrap();
    assert_eq!(extracted.len(), 1);
    assert!(Path::new(&extracted[0]).exists());

    for ext in ["txt", "html", "md", "pdf"] {
        let conv = convert_document(
            docx.to_str().unwrap(),
            ext,
            dir.to_str().unwrap(),
            &format!("out.{ext}"),
            OverwritePolicy::Rename,
        )
        .unwrap();
        assert!(conv.output_bytes > 0);
        assert!(Path::new(&conv.output_path).exists());
    }

    let pdf_bytes = fs::read(dir.join("out.pdf")).unwrap();
    assert!(pdf_bytes.starts_with(b"%PDF-"));

    // Metadata update & table CSV export & plain text export
    let meta_out = dir.join("meta.docx");
    docx_update_metadata(
        docx.to_str().unwrap(),
        &meta_out,
        "Updated Title",
        "Grace Hopper",
        "Testing",
    )
    .unwrap();
    let meta_info = inspect_docx(meta_out.to_str().unwrap()).unwrap();
    assert_eq!(meta_info.metadata.title.as_deref(), Some("Updated Title"));
    assert_eq!(meta_info.metadata.author.as_deref(), Some("Grace Hopper"));

    let table_csvs =
        docx_extract_tables_csv(docx.to_str().unwrap(), dir.to_str().unwrap(), OverwritePolicy::Rename)
            .unwrap();
    assert_eq!(table_csvs.len(), 1);
    assert!(fs::read_to_string(&table_csvs[0]).unwrap().contains("Revenue"));

    let txt_out = dir.join("plain.txt");
    docx_extract_text_file(docx.to_str().unwrap(), &txt_out).unwrap();
    assert!(fs::read_to_string(&txt_out).unwrap().contains("Quarterly Report"));

    // Original file must stay completely untouched.
    assert_eq!(fs::read(&docx).unwrap(), original_bytes);
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn pptx_odt_epub_rtf_inspection_and_text_export() {
    let dir = make_temp_dir("other_office");
    let pptx = dir.join("deck.pptx");
    create_sample_pptx(&pptx);
    let pinfo = inspect_pptx(pptx.to_str().unwrap()).unwrap();
    assert_eq!(pinfo.slide_count, 1);
    assert_eq!(pinfo.embedded_image_count, 1);
    assert!(pinfo.slides[0].texts.iter().any(|t| t.contains("Slide One Title")));
    assert!(pinfo.slides[0].notes.contains("privacy"));

    let pptx_txt = convert_document(
        pptx.to_str().unwrap(),
        "txt",
        dir.to_str().unwrap(),
        "deck.txt",
        OverwritePolicy::Rename,
    )
    .unwrap();
    assert!(fs::read_to_string(&pptx_txt.output_path).unwrap().contains("Slide One Title"));

    let odt = dir.join("note.odt");
    write_zip(
        &odt,
        &[(
            "content.xml",
            br#"<office:document-content><office:body><text:p>Hello ODT</text:p></office:body></office:document-content>"#,
        )],
    );
    let odt_uni = inspect_any_document(odt.to_str().unwrap()).unwrap();
    assert!(odt_uni.text_preview.contains("Hello ODT"));

    let epub = dir.join("book.epub");
    write_zip(
        &epub,
        &[("OEBPS/ch1.xhtml", b"<html><body><p>Chapter One</p></body></html>")],
    );
    let epub_uni = inspect_any_document(epub.to_str().unwrap()).unwrap();
    assert!(epub_uni.text_preview.contains("Chapter One"));

    let rtf = dir.join("doc.rtf");
    fs::write(&rtf, r#"{\rtf1\ansi Hello RTF\par Second line}"#).unwrap();
    let rtf_uni = inspect_any_document(rtf.to_str().unwrap()).unwrap();
    assert!(rtf_uni.text_preview.contains("Hello RTF"));

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn spreadsheet_csv_xlsx_clean_merge_split() {
    let dir = make_temp_dir("sheets");
    let csv_in = dir.join("data.csv");
    fs::write(
        &csv_in,
        "Full Name,Role,EmptyCol\n  Alice  ,Dev,\nBob,QA,\nAlice,Dev,\n,,\nCharlie,Ops,x,extra\n",
    )
    .unwrap();

    let cleaned = dir.join("cleaned.csv");
    let rep = clean_csv(
        csv_in.to_str().unwrap(),
        &cleaned,
        &CsvCleanOptions {
            delimiter: ",".into(),
            output_delimiter: ",".into(),
            trim_whitespace: true,
            remove_empty_rows: true,
            remove_empty_columns: true,
            remove_duplicates: true,
            normalize_headers: true,
            find_text: "".into(),
            replace_text: "".into(),
            sort_column: Some(0),
            filter_column: None,
            filter_contains: "".into(),
        },
    )
    .unwrap();
    assert_eq!(rep.duplicates_removed, 1);
    assert_eq!(rep.inconsistent_rows, 1);
    let cleaned_txt = fs::read_to_string(&cleaned).unwrap();
    assert!(cleaned_txt.starts_with("full_name,role,emptycol"));

    let xlsx = dir.join("book.xlsx");
    let (rows, cols) = csv_to_xlsx(cleaned.to_str().unwrap(), b',', &xlsx).unwrap();
    assert!(rows >= 4 && cols >= 3);

    let sinfo = inspect_spreadsheet(xlsx.to_str().unwrap()).unwrap();
    assert_eq!(sinfo.sheet_count, 1);
    assert_eq!(sinfo.sheets[0].rows, rows);

    let tsv = dir.join("exported.tsv");
    let exp_rows = spreadsheet_to_delimited(xlsx.to_str().unwrap(), None, &tsv, b'\t').unwrap();
    assert_eq!(exp_rows, rows);

    let csv2 = dir.join("data2.csv");
    fs::write(&csv2, "full_name,role,emptycol\nDana,PM,\n").unwrap();
    let merged = dir.join("merged.csv");
    let mrows = merge_csv_files(
        &[cleaned.to_str().unwrap().into(), csv2.to_str().unwrap().into()],
        &merged,
        b',',
    )
    .unwrap();
    assert_eq!(mrows, rows + 1);

    let parts = split_csv_file(
        merged.to_str().unwrap(),
        dir.to_str().unwrap(),
        2,
        b',',
        OverwritePolicy::Rename,
    )
    .unwrap();
    assert!(parts.len() >= 2);
    assert!(fs::read_to_string(&parts[0]).unwrap().contains("full_name"));

    // Preview + XLSX -> PDF export
    let preview = preview_csv(merged.to_str().unwrap(), b',', 3).unwrap();
    assert_eq!(preview.len(), 3);

    let xlsx_pdf = convert_document(
        xlsx.to_str().unwrap(),
        "pdf",
        dir.to_str().unwrap(),
        "sheet.pdf",
        OverwritePolicy::Rename,
    )
    .unwrap();
    assert!(fs::read(&xlsx_pdf.output_path).unwrap().starts_with(b"%PDF-"));

    // Large CSV (2,500 rows) clean & split check
    let big_csv = dir.join("big.csv");
    let mut big_buf = String::from("id,name,empty\n");
    for i in 0..2500 {
        big_buf.push_str(&format!("{i},User{i},\n"));
    }
    fs::write(&big_csv, &big_buf).unwrap();
    let big_clean = dir.join("big_clean.csv");
    let big_rep = clean_csv(
        big_csv.to_str().unwrap(),
        &big_clean,
        &CsvCleanOptions {
            delimiter: ",".into(),
            output_delimiter: ";".into(),
            trim_whitespace: true,
            remove_empty_rows: true,
            remove_empty_columns: true,
            remove_duplicates: true,
            normalize_headers: false,
            find_text: "".into(),
            replace_text: "".into(),
            sort_column: None,
            filter_column: Some(1),
            filter_contains: "User12".into(),
        },
    )
    .unwrap();
    assert!(big_rep.rows_after > 1 && big_rep.rows_after < 2500);
    assert!(fs::read_to_string(&big_clean).unwrap().contains(';'));
    assert_eq!(big_rep.empty_columns, vec![2]);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn text_markdown_xss_strip_and_encoding_conversion() {
    let stats = compute_text_stats("Hello world! Second sentence.\n\nNew para.");
    assert_eq!(stats.words, 6);
    assert_eq!(stats.sentences, 3);
    assert_eq!(stats.paragraphs, 2);

    let transformed = transform_text(
        "  beta \nalpha\n\nalpha  \n",
        &TextTransformOptions {
            find_text: "alpha".into(),
            replace_text: "gamma".into(),
            remove_duplicates: true,
            sort_lines: true,
            trim_lines: true,
            remove_blank_lines: true,
            line_ending: "lf".into(),
            case_mode: "upper".into(),
        },
    );
    assert_eq!(transformed, "BETA\nGAMMA");

    let md = "# Title\n\n### Skipped\n\nSee [Example](https://example.org) and ![pic](a.png)\n\n<script>alert(1)</script>\n\n```rust\nlet x = 1;";
    let analysis = analyze_markdown(md);
    assert_eq!(analysis.headings.len(), 2);
    assert_eq!(analysis.links, vec!["https://example.org"]);
    assert_eq!(analysis.image_refs, vec!["a.png"]);
    assert!(!analysis.safe_html.contains("<script>"));
    assert!(analysis.toc_markdown.contains("Title"));
    assert!(analysis.validation_warnings.iter().any(|w| w.contains("Unclosed fenced code")));
    assert!(analysis.validation_warnings.iter().any(|w| w.contains("skipped")));

    let md_from_html = html_to_markdown("<h1>Heading</h1><p>Body text</p>");
    assert!(md_from_html.contains("# Heading"));

    let dir = make_temp_dir("encoding");
    let win1252 = dir.join("legacy.txt");
    let utf8_out = dir.join("utf8.txt");
    // 0xE9 = 'é' in Windows-1252
    fs::write(&win1252, b"caf\xE9").unwrap();
    let loaded_legacy = read_text_file_safe(win1252.to_str().unwrap(), 1024 * 64).unwrap();
    assert!(!loaded_legacy.is_valid_utf8);
    let (bytes, _lossy) = convert_file_encoding(&win1252, &utf8_out, "windows-1252", "utf-8").unwrap();
    assert!(bytes > 0);
    assert_eq!(fs::read_to_string(&utf8_out).unwrap(), "café");
    let loaded_utf8 = read_text_file_safe(utf8_out.to_str().unwrap(), 1024 * 64).unwrap();
    assert!(loaded_utf8.is_valid_utf8);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn rejects_malformed_docx_cleanly() {
    let dir = make_temp_dir("bad_docx");
    let bad = dir.join("corrupt.docx");
    fs::write(&bad, b"not a zip archive at all").unwrap();
    assert!(inspect_docx(bad.to_str().unwrap()).is_err());

    let empty_zip = dir.join("missing_xml.docx");
    write_zip(&empty_zip, &[("hello.txt", b"world")]);
    assert!(inspect_docx(empty_zip.to_str().unwrap()).is_err());
    let _ = fs::remove_dir_all(&dir);
}
