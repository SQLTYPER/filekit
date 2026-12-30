use std::fs;
use std::path::{Component, Path, PathBuf};
use thiserror::Error;

const MAX_PATH_CHARS: usize = 32_767;

#[derive(Debug, Error)]
pub enum PathValidationError {
    #[error("No path was provided.")]
    EmptyPath,
    #[error("Path contains invalid characters.")]
    InvalidCharacters,
    #[error("Path exceeds the maximum supported length.")]
    PathTooLong,
    #[error("The selected path does not exist or cannot be accessed.")]
    NotFound,
    #[error("The selected path must point to a file.")]
    NotAFile,
    #[error("The selected path must point to a directory.")]
    NotADirectory,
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

/// Validates and canonicalizes a user-selected file path for read-only metadata inspection.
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

/// Validates a user-selected directory intended as a default output destination.
/// Blocks protected Windows system directories so FileKit never writes into OS locations.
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

/// Verifies that `candidate` is strictly contained within `allowed_root`.
/// Both paths must be canonicalized beforehand (or canonicalizable on disk).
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

/// Strips the Windows extended-length prefix (`\\?\`) for clean display/comparison.
pub fn strip_verbatim_prefix(path: &Path) -> String {
    let raw = path.to_string_lossy();
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        stripped.to_string()
    } else {
        raw.into_owned()
    }
}

fn is_protected_system_path(path: &Path) -> bool {
    let normalized = strip_verbatim_prefix(path)
        .replace('/', "\\")
        .to_lowercase();

    let protected_prefixes = [
        r"c:\windows",
        r"c:\program files",
        r"c:\program files (x86)",
        r"c:\programdata\microsoft",
        r"c:\system volume information",
    ];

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
}
