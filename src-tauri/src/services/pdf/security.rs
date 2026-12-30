use super::{load_document, ordered_pages, save_document_atomic, PdfRepairReport};
use crate::security::path_validation::{strip_verbatim_prefix, validate_existing_file};
use lopdf::encryption::crypt_filters::{Aes256CryptFilter, CryptFilter};
use lopdf::encryption::{EncryptionState, EncryptionVersion, Permissions};
use lopdf::Document;
use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Arc;

/// Encrypts a PDF with standard AES-256 (PDF V5) using a CSPRNG 32-byte key.
pub fn protect_pdf(
    input_path: &str,
    output_path: &Path,
    user_password: &str,
    owner_password: &str,
    allow_print: bool,
    allow_copy: bool,
    existing_password: Option<&str>,
) -> Result<u64, String> {
    if user_password.is_empty() && owner_password.is_empty() {
        return Err("Provide a user password and/or an owner password.".to_string());
    }

    let mut doc = load_document(input_path, existing_password)?;
    let effective_owner = if owner_password.is_empty() {
        user_password
    } else {
        owner_password
    };

    let mut permissions = Permissions::empty();
    if allow_print {
        permissions |= Permissions::PRINTABLE | Permissions::PRINTABLE_IN_HIGH_QUALITY;
    }
    if allow_copy {
        permissions |= Permissions::COPYABLE | Permissions::COPYABLE_FOR_ACCESSIBILITY;
    }

    // Generate 32 cryptographically random bytes using OS CSPRNG via UUID v4.
    let mut key = [0u8; 32];
    key[..16].copy_from_slice(uuid::Uuid::new_v4().as_bytes());
    key[16..].copy_from_slice(uuid::Uuid::new_v4().as_bytes());

    let mut crypt_filters: BTreeMap<Vec<u8>, Arc<dyn CryptFilter>> = BTreeMap::new();
    crypt_filters.insert(b"StdCF".to_vec(), Arc::new(Aes256CryptFilter));

    let version = EncryptionVersion::V5 {
        encrypt_metadata: true,
        crypt_filters,
        file_encryption_key: &key,
        stream_filter: b"StdCF".to_vec(),
        string_filter: b"StdCF".to_vec(),
        owner_password: effective_owner,
        user_password,
        permissions,
    };

    // Ensure all objects exist outside object streams before encrypting so every
    // PDF reader (and lopdf itself) can decrypt and read the full document cleanly.
    doc.reference_table.cross_reference_type = lopdf::xref::XrefType::CrossReferenceTable;
    for key in [b"Type".as_slice(), b"W", b"Index", b"Filter", b"Length", b"Prev"] {
        doc.trailer.remove(key);
    }
    let mut unpacked = Vec::new();
    let mut obj_stm_ids = Vec::new();
    for (&id, obj) in &doc.objects {
        if let Ok(stream) = obj.as_stream() {
            if stream.dict.has_type(b"ObjStm") {
                if let Ok(obj_stream) = lopdf::ObjectStream::new(stream) {
                    unpacked.extend(obj_stream.objects);
                }
                obj_stm_ids.push(id);
            }
        }
    }
    for (id, obj) in unpacked {
        doc.objects.entry(id).or_insert(obj);
    }
    for id in obj_stm_ids {
        doc.objects.remove(&id);
    }

    // Standard PDF V5 expects a trailer /ID array for reproducible encryption metadata.
    if !doc.trailer.has(b"ID") {
        let id_bytes = uuid::Uuid::new_v4().into_bytes().to_vec();
        doc.trailer.set(
            "ID",
            lopdf::Object::Array(vec![
                lopdf::Object::String(id_bytes.clone(), lopdf::StringFormat::Hexadecimal),
                lopdf::Object::String(id_bytes, lopdf::StringFormat::Hexadecimal),
            ]),
        );
    }

    let state = EncryptionState::try_from(version)
        .map_err(|err| format!("Failed to initialize AES-256 encryption: {err}"))?;
    doc.encrypt(&state)
        .map_err(|err| format!("Failed to encrypt PDF document: {err}"))?;

    save_document_atomic(&mut doc, output_path)
}

/// Removes encryption from a password-protected PDF using a user-supplied password.
pub fn unlock_pdf(
    input_path: &str,
    output_path: &Path,
    password: &str,
) -> Result<u64, String> {
    let canonical = validate_existing_file(input_path).map_err(|err| err.to_string())?;
    let probe =
        Document::load(&canonical).map_err(|err| format!("Failed to load PDF file: {err}"))?;

    if !probe.is_encrypted() && probe.encryption_state.is_none() {
        return Err("This PDF is not password-protected.".to_string());
    }

    let mut doc = Document::load_with_password(&canonical, password)
        .map_err(|_| "Incorrect password or unsupported PDF encryption.".to_string())?;
    if doc.is_encrypted() {
        doc.decrypt(password)
            .map_err(|_| "Incorrect password or unsupported PDF encryption.".to_string())?;
    }
    doc.trailer.remove(b"Encrypt");
    doc.encryption_state = None;

    save_document_atomic(&mut doc, output_path)
}

/// Performs structural repair: prunes orphaned objects, drops zero-length streams,
/// renumbers object IDs, and rewrites a fresh cross-reference table.
pub fn repair_pdf(
    input_path: &str,
    output_path: &Path,
    password: Option<&str>,
) -> Result<PdfRepairReport, String> {
    let mut doc = load_document(input_path, password)?;
    let objects_before = doc.objects.len();
    let mut notes = Vec::new();

    let pruned = doc.prune_objects();
    if !pruned.is_empty() {
        notes.push(format!("Removed {} unreferenced object(s).", pruned.len()));
    }
    let deleted_streams = doc.delete_zero_length_streams();
    if !deleted_streams.is_empty() {
        notes.push(format!("Removed {} empty stream(s).", deleted_streams.len()));
    }
    doc.renumber_objects();
    doc.compress();
    notes.push("Rebuilt cross-reference table and object numbering.".to_string());

    let objects_after = doc.objects.len();
    let page_count = ordered_pages(&doc).len() as u32;
    save_document_atomic(&mut doc, output_path)?;

    Ok(PdfRepairReport {
        output_path: strip_verbatim_prefix(output_path),
        objects_before,
        objects_after,
        pruned_objects: pruned.len(),
        page_count,
        notes,
    })
}
