use crate::{Element, PrintError, Sheet, Weight};
use printpdf::*;

/// Liberation Sans has the widths of Arial. The fonts built into PDF lack letters such as Ł.
const REGULAR: &[u8] = include_bytes!("../fonts/LiberationSans-Regular.ttf");
const BOLD: &[u8] = include_bytes!("../fonts/LiberationSans-Bold.ttf");

struct Fonts {
    normal: FontId,
    bold: FontId,
}

impl Fonts {
    fn embed(document: &mut PdfDocument) -> Result<Self, PrintError> {
        let mut add = |bytes| {
            ParsedFont::from_bytes(bytes, 0, &mut Vec::new())
                .map(|font| document.add_font(&font))
                .ok_or_else(|| PrintError::Job("Die Schrift ist unlesbar.".into()))
        };
        Ok(Self {
            normal: add(REGULAR)?,
            bold: add(BOLD)?,
        })
    }

    fn of(&self, weight: Weight) -> PdfFontHandle {
        PdfFontHandle::External(match weight {
            Weight::Normal => self.normal.clone(),
            Weight::Bold => self.bold.clone(),
        })
    }
}

pub fn render(sheet: &Sheet) -> Result<Vec<u8>, PrintError> {
    let mut document = PdfDocument::new(&sheet.title);
    let fonts = Fonts::embed(&mut document)?;
    let ops = sheet
        .elements
        .iter()
        .flat_map(|element| ops(element, &fonts))
        .collect();
    Ok(document
        .with_pages(vec![PdfPage::new(Mm(sheet.width), Mm(sheet.height), ops)])
        .save(&PdfSaveOptions::default(), &mut Vec::new()))
}

fn ops(element: &Element, fonts: &Fonts) -> Vec<Op> {
    match element {
        Element::Text {
            text,
            size,
            x,
            y,
            weight,
        } => vec![
            Op::StartTextSection,
            Op::SetFont {
                font: fonts.of(*weight),
                size: Pt(*size),
            },
            Op::SetTextCursor {
                pos: Point::new(Mm(*x), Mm(*y)),
            },
            Op::ShowText {
                items: vec![TextItem::Text(text.clone())],
            },
            Op::EndTextSection,
        ],
        Element::Rect {
            x,
            y,
            width,
            height,
            stroke,
        } => {
            let mut rectangle = Rect::from_xywh(
                Mm(*x).into(),
                Mm(*y).into(),
                Mm(*width).into(),
                Mm(*height).into(),
            );
            rectangle.mode = Some(PaintMode::Stroke);
            vec![
                Op::SetOutlineThickness { pt: Pt(*stroke) },
                Op::DrawRectangle { rectangle },
            ]
        }
        Element::Line {
            x,
            y,
            width,
            stroke,
        } => vec![
            Op::SetOutlineThickness { pt: Pt(*stroke) },
            Op::DrawLine {
                line: Line {
                    points: [*x, x + width]
                        .map(|x| LinePoint {
                            p: Point::new(Mm(x), Mm(*y)),
                            bezier: false,
                        })
                        .to_vec(),
                    is_closed: false,
                },
            },
        ],
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::SheetSize;

    #[test]
    fn renders_a_pdf() {
        let mut sheet = Sheet::new("Test", SheetSize::A6);
        sheet.text("Łukasz Müller", 12.0, 5.0, 140.0, Weight::Bold);
        sheet.rect(5.0, 40.0, 85.0, 60.0);
        sheet.line(5.0, 20.0, 85.0);
        assert!(render(&sheet).unwrap().starts_with(b"%PDF"));
    }
}
