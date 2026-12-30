use std::fs;
use std::path::{Component, Path, PathBuf};
use thiserror::Error;

const MAX_PATH_CHARS: usize = 32_767;
const MAX_FILENAME_CHARS: usize = 255;

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OverwritePolicy {
    /// Fail if the target file already exists.
    Fail,
    /// Append a numeric suffix (`name (1).ext`) to avoid overwriting.
    Rename,
    /// Explicitly replace the existing file (requires user confirmation in UI).
    Overwrite,
}

#[derive(Debug, Error)]
pub enum PathValidationError {
    #[error("No path was provided.")]
    EmptyPath,
    #[error("Path contains invalid characters.")]
    InvalidCharacters,
    #[error("Path exceeds the maximum supported length.")]
    PathTooLong,
    #[error("The selected filename is invalid.")]
    InvalidFilename,
    #[error("The selected path does not exist or cannot be accessed.")]
    NotFound,
    #[error("The selected path must point to a file.")]
    NotAFile,
    #[error("The selected path must point to a directory.")]
    NotADirectory,
    #[error("A file already exists at the destination path.")]
    AlreadyExists,
    #[error("Protected system directories cannot be used as an output destination.")]
    ProtectedSystemLocation,
    #[error("Operation blocked because the path escapes its permitted boundary.")]
    OutsidePermittedBoundary,
    #[error("Failed to validate path: {0}")]
    Io(#[from] std::io::Error),
}

/// Performs basic syntactic checks before touching the filesystem.
fn check_raw_path(raw: &str) -> Result<PathBuf, PathValidationError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(PathValidationError::EmptyPath);
    }
    if trimmed.contains('\0') {
        return Err(PathValidationError::InvalidCharacters);
    }
    if trimmed.chars().count() > MAX_PATH_CHARS {
        return Err(PathValidationError::PathTooLong);
    }

    let path = PathBuf::from(trimmed);
    // Reject explicit parent-directory traversal segments inside relative inputs.
    if !path.is_absolute()
        && path
            .components()
            .any(|component| matches!(component, Component::ParentDir))
    {
        return Err(PathValidationError::OutsidePermittedBoundary);
    }

    Ok(path)
}

/// Validates a single output filename (no path separators, traversal, or reserved Windows names).
pub fn sanitize_output_filename(raw: &str) -> Result<String, PathValidationError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > MAX_FILENAME_CHARS {
        return Err(PathValidationError::InvalidFilename);
    }
    if trimmed == "." || trimmed == ".." {
        return Err(PathValidationError::InvalidFilename);
    }
    if trimmed.ends_with('.') || trimmed.ends_with(' ') {
        return Err(PathValidationError::InvalidFilename);
    }
    if trimmed.chars().any(|ch| {
        matches!(
            ch,
            '\0' | '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*'
        ) || ch.is_control()
    }) {
        return Err(PathValidationError::InvalidFilename);
    }

    let stem = trimmed
        .split('.')
        .next()
        .unwrap_or("")
        .to_ascii_uppercase();
    let is_reserved = matches!(
        stem.as_str(),
        "CON"
            | "PRN"
            | "AUX"
            | "NUL"
            | "COM1"
            | "COM2"
            | "COM3"
            | "COM4"
            | "COM5"
            | "COM6"
            | "COM7"
            | "COM8"
            | "COM9"
            | "LPT1"
            | "LPT2"
            | "LPT3"
            | "LPT4"
            | "LPT5"
            | "LPT6"
            | "LPT7"
            | "LPT8"
            | "LPT9"
    );
    if is_reserved {
        return Err(PathValidationError::InvalidFilename);
    }

    Ok(trimmed.to_string())
}

/// Validates and canonicalizes a user-selected file path for read-only inspection.
pub fn validate_existing_file(raw: &str) -> Result<PathBuf, PathValidationError> {
    let path = check_raw_path(raw)?;
    if !path.exists() {
        return Err(PathValidationError::NotFound);
    }
    let canonical = fs::canonicalize(&path)?;
    if !canonical.is_file() {
        return Err(PathValidationError::NotAFile);
    }
    Ok(canonical)
}

