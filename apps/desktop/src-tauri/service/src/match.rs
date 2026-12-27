use crate::ko_edit::{awaits_players, is_being_set};
use ::entity::division;
use ::entity::group;
use ::entity::hall_table;
use ::entity::r#match;
use ::entity::plan_row;
use ::entity::player;
use ::entity::set;
use sea_orm::sea_query::{Expr, OnConflict};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};

/// A match put into (or, without time and table, taken out of) the Zeitplan.
#[derive(Clone, Debug, Deserialize, specta::Type)]
pub struct PlanSlot {
    pub match_id: i32,
    pub at: Option<String>,
    pub table: Option<i32>,
}

#[derive(Clone, Debug, Serialize, specta::Type)]
pub struct MatchDetails {
    #[serde(rename = "match")]
    pub r#match: r#match::Model,
    pub player1: Option<player::Model>,
    pub player2: Option<player::Model>,
    /// Doubles and mixed: the partners of player 1 and player 2.
    pub partner1: Option<player::Model>,
    pub partner2: Option<player::Model>,
    pub group: Option<group::Model>,
    pub division: Option<division::Model>,
    pub sets: Vec<set::Model>,
    /// How many rounds the KO bracket for the title has; only set for its matches.
    pub ko_rounds: Option<i32>,
}

/// Rows of the Zeitplan are times like `2026-12-21T10:00`.
fn is_row(at: &str) -> bool {
    at.len() == 16
        && at.char_indices().all(|(i, c)| match i {
            4 | 7 => c == '-',
            10 => c == 'T',
            13 => c == ':',
            _ => c.is_ascii_digit(),
        })
}

async fn keep_row(db: &impl ConnectionTrait, at: String) -> Result<(), DbErr> {
    plan_row::Entity::insert(plan_row::ActiveModel { at: Set(at) })
        .on_conflict(
            OnConflict::column(plan_row::Column::At)
                .do_nothing()
                .to_owned(),
        )
        .exec_without_returning(db)
        .await?;
    Ok(())
}

