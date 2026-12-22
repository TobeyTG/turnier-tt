use crate::MatchDetails;
use printpdf::*;
use std::env;

struct Sheet {
    ops: Vec<Op>,
}

impl Sheet {
    fn new() -> Self {
        Self { ops: Vec::new() }
    }

    fn text(&mut self, text: impl Into<String>, size: f32, x: f32, y: f32, font: BuiltinFont) {
        self.ops.extend([
            Op::StartTextSection,
            Op::SetFont {
                font: PdfFontHandle::Builtin(font),
                size: Pt(size),
            },
            Op::SetTextCursor {
                pos: Point::new(Mm(x), Mm(y)),
            },
            Op::ShowText {
                items: vec![TextItem::Text(text.into())],
            },
            Op::EndTextSection,
        ]);
    }

    fn rect(&mut self, x: f32, y: f32, width: f32, height: f32) {
        let mut rectangle = Rect::from_xywh(
            Mm(x).into(),
            Mm(y).into(),
            Mm(width).into(),
            Mm(height).into(),
        );
        rectangle.mode = Some(PaintMode::Stroke);
        self.ops.push(Op::DrawRectangle { rectangle });
    }

    fn save(self, title: &str, file_name: &str) -> Result<String, Box<dyn std::error::Error>> {
        let bytes = PdfDocument::new(title)
            .with_pages(vec![PdfPage::new(Mm(105.0), Mm(148.0), self.ops)])
            .save(&PdfSaveOptions::default(), &mut Vec::new());
        let path = env::temp_dir().join(file_name);
        std::fs::write(&path, bytes)?;
        Ok(path.to_string_lossy().into_owned())
    }
}

pub fn generate_match_pdf(details: MatchDetails) -> Result<String, Box<dyn std::error::Error>> {
    let MatchDetails {
        r#match,
        player1,
        player2,
        partner1,
        partner2,
        group,
        division,
        ..
    } = details;
    let bold = BuiltinFont::HelveticaBold;
    let normal = BuiltinFont::Helvetica;
    let mut sheet = Sheet::new();

    sheet.text("Ergebnisserfassung", 12.0, 5.0, 140.0, bold);

    let mut y_pos = 130.0;
    if let Some(group) = group {
        sheet.text(format!("Gruppe: {}", group.name), 8.0, 5.0, y_pos, bold);
    }
    if let Some(division) = division {
        sheet.text(
            format!("Spielklasse: {}", division.name),
            8.0,
            55.0,
            y_pos,
            bold,
        );
    }
    y_pos -= 8.0;

    for (player, partner) in [(player1.as_ref(), partner1), (player2.as_ref(), partner2)] {
        match player {
            Some(p) => sheet.text(
                match partner {
                    Some(q) => format!(
                        "{} {} / {} {}",
                        p.first_name, p.last_name, q.first_name, q.last_name
                    ),
                    None => format!("{} {}", p.first_name, p.last_name),
                },
                8.0,
                5.0,
                y_pos,
                bold,
            ),
            None => sheet.text("___________________", 8.0, 5.0, y_pos, normal),
        }
        y_pos -= 8.0;
    }
    y_pos += 8.0; // table label sits on the second player's line
    let table = r#match
        .table_name
        .unwrap_or_else(|| "Unknown Table".to_string());
    sheet.text(format!("Tisch: {}", table), 8.0, 55.0, y_pos, bold);
    y_pos -= 10.0;

    let table_width = 85.0;
    let table_height = 60.0;
    let cell_width = table_width / 3.0;
    sheet.rect(5.0, y_pos - table_height, table_width, table_height);

    sheet.text("Sätze", 8.0, 8.0, y_pos - 6.0, bold);
    sheet.text("Spieler 1", 8.0, 38.0, y_pos - 6.0, bold);
    sheet.text("Spieler 2", 8.0, 68.0, y_pos - 6.0, bold);

    for i in 0..=2 {
        sheet.rect(
            5.0 + i as f32 * cell_width,
            y_pos - table_height,
            cell_width,
            table_height,
        );
    }

    for set_num in 1..=5 {
        let y = y_pos - 16.0 - (set_num - 1) as f32 * 9.0;
        sheet.text(set_num.to_string(), 8.0, 8.0, y, bold);
        sheet.text("_____", 8.0, 38.0, y, normal);
        sheet.text("_____", 8.0, 68.0, y, normal);
    }

    // One file per print: sheets printed at the same moment must not overwrite each other.
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    sheet.save(
        "Tournament Score Sheet",
        &format!("schiedsrichterzettel-{}-{stamp}.pdf", r#match.id),
    )
}

pub fn generate_test_pdf() -> Result<String, Box<dyn std::error::Error>> {
    let mut sheet = Sheet::new();
    sheet.text("TESTDRUCK!", 12.0, 5.0, 140.0, BuiltinFont::HelveticaBold);
    sheet.save("Test PDF", "turnier-tt-testseite.pdf")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_pdf_is_written() {
        let path = generate_test_pdf().unwrap();
        let bytes = std::fs::read(path).unwrap();
        assert!(bytes.starts_with(b"%PDF"));
    }
}
