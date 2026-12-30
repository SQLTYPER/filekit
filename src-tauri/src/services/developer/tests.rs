use super::*;
use std::collections::HashSet;

#[test]
fn json_format_minify_sort_and_exact_error_location() {
    let raw = r#"{"z": 1, "a": {"c": true, "b": [1, 2]}}"#;
    let pretty = format_json(raw, "2", true);
    assert!(pretty.valid);
    assert!(pretty.output.find("\"a\"").unwrap() < pretty.output.find("\"z\"").unwrap());
    assert!(pretty.output.contains("\n  \"a\""));

    let min = format_json(raw, "minify", false);
    assert!(min.valid);
    assert!(!min.output.contains('\n'));

    let tabs = format_json(raw, "tab", false);
    assert!(tabs.output.contains("\n\t\""));

    let bad = "{\n  \"ok\": 1,\n  \"bad\": [1, 2\n}";
    let res = validate_json(bad);
    assert!(!res.valid);
    assert!(res.line.unwrap() >= 3);
    assert!(res.column.unwrap() >= 1);
    assert!(res.error.is_some());
}

#[test]
fn base64_text_invalid_utf8_and_binary_file_roundtrip() {
    let enc = base64_encode_text("FileKit local secrets! 🔐");
    let dec = base64_decode_text(&enc.output).unwrap();
    assert_eq!(dec.output, "FileKit local secrets! 🔐");
    assert!(dec.is_valid_utf8);

    // Invalid Base64
    assert!(base64_decode_text("!!!not-base64!!!").is_err());

    // Invalid UTF-8 binary bytes must NOT silently corrupt via text decode
    let invalid_utf8_b64 = STANDARD.encode([0xFFu8, 0xFE, 0x00, 0x80]);
    assert!(base64_decode_text(&invalid_utf8_b64).is_err());

    // Binary file round-trip
    let dir = std::env::temp_dir().join(format!("filekit_dev_b64_{}", std::process::id()));
    let _ = fs::create_dir_all(&dir);
    let src = dir.join("raw.bin");
    let b64_file = dir.join("raw.b64");
    let restored = dir.join("restored.bin");
    let sample = vec![0x89u8, 0x50, 0x4E, 0x47, 0xFF, 0x00, 0xAA, 0x55];
    fs::write(&src, &sample).unwrap();
    base64_encode_file(src.to_str().unwrap(), &b64_file).unwrap();
    let b64_str = fs::read_to_string(&b64_file).unwrap();
    base64_decode_to_file(&b64_str, &restored).unwrap();
    assert_eq!(fs::read(&restored).unwrap(), sample);
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn url_encode_decode_unicode_and_query_parsing() {
    let enc = url_encode("hello world & café=1", false);
    assert!(enc.contains("%20"));
    assert!(enc.contains("%26"));
    assert_eq!(url_decode(&enc, false).unwrap(), "hello world & café=1");

    let form = url_encode("a b", true);
    assert_eq!(form, "a+b");
    assert_eq!(url_decode(&form, true).unwrap(), "a b");

    let parsed = parse_url_query("https://example.org/search?q=file+kit&lang=en%2DUS#top").unwrap();
    assert_eq!(
        parsed.params,
        vec![
            ("q".to_string(), "file kit".to_string()),
            ("lang".to_string(), "en-US".to_string())
        ]
    );

    assert!(url_decode("bad%2", false).is_err());
    assert!(url_decode("bad%ZZ", false).is_err());
}

#[test]
fn sha256_and_sha512_known_nist_test_vectors_and_file_stream() {
    // Known NIST test vector for "abc"
    let s256 = hash_text("abc", "sha256").unwrap();
    assert_eq!(
        s256.digest,
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    let s512 = hash_text("abc", "sha512").unwrap();
    assert_eq!(
        s512.digest,
        "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f"
    );

    // Streaming file hash + verification
    let dir = std::env::temp_dir().join(format!("filekit_dev_hash_{}", std::process::id()));
    let _ = fs::create_dir_all(&dir);
    let f = dir.join("vec.bin");
    fs::write(&f, b"abc").unwrap();
    let batch = hash_files_batch(&[f.to_str().unwrap().into()], Some(&s256.digest.to_uppercase()));
    assert_eq!(batch[0].verified, Some(true));
    assert_eq!(batch[0].sha256.as_deref(), Some(s256.digest.as_str()));
    assert_eq!(batch[0].sha512.as_deref(), Some(s512.digest.as_str()));
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn uuid_v4_version_variant_bits_and_bulk_uniqueness() {
    let list = generate_uuids_v4(200);
    assert_eq!(list.len(), 200);
    let mut seen = HashSet::new();
    for id in &list {
        assert!(validate_uuid(id));
        let parsed = Uuid::parse_str(id).unwrap();
        assert_eq!(parsed.get_version_num(), 4);
        let variant_byte = parsed.as_bytes()[8];
        assert_eq!(variant_byte & 0b1100_0000, 0b1000_0000); // RFC 4122 variant
        assert!(seen.insert(id.clone()));
    }
    assert!(!validate_uuid("not-a-uuid"));
}

#[test]
fn qr_code_generates_valid_svg_and_independently_decodable_png() {
    let payload = "https://example.org/filekit-offline";
    let opts = QrOptions {
        content: payload.to_string(),
        ec_level: "M".to_string(),
        size_px: 256,
        fg_hex: "#000000".to_string(),
        bg_hex: "#FFFFFF".to_string(),
    };
    let out = generate_qr_code(&opts).unwrap();
    assert!(out.svg.contains("<svg"));
    assert!(out.png_data_url.starts_with("data:image/png;base64,"));

    // Decode generated PNG using independent `rqrr` decoder!
    let b64 = out.png_data_url.strip_prefix("data:image/png;base64,").unwrap();
    let png_bytes = STANDARD.decode(b64).unwrap();
    let gray = image::load_from_memory(&png_bytes).unwrap().to_luma8();
    let mut prepared = rqrr::PreparedImage::prepare(gray);
    let grids = prepared.detect_grids();
    assert!(!grids.is_empty(), "Independent decoder failed to detect QR grid");
    let (_, decoded) = grids[0].decode().expect("Independent decoder failed to decode QR");
    assert_eq!(decoded, payload);
}
