use crate::MatchDetails;
use domain::score;
use entity::player;
use printing::{Sheet, SheetSize, Weight, text_width};

const MARGIN: f32 = 5.0;
const TEXT: f32 = 9.0;
/// An empty sheet has room for the usual three winning sets.
const BLANK_WIN_SETS: u8 = 3;

const TABLE_TOP: f32 = 128.0;
const TABLE_BOTTOM: f32 = 24.0;
const LABEL_COLUMN: f32 = 13.0;
const NAME_ROW: f32 = 13.0;
const ROW: f32 = 9.5;

/// The sheet the umpire fills in at the table, the same for every size and system.
pub fn score_sheet(details: &MatchDetails, size: SheetSize) -> Sheet {
    let entries = Entries {
        division: details.division.as_ref().map_or("", |d| &d.name),
        stage: &stage_label(details),
        number: &details.r#match.id.to_string(),
        table: details.r#match.table_name.as_deref().unwrap_or_default(),
        names: [
            entrant_name(details.player1.as_ref(), details.partner1.as_ref()),
            entrant_name(details.player2.as_ref(), details.partner2.as_ref()),
        ],
        win_sets: score::win_sets(
            details.division.as_ref().and_then(|d| d.win_sets),
            details.r#match.match_type == "ko",
        ),
    };
    Form::new(size).fill(&entries)
}

pub fn blank_sheet(size: SheetSize) -> Sheet {
    Form::new(size).fill(&Entries {
        win_sets: BLANK_WIN_SETS,
        ..Default::default()
    })
}

/// A sheet with sample entries, for the preview and to check the printer with.
pub fn sample_sheet(size: SheetSize) -> Sheet {
    Form::new(size).fill(&Entries {
        division: "Testdruck",
        stage: "Gruppe A",
        number: "1",
        table: "1",
        names: ["Mustermann, Max".into(), "Musterfrau, Erika".into()],
        win_sets: BLANK_WIN_SETS,
    })
}

#[derive(Default)]
struct Entries<'a> {
    division: &'a str,
    stage: &'a str,
    number: &'a str,
    table: &'a str,
    names: [String; 2],
    win_sets: u8,
}

struct Form {
    sheet: Sheet,
    left: f32,
    right: f32,
    name_column: f32,
}

impl Form {
    fn new(size: SheetSize) -> Self {
        let sheet = Sheet::new("Schiedsrichterzettel", size);
        let (left, right) = (MARGIN, sheet.width - MARGIN);
        Self {
            sheet,
            left,
            right,
            name_column: (right - left - LABEL_COLUMN) / 2.0,
        }
    }

    fn fill(mut self, entries: &Entries) -> Sheet {
        let (left, right) = (self.left, self.right);
        let (wide_end, narrow_start) = (right - 26.0, right - 23.0);
        self.field("Klasse", entries.division, left, wide_end, 140.0);
        self.field("Spiel", entries.number, narrow_start, right, 140.0);
        self.field("Runde", entries.stage, left, wide_end, 133.0);
        self.field("Tisch", entries.table, narrow_start, right, 133.0);

        self.row(TABLE_TOP - NAME_ROW, NAME_ROW, "");
        for (column, name) in entries.names.iter().enumerate() {
            let center = left + LABEL_COLUMN + self.name_column * (column as f32 + 0.5);
            self.name_cell(name, center, TABLE_TOP - NAME_ROW / 2.0);
        }
        let rows = f32::from(entries.win_sets * 2);
        let height = ROW.min((TABLE_TOP - NAME_ROW - TABLE_BOTTOM) / rows);
        let labels = (1..entries.win_sets * 2)
            .map(|set| format!("{set}."))
            .chain(["Sätze".to_string()]);
        for (index, label) in labels.enumerate() {
            let bottom = TABLE_TOP - NAME_ROW - height * (index + 1) as f32;
            self.row(bottom, height, &label);
        }

        self.field("Sieger", "", left, right, 16.0);
        self.field("Unterschrift", "", left, right, 8.0);
        self.sheet
    }

