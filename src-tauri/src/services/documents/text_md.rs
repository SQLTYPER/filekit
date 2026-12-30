use super::escape_html;
use pulldown_cmark::{html, Options, Parser};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextStats {
    pub words: usize,
    pub characters: usize,
    pub characters_no_spaces: usize,
    pub lines: usize,
    pub sentences: usize,
    pub paragraphs: usize,
    pub is_valid_utf8: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TextTransformOptions {
    pub find_text: String,
    pub replace_text: String,
    pub remove_duplicates: bool,
    pub sort_lines: bool,
    pub trim_lines: bool,
    pub remove_blank_lines: bool,
    pub line_ending: String, // "lf" | "crlf"
    pub case_mode: String,   // "none" | "lower" | "upper" | "title"
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MarkdownAnalysis {
    pub safe_html: String,
    pub headings: Vec<(u8, String)>,
    pub toc_markdown: String,
    pub links: Vec<String>,
    pub image_refs: Vec<String>,
    pub validation_warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadedTextFile {
    pub path: String,
    pub file_name: String,
    pub content: String,
    pub is_valid_utf8: bool,
    pub byte_size: usize,
    pub truncated: bool,
}

pub fn compute_text_stats(text: &str) -> TextStats {
    let words = text.split_whitespace().count();
    let characters = text.chars().count();
    let characters_no_spaces = text.chars().filter(|c| !c.is_whitespace()).count();
    let lines = if text.is_empty() { 0 } else { text.lines().count() };
    let sentences = text
        .chars()
        .filter(|c| matches!(c, '.' | '!' | '?'))
        .count();
    let paragraphs = text
        .split("\n\n")
        .filter(|p| !p.trim().is_empty())
        .count();

    TextStats {
        words,
        characters,
        characters_no_spaces,
        lines,
        sentences,
        paragraphs,
        is_valid_utf8: true,
    }
}

pub fn transform_text(input: &str, opts: &TextTransformOptions) -> String {
    let mut text = input.replace("\r\n", "\n");
    if !opts.find_text.is_empty() {
        text = text.replace(&opts.find_text, &opts.replace_text);
    }

    let mut lines: Vec<String> = text.lines().map(|l| l.to_string()).collect();
    if opts.trim_lines {
        lines = lines.into_iter().map(|l| l.trim().to_string()).collect();
    }
    if opts.remove_blank_lines {
        lines.retain(|l| !l.trim().is_empty());
    }
    if opts.remove_duplicates {
        let mut seen = HashSet::new();
        lines.retain(|l| seen.insert(l.clone()));
    }
    if opts.sort_lines {
        lines.sort();
    }

    let sep = if opts.line_ending == "crlf" { "\r\n" } else { "\n" };
    let mut out = lines.join(sep);

    out = match opts.case_mode.as_str() {
        "lower" => out.to_lowercase(),
        "upper" => out.to_uppercase(),
        "title" => out
            .split_whitespace()
            .map(|w| {
                let mut ch = w.chars();
                match ch.next() {
                    Some(first) => first.to_uppercase().collect::<String>() + &ch.as_str().to_lowercase(),
                    None => String::new(),
                }
            })
            .collect::<Vec<_>>()
            .join(" "),
        _ => out,
    };

    out
}

/// Converts text file encoding (UTF-8, Windows-1252, UTF-16LE, UTF-16BE) using `encoding_rs`.
pub fn convert_file_encoding(
    input_path: &Path,
    output_path: &Path,
    from_label: &str,
    to_label: &str,
) -> Result<(usize, bool), String> {
    let bytes = fs::read(input_path).map_err(|e| format!("Failed reading input file: {e}"))?;
    let from_enc = encoding_rs::Encoding::for_label(from_label.as_bytes())
        .ok_or_else(|| format!("Unsupported source encoding: {from_label}"))?;
    let to_enc = encoding_rs::Encoding::for_label(to_label.as_bytes())
        .ok_or_else(|| format!("Unsupported target encoding: {to_label}"))?;

    let (decoded, _, had_errors) = from_enc.decode(&bytes);
    let (encoded, _, enc_errors) = to_enc.encode(&decoded);
    fs::write(output_path, &encoded).map_err(|e| format!("Failed writing output file: {e}"))?;
    Ok((encoded.len(), had_errors || enc_errors))
}

/// Parses Markdown using CommonMark (`pulldown-cmark`) and produces sanitized HTML + TOC + links + images.
pub fn analyze_markdown(markdown: &str) -> MarkdownAnalysis {
    let mut options = Options::empty();
    options.insert(Options::ENABLE_TABLES);
    options.insert(Options::ENABLE_STRIKETHROUGH);
    options.insert(Options::ENABLE_TASKLISTS);

    let parser = Parser::new_ext(markdown, options);
    let mut raw_html = String::new();
    let mut headings = Vec::new();
    let mut links = Vec::new();
    let mut image_refs = Vec::new();

    let mut cur_heading_level: Option<u8> = None;
    let mut cur_heading_text = String::new();

    let events: Vec<_> = parser.collect();
    for event in &events {
        match event {
            pulldown_cmark::Event::Start(pulldown_cmark::Tag::Heading { level, .. }) => {
                cur_heading_level = Some(*level as u8);
                cur_heading_text.clear();
            }
            pulldown_cmark::Event::Text(t) if cur_heading_level.is_some() => {
                cur_heading_text.push_str(t);
            }
            pulldown_cmark::Event::End(pulldown_cmark::TagEnd::Heading(_)) => {
                if let Some(lvl) = cur_heading_level.take() {
                    let clean = cur_heading_text.trim().to_string();
                    if !clean.is_empty() {
                        headings.push((lvl, clean));
                    }
                }
            }
            pulldown_cmark::Event::Start(pulldown_cmark::Tag::Link { dest_url, .. }) => {
                links.push(dest_url.to_string());
            }
            pulldown_cmark::Event::Start(pulldown_cmark::Tag::Image { dest_url, .. }) => {
                image_refs.push(dest_url.to_string());
            }
            _ => {}
        }
    }

    html::push_html(&mut raw_html, events.into_iter().filter(|ev| {
        // Strip raw embedded HTML tags to prevent scripts or unsafe HTML inside previews.
        !matches!(ev, pulldown_cmark::Event::Html(_) | pulldown_cmark::Event::InlineHtml(_))
    }));

    let toc_markdown = headings
        .iter()
        .map(|(lvl, title)| {
            let indent = "  ".repeat((*lvl as usize).saturating_sub(1));
            let slug = title
                .to_lowercase()
                .chars()
                .map(|c| if c.is_alphanumeric() { c } else { '-' })
                .collect::<String>();
            format!("{indent}- [{title}](#{slug})")
        })
        .collect::<Vec<_>>()
        .join("\n");

    let mut validation_warnings = Vec::new();
    let fence_count = markdown
        .lines()
        .filter(|l| l.trim_start().starts_with("```"))
        .count();
    if fence_count % 2 != 0 {
        validation_warnings.push("Unclosed fenced code block (odd number of ``` markers).".to_string());
    }
    if links.iter().any(|l| l.trim().is_empty()) {
        validation_warnings.push("One or more Markdown links have an empty destination URL.".to_string());
    }
    if image_refs.iter().any(|u| u.trim().is_empty()) {
        validation_warnings.push("One or more image references have an empty URL/path.".to_string());
    }
    let mut prev_lvl: Option<u8> = None;
    for (lvl, title) in &headings {
        if let Some(prev) = prev_lvl {
            if *lvl > prev + 1 {
                validation_warnings.push(format!(
                    "Heading level skipped: H{prev} → H{lvl} ('{title}')."
                ));
            }
        }
        prev_lvl = Some(*lvl);
    }

    MarkdownAnalysis {
        safe_html: raw_html,
        headings,
        toc_markdown,
        links,
        image_refs,
        validation_warnings,
    }
}

/// Safely loads a text file into the editor (capped at 2 MiB) and reports UTF-8 validity.
pub fn read_text_file_safe(raw_path: &str, max_bytes: usize) -> Result<LoadedTextFile, String> {
    let canonical = super::check_office_file(raw_path)?;
    let bytes = fs::read(&canonical).map_err(|e| format!("Failed reading text file: {e}"))?;
    let cap = max_bytes.clamp(1024, 2 * 1024 * 1024);
    let truncated = bytes.len() > cap;
    let slice = if truncated { &bytes[..cap] } else { &bytes[..] };
    let (content, is_valid_utf8) = match std::str::from_utf8(slice) {
        Ok(s) => (s.to_string(), true),
        Err(_) => (String::from_utf8_lossy(slice).into_owned(), false),
    };
    let file_name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    Ok(LoadedTextFile {
        path: crate::security::path_validation::strip_verbatim_prefix(&canonical),
        file_name,
        content,
        is_valid_utf8,
        byte_size: bytes.len(),
        truncated,
    })
}

pub fn wrap_html_document(title: &str, body_html: &str) -> String {
    format!(
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>{}</title></head><body>\n{body_html}\n</body></html>",
        escape_html(title)
    )
}

/// Converts basic HTML structure into clean Markdown (headings, paragraphs, links, lists).
pub fn html_to_markdown(html: &str) -> String {
    let mut s = html.replace("\r\n", "\n");
    for (open, close, prefix) in [
        ("<h1>", "</h1>", "# "),
        ("<h2>", "</h2>", "## "),
        ("<h3>", "</h3>", "### "),
        ("<li>", "</li>", "- "),
        ("<p>", "</p>", ""),
    ] {
        s = s.replace(open, &format!("\n{prefix}"));
        s = s.replace(close, "\n");
    }
    super::office::strip_html_tags(&s)
}
