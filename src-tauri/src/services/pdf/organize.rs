use super::{load_document, ordered_pages, save_document_atomic, PagePlanItem};
use crate::security::path_validation::{resolve_safe_output_path, strip_verbatim_prefix, OverwritePolicy};
use lopdf::{dictionary, Bookmark, Document, Object, ObjectId};
use std::collections::BTreeMap;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};

/// Merges multiple PDF files in order into a single validated PDF document.
pub fn merge_pdfs(
    input_paths: &[String],
    output_path: &Path,
    cancel: &AtomicBool,
    mut on_progress: impl FnMut(usize, usize, &str),
) -> Result<(u32, u64), String> {
    if input_paths.len() < 2 {
        return Err("Select at least two PDF files to merge.".to_string());
    }

    let mut max_id = 1u32;
    let mut documents_pages: BTreeMap<ObjectId, Object> = BTreeMap::new();
    let mut documents_objects: BTreeMap<ObjectId, Object> = BTreeMap::new();
    let mut merged = Document::with_version("1.7");
    let mut bookmarks: Vec<(u32, String, ObjectId)> = Vec::new();
    let total = input_paths.len();

    for (idx, raw_path) in input_paths.iter().enumerate() {
        if cancel.load(Ordering::SeqCst) {
            return Err("Merge cancelled by user.".to_string());
        }

        let name = Path::new(raw_path)
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| format!("document-{}", idx + 1));
        on_progress(idx, total, &format!("Loading {name}"));

        let mut doc = load_document(raw_path, None)?;
        doc.renumber_objects_with(max_id);
        max_id = doc.max_id + 1;

        let mut first_page = true;
        for (_, page_id) in doc.get_pages() {
            if let Ok(page_obj) = doc.get_object(page_id) {
                if first_page {
                    bookmarks.push((0, name.clone(), page_id));
                    first_page = false;
                }
                documents_pages.insert(page_id, page_obj.clone());
            }
        }
        documents_objects.extend(doc.objects);
    }

    let mut catalog_object: Option<(ObjectId, Object)> = None;
    let mut pages_object: Option<(ObjectId, Object)> = None;

    for (object_id, object) in documents_objects {
        match object.type_name().unwrap_or(b"") {
            b"Catalog" => {
                if catalog_object.is_none() {
                    catalog_object = Some((object_id, object));
                }
            }
            b"Pages" => {
                if let Ok(dictionary) = object.as_dict() {
                    let mut dictionary = dictionary.clone();
                    if let Some((_, ref existing)) = pages_object {
                        if let Ok(old_dict) = existing.as_dict() {
                            dictionary.extend(old_dict);
                        }
                    }
                    pages_object = Some((
                        pages_object.as_ref().map(|(id, _)| *id).unwrap_or(object_id),
                        Object::Dictionary(dictionary),
                    ));
                }
            }
            b"Page" => {
                // Inserted later with unified parent reference.
            }
            b"Outlines" | b"Outline" => {}
            _ => {
                merged.objects.insert(object_id, object);
            }
        }
    }

    let (pages_id, pages_obj) =
        pages_object.ok_or_else(|| "Unable to construct merged PDF page tree.".to_string())?;
    let (catalog_id, catalog_obj) =
        catalog_object.ok_or_else(|| "Unable to construct merged PDF catalog.".to_string())?;

    let mut kids: Vec<Object> = Vec::with_capacity(documents_pages.len());
    for (page_id, mut page_obj) in documents_pages {
        if let Ok(dict) = page_obj.as_dict_mut() {
            dict.set("Parent", pages_id);
        }
        merged.objects.insert(page_id, page_obj);
        kids.push(page_id.into());
    }

    let mut pages_dict = pages_obj.as_dict().cloned().unwrap_or_else(|_| dictionary! {});
    pages_dict.set("Count", kids.len() as i64);
    pages_dict.set("Kids", kids);
    merged.objects.insert(pages_id, Object::Dictionary(pages_dict));

    let mut catalog_dict = catalog_obj.as_dict().cloned().unwrap_or_else(|_| dictionary! {});
    catalog_dict.set("Pages", pages_id);
    catalog_dict.remove(b"Outlines");
    merged.objects.insert(catalog_id, Object::Dictionary(catalog_dict));
    merged.trailer.set("Root", catalog_id);
    merged.max_id = merged.objects.len() as u32 + 100;
    merged.renumber_objects();

    // Add source-filename bookmarks cleanly.
    for (depth, title, page_id) in bookmarks {
        if merged.objects.contains_key(&page_id) {
            let bookmark = Bookmark::new(title, [0.0, 0.0, 0.0], depth, page_id);
            merged.add_bookmark(bookmark, None);
        }
    }

    let page_count = merged.get_pages().len() as u32;
    merged.compress();
    let bytes = save_document_atomic(&mut merged, output_path)?;
    on_progress(total, total, "Saved merged PDF");
    Ok((page_count, bytes))
}

