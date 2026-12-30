use super::{OcrEngineConfig, OcrEngineStatus, OcrPreprocessOptions, OcrResult, PdfPageTextStatus, PdfScanReport};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use crate::services::media::engine::new_hidden_command;
use crate::services::pdf::convert::{pdf_to_images, PdfImageFormat};
use crate::services::pdf::inspect::extract_pdf_text;
use crate::security::path_validation::OverwritePolicy;
use image::imageops::FilterType;
use image::{DynamicImage, GrayImage, Luma};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::AtomicBool;

pub fn resolve_tesseract(config: &OcrEngineConfig) -> Option<PathBuf> {
    let (custom, _, _) = config.get();
    if let Some(p) = custom {
        let candidate = PathBuf::from(&p);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    if let Some(p) = find_on_path("tesseract") {
        return Some(p);
    }
    let defaults = [
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    ];
    for d in defaults {
        let p = PathBuf::from(d);
        if p.is_file() {
            return Some(p);
        }
    }
    None
}

pub fn resolve_whisper(config: &OcrEngineConfig) -> Option<PathBuf> {
    let (_, _, custom) = config.get();
    if let Some(p) = custom {
        let candidate = PathBuf::from(&p);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    find_on_path("whisper-cli").or_else(|| find_on_path("whisper"))
}

fn find_on_path(binary: &str) -> Option<PathBuf> {
    let path_var = std::env::var_os("PATH")?;
    let names: Vec<String> = if cfg!(windows) {
        vec![format!("{binary}.exe"), binary.to_string()]
    } else {
        vec![binary.to_string()]
    };
    for dir in std::env::split_paths(&path_var) {
        for name in &names {
            let p = dir.join(name);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

pub fn validate_tesseract_path(raw: &str) -> Result<String, String> {
    let p = PathBuf::from(raw.trim());
    if !p.is_file() {
        return Err(format!("Tesseract executable not found: {}", raw.trim()));
    }
    let out = new_hidden_command(&p)
        .arg("--version")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .map_err(|e| format!("Failed executing Tesseract: {e}"))?;
    if !out.status.success() {
        return Err("Executable failed --version check.".to_string());
    }
    let line = String::from_utf8_lossy(&out.stdout)
        .lines()
        .next()
        .unwrap_or_default()
        .to_string();
    if !line.to_lowercase().contains("tesseract") {
        return Err("Selected executable does not identify as Tesseract.".to_string());
    }
    Ok(line)
}

pub fn check_ocr_status(config: &OcrEngineConfig) -> OcrEngineStatus {
    let (_, tessdata_cfg, _) = config.get();
    let tess = resolve_tesseract(config);
    let whisper = resolve_whisper(config);

    let (ver, langs, license) = match &tess {
        Some(exe) => {
            let v = new_hidden_command(exe)
                .arg("--version")
                .stdout(Stdio::piped())
                .stderr(Stdio::null())
                .output()
                .ok()
                .and_then(|o| {
                    String::from_utf8_lossy(&o.stdout)
                        .lines()
                        .next()
                        .map(|s| s.to_string())
                });
            let mut lang_cmd = new_hidden_command(exe);
            if let Some(ref td) = tessdata_cfg {
                lang_cmd.args(["--tessdata-dir", td]);
            }
            let langs = lang_cmd
                .arg("--list-langs")
                .stdout(Stdio::piped())
                .stderr(Stdio::null())
                .output()
                .ok()
                .map(|o| {
                    String::from_utf8_lossy(&o.stdout)
                        .lines()
                        .skip(1)
                        .map(|l| l.trim().to_string())
                        .filter(|l| !l.is_empty())
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            (
                v,
                langs,
                Some("Apache-2.0 (user-installed local binary; never bundled by FileKit).".to_string()),
            )
        }
        None => (None, Vec::new(), None),
    };

    let whisper_note = if whisper.is_some() {
        "Local Whisper-compatible binary detected (offline transcription ready).".to_string()
    } else {
        "No local speech-recognition engine (whisper-cli / whisper) detected. Cloud transcription is never used.".to_string()
    };

    OcrEngineStatus {
        tesseract_found: tess.is_some(),
        tesseract_path: tess.map(|p| strip_verbatim_prefix(&p)),
        tesseract_version: ver,
        tesseract_license_note: license,
        installed_languages: langs,
        tessdata_dir: tessdata_cfg,
        whisper_found: whisper.is_some(),
        whisper_path: whisper.map(|p| strip_verbatim_prefix(&p)),
        whisper_note,
    }
}

/// Applies optional local preprocessing into a new image buffer without modifying the source file.
pub fn preprocess_image_for_ocr(img: DynamicImage, opts: &OcrPreprocessOptions) -> DynamicImage {
    let mut cur = img;
    match opts.rotate_degrees {
        Some(90) => cur = cur.rotate90(),
        Some(180) => cur = cur.rotate180(),
        Some(270) => cur = cur.rotate270(),
        _ => {}
    }
    if let Some(scale) = opts.resize_scale {
        let s = scale.clamp(0.5, 3.0);
        if (s - 1.0).abs() > 0.05 {
            let nw = ((cur.width() as f32) * s).round().max(1.0) as u32;
            let nh = ((cur.height() as f32) * s).round().max(1.0) as u32;
            cur = cur.resize_exact(nw, nh, FilterType::Triangle);
        }
    }
    if let Some(sigma) = opts.blur_sigma {
        if sigma > 0.1 {
            cur = cur.blur(sigma.clamp(0.2, 4.0));
        }
    }
    if opts.enhance_contrast {
        cur = cur.adjust_contrast(25.0);
    }
    if opts.grayscale || opts.threshold.is_some() {
        let mut gray: GrayImage = cur.to_luma8();
        if let Some(thr) = opts.threshold {
            for px in gray.pixels_mut() {
                px[0] = if px[0] >= thr { 255 } else { 0 };
            }
        }
        cur = DynamicImage::ImageLuma8(gray);
    }
    if opts.invert {
        cur.invert();
    }
    let _ = Luma([0u8]);
    cur
}

/// Runs local Tesseract OCR on an image file, returning real extracted text and word-level mean confidence.
pub fn ocr_image_local(
    config: &OcrEngineConfig,
    raw_path: &str,
    language: &str,
    preprocess: &OcrPreprocessOptions,
    temp_dir: &Path,
) -> Result<OcrResult, String> {
    let canonical = validate_existing_file(raw_path).map_err(|e| e.to_string())?;
    let tess = resolve_tesseract(config).ok_or_else(|| {
        "Tesseract OCR is not installed or configured. Install it locally or set its path in Settings.".to_string()
    })?;
    let (_, tessdata_cfg, _) = config.get();
    let lang = if language.trim().is_empty() { "eng" } else { language.trim() };

    let did_preprocess = preprocess.grayscale
        || preprocess.enhance_contrast
        || preprocess.threshold.is_some()
        || preprocess.invert
        || preprocess.rotate_degrees.is_some()
        || preprocess.resize_scale.is_some()
        || preprocess.blur_sigma.is_some();

    let work_input: PathBuf;
    let mut temp_files: Vec<PathBuf> = Vec::new();
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);

    if did_preprocess {
        let decoded = image::open(&canonical)
            .map_err(|e| format!("Failed decoding image for OCR: {e}"))?;
        let processed = preprocess_image_for_ocr(decoded, preprocess);
        let p = temp_dir.join(format!("filekit_ocr_pre_{stamp}.png"));
        processed
            .save(&p)
            .map_err(|e| format!("Failed saving preprocessed temp image: {e}"))?;
        work_input = p.clone();
        temp_files.push(p);
    } else {
        work_input = canonical.clone();
    }

    let out_base = temp_dir.join(format!("filekit_ocr_out_{stamp}"));
    let mut cmd = new_hidden_command(&tess);
    if let Some(ref td) = tessdata_cfg {
        cmd.args(["--tessdata-dir", td]);
    }
    cmd.arg(&work_input)
        .arg(&out_base)
        .args(["-l", lang, "tsv"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let out = cmd.output().map_err(|e| format!("Failed launching Tesseract: {e}"))?;
    let tsv_path = out_base.with_extension("tsv");
    temp_files.push(tsv_path.clone());

    if !out.status.success() {
        for f in temp_files {
            let _ = fs::remove_file(f);
        }
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(format!("Tesseract failed: {}", err.trim()));
    }

    let tsv = fs::read_to_string(&tsv_path).unwrap_or_default();
    for f in temp_files {
        let _ = fs::remove_file(f);
    }
    let (text, mean_confidence) = parse_tesseract_tsv(&tsv);
    let word_count = text.split_whitespace().count();

    Ok(OcrResult {
        source_path: strip_verbatim_prefix(&canonical),
        language: lang.to_string(),
        text,
        word_count,
        mean_confidence,
        preprocessed: did_preprocess,
    })
}

/// Runs Tesseract to produce a searchable PDF from an image or rendered page.
pub fn ocr_image_to_searchable_pdf(
    config: &OcrEngineConfig,
    raw_path: &str,
    language: &str,
    output_path: &Path,
) -> Result<String, String> {
    let canonical = validate_existing_file(raw_path).map_err(|e| e.to_string())?;
    let tess = resolve_tesseract(config).ok_or_else(|| {
        "Tesseract OCR is not installed or configured.".to_string()
    })?;
    let (_, tessdata_cfg, _) = config.get();
    let lang = if language.trim().is_empty() { "eng" } else { language.trim() };

    let parent = output_path.parent().unwrap_or_else(|| Path::new("."));
    let stem = output_path
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "searchable".to_string());
    let base = parent.join(format!("{stem}.filekit-ocr-tmp"));
    let generated_pdf = base.with_extension("pdf");

    let mut cmd = new_hidden_command(&tess);
    if let Some(ref td) = tessdata_cfg {
        cmd.args(["--tessdata-dir", td]);
    }
    cmd.arg(&canonical)
        .arg(&base)
        .args(["-l", lang, "pdf"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let out = cmd.output().map_err(|e| format!("Failed launching Tesseract: {e}"))?;
    if !out.status.success() {
        let _ = fs::remove_file(&generated_pdf);
        return Err(format!("Tesseract PDF OCR failed: {}", String::from_utf8_lossy(&out.stderr).trim()));
    }
    fs::rename(&generated_pdf, output_path).map_err(|e| {
        let _ = fs::remove_file(&generated_pdf);
        e.to_string()
    })?;
    Ok(strip_verbatim_prefix(output_path))
}

/// Inspects a PDF's embedded text page-by-page to detect scanned pages with little or no text.
pub fn scan_pdf_text_coverage(raw_path: &str, password: Option<&str>) -> Result<PdfScanReport, String> {
    let pages_raw = extract_pdf_text(raw_path, &[], password)?;
    let mut pages_with_text = 0usize;
    let mut pages = Vec::with_capacity(pages_raw.len());
    for p in pages_raw {
        let char_count = p.text.chars().filter(|c| !c.is_whitespace()).count();
        if char_count >= 25 {
            pages_with_text += 1;
        }
        pages.push(PdfPageTextStatus {
            page_number: p.page_number,
            char_count,
            text: p.text,
        });
    }
    let page_count = pages.len();
    let likely_scanned = page_count > 0 && pages_with_text * 2 < page_count;
    Ok(PdfScanReport {
        path: strip_verbatim_prefix(Path::new(raw_path)),
        page_count,
        pages_with_text,
        likely_scanned,
        pages,
    })
}

/// Renders selected PDF pages via Phase 2 `hayro` into isolated temp dir and runs local Tesseract OCR.
pub fn ocr_pdf_pages(
    config: &OcrEngineConfig,
    raw_path: &str,
    pages: &[u32],
    dpi: u32,
    language: &str,
    preprocess: &OcrPreprocessOptions,
    temp_dir: &Path,
) -> Result<Vec<OcrResult>, String> {
    if resolve_tesseract(config).is_none() {
        return Err("Tesseract OCR is not installed or configured. Set its path in Settings.".to_string());
    }
    let stage = temp_dir.join(format!(
        "filekit_pdf_ocr_{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0)
    ));
    fs::create_dir_all(&stage).map_err(|e| e.to_string())?;
    let cancel = AtomicBool::new(false);
    let rendered = pdf_to_images(
        raw_path,
        stage.to_str().unwrap_or("."),
        "ocrpage",
        PdfImageFormat::Png,
        dpi.clamp(100, 350),
        90,
        pages,
        OverwritePolicy::Overwrite,
        None,
        &cancel,
        |_, _, _| {},
    );
    let imgs = match rendered {
        Ok(list) => list,
        Err(err) => {
            let _ = fs::remove_dir_all(&stage);
            return Err(err);
        }
    };
    let mut results = Vec::with_capacity(imgs.len());
    for img_path in imgs {
        let res = ocr_image_local(config, &img_path, language, preprocess, &stage);
        match res {
            Ok(r) => results.push(r),
            Err(err) => {
                let _ = fs::remove_dir_all(&stage);
                return Err(err);
            }
        }
    }
    let _ = fs::remove_dir_all(&stage);
    Ok(results)
}

fn parse_tesseract_tsv(tsv: &str) -> (String, Option<f32>) {
    let mut words = Vec::new();
    let mut conf_sum = 0.0f32;
    let mut conf_cnt = 0usize;
    for line in tsv.lines().skip(1) {
        let cols: Vec<&str> = line.split('\t').collect();
        if cols.len() >= 12 {
            let conf_val = cols[10].trim().parse::<f32>().unwrap_or(-1.0);
            let txt = cols[11].trim();
            if conf_val >= 0.0 && !txt.is_empty() {
                words.push(txt.to_string());
                conf_sum += conf_val;
                conf_cnt += 1;
            }
        }
    }
    let mean = if conf_cnt > 0 {
        Some(((conf_sum / conf_cnt as f32) * 10.0).round() / 10.0)
    } else {
        None
    };
    (words.join(" "), mean)
}
