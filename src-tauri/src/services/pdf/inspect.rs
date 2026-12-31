use super::{
    load_document, ordered_pages, pdf_object_to_string, read_page_geometry, PdfComparePageDiff,
    PdfCompareResult, PdfInfo, PdfMetadata, PdfPageInfo, PdfSignatureInfo, PdfTextPage,
};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use crate::services::temp_storage::TempStorageService;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use hayro::hayro_interpret::InterpreterSettings;
use hayro::vello_cpu::color::palette::css::WHITE;
use hayro::{render, PixmapSettings, RenderCache, RenderSettings};
use hayro_syntax::Pdf as HayroPdf;
use image::codecs::jpeg::JpegEncoder;
use image::{DynamicImage, RgbaImage};
use lopdf::{Document, Object};
use sha2::{Digest, Sha256};
use std::collections::{HashSet, VecDeque};
use std::fs;
use std::io::Cursor;
use std::process::Command;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::UNIX_EPOCH;

const MAX_CACHED_PDFS: usize = 4;

#[derive(Debug, Clone, PartialEq, Eq)]
struct PdfCacheKey {
    path: std::path::PathBuf,
    size_bytes: u64,
    modified_ns: u128,
    password_digest: Option<[u8; 32]>,
}

fn pdf_render_cache() -> &'static Mutex<VecDeque<(PdfCacheKey, Arc<HayroPdf>)>> {
    static CACHE: OnceLock<Mutex<VecDeque<(PdfCacheKey, Arc<HayroPdf>)>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(VecDeque::new()))
}

fn get_or_load_hayro_pdf(
    canonical: &std::path::Path,
    password: Option<&str>,
) -> Result<Arc<HayroPdf>, String> {
    let meta = fs::metadata(canonical).map_err(|err| format!("Unable to stat PDF file: {err}"))?;
    let modified_ns = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let password_digest = password.map(|pwd| {
        let mut h = Sha256::new();
        h.update(pwd.as_bytes());
        h.finalize().into()
    });
    let key = PdfCacheKey {
        path: canonical.to_path_buf(),
        size_bytes: meta.len(),
        modified_ns,
        password_digest,
    };

    if let Ok(mut guard) = pdf_render_cache().lock() {
        if let Some(pos) = guard.iter().position(|(k, _)| *k == key) {
            let entry = guard.remove(pos).unwrap();
            let pdf = Arc::clone(&entry.1);
            guard.push_front(entry);
            return Ok(pdf);
        }
    }

    let bytes = load_pdf_bytes_for_hayro(canonical, password)?;
    let pdf = Arc::new(
        HayroPdf::new(Arc::new(bytes))
            .map_err(|err| format!("Unable to render PDF with local engine: {err:?}"))?,
    );

    if let Ok(mut guard) = pdf_render_cache().lock() {
        guard.retain(|(k, _)| *k != key);
        guard.push_front((key, Arc::clone(&pdf)));
        while guard.len() > MAX_CACHED_PDFS {
            guard.pop_back();
        }
    }
    Ok(pdf)
}

/// Inspects PDF structure, dimensions, metadata, encryption state, and signature fields.
pub fn inspect_pdf(raw_path: &str, password: Option<&str>) -> Result<PdfInfo, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let file_size_bytes = fs::metadata(&canonical)
        .map_err(|err| format!("Unable to read PDF file size: {err}"))?
        .len();
    let file_name = canonical
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default();

    let doc = if let Some(pwd) = password {
        Document::load_with_password(&canonical, pwd)
            .map_err(|_| "Incorrect password or unsupported PDF encryption.".to_string())?
    } else {
        Document::load(&canonical).map_err(|err| format!("Failed to parse PDF file: {err}"))?
    };
    let pdf_version = doc.version.clone();
    let is_encrypted = doc.is_encrypted() || doc.encryption_state.is_some();
    let mut needs_password = false;

    if password.is_none() && doc.is_encrypted() {
        let mut probe = doc.clone();
        if probe.decrypt("").is_err() {
            needs_password = true;
        }
    }

    if needs_password {
        return Ok(PdfInfo {
            path: strip_verbatim_prefix(&canonical),
            file_name,
            file_size_bytes,
            pdf_version,
            page_count: 0,
            is_encrypted: true,
            needs_password: true,
            metadata: empty_metadata(),
            pages: Vec::new(),
            signatures: Vec::new(),
        });
    }

    let pages_map = ordered_pages(&doc);
    let pages: Vec<PdfPageInfo> = pages_map
        .iter()
        .map(|(page_num, page_id)| {
            let (width_pt, height_pt, rotation) = read_page_geometry(&doc, *page_id);
            PdfPageInfo {
                page_number: *page_num,
                width_pt,
                height_pt,
                rotation,
            }
        })
        .collect();

    let metadata = extract_metadata(&doc);
    let signatures = inspect_signature_fields(&doc);

    Ok(PdfInfo {
        path: strip_verbatim_prefix(&canonical),
        file_name,
        file_size_bytes,
        pdf_version,
        page_count: pages.len() as u32,
        is_encrypted,
        needs_password: false,
        metadata,
        pages,
        signatures,
    })
}

