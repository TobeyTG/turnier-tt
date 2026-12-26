//! Prints a [`Sheet`] without a dialog: through the Windows print system, elsewhere through CUPS.

#[cfg(not(windows))]
mod cups;
mod metrics;
#[cfg(not(windows))]
mod pdf;
mod sheet;
#[cfg(windows)]
mod windows;

#[cfg(not(windows))]
use cups as system;
#[cfg(windows)]
use windows as system;

pub use metrics::text_width;
pub use sheet::{Element, Sheet, SheetSize, Weight};

use serde::Serialize;

#[derive(Serialize, specta::Type, PartialEq, Debug)]
pub struct PrinterInfo {
    pub name: String,
    pub default: bool,
    /// Switched off, unplugged or set to work offline.
    pub offline: bool,
}

#[derive(Debug, thiserror::Error)]
pub enum PrintError {
    #[error("Es ist kein Standarddrucker eingerichtet.")]
    NoDefaultPrinter,
    #[error("Die Druckerliste ließ sich nicht lesen: {0}")]
    List(String),
    #[error("Drucken fehlgeschlagen: {0}")]
    Job(String),
}

/// The default printer first, then by name. `None` where no print system is installed.
pub fn printers() -> Result<Option<Vec<PrinterInfo>>, PrintError> {
    let mut printers = system::printers()?;
    if let Some(printers) = &mut printers {
        printers.sort_by(|a, b| b.default.cmp(&a.default).then_with(|| a.name.cmp(&b.name)));
    }
    Ok(printers)
}

/// Prints one copy, one-sided and unscaled, on the paper the printer is set to: on Windows from its top left
/// corner, while CUPS puts a smaller sheet where its filters want it, on Linux in the middle.
/// Without a name it goes to the default printer.
pub fn print(sheet: &Sheet, printer: &str) -> Result<(), PrintError> {
    system::print(sheet, printer)
}
