use super::create::{create_archive, modify_zip_archive};
use super::extract::extract_archive;
use super::inspect::{inspect_archive, test_archive_integrity};
use super::{audit_entry_path, resolve_safe_extract_path, ArchiveFormat, ExtractionLimits};
use crate::security::path_validation::OverwritePolicy;
use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use zip::write::SimpleFileOptions;
use zip::ZipWriter;

fn temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("filekit-arch-{label}-{}", uuid::Uuid::new_v4()));
    fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn blocks_traversal_drive_unc_and_collision_attacks() {
    assert!(audit_entry_path("../evil.exe", 32).is_err());
    assert!(audit_entry_path("sub/../../evil.exe", 32).is_err());
    assert!(audit_entry_path(r"C:\Windows\System32\cmd.exe", 32).is_err());
    assert!(audit_entry_path(r"\\server\share\payload", 32).is_err());
    assert!(audit_entry_path("/etc/passwd", 32).is_err());
    assert!(audit_entry_path("safe/file.txt", 32).is_ok());

    let dest = temp_dir("collide");
    let limits = ExtractionLimits::default();
    let mut seen = HashSet::new();
    assert!(resolve_safe_extract_path(&dest, "Docs/Readme.txt", &limits, &mut seen).is_ok());
    assert!(resolve_safe_extract_path(&dest, "docs/readme.txt", &limits, &mut seen).is_err());
    let _ = fs::remove_dir_all(&dest);
}