/// Validates a user-selected directory intended as an output destination.
/// Blocks protected Windows system directories dynamically across drives.
pub fn validate_output_directory(raw: &str) -> Result<PathBuf, PathValidationError> {
    let path = check_raw_path(raw)?;
    if !path.exists() {
        return Err(PathValidationError::NotFound);
    }
    let canonical = fs::canonicalize(&path)?;
    if !canonical.is_dir() {
        return Err(PathValidationError::NotADirectory);
    }
    if is_protected_system_path(&canonical) {
        return Err(PathValidationError::ProtectedSystemLocation);
    }
    Ok(canonical)
}

/// Resolves a safe output path inside a validated directory according to `policy`.
/// Never allows escaping `output_dir` or writing into protected OS folders.
pub fn resolve_safe_output_path(
    output_dir: &str,
    filename: &str,
    policy: OverwritePolicy,
) -> Result<PathBuf, PathValidationError> {
    let canonical_dir = validate_output_directory(output_dir)?;
    let safe_name = sanitize_output_filename(filename)?;
    let candidate = canonical_dir.join(&safe_name);

    if !candidate.starts_with(&canonical_dir) {
        return Err(PathValidationError::OutsidePermittedBoundary);
    }

    if !candidate.exists() || policy == OverwritePolicy::Overwrite {
        return Ok(candidate);
    }

    if policy == OverwritePolicy::Fail {
        return Err(PathValidationError::AlreadyExists);
    }

    // Rename policy: append ` (1)`, ` (2)`, etc.
    let path = Path::new(&safe_name);
    let stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| safe_name.clone());
    let ext = path
        .extension()
        .map(|e| format!(".{}", e.to_string_lossy()))
        .unwrap_or_default();

    for index in 1..=9_999u32 {
        let numbered = canonical_dir.join(format!("{stem} ({index}){ext}"));
        if !numbered.exists() {
            return Ok(numbered);
        }
    }

    Err(PathValidationError::AlreadyExists)
}

/// Verifies that `candidate` is strictly contained within `allowed_root`.
pub fn ensure_contained_within(
    candidate: &Path,
    allowed_root: &Path,
) -> Result<PathBuf, PathValidationError> {
    let canonical_root = fs::canonicalize(allowed_root)?;
    let canonical_candidate = fs::canonicalize(candidate)?;

    if !canonical_candidate.starts_with(&canonical_root) || canonical_candidate == canonical_root {
        return Err(PathValidationError::OutsidePermittedBoundary);
    }

    Ok(canonical_candidate)
}

/// Checks whether a relative archive entry path is safe to extract into a destination root.
/// Rejects absolute paths, drive prefixes, and `..` parent traversal segments.
pub fn validate_relative_entry_path(raw: &str) -> Result<PathBuf, PathValidationError> {
    if raw.trim().is_empty() || raw.contains('\0') {
        return Err(PathValidationError::InvalidCharacters);
    }
    let normalized = raw.replace('\\', "/");
    let path = Path::new(&normalized);
    if path.is_absolute() {
        return Err(PathValidationError::OutsidePermittedBoundary);
    }
    for component in path.components() {
        match component {
            Component::Prefix(_) | Component::RootDir | Component::ParentDir => {
                return Err(PathValidationError::OutsidePermittedBoundary);
            }
            Component::CurDir | Component::Normal(_) => {}
        }
    }
    Ok(path.to_path_buf())
}

/// Strips the Windows extended-length prefix (`\\?\`) for clean display/comparison.
pub fn strip_verbatim_prefix(path: &Path) -> String {
    let raw = path.to_string_lossy();
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        stripped.to_string()
    } else {
        raw.into_owned()
    }
}

fn normalize_for_prefix_check(path: &Path) -> String {
    strip_verbatim_prefix(path)
        .replace('/', "\\")
        .trim_end_matches('\\')
        .to_lowercase()
}

