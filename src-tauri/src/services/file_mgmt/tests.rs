use super::duplicates::find_duplicates;
use super::organize::{apply_organize, preview_organize, OrganizeMode};
use super::rename::{apply_batch_rename, preview_batch_rename, undo_batch_rename, RenameRules};
use super::split_join::{join_files, split_file};
use super::utilities::{
    analyze_folder, compare_two_files_by_hash, copy_or_move_files, create_folder,
    delete_files_confirmed, hash_and_verify,
};
use super::HashAlgorithm;
use crate::security::path_validation::OverwritePolicy;
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;

fn temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("filekit-fm-{label}-{}", uuid::Uuid::new_v4()));
    fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn renames_detects_collisions_and_undoes() {
    let dir = temp_dir("rename");
    let a = dir.join("doc alpha.txt");
    let b = dir.join("doc beta.txt");
    fs::write(&a, b"a").unwrap();
    fs::write(&b, b"b").unwrap();

    let rules = RenameRules {
        prefix: "FK_".into(),
        suffix: "".into(),
        find_text: "doc".into(),
        replace_text: "file".into(),
        use_regex: false,
        remove_text: "".into(),
        add_numbering: true,
        start_number: 1,
        padding: 3,
        case_mode: "lower".into(),
        clean_spaces: true,
        new_extension: None,
    };

    let preview = preview_batch_rename(&[a.to_string_lossy().into(), b.to_string_lossy().into()], &rules).unwrap();
    assert_eq!(preview[0].new_name, "FK_file alpha_001.txt");
    assert!(!preview[0].collision);

    let applied = apply_batch_rename(&preview);
    assert_eq!(applied.renamed_count, 2);
    assert!(dir.join("FK_file alpha_001.txt").exists());

    // Undo cleanly
    let undone = undo_batch_rename(&applied.undo_entries);
    assert_eq!(undone.renamed_count, 2);
    assert!(a.exists() && b.exists());

    // Collision detection
    let collide_rules = RenameRules {
        find_text: "alpha|beta".into(),
        replace_text: "same".into(),
        use_regex: true,
        add_numbering: false,
        prefix: "".into(),
        ..rules
    };
    let cp = preview_batch_rename(&[a.to_string_lossy().into(), b.to_string_lossy().into()], &collide_rules).unwrap();
    assert!(cp.iter().any(|p| p.collision));

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn organizes_finds_true_duplicates_and_analyzes_folder() {
    let dir = temp_dir("orgdup");
    let sub = dir.join("empty_sub");
    fs::create_dir_all(&sub).unwrap();
    let f1 = dir.join("dup1.txt");
    let f2 = dir.join("dup2.txt");
    let f3 = dir.join("same_size_diff.txt");
    fs::write(&f1, b"IDENTICAL!").unwrap();
    fs::write(&f2, b"IDENTICAL!").unwrap();
    fs::write(&f3, b"DIFFERENT!").unwrap(); // exact same length (10 bytes!)

    let cancel = AtomicBool::new(false);
    let report = find_duplicates(&[dir.to_string_lossy().into()], 1, &cancel).unwrap();
    assert_eq!(report.group_count, 1);
    assert_eq!(report.duplicate_file_count, 1);
    assert_eq!(report.total_recoverable_bytes, 10);

    // Dry-run organize does not move anything
    let dest = dir.join("organized");
    fs::create_dir_all(&dest).unwrap();
    let plan = preview_organize(&[f1.to_string_lossy().into()], dest.to_str().unwrap(), OrganizeMode::Extension).unwrap();
    assert_eq!(plan.len(), 1);
    assert!(f1.exists());
    let applied = apply_organize(&plan, false, OverwritePolicy::Rename);
    assert_eq!(applied.processed_count, 1);
    assert!(dest.join("TXT").join("dup1.txt").exists());

    // Folder stats
    let stats = analyze_folder(dir.to_str().unwrap()).unwrap();
    assert_eq!(stats.empty_folders, 1);
    assert!(stats.total_files >= 3);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn splits_joins_hashes_copies_moves_and_confirms_delete() {
    let dir = temp_dir("split");
    let big = dir.join("data.bin");
    fs::write(&big, vec![0xABu8; 250_000]).unwrap();

    // Streaming hash + verify
    let h = hash_and_verify(big.to_str().unwrap(), HashAlgorithm::Sha256, None).unwrap();
    assert_eq!(h.digest.len(), 64);
    assert_eq!(hash_and_verify(big.to_str().unwrap(), HashAlgorithm::Sha256, Some(&h.digest)).unwrap().verified, Some(true));
    assert_eq!(hash_and_verify(big.to_str().unwrap(), HashAlgorithm::Sha256, Some("deadbeef")).unwrap().verified, Some(false));

    // Split into 3 parts & join with hash verification
    let sp_dir = dir.join("parts");
    fs::create_dir_all(&sp_dir).unwrap();
    let split = split_file(big.to_str().unwrap(), sp_dir.to_str().unwrap(), None, Some(3), OverwritePolicy::Rename).unwrap();
    assert_eq!(split.part_count, 3);

    let joined_dir = dir.join("joined");
    fs::create_dir_all(&joined_dir).unwrap();
    let joined = join_files(&split.manifest_path, joined_dir.to_str().unwrap(), Some("rebuilt.bin"), OverwritePolicy::Rename).unwrap();
    assert!(joined.hash_verified);
    assert!(compare_two_files_by_hash(big.to_str().unwrap(), &joined.output_path).unwrap());

    // Missing split part fails cleanly
    fs::remove_file(&split.part_paths[1]).unwrap();
    assert!(join_files(&split.manifest_path, joined_dir.to_str().unwrap(), Some("bad.bin"), OverwritePolicy::Rename).is_err());

    // Copy, move, create folder, delete confirmation guard
    let extra_dir = create_folder(dir.to_str().unwrap(), "ExtraFolder").unwrap();
    assert_eq!(copy_or_move_files(&[big.to_string_lossy().into()], &extra_dir, false, OverwritePolicy::Rename).unwrap().succeeded, 1);
    assert!(delete_files_confirmed(&[big.to_string_lossy().into()], false).is_err());
    assert!(big.exists());
    assert_eq!(delete_files_confirmed(&[big.to_string_lossy().into()], true).unwrap().succeeded, 1);
    assert!(!big.exists());

    let _ = fs::remove_dir_all(&dir);
}