    /// A label with its entry on a line that ends at `right`.
    fn field(&mut self, label: &str, entry: &str, left: f32, right: f32, y: f32) {
        let line = left + text_width(label, TEXT) + 1.5;
        let entry = shorten(entry, TEXT, right - line - 2.0);
        self.sheet.text(label, TEXT, left, y, Weight::Normal);
        self.sheet.text(entry, TEXT, line + 1.0, y, Weight::Normal);
        self.sheet.line(line, y - 1.0, right - line);
    }

    /// A table row with its label and an empty cell per side.
    fn row(&mut self, bottom: f32, height: f32, label: &str) {
        self.sheet.rect(self.left, bottom, LABEL_COLUMN, height);
        for column in 0..2 {
            let x = self.left + LABEL_COLUMN + self.name_column * column as f32;
            self.sheet.rect(x, bottom, self.name_column, height);
        }
        let center = self.left + LABEL_COLUMN / 2.0;
        self.centered(label, TEXT, center, bottom + height / 2.0);
    }

    /// The name on up to two lines, smaller if it does not fit otherwise.
    fn name_cell(&mut self, name: &str, center: f32, middle: f32) {
        const SIZES: [f32; 3] = [10.5, 9.0, 7.5];
        let width = self.name_column - 2.0;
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
            self.centered(line, size, center, first - spacing * index as f32);
        }
    }

    /// Bold text around a point. A capital letter is about a quarter millimetre high per point.
    fn centered(&mut self, text: &str, size: f32, center: f32, middle: f32) {
        let x = center - text_width(text, size) / 2.0;
        self.sheet
            .text(text, size, x, middle - size * 0.125, Weight::Bold);
    }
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
        return format!("Cup · Runde {round}");
    }
    match game.bracket.as_deref() {
        Some("losers") => return format!("Verliererrunde · Runde {round}"),
        Some("final") => return "Finale".to_string(),
        Some("rematch") => return "Finale, Rückspiel".to_string(),
        _ => {}
    }
    match game.place.unwrap_or(if game.third_place { 3 } else { 1 }) {
        1 => main_round_label(details, &round),
        place if game.parent_match_id.is_none() => format!("Spiel um Platz {place}"),
        place => format!("Platz {place}+ · Runde {round}"),
    }
}

