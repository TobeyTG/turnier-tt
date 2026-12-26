use crate::MatchDetails;
use entity::player;
use printing::{Sheet, Weight, text_width};

const LEFT: f32 = 5.0;
const RIGHT: f32 = 100.0;
const TEXT: f32 = 9.0;
const SETS: usize = 5;

const TABLE_TOP: f32 = 128.0;
const LABEL_COLUMN: f32 = 13.0;
const NAME_COLUMN: f32 = (RIGHT - LEFT - LABEL_COLUMN) / 2.0;
const NAME_ROW: f32 = 13.0;
const ROW: f32 = 9.5;

/// The A6 sheet the umpire fills in at the table. The print view shows the same one.
pub fn score_sheet(details: &MatchDetails) -> Sheet {
    form(&Entries {
        division: details.division.as_ref().map_or("", |d| &d.name),
        stage: &stage_label(details),
        number: &details.r#match.id.to_string(),
        table: details.r#match.table_name.as_deref().unwrap_or_default(),
        names: [
            entrant_name(details.player1.as_ref(), details.partner1.as_ref()),
            entrant_name(details.player2.as_ref(), details.partner2.as_ref()),
        ],
    })
}

pub fn blank_sheet() -> Sheet {
    form(&Entries::default())
}

/// A sheet with sample entries, for the preview and to check the printer with.
pub fn sample_sheet() -> Sheet {
    form(&Entries {
        division: "Testdruck",
        stage: "Gruppe A",
        number: "1",
        table: "1",
        names: ["Mustermann, Max".into(), "Musterfrau, Erika".into()],
    })
}

#[derive(Default)]
struct Entries<'a> {
    division: &'a str,
    stage: &'a str,
    number: &'a str,
    table: &'a str,
    names: [String; 2],
}

fn form(entries: &Entries) -> Sheet {
    let mut sheet = Sheet::a6("Schiedsrichterzettel");

    field(&mut sheet, "Klasse", entries.division, LEFT, 74.0, 140.0);
    field(&mut sheet, "Spiel", entries.number, 77.0, RIGHT, 140.0);
    field(&mut sheet, "Runde", entries.stage, LEFT, 74.0, 133.0);
    field(&mut sheet, "Tisch", entries.table, 77.0, RIGHT, 133.0);

    row(&mut sheet, TABLE_TOP - NAME_ROW, NAME_ROW, "");
    for (column, name) in entries.names.iter().enumerate() {
        let center = LEFT + LABEL_COLUMN + NAME_COLUMN * (column as f32 + 0.5);
        name_cell(&mut sheet, name, center, TABLE_TOP - NAME_ROW / 2.0);
    }
    let labels = (1..=SETS)
        .map(|set| format!("{set}."))
        .chain(["Sätze".to_string()]);
    for (index, label) in labels.enumerate() {
        let bottom = TABLE_TOP - NAME_ROW - ROW * (index + 1) as f32;
        row(&mut sheet, bottom, ROW, &label);
    }

    field(&mut sheet, "Sieger", "", LEFT, RIGHT, 16.0);
    field(&mut sheet, "Unterschrift", "", LEFT, RIGHT, 8.0);
    sheet
}

/// A label with its entry on a line that ends at `right`.
fn field(sheet: &mut Sheet, label: &str, entry: &str, left: f32, right: f32, y: f32) {
    let line = left + text_width(label, TEXT) + 1.5;
    let entry = shorten(entry, TEXT, right - line - 2.0);
    sheet.text(label, TEXT, left, y, Weight::Normal);
    sheet.text(entry, TEXT, line + 1.0, y, Weight::Normal);
    sheet.line(line, y - 1.0, right - line);
}

/// A table row with its label and an empty cell per side.
fn row(sheet: &mut Sheet, bottom: f32, height: f32, label: &str) {
    sheet.rect(LEFT, bottom, LABEL_COLUMN, height);
    for column in 0..2 {
        let x = LEFT + LABEL_COLUMN + NAME_COLUMN * column as f32;
        sheet.rect(x, bottom, NAME_COLUMN, height);
    }
    centered(
        sheet,
        label,
        TEXT,
        LEFT + LABEL_COLUMN / 2.0,
        bottom + height / 2.0,
    );
}

/// The name on up to two lines, smaller if it does not fit otherwise.
fn name_cell(sheet: &mut Sheet, name: &str, center: f32, middle: f32) {
    const SIZES: [f32; 3] = [10.5, 9.0, 7.5];
    let width = NAME_COLUMN - 2.0;
    let fits = |lines: &[String], size| {
        lines.len() <= 2 && lines.iter().all(|line| text_width(line, size) <= width)
    };
    let (size, lines) = SIZES
        .into_iter()
        .map(|size| (size, wrap(name, size, width)))
        .find(|(size, lines)| fits(lines, *size))
        .unwrap_or_else(|| {
            let size = SIZES[SIZES.len() - 1];
            let lines = wrap(name, size, width);
            let rest = lines[1..].join(" ");
            let lines = [lines[0].clone(), rest]
                .iter()
                .filter(|line| !line.is_empty())
                .map(|line| shorten(line, size, width))
                .collect();
            (size, lines)
        });
    let spacing = size * 0.42;
    let first = middle + spacing * (lines.len() as f32 - 1.0) / 2.0;
    for (index, line) in lines.iter().enumerate() {
        centered(sheet, line, size, center, first - spacing * index as f32);
    }
}

