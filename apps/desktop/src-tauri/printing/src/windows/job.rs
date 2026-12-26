use super::clear_last_error;
use super::spooler::Settings;
use windows::Win32::Graphics::Gdi::{CreateDCW, DeleteDC, HDC};
use windows::Win32::Storage::Xps::{AbortDoc, DOCINFOW, EndDoc, EndPage, StartDocW, StartPage};
use windows::core::{Error, HSTRING, PCWSTR, Result};

/// A print job. Dropped before `finish`, it is cancelled and nothing prints.
pub struct Job {
    dc: DeviceContext,
    finished: bool,
}

struct DeviceContext(HDC);

impl Drop for DeviceContext {
    fn drop(&mut self) {
        // SAFETY: created in `Job::start` and deleted only here.
        let _ = unsafe { DeleteDC(self.0) };
    }
}

impl Job {
    pub fn start(printer: &HSTRING, title: &HSTRING, output: Option<&HSTRING>) -> Result<Self> {
        let settings = Settings::of(printer)?;
        // SAFETY: every pointer lives through the call.
        let dc = unsafe { CreateDCW(PCWSTR::null(), printer, None, Some(settings.as_ptr())) };
        if dc.is_invalid() {
            return Err(Error::from_thread());
        }
        let dc = DeviceContext(dc);
        let info = DOCINFOW {
            cbSize: size_of::<DOCINFOW>() as i32,
            lpszDocName: PCWSTR(title.as_ptr()),
            lpszOutput: output.map_or(PCWSTR::null(), |path| PCWSTR(path.as_ptr())),
            ..Default::default()
        };
        clear_last_error();
        // SAFETY: the context is valid and the strings live through the call.
        check(unsafe { StartDocW(dc.0, &info) })?;
        Ok(Self {
            dc,
            finished: false,
        })
    }

    pub fn page(&self, draw: impl FnOnce(HDC) -> Result<()>) -> Result<()> {
        clear_last_error();
        // SAFETY: the context is valid as long as `self`.
        check(unsafe { StartPage(self.dc.0) })?;
        draw(self.dc.0)?;
        clear_last_error();
        check(unsafe { EndPage(self.dc.0) })
    }

    pub fn finish(mut self) -> Result<()> {
        clear_last_error();
        // SAFETY: the context is valid as long as `self`.
        check(unsafe { EndDoc(self.dc.0) })?;
        self.finished = true;
        Ok(())
    }
}

impl Drop for Job {
    fn drop(&mut self) {
        if !self.finished {
            // SAFETY: the context is deleted after this, when the field drops.
            unsafe { AbortDoc(self.dc.0) };
        }
    }
}

/// The document functions return a positive number when they worked.
fn check(result: i32) -> Result<()> {
    if result > 0 {
        Ok(())
    } else {
        Err(Error::from_thread())
    }
}