/// `Viertelfinale`, or `KO · Runde 1` before the last sixteen.
fn main_round_label(details: &MatchDetails, round: &str) -> String {
    let double_ko = details
        .division
        .as_ref()
        .is_some_and(|d| d.system == "double_ko");
    let stage = if double_ko { "Hauptrunde" } else { "KO" };
    let to_go = details
        .ko_rounds
        .zip(details.r#match.round)
        .map(|(rounds, round)| rounds - round);
    let name = match to_go {
        Some(0) => "Finale",
        Some(1) => "Halbfinale",
        Some(2) => "Viertelfinale",
        Some(3) => "Achtelfinale",
        _ => return format!("{stage} · Runde {round}"),
    };
    if double_ko {
        format!("{stage} · {name}")
    } else {
        name.to_string()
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
    use printing::Element;
    use serde_json::{Value, json};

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
            let mut form = Form::new(SheetSize::A6);
            form.name_cell(name, 50.0, 100.0);
            let (sheet, width) = (form.sheet, form.name_column);
            assert_eq!(sheet.elements.len(), lines, "{name}");
            for element in &sheet.elements {
                let Element::Text { text, size, .. } = element else {
                    panic!("only text expected");
                };
                assert!(text_width(text, *size) <= width, "{text}");
            }
        }
    }

    fn details(fields: &Value) -> MatchDetails {
        let mut game = json!({
            "match_type": "ko", "round": 2, "done": false, "walkover": false,
            "third_place": false, "sheet_printed": false, "parent_match_id": 9,
        });
        for (key, value) in fields.as_object().unwrap() {
            game[key] = value.clone();
        }
        MatchDetails {
            r#match: serde_json::from_value(game).unwrap(),
            player1: None,
            player2: None,
            partner1: None,
            partner2: None,
            group: None,
            division: None,
            sets: Vec::new(),
            ko_rounds: None,
        }
    }

    fn group(name: &str) -> entity::group::Model {
        entity::group::Model {
            id: 1,
            name: name.to_string(),
            division_id: 1,
        }
    }

    /// From `["Timo", "Boll"]`.
    fn player(name: &Value) -> Option<player::Model> {
        let name = name.as_array()?;
        let player = json!({
            "first_name": name[0], "last_name": name[1],
            "birth_year": 1990, "ttr": 1500, "gender": "m",
        });
        Some(serde_json::from_value(player).unwrap())
    }

    /// The frontend words the same things for its other views and is tested with the same cases.
    #[test]
    fn words_rounds_and_names_like_the_frontend() {
        let wording: Value =
            serde_json::from_str(include_str!("../../../src/tests/sheetWording.json")).unwrap();
        for case in wording["stages"].as_array().unwrap() {
            let mut details = details(&case["match"]);
            details.group = case["group"].as_str().map(group);
            details.ko_rounds = case["ko_rounds"].as_i64().map(|rounds| rounds as i32);
            details.division = case["system"].as_str().map(|system| {
                serde_json::from_value(json!({ "name": "Herren", "system": system })).unwrap()
            });
            assert_eq!(stage_label(&details), case["label"].as_str().unwrap());
        }
        for case in wording["names"].as_array().unwrap() {
            let (player, partner) = (player(&case["player"]), player(&case["partner"]));
            assert_eq!(
                entrant_name(player.as_ref(), partner.as_ref()),
                case["label"].as_str().unwrap()
            );
        }
    }

    #[test]
    fn every_entry_is_in_its_place() {
        let mut details = details(&json!({ "table_name": "7" }));
        details.r#match.id = 142;
        details.group = Some(group("D"));
        details.player1 = player(&json!(["Felix", "Beck"]));
        details.player2 = player(&json!(["Philip", "Raderkopp"]));
        let sheet = score_sheet(&details, SheetSize::A6);
        let position = |wanted: &str| {
            sheet
                .elements
                .iter()
                .find_map(|element| match element {
                    Element::Text { text, x, y, .. } if text == wanted => Some((*x, *y)),
                    _ => None,
                })
                .unwrap_or_else(|| panic!("{wanted} is missing"))
        };
        for (label, entry) in [("Runde", "Gruppe D"), ("Spiel", "142"), ("Tisch", "7")] {
            assert_eq!(position(label).1, position(entry).1, "{entry}");
            assert!(position(label).0 < position(entry).0, "{entry}");
        }
        assert!(position("Beck, Felix").0 < position("Raderkopp, Philip").0);
    }

    #[test]
    fn has_a_row_for_every_set_a_match_can_last() {
        let set_rows = |win_sets: u8| {
            let sheet = Form::new(SheetSize::A5).fill(&Entries {
                win_sets,
                ..Default::default()
            });
            let labels: Vec<_> = sheet
                .elements
                .iter()
                .filter_map(|element| match element {
                    Element::Text { text, y, .. } => Some((text.as_str(), *y)),
                    _ => None,
                })
                .collect();
            let at = |wanted: &str| labels.iter().find(|(text, _)| *text == wanted).unwrap().1;
            assert!(at("Sätze") > TABLE_BOTTOM, "{win_sets}");
            labels
                .iter()
                .filter(|(text, _)| text.ends_with('.'))
                .count()
        };
        assert_eq!([2, 3, 4, 7].map(set_rows), [3, 5, 7, 13]);
    }

    #[test]
    fn shortens_only_what_is_too_long() {
        assert_eq!(shorten("Herren A", TEXT, 40.0), "Herren A");
        assert!(shorten("Vereinsmeisterschaft der Herren", TEXT, 20.0).ends_with('…'));
    }
}