/// Bold text around a point. A capital letter is about a quarter millimetre high per point.
fn centered(sheet: &mut Sheet, text: &str, size: f32, center: f32, middle: f32) {
    let x = center - text_width(text, size) / 2.0;
    sheet.text(text, size, x, middle - size * 0.125, Weight::Bold);
}

fn wrap(text: &str, size: f32, width: f32) -> Vec<String> {
    let mut lines = vec![String::new()];
    for word in text.split_whitespace() {
        let last = lines.len() - 1;
        let longer = format!("{} {word}", lines[last]);
        if lines[last].is_empty() {
            lines[last] = word.to_string();
        } else if text_width(&longer, size) <= width {
            lines[last] = longer;
        } else {
            lines.push(word.to_string());
        }
    }
    lines
}

fn shorten(text: &str, size: f32, width: f32) -> String {
    if text_width(text, size) <= width {
        return text.to_string();
    }
    let mut short = text.to_string();
    while !short.is_empty() && text_width(&format!("{short}…"), size) > width {
        short.pop();
    }
    format!("{}…", short.trim_end())
}

/// The wording of `playerName` in the frontend.
fn entrant_name(player: Option<&player::Model>, partner: Option<&player::Model>) -> String {
    match (player, partner) {
        (None, _) => "offen".to_string(),
        (Some(player), Some(partner)) => format!("{} / {}", player.last_name, partner.last_name),
        (Some(player), None) if player.first_name.is_empty() => player.last_name.clone(),
        (Some(player), None) => format!("{}, {}", player.last_name, player.first_name),
    }
}

/// The wording of `stageLabel` in the frontend.
fn stage_label(details: &MatchDetails) -> String {
    let game = &details.r#match;
    if let Some(group) = &details.group {
        return group_label(&group.name);
    }
    let round = game
        .round
        .map_or("?".to_string(), |round| round.to_string());
    if game.match_type == "cup" {
        return format!("Cup · R{round}");
    }
    match game.bracket.as_deref() {
        Some("losers") => return format!("Verliererrunde · R{round}"),
        Some("final") => return "Finale".to_string(),
        Some("rematch") => return "Finale, Rückspiel".to_string(),
        _ => {}
    }
    match game.place.unwrap_or(if game.third_place { 3 } else { 1 }) {
        1 => format!("KO · R{round}"),
        place if game.parent_match_id.is_none() => format!("Spiel um Platz {place}"),
        place => format!("Platz {place}+ · R{round}"),
    }
}

/// "Group A", "Gruppe A" and "A" all mean group A.
fn group_label(name: &str) -> String {
    let letter = ["group", "gruppe"]
        .into_iter()
        .find_map(|prefix| {
            let head = name.get(..prefix.len())?;
            head.eq_ignore_ascii_case(prefix)
                .then(|| name[prefix.len()..].trim_start())
        })
        .unwrap_or(name);
    format!("Gruppe {letter}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn long_names_stay_in_their_cell() {
        for (name, lines) in [
            ("Beck, Felix", 1),
            ("Schulze-Hohenstein / Müller-Lüdenscheidt", 2),
            (
                "Leutheusser-Schnarrenberger-Hohenstein, Maximiliane Alexandra Friederike",
                2,
            ),
            ("Leutheusser-Schnarrenberger-Hohenstein", 1),
        ] {
            let mut sheet = Sheet::a6("");
            name_cell(&mut sheet, name, 50.0, 100.0);
            assert_eq!(sheet.elements.len(), lines, "{name}");
            for element in &sheet.elements {
                let printing::Element::Text { text, size, .. } = element else {
                    panic!("only text expected");
                };
                assert!(text_width(text, *size) <= NAME_COLUMN, "{text}");
            }
        }
    }

    #[test]
    fn names_the_round_like_the_print_view() {
        let label = |fields: serde_json::Value| {
            let mut game = serde_json::json!({
                "match_type": "ko", "round": 2, "done": false, "walkover": false,
                "third_place": false, "sheet_printed": false, "parent_match_id": 9,
            });
            for (key, value) in fields.as_object().unwrap() {
                game[key] = value.clone();
            }
            stage_label(&MatchDetails {
                r#match: serde_json::from_value(game).unwrap(),
                player1: None,
                player2: None,
                partner1: None,
                partner2: None,
                group: None,
                division: None,
                sets: Vec::new(),
            })
        };
        assert_eq!(label(serde_json::json!({})), "KO · R2");
        assert_eq!(
            label(serde_json::json!({ "match_type": "cup" })),
            "Cup · R2"
        );
        assert_eq!(
            label(serde_json::json!({ "bracket": "losers" })),
            "Verliererrunde · R2"
        );
        assert_eq!(label(serde_json::json!({ "bracket": "final" })), "Finale");
        assert_eq!(
            label(serde_json::json!({ "third_place": true, "parent_match_id": null })),
            "Spiel um Platz 3"
        );
        assert_eq!(label(serde_json::json!({ "place": 5 })), "Platz 5+ · R2");
    }

    #[test]
    fn names_a_group_once() {
        for name in ["A", "Gruppe A", "group A"] {
            assert_eq!(group_label(name), "Gruppe A");
        }
    }

    #[test]
    fn shortens_only_what_is_too_long() {
        assert_eq!(shorten("Herren A", TEXT, 40.0), "Herren A");
        assert!(shorten("Vereinsmeisterschaft der Herren", TEXT, 20.0).ends_with('…'));
    }
}