fn is_protected_system_path(path: &Path) -> bool {
    let normalized = normalize_for_prefix_check(path);

    let mut protected_prefixes: Vec<String> = vec![
        r"c:\windows".to_string(),
        r"c:\program files".to_string(),
        r"c:\program files (x86)".to_string(),
        r"c:\programdata\microsoft".to_string(),
        r"c:\system volume information".to_string(),
    ];

    // Also include live OS paths so non-C: Windows installs are protected.
    for var in ["SystemRoot", "WINDIR", "ProgramFiles", "ProgramFiles(x86)", "ProgramData"] {
        if let Some(value) = std::env::var_os(var) {
            let env_path = normalize_for_prefix_check(Path::new(&value));
            if !env_path.is_empty() && !protected_prefixes.contains(&env_path) {
                protected_prefixes.push(env_path);
            }
        }
    }

    protected_prefixes.iter().any(|prefix| {
        normalized == *prefix || normalized.starts_with(&format!(r"{prefix}\"))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_empty_and_null_byte_paths() {
        assert!(matches!(
            validate_existing_file("   "),
            Err(PathValidationError::EmptyPath)
        ));
        assert!(matches!(
            validate_existing_file("foo\0bar.pdf"),
            Err(PathValidationError::InvalidCharacters)
        ));
    }

    #[test]
    fn rejects_relative_traversal() {
        assert!(matches!(
            validate_existing_file("../secret.txt"),
            Err(PathValidationError::OutsidePermittedBoundary)
        ));
    }

    #[test]
    fn identifies_protected_windows_directories() {
        assert!(is_protected_system_path(Path::new(r"C:\Windows")));
        assert!(is_protected_system_path(Path::new(r"C:\Windows\System32")));
        assert!(is_protected_system_path(Path::new(
            r"\\?\C:\Program Files\App"
        )));
        assert!(!is_protected_system_path(Path::new(
            r"C:\Users\Alice\Documents\Output"
        )));
    }

    #[test]
    fn sanitizes_output_filenames_and_blocks_reserved_names() {
        assert_eq!(
            sanitize_output_filename("report-final.pdf").unwrap(),
            "report-final.pdf"
        );
        assert!(sanitize_output_filename("CON.txt").is_err());
        assert!(sanitize_output_filename("nul").is_err());
        assert!(sanitize_output_filename("sub/file.pdf").is_err());
        assert!(sanitize_output_filename("bad?.pdf").is_err());
        assert!(sanitize_output_filename("trailing.").is_err());
    }

    #[test]
    fn validates_relative_archive_entry_paths() {
        assert!(validate_relative_entry_path("docs/readme.txt").is_ok());
        assert!(validate_relative_entry_path("../escape.exe").is_err());
        assert!(validate_relative_entry_path("foo/../../bar").is_err());
        assert!(validate_relative_entry_path(r"C:\Windows\cmd.exe").is_err());
        assert!(validate_relative_entry_path("/etc/passwd").is_err());
    }

    #[test]
    fn resolves_non_overwriting_output_names() {
        let dir = std::env::temp_dir().join(format!("filekit-out-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let dir_str = dir.to_string_lossy().into_owned();

        let first = resolve_safe_output_path(&dir_str, "sample.txt", OverwritePolicy::Rename)
            .expect("first output path");
        assert!(first.ends_with("sample.txt"));
        fs::write(&first, b"existing").unwrap();

        let renamed = resolve_safe_output_path(&dir_str, "sample.txt", OverwritePolicy::Rename)
            .expect("renamed output path");
        assert!(renamed.ends_with("sample (1).txt"));

        assert!(matches!(
            resolve_safe_output_path(&dir_str, "sample.txt", OverwritePolicy::Fail),
            Err(PathValidationError::AlreadyExists)
        ));

        let overwrite =
            resolve_safe_output_path(&dir_str, "sample.txt", OverwritePolicy::Overwrite)
                .expect("overwrite output path");
        assert_eq!(overwrite, first);

        let _ = fs::remove_dir_all(&dir);
    }
}
