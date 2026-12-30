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

    MarkdownAnalysis {
        safe_html: raw_html,
        headings,
        toc_markdown,
        links,
        image_refs,
    }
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
