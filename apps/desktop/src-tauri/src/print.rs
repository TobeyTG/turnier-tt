use crate::error::{AppError, AppResult};
use std::path::PathBuf;

/// SumatraPDF 3.6.1 (GPLv3, see licenses/SumatraPDF) prints a PDF without a dialog on Windows.
#[cfg(windows)]
const SUMATRA: &[u8] = include_bytes!("sumatra.exe.bin");
#[cfg(not(windows))]
const SUMATRA: &[u8] = &[];

/// The printing program in the temp folder, unpacked on the first print.
pub fn sumatra() -> AppResult<PathBuf> {
    let path = std::env::temp_dir().join("turnier-tt-sumatra-3.6.1.exe");
    if std::fs::metadata(&path).is_ok_and(|m| m.len() == SUMATRA.len() as u64) {
        return Ok(path);
    }
    // Written aside first, so a second print at the same moment never starts half a file.
    let part = path.with_extension(format!("{}.part", std::process::id()));
    std::fs::write(&part, SUMATRA)
        .and_then(|_| std::fs::rename(&part, &path))
        .map_err(|err| {
            AppError::Print(format!(
                "Das Druckprogramm ließ sich nicht entpacken: {err}"
            ))
        })?;
    Ok(path)
}
