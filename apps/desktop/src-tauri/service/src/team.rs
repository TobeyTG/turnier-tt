//! Team classes: a team is a `player` row with `team` set, entered in the class like a player, so
//! groups, KO, the hall and standings work as for singles. Its games live in `team_game`, and a
//! finished team match keeps one "set" per game (the sets each side won), so standings rank by
//! Spielpunkte, then Sätze.

use crate::ko_edit::is_being_set;
use crate::result::{ResultError, find_match, finish, win_sets_for};
use ::entity::{division, r#match, player, player_division, team_game, team_lineup, team_member};
use domain::score::{self, SetScore, Side};
use domain::team::{self, Slot, TeamScore};
pub use domain::team::{SYSTEMS, TeamSystem};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Serialize, specta::Type)]
pub struct Team {
    pub team: player::Model,
    pub members: Vec<player::Model>,
}

#[derive(Debug, Serialize, specta::Type)]
pub struct TeamSide {
    pub team: player::Model,
    pub members: Vec<player::Model>,
    /// Player ids at places 1, 2, …; empty until the lineup is given.
    pub singles: Vec<i32>,
    pub doubles: Vec<(i32, i32)>,
}

#[derive(Debug, Serialize, specta::Type)]
pub struct TeamGameView {
    pub number: i32,
    pub slot: Slot,
    pub home: Vec<player::Model>,
    pub away: Vec<player::Model>,
    pub sets: Option<String>,
    pub winner: Option<Side>,
    /// A side had no player for it once both lineups were given: the other side wins it kampflos.
    pub forfeit: bool,
}

#[derive(Debug, Serialize, specta::Type)]
pub struct TeamMatch {
    pub system: TeamSystem,
    pub play_all: bool,
    pub home: TeamSide,
    pub away: TeamSide,
    pub games: Vec<TeamGameView>,
    pub score: TeamScore,
    pub done: bool,
}

/// A player's games for their team in a class (the Bilanz).
#[derive(Debug, Default, Clone, Copy, Serialize, specta::Type)]
pub struct Balance {
    pub player_id: i32,
    pub singles_won: u32,
    pub singles_lost: u32,
    pub doubles_won: u32,
    pub doubles_lost: u32,
}

#[derive(Debug, Deserialize, specta::Type)]
pub struct Lineup {
    pub singles: Vec<i32>,
    pub doubles: Vec<(i32, i32)>,
}

fn invalid(message: impl Into<String>) -> DbErr {
    DbErr::Custom(message.into())
}

pub struct TeamService;

impl TeamService {
    pub async fn teams(db: &impl ConnectionTrait, division_id: i32) -> Result<Vec<Team>, DbErr> {
        let ids: Vec<i32> = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await?
            .into_iter()
            .map(|e| e.player_id)
            .collect();
        let teams = player::Entity::find()
            .filter(player::Column::Id.is_in(ids))
            .filter(player::Column::Team.eq(true))
            .order_by_asc(player::Column::LastName)
            .all(db)
            .await?;
        let mut result = Vec::new();
        for team in teams {
            let members = members(db, team.id).await?;
            result.push(Team { team, members });
        }
        Ok(result)
    }

