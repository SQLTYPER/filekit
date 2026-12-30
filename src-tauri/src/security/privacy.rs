use std::path::Path;

/// Privacy policy constants baked into FileKit.
pub const LOCAL_ONLY_PROCESSING: bool = true;
pub const TELEMETRY_ENABLED: bool = false;
pub const CLOUD_SYNC_ENABLED: bool = false;

/// Returns only the terminal filename component so diagnostics never leak
/// user profile directories, folder structures, or document contents.
pub fn redact_path_for_log(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| "<redacted-path>".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn redacts_parent_directories() {
        let path = PathBuf::from(r"C:\Users\Alice\Documents\Secret\tax-return.pdf");
        assert_eq!(redact_path_for_log(&path), "tax-return.pdf");
    }

    #[test]
    fn handles_empty_path() {
        let path = PathBuf::from("");
        assert_eq!(redact_path_for_log(&path), "<redacted-path>");
    }
}
