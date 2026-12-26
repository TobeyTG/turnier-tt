use crate::sheet::{BORDER_POINTS, LINE_POINTS};
use crate::{Element, Sheet, Weight};
use printpdf::*;

pub fn render(sheet: &Sheet) -> Vec<u8> {
    let ops = sheet.elements.iter().flat_map(ops).collect();
    PdfDocument::new(&sheet.title)
        .with_pages(vec![PdfPage::new(Mm(sheet.width), Mm(sheet.height), ops)])
        .save(&PdfSaveOptions::default(), &mut Vec::new())
}

fn ops(element: &Element) -> Vec<Op> {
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
                font: PdfFontHandle::Builtin(match weight {
                    Weight::Normal => BuiltinFont::Helvetica,
                    Weight::Bold => BuiltinFont::HelveticaBold,
                }),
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
        } => {
            let mut rectangle = Rect::from_xywh(
                Mm(*x).into(),
                Mm(*y).into(),
                Mm(*width).into(),
                Mm(*height).into(),
            );
            rectangle.mode = Some(PaintMode::Stroke);
            vec![
                Op::SetOutlineThickness {
                    pt: Pt(BORDER_POINTS),
                },
                Op::DrawRectangle { rectangle },
            ]
        }
        Element::Line { x, y, width } => vec![
            Op::SetOutlineThickness {
                pt: Pt(LINE_POINTS),
            },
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

    #[test]
    fn renders_a_pdf() {
        let mut sheet = Sheet::a6("Test");
        sheet.text("Müller", 12.0, 5.0, 140.0, Weight::Bold);
        sheet.rect(5.0, 40.0, 85.0, 60.0);
        sheet.line(5.0, 20.0, 85.0);
        assert!(render(&sheet).starts_with(b"%PDF"));
    }
}