fn empty_metadata() -> PdfMetadata {
    PdfMetadata {
        title: None,
        author: None,
        subject: None,
        keywords: None,
        creator: None,
        producer: None,
        creation_date: None,
        mod_date: None,
    }
}

fn extract_metadata(doc: &Document) -> PdfMetadata {
    let info_dict = doc
        .trailer
        .get(b"Info")
        .ok()
        .and_then(|obj| match obj {
            Object::Reference(id) => doc.get_dictionary(*id).ok(),
            Object::Dictionary(d) => Some(d),
            _ => None,
        });

    let read_key = |key: &[u8]| -> Option<String> {
        info_dict
            .and_then(|d| d.get(key).ok())
            .and_then(pdf_object_to_string)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    };

    PdfMetadata {
        title: read_key(b"Title"),
        author: read_key(b"Author"),
        subject: read_key(b"Subject"),
        keywords: read_key(b"Keywords"),
        creator: read_key(b"Creator"),
        producer: read_key(b"Producer"),
        creation_date: read_key(b"CreationDate"),
        mod_date: read_key(b"ModDate"),
    }
}

/// Scans `/Type /Sig` dictionaries for signature metadata.
/// Honestly flags `cryptographic_verification_supported: false` because X.509/PKCS#7
/// trust-chain verification is not implemented in Phase 2.
fn inspect_signature_fields(doc: &Document) -> Vec<PdfSignatureInfo> {
    let mut signatures = Vec::new();
    for (idx, (_, object)) in doc.objects.iter().enumerate() {
        let Ok(dict) = object.as_dict() else {
            continue;
        };
        let is_sig = dict
            .get(b"Type")
            .ok()
            .and_then(pdf_object_to_string)
            .map(|t| t == "Sig")
            .unwrap_or(false)
            || (dict.has(b"ByteRange") && dict.has(b"Contents"));

        if !is_sig {
            continue;
        }

        let read = |k: &[u8]| {
            dict.get(k)
                .ok()
                .and_then(pdf_object_to_string)
                .filter(|s| !s.trim().is_empty())
        };

        signatures.push(PdfSignatureInfo {
            field_name: format!("Signature {}", idx + 1),
            signer_name: read(b"Name"),
            reason: read(b"Reason"),
            location: read(b"Location"),
            sub_filter: read(b"SubFilter"),
            signed_at: read(b"M"),
            has_byte_range: dict.has(b"ByteRange"),
            cryptographic_verification_supported: false,
        });
    }
    signatures
}

/// Renders a single PDF page to a compact JPEG data URL using pure-Rust `hayro`.
pub fn render_page_data_url(
    raw_path: &str,
    page_number: u32,
    max_width: u32,
    password: Option<&str>,
) -> Result<String, String> {
    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let pdf = get_or_load_hayro_pdf(&canonical, password)?;

    let pages = pdf.pages();
    let idx = page_number.checked_sub(1).ok_or("Page numbers start at 1.")? as usize;
    let page = pages
        .get(idx)
        .ok_or_else(|| format!("Page {page_number} does not exist."))?;

    let render_w = page.render_dimensions().0.max(1.0);
    let target_w = max_width.clamp(80, 1600) as f32;
    let scale = (target_w / render_w).clamp(0.15, 2.5);

    let pixmap_settings = PixmapSettings {
        x_scale: scale,
        y_scale: scale,
        bg_color: WHITE,
    };

    let cache = RenderCache::new();
    let pixmap = render(
        page,
        &cache,
        &InterpreterSettings::default(),
        &RenderSettings::default(),
        &pixmap_settings,
    );
    let rgba = RgbaImage::from_raw(
        pixmap.width() as u32,
        pixmap.height() as u32,
        pixmap.data_as_u8_slice().to_vec(),
    )
    .ok_or_else(|| "Rendered pixel buffer had unexpected dimensions.".to_string())?;

    let rgb = DynamicImage::ImageRgba8(rgba).to_rgb8();
    let mut out = Cursor::new(Vec::new());
    let mut encoder = JpegEncoder::new_with_quality(&mut out, 82);
    encoder
        .encode_image(&rgb)
        .map_err(|err| format!("Failed to encode page preview: {err}"))?;

    Ok(format!("data:image/jpeg;base64,{}", BASE64.encode(out.into_inner())))
}

