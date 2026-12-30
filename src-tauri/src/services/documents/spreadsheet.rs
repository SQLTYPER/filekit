use super::check_office_file;
use crate::security::path_validation::{
    resolve_safe_output_path, strip_verbatim_prefix, OverwritePolicy,
};
use calamine::{open_workbook_auto, Reader};
use rust_xlsxwriter::Workbook;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::{self, File};
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FormulaCell {
    pub row: usize,
    pub col: usize,
    pub formula: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SheetInfo {
    pub name: String,
    pub rows: usize,
    pub cols: usize,
    pub formula_count: usize,
    pub formula_preview: Vec<FormulaCell>,
    pub preview_rows: Vec<Vec<String>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpreadsheetInfo {
    pub path: String,
    pub file_name: String,
    pub file_size_bytes: u64,
    pub sheet_count: usize,
    pub sheets: Vec<SheetInfo>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CsvCleanOptions {
    pub delimiter: String,
    pub output_delimiter: String,
    pub trim_whitespace: bool,
    pub remove_empty_rows: bool,
    #[serde(default)]
    pub remove_empty_columns: bool,
    pub remove_duplicates: bool,
    pub normalize_headers: bool,
    pub find_text: String,
    pub replace_text: String,
    pub sort_column: Option<usize>,
    #[serde(default)]
    pub filter_column: Option<usize>,
    #[serde(default)]
    pub filter_contains: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CsvCleanReport {
    pub output_path: String,
    pub rows_before: usize,
    pub rows_after: usize,
    pub duplicates_removed: usize,
    pub inconsistent_rows: usize,
    pub empty_columns: Vec<usize>,
}

/// Inspects XLSX, XLS, or ODS workbooks via pure-Rust `calamine` (values + formulas).
pub fn inspect_spreadsheet(raw_path: &str) -> Result<SpreadsheetInfo, String> {
    let canonical = check_office_file(raw_path)?;
    let size = fs::metadata(&canonical).map(|m| m.len()).unwrap_or(0);
    let file_name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();

    let mut workbook = open_workbook_auto(&canonical)
        .map_err(|e| format!("Failed reading workbook (corrupt or unsupported): {e}"))?;
    let sheet_names = workbook.sheet_names();
    let mut sheets = Vec::with_capacity(sheet_names.len());

    for name in sheet_names {
        let range = workbook
            .worksheet_range(&name)
            .map_err(|e| format!("Failed reading sheet '{name}': {e}"))?;
        let (rows, cols) = range.get_size();
        let mut formula_count = 0usize;
        let mut formula_preview = Vec::new();
        if let Ok(frange) = workbook.worksheet_formula(&name) {
            for (r_idx, frow) in frange.rows().enumerate() {
                for (c_idx, fval) in frow.iter().enumerate() {
                    if !fval.is_empty() {
                        formula_count += 1;
                        if formula_preview.len() < 50 {
                            formula_preview.push(FormulaCell {
                                row: r_idx + 1,
                                col: c_idx + 1,
                                formula: fval.clone(),
                            });
                        }
                    }
                }
            }
        }

        let preview_rows: Vec<Vec<String>> = range
            .rows()
            .take(50)
            .map(|row| row.iter().map(|cell| cell.to_string()).collect())
            .collect();

        sheets.push(SheetInfo {
            name,
            rows,
            cols,
            formula_count,
            formula_preview,
            preview_rows,
        });
    }

    Ok(SpreadsheetInfo {
        path: strip_verbatim_prefix(&canonical),
        file_name,
        file_size_bytes: size,
        sheet_count: sheets.len(),
        sheets,
    })
}

/// Converts a selected sheet from XLSX/XLS/ODS to CSV or TSV.
pub fn spreadsheet_to_delimited(
    raw_path: &str,
    sheet_name: Option<&str>,
    output_path: &Path,
    delimiter: u8,
) -> Result<usize, String> {
    let canonical = check_office_file(raw_path)?;
    let mut workbook = open_workbook_auto(&canonical).map_err(|e| e.to_string())?;
    let target_sheet = match sheet_name.filter(|s| !s.trim().is_empty()) {
        Some(n) => n.to_string(),
        None => workbook
            .sheet_names()
            .into_iter()
            .next()
            .ok_or_else(|| "Workbook has no sheets.".to_string())?,
    };
    let range = workbook
        .worksheet_range(&target_sheet)
        .map_err(|e| format!("Failed reading sheet '{target_sheet}': {e}"))?;

    let tmp = output_path.with_extension("csv.filekit-tmp");
    let mut count = 0usize;
    {
        let mut wtr = csv::WriterBuilder::new()
            .flexible(true)
            .delimiter(delimiter)
            .from_path(&tmp)
            .map_err(|e| e.to_string())?;
        for row in range.rows() {
            let vals: Vec<String> = row.iter().map(|c| c.to_string()).collect();
            wtr.write_record(&vals).map_err(|e| e.to_string())?;
            count += 1;
        }
        wtr.flush().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;
    Ok(count)
}

/// Converts CSV or TSV into a real XLSX workbook via `rust_xlsxwriter`.
pub fn csv_to_xlsx(raw_path: &str, delimiter: u8, output_path: &Path) -> Result<(usize, usize), String> {
    let canonical = check_office_file(raw_path)?;
    let mut rdr = csv::ReaderBuilder::new()
        .has_headers(false)
        .flexible(true)
        .delimiter(delimiter)
        .from_path(&canonical)
        .map_err(|e| format!("Failed opening CSV: {e}"))?;

    let mut workbook = Workbook::new();
    let worksheet = workbook.add_worksheet();
    let mut row_idx = 0u32;
    let mut max_cols = 0usize;

    for record in rdr.records() {
        let rec = record.map_err(|e| format!("Malformed CSV row {row_idx}: {e}"))?;
        max_cols = max_cols.max(rec.len());
        for (col_idx, field) in rec.iter().enumerate() {
            worksheet
                .write_string(row_idx, col_idx as u16, field)
                .map_err(|e| e.to_string())?;
        }
        row_idx += 1;
    }

    let tmp = output_path.with_extension("xlsx.filekit-tmp");
    workbook
        .save(&tmp)
        .map_err(|e| format!("Failed saving XLSX: {e}"))?;
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;

    Ok((row_idx as usize, max_cols))
}

/// Cleans CSV/TSV data (trim, empty rows, duplicates, header normalization, find/replace, sort, delimiter).
pub fn clean_csv(
    raw_path: &str,
    output_path: &Path,
    opts: &CsvCleanOptions,
) -> Result<CsvCleanReport, String> {
    let canonical = check_office_file(raw_path)?;
    let in_delim = parse_delim(&opts.delimiter);
    let out_delim = parse_delim(&opts.output_delimiter);

    let mut rdr = csv::ReaderBuilder::new()
        .has_headers(false)
        .flexible(true)
        .delimiter(in_delim)
        .from_path(&canonical)
        .map_err(|e| format!("Failed reading CSV: {e}"))?;

    let mut all_rows: Vec<Vec<String>> = Vec::new();
    for rec in rdr.records() {
        let r = rec.map_err(|e| format!("Malformed CSV: {e}"))?;
        all_rows.push(r.iter().map(|s| s.to_string()).collect());
    }
    let rows_before = all_rows.len();
    let expected_cols = all_rows.first().map(|r| r.len()).unwrap_or(0);
    let inconsistent_rows = all_rows.iter().filter(|r| r.len() != expected_cols).count();

    let mut seen = HashSet::new();
    let mut duplicates_removed = 0usize;
    let mut processed: Vec<Vec<String>> = Vec::new();

    for (idx, row) in all_rows.into_iter().enumerate() {
        let mut fields: Vec<String> = row
            .into_iter()
            .map(|mut f| {
                if opts.trim_whitespace {
                    f = f.trim().to_string();
                }
                if !opts.find_text.is_empty() {
                    f = f.replace(&opts.find_text, &opts.replace_text);
                }
                if idx == 0 && opts.normalize_headers {
                    f = f
                        .trim()
                        .to_lowercase()
                        .split_whitespace()
                        .collect::<Vec<_>>()
                        .join("_");
                }
                f
            })
            .collect();

        if opts.remove_empty_rows && fields.iter().all(|f| f.trim().is_empty()) {
            continue;
        }
        if opts.remove_duplicates && idx > 0 {
            let key = fields.join("\u{1F}");
            if !seen.insert(key) {
                duplicates_removed += 1;
                continue;
            }
        }
        if fields.len() < expected_cols && expected_cols > 0 && inconsistent_rows == 0 {
            fields.resize(expected_cols, String::new());
        }
        processed.push(fields);
    }

    let filter_needle = opts.filter_contains.trim().to_lowercase();
    if let Some(fcol) = opts.filter_column {
        if !filter_needle.is_empty() && processed.len() > 1 {
            let header = processed[0].clone();
            let filtered: Vec<Vec<String>> = processed
                .into_iter()
                .skip(1)
                .filter(|r| {
                    r.get(fcol)
                        .map(|v| v.to_lowercase().contains(&filter_needle))
                        .unwrap_or(false)
                })
                .collect();
            processed = std::iter::once(header).chain(filtered).collect();
        }
    }

    if let Some(col) = opts.sort_column {
        if processed.len() > 1 {
            processed[1..].sort_by(|a, b| {
                let va = a.get(col).map(|s| s.as_str()).unwrap_or("");
                let vb = b.get(col).map(|s| s.as_str()).unwrap_or("");
                va.cmp(vb)
            });
        }
    }

    let max_c = processed.iter().map(|r| r.len()).max().unwrap_or(0);
    let mut empty_columns = Vec::new();
    for c in 0..max_c {
        if processed.iter().skip(1).all(|r| r.get(c).map(|s| s.trim().is_empty()).unwrap_or(true)) {
            empty_columns.push(c);
        }
    }

    if opts.remove_empty_columns && !empty_columns.is_empty() {
        let drop_set: HashSet<usize> = empty_columns.iter().copied().collect();
        for row in &mut processed {
            let mut idx = 0usize;
            row.retain(|_| {
                let keep = !drop_set.contains(&idx);
                idx += 1;
                keep
            });
        }
    }

    let tmp = output_path.with_extension("csv.filekit-tmp");
    {
        let mut wtr = csv::WriterBuilder::new()
            .flexible(true)
            .delimiter(out_delim)
            .from_path(&tmp)
            .map_err(|e| e.to_string())?;
        for row in &processed {
            wtr.write_record(row).map_err(|e| e.to_string())?;
        }
        wtr.flush().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;

    Ok(CsvCleanReport {
        output_path: strip_verbatim_prefix(output_path),
        rows_before,
        rows_after: processed.len(),
        duplicates_removed,
        inconsistent_rows,
        empty_columns,
    })
}

/// Merges multiple CSV files keeping only the first file's header row.
pub fn merge_csv_files(paths: &[String], output_path: &Path, delimiter: u8) -> Result<usize, String> {
    if paths.len() < 2 {
        return Err("Select at least two CSV files to merge.".to_string());
    }
    let tmp = output_path.with_extension("csv.filekit-tmp");
    let mut total_rows = 0usize;
    {
        let mut wtr = csv::WriterBuilder::new()
            .flexible(true)
            .delimiter(delimiter)
            .from_path(&tmp)
            .map_err(|e| e.to_string())?;
        for (idx, raw) in paths.iter().enumerate() {
            let p = check_office_file(raw)?;
            let mut rdr = csv::ReaderBuilder::new()
                .has_headers(false)
                .flexible(true)
                .delimiter(delimiter)
                .from_path(&p)
                .map_err(|e| e.to_string())?;
            for (ri, rec) in rdr.records().enumerate() {
                if idx > 0 && ri == 0 {
                    continue; // Skip duplicate header rows
                }
                let record = rec.map_err(|e| e.to_string())?;
                wtr.write_record(&record).map_err(|e| e.to_string())?;
                total_rows += 1;
            }
        }
        wtr.flush().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, output_path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;
    Ok(total_rows)
}

/// Splits a CSV file by row count preserving the header row in every generated part.
pub fn split_csv_file(
    raw_path: &str,
    output_dir: &str,
    rows_per_file: usize,
    delimiter: u8,
    overwrite_policy: OverwritePolicy,
) -> Result<Vec<String>, String> {
    let canonical = check_office_file(raw_path)?;
    let chunk_size = rows_per_file.max(1);
    let stem = canonical
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "split".to_string());

    let mut rdr = csv::ReaderBuilder::new()
        .has_headers(false)
        .flexible(true)
        .delimiter(delimiter)
        .from_path(&canonical)
        .map_err(|e| e.to_string())?;
    let mut all_rows: Vec<Vec<String>> = Vec::new();
    for rec in rdr.records() {
        all_rows.push(rec.map_err(|e| e.to_string())?.iter().map(|s| s.to_string()).collect());
    }
    if all_rows.is_empty() {
        return Err("CSV file is empty.".to_string());
    }
    let header = all_rows[0].clone();
    let data = &all_rows[1..];
    let mut outputs = Vec::new();

    for (idx, chunk) in data.chunks(chunk_size).enumerate() {
        let fname = format!("{stem}_part{}.csv", idx + 1);
        let target = resolve_safe_output_path(output_dir, &fname, overwrite_policy)
            .map_err(|e| e.to_string())?;
        let mut wtr = csv::WriterBuilder::new()
            .flexible(true)
            .delimiter(delimiter)
            .from_writer(File::create(&target).map_err(|e| e.to_string())?);
        wtr.write_record(&header).map_err(|e| e.to_string())?;
        for row in chunk {
            wtr.write_record(row).map_err(|e| e.to_string())?;
        }
        wtr.flush().map_err(|e| e.to_string())?;
        outputs.push(strip_verbatim_prefix(&target));
    }

    Ok(outputs)
}

/// Returns a bounded preview of rows from a CSV/TSV file so users can inspect before bulk ops.
pub fn preview_csv(raw_path: &str, delimiter: u8, max_rows: usize) -> Result<Vec<Vec<String>>, String> {
    let canonical = check_office_file(raw_path)?;
    let mut rdr = csv::ReaderBuilder::new()
        .has_headers(false)
        .flexible(true)
        .delimiter(delimiter)
        .from_path(&canonical)
        .map_err(|e| format!("Failed reading CSV preview: {e}"))?;
    let mut rows = Vec::new();
    for rec in rdr.records().take(max_rows.clamp(1, 200)) {
        let r = rec.map_err(|e| format!("Malformed CSV row: {e}"))?;
        rows.push(r.iter().map(|s| s.to_string()).collect());
    }
    Ok(rows)
}

pub fn parse_delim(raw: &str) -> u8 {
    match raw {
        "\\t" | "\t" | "tab" | "tsv" => b'\t',
        ";" => b';',
        "|" => b'|',
        _ => b',',
    }
}