/// The matches that lead to the title: no placement matches, no losers bracket, no final of a
/// double KO.
fn in_main_bracket() -> Condition {
    Condition::all()
        .add(r#match::Column::MatchType.eq("ko"))
        .add(r#match::Column::Bracket.is_null())
        .add(r#match::Column::ThirdPlace.eq(false))
        .add(
            Condition::any()
                .add(r#match::Column::Place.is_null())
                .add(r#match::Column::Place.eq(1)),
        )
}

/// Drops the KO matches of classes whose bracket is still being set by hand: nobody can be
/// called, planned or given a sheet before the draw stands. `open` holds all open matches of a
/// class.
fn without_unset_brackets(mut open: Vec<MatchDetails>) -> Vec<MatchDetails> {
    let unset: HashSet<Option<i32>> = open
        .iter()
        .filter(|m| awaits_players(&m.r#match))
        .map(|m| m.r#match.division_id)
        .collect();
    open.retain(|m| m.r#match.match_type != "ko" || !unset.contains(&m.r#match.division_id));
    open
}

pub struct MatchService;

impl MatchService {
    async fn fetch_players(
        db: &DatabaseConnection,
        player_ids: Vec<i32>,
    ) -> Result<HashMap<i32, player::Model>, DbErr> {
        let players = player::Entity::find()
            .filter(player::Column::Id.is_in(player_ids))
            .all(db)
            .await?;

        Ok(players.into_iter().map(|p| (p.id, p)).collect())
    }

    async fn fetch_groups(
        db: &DatabaseConnection,
        group_ids: Vec<i32>,
    ) -> Result<HashMap<i32, group::Model>, DbErr> {
        let groups = group::Entity::find()
            .filter(group::Column::Id.is_in(group_ids))
            .all(db)
            .await?;

        Ok(groups.into_iter().map(|g| (g.id, g)).collect())
    }

    async fn fetch_divisions(
        db: &DatabaseConnection,
        division_ids: Vec<i32>,
    ) -> Result<HashMap<i32, division::Model>, DbErr> {
        let divisions = division::Entity::find()
            .filter(division::Column::Id.is_in(division_ids))
            .all(db)
            .await?;

        Ok(divisions.into_iter().map(|d| (d.id, d)).collect())
    }

    async fn fetch_sets(
        db: &DatabaseConnection,
        match_ids: Vec<i32>,
    ) -> Result<HashMap<i32, Vec<set::Model>>, DbErr> {
        let sets = set::Entity::find()
            .filter(set::Column::MatchId.is_in(match_ids))
            .all(db)
            .await?;

        let mut set_map: HashMap<i32, Vec<set::Model>> = HashMap::new();
        for set in sets {
            set_map.entry(set.match_id).or_default().push(set);
        }

        Ok(set_map)
    }

    /// The number of rounds of every division's main bracket.
    async fn fetch_ko_rounds(
        db: &DatabaseConnection,
        division_ids: Vec<i32>,
    ) -> Result<HashMap<i32, i32>, DbErr> {
        let rounds: Vec<(i32, Option<i32>)> = r#match::Entity::find()
            .select_only()
            .column(r#match::Column::DivisionId)
            .column_as(r#match::Column::Round.max(), "rounds")
            .filter(r#match::Column::DivisionId.is_in(division_ids))
            .filter(in_main_bracket())
            .group_by(r#match::Column::DivisionId)
            .into_tuple()
            .all(db)
            .await?;
        Ok(rounds
            .into_iter()
            .filter_map(|(division, rounds)| Some((division, rounds?)))
            .collect())
    }

    async fn get_match_data(
        db: &DatabaseConnection,
        match_filter: Option<Condition>,
    ) -> Result<Vec<MatchDetails>, DbErr> {
        let mut query = r#match::Entity::find();
        if let Some(filter) = match_filter {
            query = query.filter(filter);
        }
        let matches = query.all(db).await?;

        let player_ids: Vec<i32> = matches
            .iter()
            .flat_map(|m| vec![m.player1, m.player2].into_iter().flatten())
            .collect();
        let group_ids: Vec<i32> = matches.iter().filter_map(|m| m.group_id).collect();
        let division_ids: Vec<i32> = matches.iter().filter_map(|m| m.division_id).collect();
        let match_ids: Vec<i32> = matches.iter().map(|m| m.id).collect();

        let ko_rounds = Self::fetch_ko_rounds(db, division_ids.clone()).await?;
        let player_map = Self::fetch_players(db, player_ids).await?;
        let group_map = Self::fetch_groups(db, group_ids).await?;
        let division_map = Self::fetch_divisions(db, division_ids).await?;
        let set_map = Self::fetch_sets(db, match_ids).await?;
        let partner_map =
            crate::PlayerDivisionService::partners_in(db, division_map.keys().copied()).await?;

        let results = matches
            .into_iter()
            .map(|match_item| {
                let player1 = match_item
                    .player1
                    .and_then(|id| player_map.get(&id).cloned());
                let player2 = match_item
                    .player2
                    .and_then(|id| player_map.get(&id).cloned());
                let group = match_item
                    .group_id
                    .and_then(|id| group_map.get(&id).cloned());
                let division = match_item
                    .division_id
                    .and_then(|id| division_map.get(&id).cloned());
                let sets = set_map.get(&match_item.id).cloned().unwrap_or_default();
                let partner = |player: Option<i32>| {
                    partner_map
                        .get(&(match_item.division_id?, player?))
                        .cloned()
                };
                let main_bracket = match_item.match_type == "ko"
                    && match_item.bracket.is_none()
                    && !match_item.third_place
                    && match_item.place.unwrap_or(1) == 1;
                MatchDetails {
                    ko_rounds: match_item
                        .division_id
                        .filter(|_| main_bracket)
                        .and_then(|id| ko_rounds.get(&id).copied()),
                    partner1: partner(match_item.player1),
                    partner2: partner(match_item.player2),
                    r#match: match_item,
                    player1,
                    player2,
                    group,
                    division,
                    sets,
                }
            })
            .collect();

        Ok(results)
    }

    pub async fn get_all_matches_not_done(
        db: &DatabaseConnection,
    ) -> Result<Vec<MatchDetails>, DbErr> {
        let filter = Condition::all().add(r#match::Column::Done.eq(false));
        Ok(without_unset_brackets(
            Self::get_match_data(db, Some(filter)).await?,
        ))
    }

    pub async fn get_all_matches_done(db: &DatabaseConnection) -> Result<Vec<MatchDetails>, DbErr> {
        let filter = Condition::all().add(r#match::Column::Done.eq(true));
        Self::get_match_data(db, Some(filter)).await
    }

    pub async fn get_match_by_id(db: &DatabaseConnection, id: i32) -> Result<MatchDetails, DbErr> {
        let filter = Condition::all().add(r#match::Column::Id.eq(id));
        Self::get_match_data(db, Some(filter))
            .await?
            .into_iter()
            .next()
            .ok_or_else(|| DbErr::RecordNotFound(format!("No match found with id: {id}")))
    }

    /// In the order of `ids`.
    pub async fn get_matches_by_ids(
        db: &DatabaseConnection,
        ids: &[i32],
    ) -> Result<Vec<MatchDetails>, DbErr> {
        let filter = Condition::all().add(r#match::Column::Id.is_in(ids.iter().copied()));
        let matches = Self::get_match_data(db, Some(filter)).await?;
        let mut by_id: HashMap<i32, MatchDetails> =
            matches.into_iter().map(|m| (m.r#match.id, m)).collect();
        ids.iter()
            .map(|id| {
                by_id
                    .remove(id)
                    .ok_or_else(|| DbErr::RecordNotFound(format!("No match found with id: {id}")))
            })
            .collect()
    }

    pub async fn get_ko_matches_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<MatchDetails>, DbErr> {
        let filter = Condition::all()
            .add(r#match::Column::MatchType.eq("ko"))
            .add(r#match::Column::DivisionId.eq(division_id));

        Self::get_match_data(db, Some(filter)).await
    }

    pub async fn get_matches_by_division_id_not_done(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<MatchDetails>, DbErr> {
        let filter = Condition::all()
            .add(r#match::Column::DivisionId.eq(division_id))
            .add(r#match::Column::Done.eq(false));
        Ok(without_unset_brackets(
            Self::get_match_data(db, Some(filter)).await?,
        ))
    }

    pub async fn get_matches_by_division_id_done(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<MatchDetails>, DbErr> {
        let filter = Condition::all()
            .add(r#match::Column::DivisionId.eq(division_id))
            .add(r#match::Column::Done.eq(true));
        Self::get_match_data(db, Some(filter)).await
    }

    /// Puts matches into the Zeitplan in one go. A match placed into a taken cell takes it over;
    /// the one there before is no longer planned. The row a match leaves stays, even if empty.
    pub async fn plan(db: &DatabaseConnection, slots: Vec<PlanSlot>) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        for slot in slots {
            let fixed = Condition::any()
                .add(r#match::Column::Done.eq(true))
                .add(r#match::Column::TableName.is_not_null());
            let mut touched = Condition::any().add(r#match::Column::Id.eq(slot.match_id));
            if let (Some(at), Some(table)) = (&slot.at, slot.table) {
                touched = touched.add(
                    Condition::all()
                        .add(r#match::Column::PlannedAt.eq(at.as_str()))
                        .add(r#match::Column::PlannedTable.eq(table)),
                );
            }
            if r#match::Entity::find()
                .filter(fixed)
                .filter(touched)
                .count(&txn)
                .await?
                > 0
            {
                return Err(DbErr::Custom(
                    "Laufende und gespielte Spiele behalten ihren Platz im Zeitplan".into(),
                ));
            }
            let left = r#match::Entity::find_by_id(slot.match_id)
                .one(&txn)
                .await?
                .and_then(|m| m.planned_at);
            if let Some(at) = left {
                keep_row(&txn, at).await?;
            }
            let cell = match (slot.at, slot.table) {
                (Some(at), Some(table)) => {
                    if !is_row(&at) || table < 1 {
                        return Err(DbErr::Custom(format!(
                            "Ungültiger Platz im Zeitplan: {at}, Tisch {table}"
                        )));
                    }
                    r#match::Entity::update_many()
                        .col_expr(
                            r#match::Column::PlannedAt,
                            Expr::value(Option::<String>::None),
                        )
                        .col_expr(
                            r#match::Column::PlannedTable,
                            Expr::value(Option::<i32>::None),
                        )
                        .filter(r#match::Column::PlannedAt.eq(at.as_str()))
                        .filter(r#match::Column::PlannedTable.eq(table))
                        .filter(r#match::Column::Id.ne(slot.match_id))
                        .exec(&txn)
                        .await?;
                    (Some(at), Some(table))
                }
                _ => (None, None),
            };
            r#match::Entity::update_many()
                .col_expr(r#match::Column::PlannedAt, Expr::value(cell.0))
                .col_expr(r#match::Column::PlannedTable, Expr::value(cell.1))
                .filter(r#match::Column::Id.eq(slot.match_id))
                .exec(&txn)
                .await?;
        }
        txn.commit().await
    }

    /// The rows of the Zeitplan that stay without a match, in order.
    pub async fn plan_rows(db: &DatabaseConnection) -> Result<Vec<String>, DbErr> {
        Ok(plan_row::Entity::find()
            .order_by_asc(plan_row::Column::At)
            .all(db)
            .await?
            .into_iter()
            .map(|row| row.at)
            .collect())
    }

    pub async fn add_plan_row(db: &DatabaseConnection, at: String) -> Result<(), DbErr> {
        if !is_row(&at) {
            return Err(DbErr::Custom(format!("Ungültige Uhrzeit: {at}")));
        }
        keep_row(db, at).await
    }

    /// Takes matches out of the Zeitplan and these rows with them. Running and finished matches
    /// keep their place, and with it their row.
    pub async fn clear_plan(
        db: &DatabaseConnection,
        match_ids: Vec<i32>,
        rows: Vec<String>,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        r#match::Entity::update_many()
            .col_expr(
                r#match::Column::PlannedAt,
                Expr::value(Option::<String>::None),
            )
            .col_expr(
                r#match::Column::PlannedTable,
                Expr::value(Option::<i32>::None),
            )
            .filter(r#match::Column::Id.is_in(match_ids))
            .filter(r#match::Column::Done.eq(false))
            .filter(r#match::Column::TableName.is_null())
            .exec(&txn)
            .await?;
        plan_row::Entity::delete_many()
            .filter(plan_row::Column::At.is_in(rows))
            .exec(&txn)
            .await?;
        txn.commit().await
    }

    /// Remembers that these score sheets went to the printer.
    pub async fn mark_sheets_printed(
        db: &DatabaseConnection,
        match_ids: &[i32],
    ) -> Result<(), DbErr> {
        r#match::Entity::update_many()
            .col_expr(r#match::Column::SheetPrinted, Expr::value(true))
            .col_expr(
                r#match::Column::SheetTable,
                Expr::col(r#match::Column::TableName),
            )
            .filter(r#match::Column::Id.is_in(match_ids.iter().copied()))
            .exec(db)
            .await?;
        Ok(())
    }

    /// Calls a match to a table (stamping the time) or takes it off again with `None`.
    /// A sheet printed with another table on it no longer counts.
    pub async fn assign_table(
        db: &DatabaseConnection,
        match_id: i32,
        table: Option<String>,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        let m = r#match::Entity::find_by_id(match_id)
            .one(&txn)
            .await?
            .ok_or_else(|| DbErr::RecordNotFound(format!("No match found with id: {match_id}")))?;
        if let Some(table) = &table {
            if m.done {
                return Err(DbErr::Custom("Das Spiel ist schon beendet".into()));
            }
            if m.player1.is_none() || m.player2.is_none() {
                return Err(DbErr::Custom(
                    "Das Spiel hat noch keine zwei Spieler".into(),
                ));
            }
            if is_being_set(&txn, &m).await? {
                return Err(DbErr::Custom(
                    "Der KO-Baum ist noch nicht fertig gesetzt".into(),
                ));
            }
            let busy = r#match::Entity::find()
                .filter(r#match::Column::TableName.eq(table.as_str()))
                .filter(r#match::Column::Done.eq(false))
                .filter(r#match::Column::Id.ne(match_id))
                .count(&txn)
                .await?;
            if busy > 0 {
                return Err(DbErr::Custom(format!("Tisch {table} ist belegt")));
            }
            let locked = match table.parse::<i32>() {
                Ok(number) => hall_table::Entity::find_by_id(number)
                    .one(&txn)
                    .await?
                    .is_some_and(|t| t.locked),
                Err(_) => false,
            };
            if locked {
                return Err(DbErr::Custom(format!("Tisch {table} ist gesperrt")));
            }
        }
        let sheet_fits = table.is_none() || m.sheet_table.is_none() || m.sheet_table == table;
        let called_at = match table {
            // Moved to another table, it goes on.
            Some(_) if m.table_name.is_some() => Expr::value(m.match_date.clone()),
            Some(_) => Expr::cust("strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"),
            None => Expr::value(Option::<String>::None),
        };
        r#match::Entity::update_many()
            .col_expr(r#match::Column::TableName, Expr::value(table))
            .col_expr(r#match::Column::MatchDate, called_at)
            .col_expr(
                r#match::Column::SheetPrinted,
                Expr::value(m.sheet_printed && sheet_fits),
            )
            .filter(r#match::Column::Id.eq(match_id))
            .exec(&txn)
            .await?;
        txn.commit().await
    }
}