/// If the PDF is encrypted and a password is supplied, decrypts it in-memory via `lopdf`
/// before passing bytes to `hayro`.
pub(crate) fn load_pdf_bytes_for_hayro(
    canonical_path: &std::path::Path,
    password: Option<&str>,
) -> Result<Vec<u8>, String> {
    if let Some(pwd) = password {
        let mut doc = Document::load_with_password(canonical_path, pwd)
            .map_err(|_| "Incorrect password or unsupported encryption.".to_string())?;
        if doc.is_encrypted() || doc.encryption_state.is_some() {
            doc.trailer.remove(b"Encrypt");
            let mut buf = Vec::new();
            doc.save_to(&mut buf)
                .map_err(|err| format!("Failed to prepare decrypted PDF buffer: {err}"))?;
            return Ok(buf);
        }
    }
    fs::read(canonical_path).map_err(|err| format!("Failed to read PDF file: {err}"))
}

/// Extracts plain text page-by-page using `lopdf`.
pub fn extract_pdf_text(
    raw_path: &str,
    pages: &[u32],
    password: Option<&str>,
) -> Result<Vec<PdfTextPage>, String> {
    let doc = load_document(raw_path, password)?;
    let available = ordered_pages(&doc);
    let selected: Vec<u32> = if pages.is_empty() {
        available.keys().copied().collect()
    } else {
        pages.to_vec()
    };

    let mut results = Vec::with_capacity(selected.len());
    for page_num in selected {
        if !available.contains_key(&page_num) {
            continue;
        }
        let text = doc
            .extract_text(&[page_num])
            .unwrap_or_default()
            .trim()
            .to_string();
        results.push(PdfTextPage {
            page_number: page_num,
            text,
        });
    }
    Ok(results)
}

/// Compares two PDFs by page count, metadata fields, and per-page extracted text lines.
pub fn compare_pdfs(
    path_a: &str,
    path_b: &str,
    password_a: Option<&str>,
    password_b: Option<&str>,
) -> Result<PdfCompareResult, String> {
    let info_a = inspect_pdf(path_a, password_a)?;
    let info_b = inspect_pdf(path_b, password_b)?;
    if info_a.needs_password || info_b.needs_password {
        return Err("One or both PDFs are password-protected. Supply their passwords to compare.".to_string());
    }

    let mut metadata_differences = Vec::new();
    let pairs = [
        ("Title", &info_a.metadata.title, &info_b.metadata.title),
        ("Author", &info_a.metadata.author, &info_b.metadata.author),
        ("Subject", &info_a.metadata.subject, &info_b.metadata.subject),
        ("Keywords", &info_a.metadata.keywords, &info_b.metadata.keywords),
        ("Creator", &info_a.metadata.creator, &info_b.metadata.creator),
        ("Producer", &info_a.metadata.producer, &info_b.metadata.producer),
    ];
    for (label, a, b) in pairs {
        if a != b {
            metadata_differences.push(format!(
                "{label}: \"{}\" vs \"{}\"",
                a.as_deref().unwrap_or("(empty)"),
                b.as_deref().unwrap_or("(empty)")
            ));
        }
    }

    let text_a = extract_pdf_text(path_a, &[], password_a)?;
    let text_b = extract_pdf_text(path_b, &[], password_b)?;
    let max_pages = info_a.page_count.max(info_b.page_count);

    let mut page_diffs = Vec::new();
    for p in 1..=max_pages {
        let a = text_a
            .iter()
            .find(|t| t.page_number == p)
            .map(|t| t.text.as_str())
            .unwrap_or("");
        let b = text_b
            .iter()
            .find(|t| t.page_number == p)
            .map(|t| t.text.as_str())
            .unwrap_or("");

        let lines_a: HashSet<&str> = a.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
        let lines_b: HashSet<&str> = b.lines().map(str::trim).filter(|l| !l.is_empty()).collect();

        let only_a = lines_a.difference(&lines_b).count();
        let only_b = lines_b.difference(&lines_a).count();
        let identical = a == b;

        page_diffs.push(PdfComparePageDiff {
            page_number: p,
            only_in_first_lines: only_a,
            only_in_second_lines: only_b,
            identical,
            preview_first: a.chars().take(180).collect(),
            preview_second: b.chars().take(180).collect(),
        });
    }

    Ok(PdfCompareResult {
        first_file: info_a.file_name,
        second_file: info_b.file_name,
        first_page_count: info_a.page_count,
        second_page_count: info_b.page_count,
        metadata_differences,
        page_diffs,
    })
}

