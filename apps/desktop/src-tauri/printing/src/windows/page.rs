use super::clear_last_error;
use crate::{Element, Sheet, Weight};
use windows::Win32::Foundation::COLORREF;
use windows::Win32::Graphics::Gdi::{
    CLIP_DEFAULT_PRECIS, CreateFontW, CreatePen, DEFAULT_CHARSET, DEFAULT_QUALITY, DeleteObject,
    FW_BOLD, FW_NORMAL, GetDeviceCaps, GetStockObject, HDC, HGDIOBJ, LOGPIXELSX, LOGPIXELSY,
    LineTo, MoveToEx, NULL_BRUSH, OUT_TT_ONLY_PRECIS, PHYSICALOFFSETX, PHYSICALOFFSETY, PS_SOLID,
    Rectangle, SelectObject, SetBkMode, SetTextAlign, TA_BASELINE, TA_LEFT, TRANSPARENT, TextOutW,
};
use windows::core::{Error, Result, w};

const MM_PER_INCH: f32 = 25.4;
const POINTS_PER_INCH: f32 = 72.0;

/// Turns millimetres on the sheet into dots of the printer. The sheet's top left corner is the paper's.
#[derive(Debug, Clone, Copy)]
struct Scale {
    dpi_x: f32,
    dpi_y: f32,
    /// Where the printable area begins, which is where the printer counts from.
    margin_x: f32,
    margin_y: f32,
    sheet_height: f32,
}

impl Scale {
    fn of(dc: HDC, sheet: &Sheet) -> Self {
        // SAFETY: only reads numbers of a valid context.
        let caps = |index| unsafe { GetDeviceCaps(Some(dc), index) } as f32;
        Self {
            dpi_x: caps(LOGPIXELSX),
            dpi_y: caps(LOGPIXELSY),
            margin_x: caps(PHYSICALOFFSETX),
            margin_y: caps(PHYSICALOFFSETY),
            sheet_height: sheet.height,
        }
    }

    fn x(&self, mm: f32) -> i32 {
        (mm / MM_PER_INCH * self.dpi_x - self.margin_x).round() as i32
    }

    fn y(&self, mm: f32) -> i32 {
        ((self.sheet_height - mm) / MM_PER_INCH * self.dpi_y - self.margin_y).round() as i32
    }

    fn points(&self, points: f32) -> i32 {
        (points / POINTS_PER_INCH * self.dpi_y).round() as i32
    }
}

pub fn draw(dc: HDC, sheet: &Sheet) -> Result<()> {
    let scale = Scale::of(dc, sheet);
    // SAFETY: the context is valid for the whole page.
    unsafe {
        SetBkMode(dc, TRANSPARENT);
        SetTextAlign(dc, TA_LEFT | TA_BASELINE);
        SelectObject(dc, GetStockObject(NULL_BRUSH));
    }
    for element in &sheet.elements {
        clear_last_error();
        match element {
            Element::Text {
                text,
                size,
                x,
                y,
                weight,
            } => {
                let _font = Selected::new(dc, font(scale.points(*size), *weight))?;
                let text: Vec<u16> = text.encode_utf16().collect();
                // SAFETY: the context is valid and the text lives through the call.
                unsafe { TextOutW(dc, scale.x(*x), scale.y(*y), &text) }.ok()?;
            }
            Element::Rect {
                x,
                y,
                width,
                height,
                stroke,
            } => {
                let _pen = Selected::new(dc, pen(scale.points(*stroke)))?;
                let (left, right) = (scale.x(*x), scale.x(x + width));
                let (top, bottom) = (scale.y(y + height), scale.y(*y));
                // SAFETY: the context is valid.
                unsafe { Rectangle(dc, left, top, right, bottom) }.ok()?;
            }
            Element::Line {
                x,
                y,
                width,
                stroke,
            } => {
                let _pen = Selected::new(dc, pen(scale.points(*stroke)))?;
                let y = scale.y(*y);
                // SAFETY: the context is valid.
                unsafe {
                    MoveToEx(dc, scale.x(*x), y, None).ok()?;
                    LineTo(dc, scale.x(x + width), y).ok()?;
                }
            }
        }
    }
    Ok(())
}

/// The sheet is laid out with the widths of Arial, see `text_width`.
fn font(height: i32, weight: Weight) -> HGDIOBJ {
    let weight = match weight {
        Weight::Normal => FW_NORMAL,
        Weight::Bold => FW_BOLD,
    };
    // SAFETY: only takes numbers and a constant name. A negative height is the size of the letters.
    unsafe {
        CreateFontW(
            -height,
            0,
            0,
            0,
            weight.0 as i32,
            0,
            0,
            0,
            DEFAULT_CHARSET,
            OUT_TT_ONLY_PRECIS,
            CLIP_DEFAULT_PRECIS,
            DEFAULT_QUALITY,
            0,
            w!("Arial"),
        )
    }
    .into()
}

fn pen(width: i32) -> HGDIOBJ {
    // SAFETY: only takes numbers.
    unsafe { CreatePen(PS_SOLID, width, COLORREF(0)) }.into()
}

/// A font or pen in use. Dropping puts the previous one back and deletes it.
struct Selected {
    dc: HDC,
    object: HGDIOBJ,
    previous: HGDIOBJ,
}

impl Selected {
    fn new(dc: HDC, object: HGDIOBJ) -> Result<Self> {
        if object.is_invalid() {
            return Err(Error::from_thread());
        }
        // SAFETY: both are valid, and `object` belongs to this value from here on.
        let previous = unsafe { SelectObject(dc, object) };
        let selected = Self {
            dc,
            object,
            previous,
        };
        if previous.is_invalid() {
            return Err(Error::from_thread());
        }
        Ok(selected)
    }
}

impl Drop for Selected {
    fn drop(&mut self) {
        // SAFETY: the object is no longer selected when it is deleted.
        unsafe {
            SelectObject(self.dc, self.previous);
            let _ = DeleteObject(self.object);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_sheet_starts_at_the_corner_of_the_paper() {
        let scale = Scale {
            dpi_x: 254.0,
            dpi_y: 508.0,
            margin_x: 40.0,
            margin_y: 80.0,
            sheet_height: 148.0,
        };
        assert_eq!((scale.x(5.0), scale.y(148.0)), (10, -80));
        assert_eq!(scale.y(140.0), 80);
        assert_eq!(scale.points(72.0), 508);
    }
}
