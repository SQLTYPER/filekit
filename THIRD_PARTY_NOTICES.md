# Third-Party Notices

See [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md) for the complete crate and npm dependency matrix with licenses.

Key bundled permissively licensed Rust crates: `tauri` (MIT/Apache-2.0), `lopdf` (MIT), `hayro` (Apache-2.0/MIT), `image` (MIT/Apache-2.0), `kamadak-exif` (BSD-2-Clause), `img-parts` (MIT/Apache-2.0), `ab_glyph` (Apache-2.0), `zip` (MIT), `sevenz-rust2` (Apache-2.0), `tar`/`flate2`/`bzip2`/`lzma-rust2` (MIT/Apache-2.0), `sha2`/`sha1`/`md-5` (MIT/Apache-2.0), `quick-xml` (MIT), `calamine` (MIT), `rust_xlsxwriter` (MIT/Apache-2.0), `pulldown-cmark` (MIT), `csv` (Unlicense/MIT), `encoding_rs` (Apache-2.0/MIT), `qrcode` (MIT/Apache-2.0).

## Optional External Software (Not Bundled)
- **FFmpeg / FFprobe**: User-installed local binary. Some Windows builds (including WinGet `yt-dlp.FFmpeg`) are GPLv3 (`--enable-gpl --enable-version3`). FileKit does not bundle or redistribute them.
- **Tesseract OCR**: Apache-2.0 (user-installed).
- **LibreOffice**: MPL-2.0 (user-installed).
- **Whisper CLI**: MIT (user-installed).
