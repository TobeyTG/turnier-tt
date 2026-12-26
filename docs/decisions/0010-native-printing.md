# 0010: Print through the Windows print system instead of SumatraPDF

Status: accepted, 2026-12-26.

## Context

Score sheets print without a dialog. On Windows the app carried SumatraPDF for that: 20 MB inside the installer,
unpacked into the temp folder on the first print and started once per sheet. An unsigned program that unpacks and
starts another one is what virus scanners look for, SumatraPDF is GPLv3 while Turnier-TT is MIT, and every update
of it was manual. The printer list started PowerShell. SumatraPDF also asks the driver for A6 paper when the page
is A6, although the sheet is meant for the paper the printer is set to.

The sheet itself is only text and outlines.

## Decision

A `printing` crate owns printing. `service` lays the score sheet out as a `Sheet` (text, boxes and lines
in millimetres) and knows no printer. The crate prints it:

- Windows: drawn with GDI straight into a print job, one portrait copy on one side, on the printer's own paper,
  unscaled from its top left corner. The printer list comes from the spooler.
- macOS and Linux: rendered to a PDF and handed to CUPS (`lp`), as before.

Rejected: rendering the PDF with `Windows.Data.Pdf` or printing through a hidden WebView2. Both print any PDF or
page, but as an image or through a second window, and the score sheet needs neither.

## Consequences

- No foreign program, no temp files and no PowerShell on Windows. The installer shrinks by SumatraPDF's size.
- `tauri-plugin-shell` is gone, and with it the permission for the web view to run `sh`.
- The sheet looks like the compact A6 sheet of the print view, but is laid out a second time, in
  `service/src/score_sheet.rs`. A change to one needs the same change in the other.
- The crate holds the app's `unsafe` code, all of it in `printing/src/windows`.
- A new kind of element (a logo, a barcode) needs drawing code in both `windows/page.rs` and `pdf.rs`.
- CI runs on Linux and checks the Windows half with `cargo clippy --target x86_64-pc-windows-msvc`. What comes out
  of a printer is checked on Windows with `cargo test -p printing -- --ignored`.