/// Applies an arbitrary page plan (Extract, Delete, Reorder, Rotate, and Duplicate in one engine).
pub fn transform_pages(
    input_path: &str,
    output_path: &Path,
    page_plan: &[PagePlanItem],
    password: Option<&str>,
) -> Result<(u32, u64), String> {
    if page_plan.is_empty() {
        return Err("Resulting PDF must contain at least one page.".to_string());
    }

    let doc = load_document(input_path, password)?;
    let source_pages = ordered_pages(&doc);

    let mut out = doc.clone();
    let pages_root_id = find_pages_root_id(&out)?;

    let mut new_kids: Vec<Object> = Vec::with_capacity(page_plan.len());
    for item in page_plan {
        let src_id = *source_pages
            .get(&item.source_page)
            .ok_or_else(|| format!("Source page {} does not exist.", item.source_page))?;

        // Clone the page dictionary as a new object so duplicating a page never aliases ObjectIds.
        let mut page_dict = out
            .get_dictionary(src_id)
            .map_err(|err| format!("Failed to read page {}: {err}", item.source_page))?
            .clone();

        page_dict.set("Parent", pages_root_id);

        // Inherit MediaBox/Resources if the original page relied on parent Pages node.
        if !page_dict.has(b"MediaBox") {
            if let Ok(root_dict) = out.get_dictionary(pages_root_id) {
                if let Ok(mb) = root_dict.get(b"MediaBox") {
                    page_dict.set("MediaBox", mb.clone());
                }
            }
        }
        if !page_dict.has(b"Resources") {
            if let Ok(root_dict) = out.get_dictionary(pages_root_id) {
                if let Ok(res) = root_dict.get(b"Resources") {
                    page_dict.set("Resources", res.clone());
                }
            }
        }

        if item.rotate_delta != 0 {
            let current_rot = page_dict
                .get(b"Rotate")
                .ok()
                .and_then(|o| o.as_i64().ok())
                .unwrap_or(0);
            let next_rot = (current_rot + item.rotate_delta).rem_euclid(360);
            page_dict.set("Rotate", next_rot);
        }

        let new_page_id = out.add_object(Object::Dictionary(page_dict));
        new_kids.push(new_page_id.into());
    }

    if let Ok(root_dict) = out.get_object_mut(pages_root_id).and_then(Object::as_dict_mut) {
        root_dict.set("Kids", new_kids.clone());
        root_dict.set("Count", new_kids.len() as i64);
    }

    out.prune_objects();
    out.renumber_objects();
    out.compress();

    let page_count = out.get_pages().len() as u32;
    let bytes = save_document_atomic(&mut out, output_path)?;
    Ok((page_count, bytes))
}

/// Splits a PDF into multiple files inside `output_dir` following `overwrite_policy`.
pub fn split_pdf_groups(
    input_path: &str,
    output_dir: &str,
    base_name: &str,
    groups: &[Vec<u32>],
    overwrite_policy: OverwritePolicy,
    password: Option<&str>,
    cancel: &AtomicBool,
    mut on_progress: impl FnMut(usize, usize, &str),
) -> Result<Vec<String>, String> {
    if groups.is_empty() {
        return Err("No split groups specified.".to_string());
    }

    let mut outputs = Vec::with_capacity(groups.len());
    let total = groups.len();
    let stem = base_name
        .trim()
        .strip_suffix(".pdf")
        .or_else(|| base_name.trim().strip_suffix(".PDF"))
        .unwrap_or(base_name.trim());
    let clean_stem = if stem.is_empty() { "split" } else { stem };

    for (idx, pages) in groups.iter().enumerate() {
        if cancel.load(Ordering::SeqCst) {
            return Err("Split cancelled by user.".to_string());
        }
        let filename = format!("{clean_stem}_part{}.pdf", idx + 1);
        on_progress(idx, total, &format!("Writing {filename}"));
        let target = resolve_safe_output_path(output_dir, &filename, overwrite_policy)
            .map_err(|err| err.to_string())?;
        let plan: Vec<PagePlanItem> = pages
            .iter()
            .map(|&p| PagePlanItem {
                source_page: p,
                rotate_delta: 0,
            })
            .collect();
        transform_pages(input_path, &target, &plan, password)?;
        outputs.push(strip_verbatim_prefix(&target));
    }

    on_progress(total, total, "Split complete");
    Ok(outputs)
}

fn find_pages_root_id(doc: &Document) -> Result<ObjectId, String> {
    let catalog = doc
        .catalog()
        .map_err(|err| format!("PDF catalog is missing or invalid: {err}"))?;
    catalog
        .get(b"Pages")
        .map_err(|_| "PDF catalog has no Pages entry.".to_string())?
        .as_reference()
        .map_err(|_| "PDF Pages reference is invalid.".to_string())
}