#[test]
fn creates_inspects_verifies_modifies_and_extracts_zip_and_aes256() {
    let dir = temp_dir("zip");
    let src_dir = dir.join("src");
    fs::create_dir_all(src_dir.join("nested")).unwrap();
    fs::write(src_dir.join("alpha.txt"), b"Hello FileKit Archive!").unwrap();
    fs::write(src_dir.join("nested/beta.txt"), b"Nested file content").unwrap();
    let extra = dir.join("extra.txt");
    fs::write(&extra, b"Added later").unwrap();

    let cancel = AtomicBool::new(false);
    let zip_path = dir.join("bundle.zip");
    let rep = create_archive(
        &[src_dir.to_string_lossy().into()],
        &zip_path,
        ArchiveFormat::Zip,
        6,
        None,
        Some("Created by FileKit"),
        &[],
        &cancel,
        |_, _, _| {},
    )
    .unwrap();
    assert_eq!(rep.files_added, 2);

    let info = inspect_archive(zip_path.to_str().unwrap(), None).unwrap();
    assert_eq!(info.entry_count, 2);
    assert_eq!(info.comment.as_deref(), Some("Created by FileKit"));
    assert!(test_archive_integrity(zip_path.to_str().unwrap(), None).unwrap().valid);

    // Selected entry extraction
    let ext_dir = dir.join("ext");
    fs::create_dir_all(&ext_dir).unwrap();
    let first_entry = info.entries[0].path.clone();
    let ex = extract_archive(
        zip_path.to_str().unwrap(),
        ext_dir.to_str().unwrap(),
        &[first_entry],
        false,
        None,
        &ExtractionLimits::default(),
        OverwritePolicy::Rename,
        &cancel,
        |_, _| {},
    )
    .unwrap();
    assert_eq!(ex.extracted_files, 1);

    // Modify ZIP safely (remove/rename/add into a new copy)
    let mod_zip = dir.join("modified.zip");
    let mut rename_map = HashMap::new();
    let target_name = info.entries[0].path.clone();
    rename_map.insert(target_name.clone(), "renamed.txt".to_string());
    modify_zip_archive(
        zip_path.to_str().unwrap(),
        &mod_zip,
        &[],
        &rename_map,
        &[extra.to_string_lossy().into()],
        None,
    )
    .unwrap();
    let mod_info = inspect_archive(mod_zip.to_str().unwrap(), None).unwrap();
    assert_eq!(mod_info.entry_count, 3);
    assert!(mod_info.entries.iter().any(|e| e.path == "renamed.txt"));

    // AES-256 password-protected ZIP
    let enc_zip = dir.join("secret.zip");
    let enc_rep = create_archive(
        &[extra.to_string_lossy().into()],
        &enc_zip,
        ArchiveFormat::Zip,
        6,
        Some("strongpass"),
        None,
        &[],
        &cancel,
        |_, _, _| {},
    )
    .unwrap();
    assert!(enc_rep.encryption_label.unwrap().contains("AES-256"));
    let enc_info = inspect_archive(enc_zip.to_str().unwrap(), None).unwrap();
    assert!(enc_info.is_encrypted);
    assert!(!test_archive_integrity(enc_zip.to_str().unwrap(), Some("wrong")).unwrap().valid);
    assert!(test_archive_integrity(enc_zip.to_str().unwrap(), Some("strongpass")).unwrap().valid);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn creates_and_extracts_tar_gz_bz2_and_xz() {
    let dir = temp_dir("tar");
    let f = dir.join("sample.txt");
    fs::write(&f, b"Repeatable content ".repeat(100)).unwrap();
    let cancel = AtomicBool::new(false);

    for fmt in [ArchiveFormat::TarGz, ArchiveFormat::TarBz2, ArchiveFormat::TarXz] {
        let out = dir.join(format!("pack.{}", fmt.extension()));
        create_archive(
            &[f.to_string_lossy().into()],
            &out,
            fmt,
            3,
            None,
            None,
            &[],
            &cancel,
            |_, _, _| {},
        )
        .unwrap();
        assert!(test_archive_integrity(out.to_str().unwrap(), None).unwrap().valid);

        let ext = dir.join(format!("out_{}", fmt.label().replace('.', "_")));
        fs::create_dir_all(&ext).unwrap();
        let rep = extract_archive(
            out.to_str().unwrap(),
            ext.to_str().unwrap(),
            &[],
            false,
            None,
            &ExtractionLimits::default(),
            OverwritePolicy::Rename,
            &cancel,
            |_, _| {},
        )
        .unwrap();
        assert_eq!(rep.extracted_files, 1);
        assert!(ext.join("sample.txt").exists());
    }

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn enforces_zip_slip_skip_and_archive_bomb_limit_and_cancellation() {
    let dir = temp_dir("security");
    let malicious = dir.join("evil.zip");
    {
        let mut zw = ZipWriter::new(File::create(&malicious).unwrap());
        let opts = SimpleFileOptions::default();
        zw.start_file("../escape.txt", opts).unwrap();
        zw.write_all(b"evil").unwrap();
        zw.start_file("ok.txt", opts).unwrap();
        zw.write_all(&vec![b'A'; 4096]).unwrap();
        zw.finish().unwrap();
    }

    let ext = dir.join("safe");
    fs::create_dir_all(&ext).unwrap();
    let cancel = AtomicBool::new(false);

    // Slip entry skipped safely while safe entry extracts.
    let rep = extract_archive(
        malicious.to_str().unwrap(),
        ext.to_str().unwrap(),
        &[],
        false,
        None,
        &ExtractionLimits::default(),
        OverwritePolicy::Rename,
        &cancel,
        |_, _| {},
    )
    .unwrap();
    assert_eq!(rep.skipped_unsafe_entries, 1);
    assert!(!dir.join("escape.txt").exists());
    assert!(ext.join("ok.txt").exists());

    // Archive bomb limit triggers error mid-stream.
    let tiny = ExtractionLimits {
        max_total_bytes: 512,
        max_single_file_bytes: 512,
        max_entries: 100,
        max_depth: 10,
    };
    let ext2 = dir.join("bomb");
    fs::create_dir_all(&ext2).unwrap();
    assert!(extract_archive(
        malicious.to_str().unwrap(),
        ext2.to_str().unwrap(),
        &[],
        false,
        None,
        &tiny,
        OverwritePolicy::Rename,
        &cancel,
        |_, _| {},
    )
    .is_err());

    // Corrupt file rejected cleanly.
    let bad = dir.join("corrupt.zip");
    fs::write(&bad, b"not a zip").unwrap();
    assert!(inspect_archive(bad.to_str().unwrap(), None).is_err());

    // Cancelled extraction exits cleanly.
    let cancel_now = AtomicBool::new(true);
    assert!(extract_archive(
        malicious.to_str().unwrap(),
        ext2.to_str().unwrap(),
        &[],
        false,
        None,
        &ExtractionLimits::default(),
        OverwritePolicy::Rename,
        &cancel_now,
        |_, _| {},
    )
    .is_err());

    let _ = fs::remove_dir_all(&dir);
}