    /// Creates (`id` None) or updates a team of the class: name, club and its players in lineup
    /// order. A player plays for one team per class. The team's TTR, for seeding, is the mean of
    /// its players'.
    pub async fn save(
        db: &DatabaseConnection,
        division_id: i32,
        id: Option<i32>,
        name: String,
        club: Option<String>,
        player_ids: Vec<i32>,
    ) -> Result<i32, DbErr> {
        let name = name.trim().to_owned();
        if name.is_empty() {
            return Err(invalid("Die Mannschaft braucht einen Namen"));
        }
        let txn = db.begin().await?;
        let others: Vec<i32> = Self::teams(&txn, division_id)
            .await?
            .into_iter()
            .filter(|t| Some(t.team.id) != id)
            .flat_map(|t| t.members.into_iter().map(|p| p.id))
            .collect();
        let players = player::Entity::find()
            .filter(player::Column::Id.is_in(player_ids.clone()))
            .filter(player::Column::Team.eq(false))
            .all(&txn)
            .await?;
        if players.len() != player_ids.len() {
            return Err(invalid(
                "Nur Spieler des Turniers können in einer Mannschaft spielen",
            ));
        }
        if let Some(taken) = players.iter().find(|p| others.contains(&p.id)) {
            return Err(invalid(format!(
                "{} {} spielt schon in einer anderen Mannschaft dieser Klasse",
                taken.first_name, taken.last_name
            )));
        }
        let ttr = if players.is_empty() {
            0
        } else {
            players.iter().map(|p| p.ttr).sum::<i32>() / players.len() as i32
        };
        let mut active = match id {
            Some(id) => player::Entity::find_by_id(id)
                .one(&txn)
                .await?
                .ok_or_else(|| DbErr::RecordNotFound(format!("No team found with id: {id}")))?
                .into_active_model(),
            None => player::ActiveModel {
                first_name: Set(String::new()),
                birth_year: Set(0),
                gender: Set("team".into()),
                team: Set(true),
                ..player::ActiveModel::new()
            },
        };
        active.last_name = Set(name);
        active.club = Set(club.filter(|c| !c.trim().is_empty()));
        active.ttr = Set(ttr);
        let team = active.save(&txn).await?.try_into_model()?;

        team_member::Entity::delete_many()
            .filter(team_member::Column::TeamId.eq(team.id))
            .exec(&txn)
            .await?;
        for (position, player_id) in player_ids.into_iter().enumerate() {
            team_member::ActiveModel {
                team_id: Set(team.id),
                player_id: Set(player_id),
                position: Set(position as i32 + 1),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
        if id.is_none() {
            player_division::ActiveModel {
                player_id: Set(team.id),
                division_id: Set(division_id),
                withdrawn: Set(false),
                direct_ko: Set(false),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
        txn.commit().await?;
        Ok(team.id)
    }

    pub async fn team_match(db: &impl ConnectionTrait, match_id: i32) -> Result<TeamMatch, DbErr> {
        let m = find_match(db, match_id).await?;
        let (system, play_all) = system_of(db, &m).await?;
        let (Some(home_id), Some(away_id)) = (m.player1, m.player2) else {
            return Err(invalid(
                "Der Mannschaftskampf hat noch keine zwei Mannschaften",
            ));
        };
        let home = side(db, &m, home_id, 1).await?;
        let away = side(db, &m, away_id, 2).await?;
        let results: HashMap<i32, team_game::Model> = team_game::Entity::find()
            .filter(team_game::Column::MatchId.eq(match_id))
            .all(db)
            .await?
            .into_iter()
            .map(|g| (g.number, g))
            .collect();
        let people: HashMap<i32, player::Model> = home
            .members
            .iter()
            .chain(&away.members)
            .map(|p| (p.id, p.clone()))
            .collect();
        let pick = |ids: Vec<i32>| {
            ids.iter()
                .filter_map(|id| people.get(id).cloned())
                .collect()
        };
        let lined_up = !home.singles.is_empty() && !away.singles.is_empty();
        let slots = team::slots(system.key, home.singles.len(), away.singles.len());
        let games: Vec<TeamGameView> = slots
            .iter()
            .zip(1..)
            .map(|(slot, number)| {
                let (h, a) = match *slot {
                    Slot::Single { home: h, away: a } => (
                        place(&home.singles, h).into_iter().collect(),
                        place(&away.singles, a).into_iter().collect(),
                    ),
                    Slot::Double { home: h, away: a } => {
                        (pair(&home.doubles, h), pair(&away.doubles, a))
                    }
                };
                let result = results.get(&number);
                let (home, away): (Vec<player::Model>, Vec<player::Model>) = (pick(h), pick(a));
                let forfeit = lined_up && (home.is_empty() || away.is_empty());
                let winner = match (forfeit, home.is_empty(), away.is_empty()) {
                    (true, true, false) => Some(Side::Player2),
                    (true, false, true) => Some(Side::Player1),
                    (true, _, _) => None,
                    _ => result.map(|g| side_of(g.winner)),
                };
                TeamGameView {
                    number,
                    slot: *slot,
                    home,
                    away,
                    sets: result.filter(|_| !forfeit).map(|g| g.sets.clone()),
                    winner,
                    forfeit,
                }
            })
            .collect();
        let void = games
            .iter()
            .filter(|g| g.forfeit && g.winner.is_none())
            .count();
        let score = team::score(
            &games.iter().map(|g| g.winner).collect::<Vec<_>>(),
            void,
            play_all,
        );
        Ok(TeamMatch {
            system,
            play_all,
            home,
            away,
            games,
            score,
            done: m.done,
        })
    }

    /// The lineup of one side (1 home, 2 away): players by place, then the doubles, checked against
    /// the system (WO E 4, E 5).
    pub async fn set_lineup(
        db: &DatabaseConnection,
        match_id: i32,
        side: i32,
        lineup: Lineup,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        let m = find_match(&txn, match_id).await?;
        if is_being_set(&txn, &m).await? {
            return Err(invalid("Der KO-Baum ist noch nicht fertig gesetzt"));
        }
        let (system, _) = system_of(&txn, &m).await?;
        let team_id = if side == 1 { m.player1 } else { m.player2 }
            .ok_or_else(|| invalid("Der Mannschaftskampf hat noch keine zwei Mannschaften"))?;
        let members = members(&txn, team_id).await?;
        let position = |id: i32| members.iter().position(|p| p.id == id).map(|i| i as u8 + 1);
        let everyone = lineup
            .singles
            .iter()
            .chain(lineup.doubles.iter().flat_map(|(a, b)| [a, b]));
        if everyone.clone().any(|id| position(*id).is_none()) {
            return Err(invalid("Aufgestellt werden nur Spieler der Mannschaft"));
        }
        let max = if system.key == "braunschweiger" {
            4
        } else {
            system.players
        } as usize;
        if lineup.singles.len() < system.min_players as usize || lineup.singles.len() > max {
            return Err(invalid(format!(
                "Für die Einzel braucht es {} bis {max} Spieler",
                system.min_players
            )));
        }
        let mut singles = lineup.singles.clone();
        singles.sort_unstable();
        singles.dedup();
        if singles.len() != lineup.singles.len() {
            return Err(invalid("Ein Spieler steht zweimal in den Einzeln"));
        }
        let needs_order = !matches!(system.key, "swaythling" | "corbillon");
        let places: Vec<u8> = lineup
            .singles
            .iter()
            .filter_map(|id| position(*id))
            .collect();
        if needs_order && places.windows(2).any(|w| w[0] > w[1]) {
            return Err(invalid(
                "Die Einzel stehen in der Reihenfolge der Mannschaftsmeldung (WO E 4.1)",
            ));
        }
        let doubles_needed = if system.key == "braunschweiger" && lineup.singles.len() < 4 {
            1
        } else {
            system.doubles as usize
        };
        if lineup.doubles.len() > doubles_needed {
            return Err(invalid(format!("Es gibt nur {doubles_needed} Doppel")));
        }
        let mut in_doubles: Vec<i32> = lineup.doubles.iter().flat_map(|(a, b)| [*a, *b]).collect();
        if lineup.doubles.iter().any(|(a, b)| a == b) {
            return Err(invalid("Ein Doppel braucht zwei verschiedene Spieler"));
        }
        in_doubles.sort_unstable();
        if in_doubles.windows(2).any(|w| w[0] == w[1]) {
            return Err(invalid(
                "Kein Spieler darf in zwei Doppeln stehen (WO E 5.5)",
            ));
        }
        if system.key == "paarkreuz" {
            let places: Vec<(u8, u8)> = lineup
                .doubles
                .iter()
                .filter_map(|(a, b)| Some((position(*a)?, position(*b)?)))
                .collect();
            if !team::paarkreuz_doubles_in_order(&places) {
                return Err(invalid(
                    "Doppel 2 muss die kleinere Platzziffer haben als Doppel 3 (WO E 5.2)",
                ));
            }
        }

        // Results belong to game numbers, and the lineup decides who played which number.
        let played = team_game::Entity::find()
            .filter(team_game::Column::MatchId.eq(match_id))
            .count(&txn)
            .await?;
        if played > 0 {
            return Err(invalid(
                "Es sind schon Ergebnisse eingetragen. Lösch sie zuerst, dann lässt sich die Aufstellung ändern",
            ));
        }
        team_lineup::Entity::delete_many()
            .filter(team_lineup::Column::MatchId.eq(match_id))
            .filter(team_lineup::Column::Side.eq(side))
            .exec(&txn)
            .await?;
        let rows = lineup
            .singles
            .iter()
            .zip(1..)
            .map(|(id, number)| ("single", number, *id, None))
            .chain(
                lineup
                    .doubles
                    .iter()
                    .zip(1..)
                    .map(|((a, b), number)| ("double", number, *a, Some(*b))),
            )
            .map(
                |(kind, number, player1, player2)| team_lineup::ActiveModel {
                    match_id: Set(match_id),
                    side: Set(side),
                    kind: Set(kind.into()),
                    number: Set(number),
                    player1: Set(player1),
                    player2: Set(player2),
                    ..Default::default()
                },
            )
            .collect::<Vec<_>>();
        if !rows.is_empty() {
            team_lineup::Entity::insert_many(rows).exec(&txn).await?;
        }
        txn.commit().await
    }

    /// Enters game `number` ("11:7 9:11 …" or the short form "7 -9 5"). Once a team has the win
    /// point (or every game is played) the team match is finished like any other match.
    pub async fn enter_game(
        db: &DatabaseConnection,
        match_id: i32,
        number: i32,
        input: &str,
    ) -> Result<(), ResultError> {
        let txn = db.begin().await?;
        let view = Self::team_match(&txn, match_id).await?;
        let game = view
            .games
            .iter()
            .find(|g| g.number == number)
            .ok_or_else(|| invalid("Dieses Spiel gibt es im System nicht"))?;
        if game.home.is_empty() || game.away.is_empty() {
            return Err(invalid("Erst die Aufstellung beider Mannschaften eintragen").into());
        }
        let m = find_match(&txn, match_id).await?;
        if is_being_set(&txn, &m).await? {
            return Err(ResultError::BracketNotSet);
        }
        let (sets, winner) = score::parse_result(input, win_sets_for(&txn, &m).await?)?;
        let text = sets
            .iter()
            .map(|s| format!("{}:{}", s.player1, s.player2))
            .collect::<Vec<_>>()
            .join(" ");
        team_game::Entity::delete_many()
            .filter(team_game::Column::MatchId.eq(match_id))
            .filter(team_game::Column::Number.eq(number))
            .exec(&txn)
            .await?;
        team_game::ActiveModel {
            match_id: Set(match_id),
            number: Set(number),
            sets: Set(text),
            winner: Set(if winner == Side::Player1 { 1 } else { 2 }),
            home: Set(names(&game.home)),
            away: Set(names(&game.away)),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
        settle(&txn, match_id).await?;
        txn.commit().await?;
        Ok(())
    }

    pub async fn balances(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<Balance>, DbErr> {
        let matches = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .filter(r#match::Column::Player1.is_not_null())
            .filter(r#match::Column::Player2.is_not_null())
            .all(db)
            .await?;
        let mut by_player: HashMap<i32, Balance> = HashMap::new();
        for m in matches {
            for game in Self::team_match(db, m.id).await?.games {
                let Some(winner) = game.winner.filter(|_| !game.forfeit) else {
                    continue;
                };
                let double = matches!(game.slot, Slot::Double { .. });
                for (players, side) in [(&game.home, Side::Player1), (&game.away, Side::Player2)] {
                    for player in players {
                        let b = by_player.entry(player.id).or_insert(Balance {
                            player_id: player.id,
                            ..Balance::default()
                        });
                        let won = winner == side;
                        match (double, won) {
                            (false, true) => b.singles_won += 1,
                            (false, false) => b.singles_lost += 1,
                            (true, true) => b.doubles_won += 1,
                            (true, false) => b.doubles_lost += 1,
                        }
                    }
                }
            }
        }
        Ok(by_player.into_values().collect())
    }

    /// Takes back a game result while the team match is still open.
    pub async fn clear_game(
        db: &DatabaseConnection,
        match_id: i32,
        number: i32,
    ) -> Result<(), DbErr> {
        if find_match(db, match_id).await?.done {
            return Err(invalid(
                "Der Mannschaftskampf ist entschieden; das Ergebnis lässt sich nur noch korrigieren",
            ));
        }
        team_game::Entity::delete_many()
            .filter(team_game::Column::MatchId.eq(match_id))
            .filter(team_game::Column::Number.eq(number))
            .exec(db)
            .await?;
        Ok(())
    }
}

/// Finishes the team match once it is decided; a correction afterwards updates it.
async fn settle(txn: &DatabaseTransaction, match_id: i32) -> Result<(), ResultError> {
    let view = TeamService::team_match(txn, match_id).await?;
    let m = find_match(txn, match_id).await?;
    if !view.score.done {
        if m.done {
            return Err(invalid(
                "Mit dieser Korrektur wäre der Mannschaftskampf nicht mehr entschieden",
            )
            .into());
        }
        return Ok(());
    }
    let win_sets = win_sets_for(txn, &m).await?;
    let sets: Vec<SetScore> = view
        .games
        .iter()
        .filter_map(|g| {
            if g.forfeit {
                return g.winner.map(|w| SetScore {
                    player1: if w == Side::Player1 {
                        i32::from(win_sets)
                    } else {
                        0
                    },
                    player2: if w == Side::Player2 {
                        i32::from(win_sets)
                    } else {
                        0
                    },
                });
            }
            let sets = g.sets.as_deref()?;
            let (home, away) = sets
                .split_whitespace()
                .filter_map(|s| s.split_once(':'))
                .filter_map(|(a, b)| Some((a.parse::<i32>().ok()?, b.parse::<i32>().ok()?)))
                .fold(
                    (0, 0),
                    |(h, w), (a, b)| if a > b { (h + 1, w) } else { (h, w + 1) },
                );
            Some(SetScore {
                player1: home,
                player2: away,
            })
        })
        .collect();
    let winner = view.score.winner.or_else(|| {
        // WO E 2.6: an even KO match goes to the better set difference, then chance.
        (m.match_type != "group").then(|| {
            let diff: i32 = sets.iter().map(|s| s.player1 - s.player2).sum();
            match diff {
                d if d > 0 => Side::Player1,
                d if d < 0 => Side::Player2,
                // A correction that keeps the tie keeps the lot already drawn.
                _ if m.done && m.winner.is_some() => {
                    if m.winner == m.player1 {
                        Side::Player1
                    } else {
                        Side::Player2
                    }
                }
                _ if rand::random::<bool>() => Side::Player1,
                _ => Side::Player2,
            }
        })
    });
    finish(txn, m, &sets, winner, false).await
}

async fn system_of(
    db: &impl ConnectionTrait,
    m: &r#match::Model,
) -> Result<(TeamSystem, bool), DbErr> {
    let division = match m.division_id {
        Some(id) => division::Entity::find_by_id(id).one(db).await?,
        None => None,
    };
    division
        .and_then(|d| Some((team::system(d.team_system.as_deref()?)?, d.play_all)))
        .ok_or_else(|| invalid("Das ist kein Mannschaftskampf"))
}

async fn members(db: &impl ConnectionTrait, team_id: i32) -> Result<Vec<player::Model>, DbErr> {
    let order: Vec<i32> = team_member::Entity::find()
        .filter(team_member::Column::TeamId.eq(team_id))
        .order_by_asc(team_member::Column::Position)
        .all(db)
        .await?
        .into_iter()
        .map(|m| m.player_id)
        .collect();
    let mut people: HashMap<i32, player::Model> = player::Entity::find()
        .filter(player::Column::Id.is_in(order.clone()))
        .all(db)
        .await?
        .into_iter()
        .map(|p| (p.id, p))
        .collect();
    Ok(order.iter().filter_map(|id| people.remove(id)).collect())
}

async fn side(
    db: &impl ConnectionTrait,
    m: &r#match::Model,
    team_id: i32,
    side: i32,
) -> Result<TeamSide, DbErr> {
    let team = player::Entity::find_by_id(team_id)
        .one(db)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound(format!("No team found with id: {team_id}")))?;
    let lineup = team_lineup::Entity::find()
        .filter(team_lineup::Column::MatchId.eq(m.id))
        .filter(team_lineup::Column::Side.eq(side))
        .order_by_asc(team_lineup::Column::Number)
        .all(db)
        .await?;
    Ok(TeamSide {
        members: members(db, team_id).await?,
        team,
        singles: lineup
            .iter()
            .filter(|l| l.kind == "single")
            .map(|l| l.player1)
            .collect(),
        doubles: lineup
            .iter()
            .filter(|l| l.kind == "double")
            .filter_map(|l| Some((l.player1, l.player2?)))
            .collect(),
    })
}

fn place(singles: &[i32], number: u8) -> Option<i32> {
    singles.get(usize::from(number).checked_sub(1)?).copied()
}

fn pair(doubles: &[(i32, i32)], number: u8) -> Vec<i32> {
    usize::from(number)
        .checked_sub(1)
        .and_then(|i| doubles.get(i))
        .map_or_else(Vec::new, |(a, b)| vec![*a, *b])
}

fn side_of(winner: i32) -> Side {
    if winner == 1 {
        Side::Player1
    } else {
        Side::Player2
    }
}

fn names(players: &[player::Model]) -> String {
    players
        .iter()
        .map(|p| format!("{} {}", p.first_name, p.last_name))
        .collect::<Vec<_>>()
        .join(" / ")
}
