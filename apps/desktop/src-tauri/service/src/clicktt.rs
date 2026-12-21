//! Import of the participant file click-TT/nuLiga offers for a tournament (`Turnierteilnehmer.xml`):
//! the tournament, one Spielklasse per `competition`, and every registered single or pair.

use ::entity::{division, player, player_division, tournament};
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
    pub waiting_list: Vec<String>,
}

#[derive(Debug)]
pub struct ClickTtFile {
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
            waiting_list,
        });
    }
    Ok(ClickTtFile {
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
    };

    if let Some(current) = tournament::Entity::find().one(&txn).await?
        && current.name.trim().is_empty()
    {
        let mut active = current.into_active_model();
        active.name = Set(file.name.clone());
        if let Some(place) = &file.place {
            active.place = Set(place.clone());
        }
        if let Some(tables) = file.tables {
            active.table_number = Set(tables);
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
        let entered: Vec<(i32, Option<i32>)> = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(&txn)
            .await?
            .into_iter()
            .map(|e| (e.player_id, e.partner_id))
            .collect();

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
    }
    txn.commit().await?;
    Ok(summary)
}
