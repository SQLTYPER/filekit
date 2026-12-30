use crate::services::processing::ToolkitId;
use serde::Serialize;
use std::fs::File;
use std::io::Read;
use std::path::Path;

const HEADER_READ_BYTES: usize = 512;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum FileCategory {
    Pdf,
    Image,
    Archive,
    Document,
    Code,
    Media,
    Executable,
    Binary,
    Empty,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedFileType {
    pub category: FileCategory,
    pub detected_kind: String,
    pub detected_mime: String,
    pub signature_label: String,
    pub extension_mismatch: bool,
    pub recommended_toolkits: Vec<ToolkitId>,
}

/// Performs lightweight content-based magic-byte detection on the first 512 bytes
/// of a validated file. Never loads whole files into memory.
pub fn detect_file_type(path: &Path, extension: &str) -> DetectedFileType {
    let mut buffer = [0u8; HEADER_READ_BYTES];
    let bytes_read = File::open(path)
        .and_then(|mut file| file.read(&mut buffer))
        .unwrap_or(0);

    detect_from_header(&buffer[..bytes_read], extension)
}

pub fn detect_from_header(header: &[u8], raw_extension: &str) -> DetectedFileType {
    let ext = raw_extension.trim().trim_start_matches('.').to_ascii_lowercase();

    if header.is_empty() {
        return DetectedFileType {
            category: FileCategory::Empty,
            detected_kind: "Empty file".to_string(),
            detected_mime: "application/x-empty".to_string(),
            signature_label: "0 bytes".to_string(),
            extension_mismatch: false,
            recommended_toolkits: vec![ToolkitId::Inspector, ToolkitId::Advanced],
        };
    }

    // PDF: %PDF-
    if header.starts_with(b"%PDF-") {
        return build(
            FileCategory::Pdf,
            "PDF Document",
            "application/pdf",
            "%PDF-",
            ext != "pdf" && !ext.is_empty(),
            vec![
                ToolkitId::Pdf,
                ToolkitId::Ocr,
                ToolkitId::Documents,
                ToolkitId::Inspector,
            ],
        );
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if header.starts_with(&[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) {
        return build(
            FileCategory::Image,
            "PNG Image",
            "image/png",
            "89 50 4E 47",
            ext != "png" && !ext.is_empty(),
            vec![ToolkitId::Images, ToolkitId::Ocr, ToolkitId::Inspector],
        );
    }

    // JPEG: FF D8 FF
    if header.starts_with(&[0xFF, 0xD8, 0xFF]) {
        return build(
            FileCategory::Image,
            "JPEG Image",
            "image/jpeg",
            "FF D8 FF",
            !matches!(ext.as_str(), "jpg" | "jpeg" | "jfif") && !ext.is_empty(),
            vec![ToolkitId::Images, ToolkitId::Ocr, ToolkitId::Inspector],
        );
    }

    // GIF: GIF87a / GIF89a
    if header.starts_with(b"GIF87a") || header.starts_with(b"GIF89a") {
        return build(
            FileCategory::Image,
            "GIF Image",
            "image/gif",
            "GIF8x",
            ext != "gif" && !ext.is_empty(),
            vec![ToolkitId::Images, ToolkitId::Inspector],
        );
    }

    // BMP: BM
    if header.starts_with(b"BM") && header.len() >= 6 {
        return build(
            FileCategory::Image,
            "BMP Image",
            "image/bmp",
            "42 4D (BM)",
            ext != "bmp" && !ext.is_empty(),
            vec![ToolkitId::Images, ToolkitId::Inspector],
        );
    }

    // TIFF: II*\0 or MM\0*
    if header.starts_with(&[0x49, 0x49, 0x2A, 0x00]) || header.starts_with(&[0x4D, 0x4D, 0x00, 0x2A]) {
        return build(
            FileCategory::Image,
            "TIFF Image",
            "image/tiff",
            "TIFF header",
            !matches!(ext.as_str(), "tif" | "tiff") && !ext.is_empty(),
            vec![ToolkitId::Images, ToolkitId::Ocr, ToolkitId::Inspector],
        );
    }

    // RIFF container: WebP, WAV, AVI
    if header.len() >= 12 && &header[0..4] == b"RIFF" {
        if &header[8..12] == b"WEBP" {
            return build(
                FileCategory::Image,
                "WebP Image",
                "image/webp",
                "RIFF/WEBP",
                ext != "webp" && !ext.is_empty(),
                vec![ToolkitId::Images, ToolkitId::Inspector],
            );
        }
        if &header[8..12] == b"WAVE" {
            return build(
                FileCategory::Media,
                "WAV Audio",
                "audio/wav",
                "RIFF/WAVE",
                ext != "wav" && !ext.is_empty(),
                vec![ToolkitId::Media, ToolkitId::Inspector],
            );
        }
        if &header[8..12] == b"AVI " {
            return build(
                FileCategory::Media,
                "AVI Video",
                "video/x-msvideo",
                "RIFF/AVI",
                ext != "avi" && !ext.is_empty(),
                vec![ToolkitId::Media, ToolkitId::Inspector],
            );
        }
    }

    // ISO Base Media (ftyp): AVIF, MP4, MOV, M4A
    if header.len() >= 12 && &header[4..8] == b"ftyp" {
        let brand = &header[8..12];
        if brand == b"avif" || brand == b"avis" {
            return build(
                FileCategory::Image,
                "AVIF Image",
                "image/avif",
                "ftyp/avif",
                ext != "avif" && !ext.is_empty(),
                vec![ToolkitId::Images, ToolkitId::Inspector],
            );
        }
        if brand == b"M4A " || brand == b"M4B " {
            return build(
                FileCategory::Media,
                "M4A Audio",
                "audio/mp4",
                "ftyp/M4A",
                !matches!(ext.as_str(), "m4a" | "m4b" | "mp4") && !ext.is_empty(),
                vec![ToolkitId::Media, ToolkitId::Inspector],
            );
        }
        if brand == b"qt  " {
            return build(
                FileCategory::Media,
                "QuickTime Video (MOV)",
                "video/quicktime",
                "ftyp/qt",
                !matches!(ext.as_str(), "mov" | "mp4") && !ext.is_empty(),
                vec![ToolkitId::Media, ToolkitId::Inspector],
            );
        }
        return build(
            FileCategory::Media,
            "MP4 Container",
            "video/mp4",
            "ftyp/mp4",
            !matches!(ext.as_str(), "mp4" | "m4v" | "m4a" | "mov") && !ext.is_empty(),
            vec![ToolkitId::Media, ToolkitId::Inspector],
        );
    }

    // ZIP / OOXML / ODF containers
    if header.starts_with(&[0x50, 0x4B, 0x03, 0x04])
        || header.starts_with(&[0x50, 0x4B, 0x05, 0x06])
        || header.starts_with(&[0x50, 0x4B, 0x07, 0x08])
    {
        if matches!(ext.as_str(), "docx" | "odt") {
            return build(
                FileCategory::Document,
                if ext == "docx" {
                    "Word Document (DOCX/ZIP)"
                } else {
                    "OpenDocument Text (ODT/ZIP)"
                },
                if ext == "docx" {
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                } else {
                    "application/vnd.oasis.opendocument.text"
                },
                "PK 03 04 (ZIP container)",
                false,
                vec![ToolkitId::Documents, ToolkitId::Archives, ToolkitId::Inspector],
            );
        }
        let known_zip_ext = matches!(
            ext.as_str(),
            "zip" | "xlsx" | "pptx" | "jar" | "epub" | "apk" | "ods" | "odp"
        );
        return build(
            FileCategory::Archive,
            "ZIP Archive",
            "application/zip",
            "50 4B 03 04 (PK)",
            !known_zip_ext && !ext.is_empty(),
            vec![ToolkitId::Archives, ToolkitId::Inspector],
        );
    }

    // 7-Zip: 37 7A BC AF 27 1C
    if header.starts_with(&[0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C]) {
        return build(
            FileCategory::Archive,
            "7-Zip Archive",
            "application/x-7z-compressed",
            "37 7A BC AF 27 1C",
            ext != "7z" && !ext.is_empty(),
            vec![ToolkitId::Archives, ToolkitId::Inspector],
        );
    }

    // GZIP: 1F 8B
    if header.starts_with(&[0x1F, 0x8B]) {
        return build(
            FileCategory::Archive,
            "GZIP Compressed Archive",
            "application/gzip",
            "1F 8B",
            !matches!(ext.as_str(), "gz" | "tgz") && !ext.is_empty(),
            vec![ToolkitId::Archives, ToolkitId::Inspector],
        );
    }

    // BZIP2: BZh
    if header.starts_with(b"BZh") {
        return build(
            FileCategory::Archive,
            "BZip2 Archive",
            "application/x-bzip2",
            "BZh",
            !matches!(ext.as_str(), "bz2" | "tbz2") && !ext.is_empty(),
            vec![ToolkitId::Archives, ToolkitId::Inspector],
        );
    }

    // XZ: FD 37 7A 58 5A 00
    if header.starts_with(&[0xFD, 0x37, 0x7A, 0x58, 0x5A, 0x00]) {
        return build(
            FileCategory::Archive,
            "XZ Archive",
            "application/x-xz",
            "FD 37 7A 58 5A 00",
            !matches!(ext.as_str(), "xz" | "txz") && !ext.is_empty(),
            vec![ToolkitId::Archives, ToolkitId::Inspector],
        );
    }

    // TAR: "ustar" at byte offset 257
    if header.len() >= 262 && &header[257..262] == b"ustar" {
        return build(
            FileCategory::Archive,
            "TAR Archive",
            "application/x-tar",
            "ustar@257",
            ext != "tar" && !ext.is_empty(),
            vec![ToolkitId::Archives, ToolkitId::Inspector],
        );
    }

    // MKV / WebM (EBML)
    if header.starts_with(&[0x1A, 0x45, 0xDF, 0xA3]) {
        let is_webm = header.windows(4).any(|w| w == b"webm");
        return build(
            FileCategory::Media,
            if is_webm { "WebM Video" } else { "Matroska Video (MKV)" },
            if is_webm { "video/webm" } else { "video/x-matroska" },
            "1A 45 DF A3 (EBML)",
            !matches!(ext.as_str(), "mkv" | "webm") && !ext.is_empty(),
            vec![ToolkitId::Media, ToolkitId::Inspector],
        );
    }

    // MP3 / FLAC / OGG
    if header.starts_with(b"ID3") || (header.len() >= 2 && header[0] == 0xFF && (header[1] & 0xE0) == 0xE0) {
        return build(
            FileCategory::Media,
            "MP3 Audio",
            "audio/mpeg",
            if header.starts_with(b"ID3") { "ID3" } else { "MPEG frame sync" },
            !matches!(ext.as_str(), "mp3" | "aac") && !ext.is_empty(),
            vec![ToolkitId::Media, ToolkitId::Inspector],
        );
    }
    if header.starts_with(b"fLaC") {
        return build(
            FileCategory::Media,
            "FLAC Audio",
            "audio/flac",
            "fLaC",
            ext != "flac" && !ext.is_empty(),
            vec![ToolkitId::Media, ToolkitId::Inspector],
        );
    }
    if header.starts_with(b"OggS") {
        return build(
            FileCategory::Media,
            "OGG Media",
            "audio/ogg",
            "OggS",
            !matches!(ext.as_str(), "ogg" | "oga" | "ogv" | "opus") && !ext.is_empty(),
            vec![ToolkitId::Media, ToolkitId::Inspector],
        );
    }

    // Windows PE executable (MZ)
    if header.starts_with(b"MZ") {
        return build(
            FileCategory::Executable,
            "Windows Executable / Library (PE)",
            "application/vnd.microsoft.portable-executable",
            "4D 5A (MZ)",
            !matches!(ext.as_str(), "exe" | "dll" | "sys" | "scr" | "msi") && !ext.is_empty(),
            vec![ToolkitId::Inspector, ToolkitId::Advanced],
        );
    }

    // RTF
    if header.starts_with(b"{\\rtf") {
        return build(
            FileCategory::Document,
            "Rich Text Document (RTF)",
            "application/rtf",
            "{\\rtf",
            ext != "rtf" && !ext.is_empty(),
            vec![ToolkitId::Documents, ToolkitId::Inspector],
        );
    }

    // Heuristic UTF-8 text classification (JSON, XML, HTML, CSV, Markdown, plain text)
    if !header.contains(&0u8) {
        if let Ok(text) = std::str::from_utf8(header) {
            let trimmed = text.trim_start();
            if ext == "json" || trimmed.starts_with('{') || trimmed.starts_with('[') {
                return build(
                    FileCategory::Code,
                    "JSON Data",
                    "application/json",
                    "UTF-8 structured text",
                    false,
                    vec![ToolkitId::Developer, ToolkitId::Documents, ToolkitId::Inspector],
                );
            }
            if ext == "xml" || trimmed.starts_with("<?xml") {
                return build(
                    FileCategory::Code,
                    "XML Document",
                    "application/xml",
                    "UTF-8 XML",
                    false,
                    vec![ToolkitId::Developer, ToolkitId::Documents, ToolkitId::Inspector],
                );
            }
            if matches!(ext.as_str(), "html" | "htm")
                || trimmed.to_ascii_lowercase().starts_with("<!doctype html")
                || trimmed.to_ascii_lowercase().starts_with("<html")
            {
                return build(
                    FileCategory::Document,
                    "HTML Document",
                    "text/html",
                    "UTF-8 HTML",
                    false,
                    vec![ToolkitId::Documents, ToolkitId::Developer, ToolkitId::Inspector],
                );
            }
            if ext == "csv" {
                return build(
                    FileCategory::Code,
                    "CSV Tabular Data",
                    "text/csv",
                    "UTF-8 text",
                    false,
                    vec![ToolkitId::Developer, ToolkitId::Documents, ToolkitId::Inspector],
                );
            }
            if matches!(ext.as_str(), "md" | "markdown") {
                return build(
                    FileCategory::Document,
                    "Markdown Document",
                    "text/markdown",
                    "UTF-8 text",
                    false,
                    vec![ToolkitId::Documents, ToolkitId::Developer, ToolkitId::Inspector],
                );
            }
            return build(
                FileCategory::Document,
                "Plain Text",
                "text/plain",
                "UTF-8 text",
                false,
                vec![ToolkitId::Documents, ToolkitId::Developer, ToolkitId::Inspector],
            );
        }
    }

    build(
        FileCategory::Binary,
        "Binary File",
        "application/octet-stream",
        "Unrecognized header",
        false,
        vec![ToolkitId::Inspector, ToolkitId::Advanced],
    )
}

fn build(
    category: FileCategory,
    detected_kind: &str,
    detected_mime: &str,
    signature_label: &str,
    extension_mismatch: bool,
    recommended_toolkits: Vec<ToolkitId>,
) -> DetectedFileType {
    DetectedFileType {
        category,
        detected_kind: detected_kind.to_string(),
        detected_mime: detected_mime.to_string(),
        signature_label: signature_label.to_string(),
        extension_mismatch,
        recommended_toolkits,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_pdf_and_flags_extension_mismatch() {
        let valid = detect_from_header(b"%PDF-1.7\n", "pdf");
        assert_eq!(valid.category, FileCategory::Pdf);
        assert!(!valid.extension_mismatch);

        let disguised = detect_from_header(b"%PDF-1.7\n", "txt");
        assert_eq!(disguised.category, FileCategory::Pdf);
        assert!(disguised.extension_mismatch);
    }

    #[test]
    fn detects_png_zip_and_exe_headers() {
        let png = detect_from_header(&[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0], "png");
        assert_eq!(png.detected_mime, "image/png");
        assert!(!png.extension_mismatch);

        let docx = detect_from_header(&[0x50, 0x4B, 0x03, 0x04, 0, 0], "docx");
        assert_eq!(docx.category, FileCategory::Document);
        assert!(!docx.extension_mismatch);

        let pe = detect_from_header(b"MZ\x90\x00\x03\x00", "jpg");
        assert_eq!(pe.category, FileCategory::Executable);
        assert!(pe.extension_mismatch);
    }

    #[test]
    fn detects_json_and_empty_inputs() {
        let json = detect_from_header(br#"{"hello": "world"}"#, "json");
        assert_eq!(json.category, FileCategory::Code);
        assert_eq!(json.detected_mime, "application/json");

        let empty = detect_from_header(&[], "txt");
        assert_eq!(empty.category, FileCategory::Empty);
    }
}
