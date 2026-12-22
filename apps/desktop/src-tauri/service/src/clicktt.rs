//! Import of the participant file click-TT/nuLiga offers for a tournament (`Turnierteilnehmer.xml`):
//! the tournament, one Spielklasse per `competition`, and every registered single or pair.

use ::entity::{division, group, r#match, player, player_division, set, tournament};
use sea_orm::*;
use serde::Serialize;
use std::collections::HashMap;

#[derive(Debug, PartialEq)]
pub struct Person {
    pub first_name: String,
    pub last_name: String,
    pub birth_year: i32,
    pub gender: String,
    pub club: Option<String>,
    pub ttr: i32,
}

#[derive(Debug)]
pub struct Competition {
    pub name: String,
    pub division_type: String,
    pub gender: Option<String>,
    pub date: Option<String>,
    pub time: Option<String>,
    pub ttr_from: Option<i32>,
    pub ttr_until: Option<i32>,
    pub start_money: Option<i32>,
    /// One person for a single, two for a pair.
    pub entries: Vec<Vec<Person>>,
    /// click-TT's id of each entry, the one results refer to.
    pub entry_ids: Vec<String>,
    /// Where the results go when exporting: an existing `<matches>`, or just before `</competition>`.
    pub matches_at: std::ops::Range<usize>,
    pub waiting_list: Vec<String>,
}

#[derive(Debug)]
pub struct ClickTtFile {
    /// The file as text, kept to write the results back into it.
    pub text: String,
    pub name: String,
    pub place: Option<String>,
    pub tables: Option<i32>,
    pub win_sets: Option<i32>,
    pub competitions: Vec<Competition>,
}

#[derive(Serialize, specta::Type, Debug, PartialEq)]
pub struct ClickTtImport {
    pub divisions_created: u32,
    pub players_created: u32,
    pub entries: u32,
    /// "Name (Spielklasse)" of everyone on a waiting list; they are not entered.
    pub waiting_list: Vec<String>,
    /// Entries from an earlier import that are no longer in the file. Left in place: the desk
    /// decides.
    pub withdrawn: Vec<Withdrawal>,
}

#[derive(Serialize, specta::Type, Debug, PartialEq)]
pub struct Withdrawal {
    pub division_id: i32,
    pub division: String,
    pub player_id: i32,
    pub name: String,
    /// The class has matches already: taking the entry out means withdrawing, by walkover.
    pub drawn: bool,
}

/// click-TT writes ISO-8859-1; anything that is not valid UTF-8 is read as that.
fn decode(bytes: &[u8]) -> String {
    match std::str::from_utf8(bytes) {
        Ok(text) => text.to_string(),
        Err(_) => bytes.iter().map(|&b| b as char).collect(),
    }
}

fn number(value: Option<&str>) -> Option<i32> {
    value?.trim().parse::<f64>().ok().map(|n| n.round() as i32)
}

fn competition_name(
    node: roxmltree::Node,
    kind: &str,
    ttr_from: Option<i32>,
    ttr_until: Option<i32>,
) -> String {
    let mut name = format!("{} {kind}", node.attribute("age-group").unwrap_or("Offen"));
    if let Some(from) = ttr_from {
        name.push_str(&format!(" ab {from}"));
    }
    if let Some(until) = ttr_until {
        name.push_str(&format!(" bis {until}"));
    }
    name
}

pub fn parse(bytes: &[u8]) -> Result<ClickTtFile, String> {
    let text = decode(bytes);
    let options = roxmltree::ParsingOptions {
        allow_dtd: true,
        ..Default::default()
    };
    let document = roxmltree::Document::parse_with_options(&text, options)
        .map_err(|err| format!("Die Datei ist kein gültiges XML: {err}"))?;
    let root = document.root_element();
    if root.tag_name().name() != "tournament" {
        return Err("Das ist keine Teilnehmerdatei aus click-TT (kein <tournament>).".into());
    }
    let place = root
        .children()
        .find(|n| n.has_tag_name("tournament-location"))
        .and_then(|location| {
            [location.attribute("name"), location.attribute("city")]
                .into_iter()
                .flatten()
                .filter(|part| !part.trim().is_empty())
                .map(str::trim)
                .collect::<Vec<_>>()
                .join(", ")
                .into()
        })
        .filter(|place: &String| !place.is_empty());

    let mut names: HashMap<String, usize> = HashMap::new();
    let mut competitions = Vec::new();
    for node in root.children().filter(|n| n.has_tag_name("competition")) {
        let kind = node.attribute("type").unwrap_or("Einzel");
        let division_type = match kind.to_lowercase().as_str() {
            "doppel" => "double",
            "mixed" => "mixed",
            _ => "single",
        };
        let ttr_from = number(node.attribute("ttr-from")).filter(|&n| n > 0);
        let ttr_until = number(node.attribute("ttr-to")).filter(|&n| n < 9999);
        let mut name = competition_name(node, kind, ttr_from, ttr_until);
        let seen = names.entry(name.clone()).or_insert(0);
        *seen += 1;
        if *seen > 1 {
            name = format!(
                "{name} ({})",
                node.attribute("competition-id").unwrap_or("2")
            );
        }
        let (date, time) = match node.attribute("start-date").map(str::trim) {
            Some(start) => match start.split_once(' ') {
                Some((date, time)) => (Some(date.to_string()), Some(time.to_string())),
                None => (Some(start.to_string()), None),
            },
            None => (None, None),
        };
        let gender = match node.attribute("sex") {
            Some("female") => Some("woman".to_string()),
            Some("male") => Some("men".to_string()),
            _ => None,
        };

        let mut entries = Vec::new();
        let mut entry_ids = Vec::new();
        let mut waiting_list = Vec::new();
        for entry in node.descendants().filter(|n| n.has_tag_name("player")) {
            let persons: Vec<Person> = entry
                .children()
                .filter(|n| n.has_tag_name("person"))
                .map(person)
                .collect::<Result<_, _>>()?;
            if persons.is_empty() {
                continue;
            }
            if entry.attribute("waiting-list-player") == Some("true") {
                let who = persons
                    .iter()
                    .map(|p| format!("{} {}", p.first_name, p.last_name))
                    .collect::<Vec<_>>()
                    .join(" / ");
                waiting_list.push(format!("{who} ({name})"));
            } else {
                entries.push(persons);
                entry_ids.push(entry.attribute("id").unwrap_or_default().to_string());
            }
        }
        competitions.push(Competition {
            name,
            division_type: division_type.into(),
            gender,
            date,
            time,
            ttr_from,
            ttr_until,
            start_money: number(node.attribute("entry-fee")),
            entries,
            entry_ids,
            waiting_list,
            matches_at: match node.children().find(|n| n.has_tag_name("matches")) {
                Some(matches) => matches.range(),
                None => {
                    let end = node.range().end - "</competition>".len();
                    end..end
                }
            },
        });
    }
    Ok(ClickTtFile {
        text: text.clone(),
        name: root
            .attribute("name")
            .unwrap_or_default()
            .trim()
            .to_string(),
        place,
        tables: number(root.attribute("table-count")).filter(|&n| n > 0),
        win_sets: number(root.attribute("winning-sets")),
        competitions,
    })
}

fn person(node: roxmltree::Node) -> Result<Person, String> {
    let attr = |name| node.attribute(name).unwrap_or_default().trim().to_string();
    let (first_name, last_name) = (attr("firstname"), attr("lastname"));
    if first_name.is_empty() && last_name.is_empty() {
        return Err("Ein Teilnehmer hat keinen Namen.".into());
    }
    let club = attr("club-name");
    Ok(Person {
        birth_year: number(node.attribute("birthyear")).unwrap_or(0),
        gender: if attr("sex") == "2" { "woman" } else { "men" }.into(),
        club: (!club.is_empty()).then_some(club),
        ttr: number(node.attribute("ttr")).unwrap_or(0),
        first_name,
        last_name,
    })
}

/// Takes the file over: missing Spielklassen and players are created, everyone registered is
/// entered. A player known by name and birth year gets the TTR and club from the file. Importing
/// the same file again adds only what is new. Limits are not checked: click-TT already did.
pub async fn import(db: &DatabaseConnection, file: ClickTtFile) -> Result<ClickTtImport, DbErr> {
    let txn = db.begin().await?;
    let mut summary = ClickTtImport {
        divisions_created: 0,
        players_created: 0,
        entries: 0,
        waiting_list: Vec::new(),
        withdrawn: Vec::new(),
    };

    if let Some(current) = tournament::Entity::find().one(&txn).await? {
        let fill = current.name.trim().is_empty();
        let mut active = current.into_active_model();
        active.clicktt_file = Set(Some(file.text.clone()));
        if fill {
            active.name = Set(file.name.clone());
            if let Some(place) = &file.place {
                active.place = Set(place.clone());
            }
            if let Some(tables) = file.tables {
                active.table_number = Set(tables);
            }
        }
        active.update(&txn).await?;
    }

    let mut divisions: HashMap<String, i32> = division::Entity::find()
        .all(&txn)
        .await?
        .into_iter()
        .map(|d| (d.name, d.id))
        .collect();
    let mut players: HashMap<(String, String, i32), i32> = player::Entity::find()
        .all(&txn)
        .await?
        .into_iter()
        .map(|p| {
            (
                (
                    p.first_name.to_lowercase(),
                    p.last_name.to_lowercase(),
                    p.birth_year,
                ),
                p.id,
            )
        })
        .collect();

    for competition in file.competitions {
        let division_id = match divisions.get(&competition.name) {
            Some(&id) => id,
            None => {
                let created = division::ActiveModel {
                    name: Set(competition.name.clone()),
                    division_type: Set(Some(competition.division_type.clone())),
                    gender: Set(competition.gender.clone()),
                    date: Set(competition.date.clone()),
                    time: Set(competition.time.clone()),
                    ttr_from: Set(competition.ttr_from),
                    ttr_until: Set(competition.ttr_until),
                    win_sets: Set(file.win_sets),
                    start_money: Set(competition.start_money),
                    phase: Set(Some("group".into())),
                    ..Default::default()
                }
                .insert(&txn)
                .await?;
                summary.divisions_created += 1;
                divisions.insert(competition.name.clone(), created.id);
                created.id
            }
        };
        let entries = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(&txn)
            .await?;
        let entered: Vec<(i32, Option<i32>)> = entries
            .iter()
            .map(|e| (e.player_id, e.partner_id))
            .collect();
        let mut in_file = Vec::new();

        for persons in competition.entries {
            let mut ids = Vec::new();
            for person in persons {
                let key = (
                    person.first_name.to_lowercase(),
                    person.last_name.to_lowercase(),
                    person.birth_year,
                );
                let id = match players.get(&key) {
                    Some(&id) => {
                        player::ActiveModel {
                            id: Unchanged(id),
                            ttr: Set(person.ttr),
                            club: Set(person.club),
                            clicktt: Set(true),
                            ..Default::default()
                        }
                        .update(&txn)
                        .await?;
                        id
                    }
                    None => {
                        let created = player::ActiveModel {
                            first_name: Set(person.first_name),
                            last_name: Set(person.last_name),
                            birth_year: Set(person.birth_year),
                            gender: Set(person.gender),
                            club: Set(person.club),
                            ttr: Set(person.ttr),
                            clicktt: Set(true),
                            ..Default::default()
                        }
                        .insert(&txn)
                        .await?;
                        summary.players_created += 1;
                        players.insert(key, created.id);
                        created.id
                    }
                };
                ids.push(id);
            }
            in_file.extend(&ids);
            let (player_id, partner_id) = (ids[0], ids.get(1).copied());
            let already = entered.iter().any(|&(p, partner)| {
                [Some(p), partner].contains(&Some(player_id))
                    || partner_id.is_some_and(|id| [Some(p), partner].contains(&Some(id)))
            });
            if already {
                continue;
            }
            player_division::ActiveModel {
                player_id: Set(player_id),
                division_id: Set(division_id),
                partner_id: Set(partner_id),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
            summary.entries += 1;
        }
        summary.waiting_list.extend(competition.waiting_list);

        let gone: Vec<_> = entries
            .into_iter()
            .filter(|e| !e.withdrawn && !in_file.contains(&e.player_id))
            .collect();
        if gone.is_empty() {
            continue;
        }
        let drawn = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .one(&txn)
            .await?
            .is_some();
        for entry in gone {
            let ids: Vec<i32> = [Some(entry.player_id), entry.partner_id]
                .into_iter()
                .flatten()
                .collect();
            let people = player::Entity::find()
                .filter(player::Column::Id.is_in(ids.clone()))
                .all(&txn)
                .await?;
            if !people.iter().any(|p| p.clicktt) {
                continue;
            }
            let name = ids
                .iter()
                .filter_map(|id| people.iter().find(|p| p.id == *id))
                .map(|p| format!("{} {}", p.first_name, p.last_name))
                .collect::<Vec<_>>()
                .join(" / ");
            summary.withdrawn.push(Withdrawal {
                division_id,
                division: competition.name.clone(),
                player_id: entry.player_id,
                name,
                drawn,
            });
        }
    }
    txn.commit().await?;
    Ok(summary)
}

#[derive(Serialize, specta::Type, Debug)]
pub struct ClickTtExport {
    /// The participant file with every finished match, ready for click-TT's result import.
    pub xml: String,
    pub matches: u32,
    /// Finished matches click-TT would not know, e.g. with a player added at the desk.
    pub skipped: u32,
}

fn escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('"', "&quot;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

/// What click-TT calls the round: the group, or the KO round.
fn round_name(m: &r#match::Model, groups: &HashMap<i32, String>) -> String {
    if let Some(group) = m.group_id.and_then(|id| groups.get(&id)) {
        return format!("Gruppe {group}");
    }
    let round = m.round.unwrap_or(0);
    match m.bracket.as_deref() {
        Some("losers") => format!("Verliererrunde {round}"),
        Some("final" | "rematch") => "Finale".into(),
        _ if m.match_type == "cup" => format!("Cup Runde {round}"),
        _ => format!("KO Runde {round}"),
    }
}

/// One `<match>` in the format of click-TT's TournamentPortal.dtd; a is player1.
fn match_element(nr: usize, group: &str, a: &str, b: &str, sets: &[(i32, i32)]) -> String {
    let won_a = sets.iter().filter(|(x, y)| x > y).count();
    let won_b = sets.len() - won_a;
    let mut attributes = format!(
        r#"nr="{nr}" group="{}" player-a="{}" player-b="{}""#,
        escape(group),
        escape(a),
        escape(b)
    );
    for (side, pick) in [("a", 0), ("b", 1)] {
        for index in 0..7 {
            let points = sets
                .get(index)
                .map_or(0, |&(x, y)| if pick == 0 { x } else { y });
            attributes.push_str(&format!(r#" set-{side}-{}="{points}""#, index + 1));
        }
        let (won, lost) = if pick == 0 {
            (won_a, won_b)
        } else {
            (won_b, won_a)
        };
        let games: i32 = sets
            .iter()
            .map(|&(x, y)| if pick == 0 { x } else { y })
            .sum();
        attributes.push_str(&format!(
            r#" sets-{side}="{won}" matches-{side}="{}" games-{side}="{games}""#,
            u8::from(won > lost)
        ));
    }
    format!("\n      <match {attributes}/>")
}

/// Writes every finished match back into the imported click-TT file, for click-TT's result
/// import. Walkovers are left out: they were not played and do not count for the TTR.
/// `only_singles` leaves the doubles and mixed competitions as they are in the file, like MKTT.
pub async fn export(
    db: &DatabaseConnection,
    only_singles: bool,
) -> Result<Option<ClickTtExport>, DbErr> {
    let Some(text) = tournament::Entity::find()
        .one(db)
        .await?
        .and_then(|t| t.clicktt_file)
    else {
        return Ok(None);
    };
    let file = parse(text.as_bytes()).map_err(DbErr::Custom)?;
    let all_divisions = division::Entity::find().all(db).await?;
    let divisions: HashMap<&str, i32> = all_divisions
        .iter()
        .map(|d| (d.name.as_str(), d.id))
        .collect();
    let players: HashMap<(String, String, i32), i32> = player::Entity::find()
        .all(db)
        .await?
        .into_iter()
        .map(|p| {
            let key = (
                p.first_name.to_lowercase(),
                p.last_name.to_lowercase(),
                p.birth_year,
            );
            (key, p.id)
        })
        .collect();
    let groups: HashMap<i32, String> = group::Entity::find()
        .all(db)
        .await?
        .into_iter()
        .map(|g| (g.id, g.name))
        .collect();

    let mut summary = ClickTtExport {
        xml: String::new(),
        matches: 0,
        skipped: 0,
    };
    let mut inserts = Vec::new();
    for competition in &file.competitions {
        let Some(&division_id) = divisions.get(competition.name.as_str()) else {
            continue;
        };
        if only_singles
            && all_divisions.iter().any(|d| {
                d.id == division_id
                    && matches!(d.division_type.as_deref(), Some("double" | "mixed"))
            })
        {
            continue;
        }
        // The Endrunde and Trostrunde play on in classes of their own; click-TT knows one.
        let mut stages = HashMap::from([(division_id, String::new())]);
        while let Some(d) = all_divisions.iter().find(|d| {
            !stages.contains_key(&d.id)
                && d.carry_over_from.is_some_and(|f| stages.contains_key(&f))
        }) {
            let stage = d.name.rsplit_once(" – ").map_or("Endrunde", |(_, s)| s);
            stages.insert(d.id, format!("{stage} "));
        }
        let ids: HashMap<i32, &str> = competition
            .entries
            .iter()
            .zip(&competition.entry_ids)
            .filter_map(|(persons, id)| {
                let p = &persons[0];
                let key = (
                    p.first_name.to_lowercase(),
                    p.last_name.to_lowercase(),
                    p.birth_year,
                );
                players.get(&key).map(|&player| (player, id.as_str()))
            })
            .collect();
        let matches = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.is_in(stages.keys().copied()))
            .filter(r#match::Column::Done.eq(true))
            .filter(r#match::Column::Walkover.eq(false))
            .filter(r#match::Column::CarriedFrom.is_null())
            .order_by_asc(r#match::Column::Id)
            .all(db)
            .await?;
        let mut elements = String::new();
        for m in matches {
            let (Some(a), Some(b)) = (m.player1, m.player2) else {
                continue;
            };
            let (Some(a), Some(b)) = (ids.get(&a), ids.get(&b)) else {
                summary.skipped += 1;
                continue;
            };
            let sets: Vec<(i32, i32)> = set::Entity::find()
                .filter(set::Column::MatchId.eq(m.id))
                .order_by_asc(set::Column::SetNumber)
                .all(db)
                .await?
                .into_iter()
                .map(|s| (s.player1_score, s.player2_score))
                .collect();
            summary.matches += 1;
            elements.push_str(&match_element(
                summary.matches as usize,
                &format!(
                    "{}{}",
                    m.division_id.map_or("", |d| stages[&d].as_str()),
                    round_name(&m, &groups)
                ),
                a,
                b,
                &sets,
            ));
        }
        inserts.push((
            competition.matches_at.clone(),
            format!("<matches>{elements}\n    </matches>\n  "),
        ));
    }

    let mut xml = file.text;
    inserts.sort_by_key(|(range, _)| std::cmp::Reverse(range.start));
    for (range, matches) in inserts {
        xml.replace_range(range, &matches);
    }
    // The text was decoded already, whatever click-TT wrote; it is saved as UTF-8.
    if xml.starts_with("<?xml")
        && let Some(end) = xml.find("?>")
    {
        xml.replace_range(..end + 2, r#"<?xml version="1.0" encoding="UTF-8"?>"#);
    }
    summary.xml = xml;
    Ok(Some(summary))
}
