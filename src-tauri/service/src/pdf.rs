use entity::division;
use entity::group;
use entity::player;
use entity::r#match;
use entity::set;
use printpdf::*;
use std::env;
use std::fs::File;
use std::io::BufWriter;

type MatchData = (
    r#match::Model,
    Option<player::Model>,
    Option<player::Model>,
    Option<group::Model>,
    Option<division::Model>,
    Vec<set::Model>,
);

pub fn generate_match_pdf(match_data: MatchData) -> Result<String, Box<dyn std::error::Error>> {
    let (r#match, player1, player2, group, division, _sets) = match_data;
    let (doc, page1, layer1) =
        PdfDocument::new("Tournament Score Sheet", Mm(105.0), Mm(148.0), "Layer 1");

    let current_layer = doc.get_page(page1).get_layer(layer1);
    let font = doc.add_builtin_font(BuiltinFont::HelveticaBold)?;
    let font_normal = doc.add_builtin_font(BuiltinFont::Helvetica)?;

    let draw_rectangle = |x: f64, y: f64, width: f64, height: f64| {
        let points = vec![
            (Point::new(Mm(x), Mm(y)), false),
            (Point::new(Mm(x + width), Mm(y)), false),
            (Point::new(Mm(x + width), Mm(y + height)), false),
            (Point::new(Mm(x), Mm(y + height)), false),
        ];
        let line = Line {
            points,
            is_closed: true,
            has_fill: false,
            has_stroke: true,
            is_clipping_path: false,
        };
        current_layer.add_shape(line);
    };

    current_layer.use_text("Ergebnisserfassung", 12.0, Mm(5.0), Mm(140.0), &font);

    let mut y_pos = 130.0;
    if let Some(group) = group {
        current_layer.use_text(
            format!("Gruppe: {}", group.name),
            8.0,
            Mm(5.0),
            Mm(y_pos),
            &font,
        );
    }
    if let Some(division) = division {
        current_layer.use_text(
            format!("Spielklasse: {}", division.name),
            8.0,
            Mm(55.0),
            Mm(y_pos),
            &font,
        );
    }
    y_pos -= 8.0;

    let player_info = |player: Option<&player::Model>, y: f64| {
        if let Some(player) = player {
            current_layer.use_text(
                format!("{} {}", player.first_name, player.last_name),
                8.0,
                Mm(5.0),
                Mm(y),
                &font,
            );
        } else {
            current_layer.use_text("___________________", 8.0, Mm(5.0), Mm(y), &font_normal);
        }
    };

    player_info(player1.as_ref(), y_pos);
    y_pos -= 8.0;
    player_info(player2.as_ref(), y_pos);
    current_layer.use_text(
        format!(
            "Tisch: {}",
            r#match.table_name.unwrap_or("Unknown Table".to_string())
        ),
        8.0,
        Mm(55.0),
        Mm(y_pos),
        &font,
    );
    y_pos -= 10.0;

    let table_width = 85.0;
    let table_height = 60.0;
    let cell_width = table_width / 3.0;
    draw_rectangle(5.0, y_pos - table_height, table_width, table_height);

    current_layer.use_text("Sätze", 8.0, Mm(8.0), Mm(y_pos - 6.0), &font);
    current_layer.use_text("Spieler 1", 8.0, Mm(38.0), Mm(y_pos - 6.0), &font);
    current_layer.use_text("Spieler 2", 8.0, Mm(68.0), Mm(y_pos - 6.0), &font);

    for i in 0..=2 {
        let x = 5.0 + (i as f64 * cell_width);
        draw_rectangle(x, y_pos - table_height, cell_width, table_height);
    }

    for set_num in 1..=5 {
        let y = y_pos - 16.0 - ((set_num - 1) as f64 * 9.0);
        current_layer.use_text(format!("{}", set_num), 8.0, Mm(8.0), Mm(y), &font);
        current_layer.use_text("_____", 8.0, Mm(38.0), Mm(y), &font_normal);
        current_layer.use_text("_____", 8.0, Mm(68.0), Mm(y), &font_normal);
    }

    let mut temp_file_path = env::temp_dir();
    temp_file_path.push("tournament-score-sheet.pdf");

    let mut output_file = BufWriter::new(File::create(&temp_file_path)?);
    doc.save(&mut output_file)?;

    Ok(temp_file_path.to_str().unwrap().to_string())
}

pub fn generate_test_pdf() -> Result<String, Box<dyn std::error::Error>> {
    let (doc, page1, layer1) = PdfDocument::new("Test PDF", Mm(105.0), Mm(148.0), "Layer 1");

    let current_layer = doc.get_page(page1).get_layer(layer1);
    let font = doc.add_builtin_font(BuiltinFont::HelveticaBold)?;

    current_layer.use_text("TESTDRUCK!", 12.0, Mm(5.0), Mm(140.0), &font);

    let mut temp_file_path = env::temp_dir();
    temp_file_path.push("test.pdf");

    let mut output_file = BufWriter::new(File::create(&temp_file_path)?);
    doc.save(&mut output_file)?;

    Ok(temp_file_path.to_str().unwrap().to_string())
}
