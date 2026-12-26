use crate::PrinterInfo;
use windows::Win32::Foundation::ERROR_INSUFFICIENT_BUFFER;
use windows::Win32::Graphics::Gdi::{
    DEVMODEW, DM_COPIES, DM_DUPLEX, DM_IN_BUFFER, DM_ORIENTATION, DM_OUT_BUFFER, DM_SCALE,
    DMDUP_SIMPLEX, DMORIENT_PORTRAIT,
};
use windows::Win32::Graphics::Printing::{
    ClosePrinter, DocumentPropertiesW, EnumPrintersW, GetDefaultPrinterW, OpenPrinterW,
    PRINTER_ATTRIBUTE_WORK_OFFLINE, PRINTER_ENUM_CONNECTIONS, PRINTER_ENUM_LOCAL, PRINTER_HANDLE,
    PRINTER_INFO_2W,
};
use windows::core::{Error, HSTRING, PCWSTR, PWSTR, Result};

/// Windows fills buffers with structs that hold pointers, so the memory is aligned for those.
struct Buffer(Vec<u64>);

impl Buffer {
    fn new(bytes: usize) -> Self {
        Self(vec![0; bytes.div_ceil(size_of::<u64>())])
    }

    fn bytes(&mut self) -> &mut [u8] {
        let len = self.0.len() * size_of::<u64>();
        // SAFETY: the same memory, and every byte of a u64 is a valid u8.
        unsafe { std::slice::from_raw_parts_mut(self.0.as_mut_ptr().cast(), len) }
    }
}

pub fn printers() -> Result<Vec<PrinterInfo>> {
    let flags = PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS;
    let (mut needed, mut count) = (0, 0);
    let mut buffer = Buffer::new(0);
    // Asks for the size first, and again if a printer was added in the meantime.
    loop {
        // SAFETY: Windows writes at most as much as the buffer holds.
        let result = unsafe {
            EnumPrintersW(
                flags,
                PCWSTR::null(),
                2,
                Some(buffer.bytes()),
                &mut needed,
                &mut count,
            )
        };
        match result {
            Ok(()) => break,
            Err(err) if err.code() == ERROR_INSUFFICIENT_BUFFER.to_hresult() => {
                buffer = Buffer::new(needed as usize);
            }
            Err(err) => return Err(err),
        }
    }
    if count == 0 {
        return Ok(Vec::new());
    }
    // SAFETY: Windows wrote `count` entries to the start of the aligned buffer, which outlives them.
    let entries = unsafe {
        std::slice::from_raw_parts(
            buffer.bytes().as_ptr().cast::<PRINTER_INFO_2W>(),
            count as usize,
        )
    };
    let default = default_printer();
    Ok(entries
        .iter()
        .map(|entry| {
            // SAFETY: a null-terminated string inside the buffer.
            let name = String::from_utf16_lossy(unsafe { entry.pPrinterName.as_wide() });
            PrinterInfo {
                default: default.as_deref() == Some(&name),
                offline: entry.Attributes & PRINTER_ATTRIBUTE_WORK_OFFLINE != 0,
                name,
            }
        })
        .collect())
}

pub fn default_printer() -> Option<String> {
    let mut len = 0;
    // SAFETY: the first call only asks for the length, the second writes at most that many characters.
    unsafe {
        let _ = GetDefaultPrinterW(None, &mut len);
        let mut name = vec![0u16; len as usize];
        GetDefaultPrinterW(Some(PWSTR(name.as_mut_ptr())), &mut len)
            .as_bool()
            .then(|| {
                String::from_utf16_lossy(&name)
                    .trim_end_matches('\0')
                    .to_string()
            })
    }
}

/// The printer's own settings, changed to one unscaled portrait copy on one side. The paper stays as it is set.
pub struct Settings(Buffer);

impl Settings {
    pub fn of(printer: &HSTRING) -> Result<Self> {
        let handle = Handle::open(printer)?;
        let size = handle.document_properties(printer, None, None)?;
        let mut buffer = Buffer::new(size as usize);
        let settings = buffer.bytes().as_mut_ptr().cast::<DEVMODEW>();
        handle.document_properties(printer, Some(settings), None)?;
        // SAFETY: the driver filled the settings in; printers use this half of the union.
        unsafe {
            (*settings).dmFields |= DM_ORIENTATION | DM_COPIES | DM_DUPLEX | DM_SCALE;
            (*settings).Anonymous1.Anonymous1.dmOrientation = DMORIENT_PORTRAIT as i16;
            (*settings).Anonymous1.Anonymous1.dmCopies = 1;
            (*settings).Anonymous1.Anonymous1.dmScale = 100;
            (*settings).dmDuplex = DMDUP_SIMPLEX;
        }
        // The driver keeps a second, private copy of the settings and brings both in line here.
        handle.document_properties(printer, Some(settings), Some(settings))?;
        Ok(Self(buffer))
    }

    pub fn as_ptr(&self) -> *const DEVMODEW {
        self.0.0.as_ptr().cast()
    }
}

struct Handle(PRINTER_HANDLE);

impl Handle {
    fn open(printer: &HSTRING) -> Result<Self> {
        let mut handle = PRINTER_HANDLE::default();
        // SAFETY: both pointers live through the call.
        unsafe { OpenPrinterW(printer, &mut handle, None)? };
        Ok(Self(handle))
    }

    /// Without an output it returns the size of the settings.
    fn document_properties(
        &self,
        printer: &HSTRING,
        output: Option<*mut DEVMODEW>,
        input: Option<*mut DEVMODEW>,
    ) -> Result<i32> {
        let mut mode = 0;
        if output.is_some() {
            mode |= DM_OUT_BUFFER.0;
        }
        if input.is_some() {
            mode |= DM_IN_BUFFER.0;
        }
        // SAFETY: the pointers are null or point to settings of the size the driver asked for.
        let result = unsafe {
            DocumentPropertiesW(
                None,
                self.0,
                printer,
                output,
                input.map(|input| input.cast_const()),
                mode,
            )
        };
        if result < 0 {
            return Err(Error::from_thread());
        }
        Ok(result)
    }
}

impl Drop for Handle {
    fn drop(&mut self) {
        // SAFETY: opened in `open` and closed only here.
        let _ = unsafe { ClosePrinter(self.0) };
    }
}
