mod job;
mod page;
mod spooler;

use crate::{PrintError, PrinterInfo, Sheet};
use ::windows::Win32::Foundation::{ERROR_SUCCESS, SetLastError};
use ::windows::core::{Error, HSTRING};
use job::Job;

pub fn printers() -> Result<Option<Vec<PrinterInfo>>, PrintError> {
    spooler::printers()
        .map(Some)
        .map_err(|err| PrintError::List(reason(&err)))
}

pub fn print(sheet: &Sheet, printer: &str) -> Result<(), PrintError> {
    let printer = if printer.is_empty() {
        spooler::default_printer().ok_or(PrintError::NoDefaultPrinter)?
    } else {
        printer.to_string()
    };
    print_to(sheet, &printer, None)
}

/// With `output` the job goes into that file instead of the printer's port.
fn print_to(sheet: &Sheet, printer: &str, output: Option<&HSTRING>) -> Result<(), PrintError> {
    let print = || {
        let job = Job::start(
            &HSTRING::from(printer),
            &HSTRING::from(&sheet.title),
            output,
        )?;
        job.page(|dc| page::draw(dc, sheet))?;
        job.finish()
    };
    print().map_err(|err| PrintError::Job(reason(&err)))
}

/// Drawing functions may fail without saying why. Clearing the last error before them keeps the reason of an
/// earlier, unrelated call from being taken for theirs.
fn clear_last_error() {
    // SAFETY: only writes a number of this thread.
    unsafe { SetLastError(ERROR_SUCCESS) };
}

/// A failure without a reason carries the code of a success, whose text would mislead.
fn reason(err: &Error) -> String {
    if err.code().is_ok() {
        "Der Drucker hat den Auftrag nicht angenommen.".to_string()
    } else {
        err.message()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{SheetSize, Weight};

    #[test]
    fn lists_at_most_one_default_printer() {
        let printers = printers().unwrap().unwrap();
        assert!(printers.iter().filter(|printer| printer.default).count() <= 1);
    }

    #[test]
    fn a_failure_without_a_reason_is_not_called_a_success() {
        assert!(reason(&Error::empty()).contains("nicht angenommen"));
    }

    #[test]
    fn an_unknown_printer_is_an_error() {
        let result = print(
            &Sheet::new("Test", SheetSize::A6),
            "Turnier-TT: no such printer",
        );
        assert!(matches!(result, Err(PrintError::Job(message)) if !message.is_empty()));
    }

    #[test]
    #[ignore = "needs the printer Microsoft Print to PDF"]
    fn prints_without_a_dialog() {
        let mut sheet = Sheet::new("Test", SheetSize::A6);
        sheet.text("Müller Łukasz", 12.0, 5.0, 140.0, Weight::Bold);
        sheet.text("_____", 8.0, 38.0, 120.0, Weight::Normal);
        sheet.rect(5.0, 40.0, 85.0, 60.0);

        let path = std::env::temp_dir().join("turnier-tt-print-test.pdf");
        let _ = std::fs::remove_file(&path);
        let output = HSTRING::from(path.as_path());
        print_to(&sheet, "Microsoft Print to PDF", Some(&output)).unwrap();

        // The spooler writes the file after the job was handed over.
        let written = (0..100).any(|_| {
            std::thread::sleep(std::time::Duration::from_millis(100));
            std::fs::read(&path).is_ok_and(|bytes| bytes.starts_with(b"%PDF"))
        });
        assert!(written);
    }
}