/// Optional local OCR using a user-installed `tesseract` executable on PATH.
/// Renders each page with pure-Rust `hayro` into FileKit's isolated temp job directory
/// and cleans up immediately via `TempJobGuard`.
pub fn ocr_pdf_with_tesseract(
    raw_path: &str,
    pages: &[u32],
    language: &str,
    password: Option<&str>,
    temp_storage: &TempStorageService,
) -> Result<Vec<PdfTextPage>, String> {
    let tesseract_bin = find_tesseract_binary().ok_or_else(|| {
        "Tesseract OCR is not installed on your PATH. Install Tesseract locally to enable scanned PDF OCR."
            .to_string()
    })?;

    let safe_lang: String = language
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '+')
        .take(24)
        .collect();
    let lang = if safe_lang.is_empty() { "eng" } else { &safe_lang };

    let canonical = validate_existing_file(raw_path).map_err(|err| err.to_string())?;
    let bytes = load_pdf_bytes_for_hayro(&canonical, password)?;
    let pdf = HayroPdf::new(Arc::new(bytes))
        .map_err(|err| format!("Failed to parse PDF for OCR rendering: {err:?}"))?;

    let job_guard = temp_storage.create_job_dir(&format!("ocr-{}", uuid::Uuid::new_v4()))?;
    let total = pdf.pages().len() as u32;
    let target_pages: Vec<u32> = if pages.is_empty() {
        (1..=total).collect()
    } else {
        pages.iter().copied().filter(|p| *p >= 1 && *p <= total).collect()
    };

    let cache = RenderCache::new();
    let mut out = Vec::with_capacity(target_pages.len());
    for page_num in target_pages {
        let page = &pdf.pages()[(page_num - 1) as usize];
        let pixmap_settings = PixmapSettings {
            x_scale: 2.0,
            y_scale: 2.0,
            bg_color: WHITE,
        };
        let pixmap = render(
            page,
            &cache,
            &InterpreterSettings::default(),
            &RenderSettings::default(),
            &pixmap_settings,
        );
        let png = pixmap
            .into_png()
            .map_err(|err| format!("Failed to encode OCR page image: {err:?}"))?;
        let img_path = job_guard.path().join(format!("page-{page_num}.png"));
        fs::write(&img_path, png)
            .map_err(|err| format!("Failed to write temporary OCR page: {err}"))?;

        let output = Command::new(&tesseract_bin)
            .arg(&img_path)
            .arg("stdout")
            .arg("-l")
            .arg(lang)
            .output()
            .map_err(|err| format!("Failed to invoke local Tesseract OCR: {err}"))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Tesseract failed on page {page_num}: {}", stderr.trim()));
        }

        out.push(PdfTextPage {
            page_number: page_num,
            text: String::from_utf8_lossy(&output.stdout).trim().to_string(),
        });
    }

    Ok(out)
}

fn find_tesseract_binary() -> Option<std::path::PathBuf> {
    let path_var = std::env::var_os("PATH")?;
    let names: &[&str] = if cfg!(windows) {
        &["tesseract.exe", "tesseract"]
    } else {
        &["tesseract"]
    };
    for dir in std::env::split_paths(&path_var) {
        for name in names {
            let candidate = dir.join(name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}
