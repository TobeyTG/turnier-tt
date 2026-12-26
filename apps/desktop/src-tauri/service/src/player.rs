use ::entity::{division, group, group_player, r#match, player, player_division};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};

#[derive(Clone, Debug, Deserialize, specta::Type)]
pub struct PlayerImport {
    pub player: player::Model,
    pub division: String,
}

/// A player not yet in a Spielklasse; `reason` says why they may not join, if they may not.
#[derive(Clone, Debug, Serialize, specta::Type)]
pub struct Candidate {
    pub player: player::Model,
    pub reason: Option<String>,
}

pub struct PlayerService;

impl PlayerService {
    pub async fn set_late(
        db: &DatabaseConnection,
        player_id: i32,
        late: bool,
    ) -> Result<(), DbErr> {
        player::Entity::update_many()
            .col_expr(player::Column::Late, late.into())
            .filter(player::Column::Id.eq(player_id))
            .exec(db)
            .await?;
        Ok(())
    }

    pub async fn get_all_players(db: &DatabaseConnection) -> Result<Vec<player::Model>, DbErr> {
        player::Entity::find().all(db).await
    }

    /// Deleting one half of a pair leaves the other half registered on their own.
    pub async fn delete_player_by_id(db: &DatabaseConnection, id: i32) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        ensure_not_in_bracket(&txn, id, None).await?;
        for entry in player_division::Entity::find()
            .filter(player_division::Column::PlayerId.eq(id))
            .filter(player_division::Column::PartnerId.is_not_null())
            .all(&txn)
            .await?
        {
            player_division::ActiveModel {
                player_id: Set(entry.partner_id.unwrap_or_default()),
                division_id: Set(entry.division_id),
                is_present: Set(entry.is_present),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
        unpartner(&txn, id, None).await?;
        let result = player::Entity::delete_by_id(id).exec(&txn).await?;
        if result.rows_affected == 0 {
            return Err(DbErr::RecordNotFound(format!(
                "No player found with id: {id}"
            )));
        }
        txn.commit().await
    }

    /// Creates (`id` = None) or updates a player and sets the divisions they play in. Entries of
    /// divisions they stay in are kept, with their seeding position and attendance.
    pub async fn save(
        db: &DatabaseConnection,
        id: Option<i32>,
        data: player::Model,
        division_ids: Vec<i32>,
    ) -> Result<player::Model, DbErr> {
        let txn = db.begin().await?;
        let mut active = match id {
            Some(id) => player::Entity::find_by_id(id)
                .one(&txn)
                .await?
                .ok_or_else(|| DbErr::RecordNotFound(format!("No player found with id: {id}")))?
                .into_active_model(),
            None => player::ActiveModel::new(),
        };
        if !matches!(active.clicktt, Unchanged(true)) {
            active.first_name = Set(data.first_name);
            active.last_name = Set(data.last_name);
            active.birth_year = Set(data.birth_year);
        }
        active.club = Set(data.club);
        active.ttr = Set(data.ttr);
        active.gender = Set(data.gender);
        active.pronunciation = Set(data.pronunciation);
        let player = active.save(&txn).await?.try_into_model()?;

        let removed: Vec<i32> = player_division::Entity::find()
            .filter(player_division::Column::PlayerId.eq(player.id))
            .filter(player_division::Column::DivisionId.is_not_in(division_ids.clone()))
            .all(&txn)
            .await?
            .into_iter()
            .map(|entry| entry.division_id)
            .collect();
        if !removed.is_empty() {
            ensure_not_in_bracket(&txn, player.id, Some(&removed)).await?;
            leave_groups(&txn, player.id, &removed).await?;
        }
        player_division::Entity::delete_many()
            .filter(player_division::Column::PlayerId.eq(player.id))
            .filter(player_division::Column::DivisionId.is_in(removed))
            .exec(&txn)
            .await?;
        unpartner(&txn, player.id, Some(&division_ids)).await?;
        for division_id in division_ids {
            enroll(&txn, &player, division_id).await?;
        }
        txn.commit().await?;
        Ok(player)
    }

    /// Takes an entry (a single or a pair) out of a division, with its group matches.
    pub async fn leave_division(
        db: &DatabaseConnection,
        player_id: i32,
        division_id: i32,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        ensure_not_in_bracket(&txn, player_id, Some(&[division_id])).await?;
        leave_groups(&txn, player_id, &[division_id]).await?;
        player_division::Entity::delete_many()
            .filter(player_division::Column::PlayerId.eq(player_id))
            .filter(player_division::Column::DivisionId.eq(division_id))
            .exec(&txn)
            .await?;
        txn.commit().await
    }

    /// Numbers every player without a start number, by name, after the highest number given.
    pub async fn assign_start_numbers(db: &DatabaseConnection) -> Result<usize, DbErr> {
        let txn = db.begin().await?;
        let players = player::Entity::find()
            .order_by_asc(player::Column::LastName)
            .order_by_asc(player::Column::FirstName)
            .all(&txn)
            .await?;
        let mut next = players
            .iter()
            .filter_map(|p| p.start_number)
            .max()
            .unwrap_or(0);
        let unnumbered: Vec<_> = players
            .into_iter()
            .filter(|p| p.start_number.is_none())
            .collect();
        let count = unnumbered.len();
        for p in unnumbered {
            next += 1;
            let mut active = p.into_active_model();
            active.start_number = Set(Some(next));
            active.update(&txn).await?;
        }
        txn.commit().await?;
        Ok(count)
    }

    pub async fn clear_start_numbers(db: &DatabaseConnection) -> Result<(), DbErr> {
        player::Entity::update_many()
            .col_expr(
                player::Column::StartNumber,
                sea_query::Expr::value(None::<i32>),
            )
            .filter(player::Column::StartNumber.is_not_null())
            .exec(db)
            .await?;
        Ok(())
    }

    /// Imports all rows or none: an unknown division name rejects the whole file.
    pub async fn import(db: &DatabaseConnection, rows: Vec<PlayerImport>) -> Result<usize, DbErr> {
        let txn = db.begin().await?;
        let divisions: HashMap<String, i32> = division::Entity::find()
            .all(&txn)
            .await?
            .into_iter()
            .map(|d| (d.name, d.id))
            .collect();
        let count = rows.len();
        for (line, row) in rows.into_iter().enumerate() {
            let division_id = *divisions.get(row.division.trim()).ok_or_else(|| {
                DbErr::Custom(format!(
                    "Zeile {}: Klasse „{}“ gibt es nicht",
                    line + 1,
                    row.division.trim()
                ))
            })?;
            let mut active = player::ActiveModel::new();
            active.first_name = Set(row.player.first_name);
            active.last_name = Set(row.player.last_name);
            active.club = Set(row.player.club);
            active.birth_year = Set(row.player.birth_year);
            active.ttr = Set(row.player.ttr);
            active.gender = Set(row.player.gender);
            let player = active.insert(&txn).await?;
            enroll(&txn, &player, division_id).await?;
        }
        txn.commit().await?;
        Ok(count)
    }

    /// Everyone who could still be added to the Spielklasse, by name; partners count as entered.
    pub async fn candidates(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<Candidate>, DbErr> {
        let division = division::Entity::find_by_id(division_id)
            .one(db)
            .await?
            .ok_or_else(|| {
                DbErr::RecordNotFound(format!("No division found with id: {division_id}"))
            })?;
        let entered: HashSet<i32> = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await?
            .into_iter()
            .flat_map(|entry| [Some(entry.player_id), entry.partner_id])
            .flatten()
            .collect();
        Ok(player::Entity::find()
            .order_by_asc(player::Column::LastName)
            .order_by_asc(player::Column::FirstName)
            .all(db)
            .await?
            .into_iter()
            .filter(|player| !player.team && !entered.contains(&player.id))
            .map(|player| Candidate {
                reason: outside_limits(&division, &player),
                player,
            })
            .collect())
    }

    /// Registers several players for one Spielklasse; all or none.
    pub async fn enroll_all(
        db: &DatabaseConnection,
        division_id: i32,
        player_ids: Vec<i32>,
    ) -> Result<usize, DbErr> {
        let txn = db.begin().await?;
        for id in &player_ids {
            let player = player::Entity::find_by_id(*id)
                .one(&txn)
                .await?
                .ok_or_else(|| DbErr::RecordNotFound(format!("No player found with id: {id}")))?;
            enroll(&txn, &player, division_id).await?;
        }
        txn.commit().await?;
        Ok(player_ids.len())
    }

    /// The cash desk: a player paid what is due now (or the payment is cancelled). Paying again
    /// collects what is still open. Paying marks them present in every class they play, as a
    /// partner too.
    pub async fn set_paid(
        db: &DatabaseConnection,
        player_ids: Vec<i32>,
        paid: bool,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |d| d.as_secs() as i64);
        for id in &player_ids {
            let Some(player) = player::Entity::find_by_id(*id).one(&txn).await? else {
                continue;
            };
            let amount = if paid {
                Some(due(&txn, &player).await?)
            } else {
                None
            };
            let mut active = player.into_active_model();
            active.paid = Set(paid);
            active.paid_amount = Set(amount);
            active.paid_at = Set(paid.then_some(now));
            active.update(&txn).await?;
        }
        if paid {
            player_division::Entity::update_many()
                .col_expr(player_division::Column::IsPresent, true.into())
                .filter(
                    Condition::any()
                        .add(player_division::Column::PlayerId.is_in(player_ids.clone()))
                        .add(player_division::Column::PartnerId.is_in(player_ids)),
                )
                .exec(&txn)
                .await?;
        }
        txn.commit().await
    }
}

/// A player in a KO bracket or a Cup cannot just disappear from it: their matches hold the tree
/// together. Withdrawing them is the way out there.
async fn ensure_not_in_bracket(
    txn: &DatabaseTransaction,
    player_id: i32,
    divisions: Option<&[i32]>,
) -> Result<(), DbErr> {
    let mut query = r#match::Entity::find()
        .filter(r#match::Column::MatchType.is_in(["ko", "cup"]))
        .filter(
            Condition::any()
                .add(r#match::Column::Player1.eq(player_id))
                .add(r#match::Column::Player2.eq(player_id)),
        );
    if let Some(divisions) = divisions {
        query = query.filter(r#match::Column::DivisionId.is_in(divisions.to_vec()));
    }
    let Some(m) = query.one(txn).await? else {
        return Ok(());
    };
    let name = match m.division_id {
        Some(id) => division::Entity::find_by_id(id)
            .one(txn)
            .await?
            .map(|d| d.name),
        None => None,
    };
    Err(DbErr::Custom(format!(
        "Der Spieler steht in {} schon im KO-Baum oder Cup. Dort bitte „Zurückziehen“ statt löschen.",
        name.unwrap_or_else(|| "einer Spielklasse".into())
    )))
}

/// Start money of every class the player plays, as a partner too, plus the late fees if late.
async fn due(db: &impl ConnectionTrait, player: &player::Model) -> Result<i32, DbErr> {
    let ids: Vec<i32> = player_division::Entity::find()
        .filter(
            Condition::any()
                .add(player_division::Column::PlayerId.eq(player.id))
                .add(player_division::Column::PartnerId.eq(player.id)),
        )
        .all(db)
        .await?
        .into_iter()
        .map(|e| e.division_id)
        .collect();
    Ok(division::Entity::find()
        .filter(division::Column::Id.is_in(ids))
        // An Endrunde or Trostrunde is paid with its Vorrunde, also when it was created before
        // follow-ups stopped copying the start money.
        .filter(division::Column::CarryOverFrom.is_null())
        .all(db)
        .await?
        .iter()
        .map(|d| {
            d.start_money.unwrap_or(0)
                + if player.late {
                    d.late_registration_fee.unwrap_or(0)
                } else {
                    0
                }
        })
        .sum())
}

/// Takes a player out of the groups of these divisions, with their group matches.
async fn leave_groups(
    txn: &DatabaseTransaction,
    player_id: i32,
    divisions: &[i32],
) -> Result<(), DbErr> {
    let groups: Vec<i32> = group::Entity::find()
        .filter(group::Column::DivisionId.is_in(divisions.to_vec()))
        .all(txn)
        .await?
        .into_iter()
        .map(|g| g.id)
        .collect();
    r#match::Entity::delete_many()
        .filter(r#match::Column::GroupId.is_in(groups.clone()))
        .filter(
            Condition::any()
                .add(r#match::Column::Player1.eq(player_id))
                .add(r#match::Column::Player2.eq(player_id)),
        )
        .exec(txn)
        .await?;
    group_player::Entity::delete_many()
        .filter(group_player::Column::GroupId.is_in(groups))
        .filter(group_player::Column::PlayerId.eq(player_id))
        .exec(txn)
        .await?;
    Ok(())
}

/// Takes a player out of the pairs they are the partner in, except in `keep` divisions.
async fn unpartner(
    db: &impl ConnectionTrait,
    player_id: i32,
    keep: Option<&[i32]>,
) -> Result<(), DbErr> {
    let mut pairs =
        player_division::Entity::find().filter(player_division::Column::PartnerId.eq(player_id));
    if let Some(keep) = keep {
        pairs = pairs.filter(player_division::Column::DivisionId.is_not_in(keep.to_vec()));
    }
    for pair in pairs.all(db).await? {
        let drawn = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(pair.division_id))
            .filter(
                Condition::any()
                    .add(r#match::Column::Player1.eq(pair.player_id))
                    .add(r#match::Column::Player2.eq(pair.player_id)),
            )
            .one(db)
            .await?
            .is_some()
            || group_player::Entity::find()
                .inner_join(group::Entity)
                .filter(group::Column::DivisionId.eq(pair.division_id))
                .filter(group_player::Column::PlayerId.eq(pair.player_id))
                .one(db)
                .await?
                .is_some();
        if drawn {
            let name = division::Entity::find_by_id(pair.division_id)
                .one(db)
                .await?
                .map(|d| d.name)
                .unwrap_or_default();
            return Err(DbErr::Custom(format!(
                "Das Doppel in {name} ist schon ausgelost. Nimm erst das ganze Doppel aus der Klasse."
            )));
        }
    }
    let mut update = player_division::Entity::update_many()
        .col_expr(
            player_division::Column::PartnerId,
            sea_query::Expr::value(Option::<i32>::None),
        )
        .filter(player_division::Column::PartnerId.eq(player_id));
    if let Some(keep) = keep {
        update = update.filter(player_division::Column::DivisionId.is_not_in(keep.to_vec()));
    }
    update.exec(db).await?;
    Ok(())
}

/// Registers a player, unless they already are: on their own or as someone's partner.
async fn enroll(
    db: &impl ConnectionTrait,
    player: &player::Model,
    division_id: i32,
) -> Result<(), DbErr> {
    let player_id = player.id;
    let exists = player_division::Entity::find()
        .filter(player_division::Column::DivisionId.eq(division_id))
        .filter(
            Condition::any()
                .add(player_division::Column::PlayerId.eq(player_id))
                .add(player_division::Column::PartnerId.eq(player_id)),
        )
        .one(db)
        .await?
        .is_some();
    if !exists {
        let division = division::Entity::find_by_id(division_id)
            .one(db)
            .await?
            .ok_or_else(|| {
                DbErr::RecordNotFound(format!("No division found with id: {division_id}"))
            })?;
        if let Some(reason) = outside_limits(&division, player) {
            return Err(DbErr::Custom(format!(
                "{} {} passt nicht in {}: {reason}",
                player.first_name, player.last_name, division.name
            )));
        }
        player_division::ActiveModel {
            player_id: Set(player_id),
            division_id: Set(division_id),
            ..Default::default()
        }
        .insert(db)
        .await?;
    }
    Ok(())
}

/// Why the player may not enter the Spielklasse, if they may not. Men's classes are open to
/// women (DTTB rules), women's classes only to women.
fn outside_limits(division: &division::Model, player: &player::Model) -> Option<String> {
    if division.gender.as_deref() == Some("woman") && player.gender != "woman" {
        return Some("nur für Damen/Mädchen".into());
    }
    if let Some(from) = division
        .birth_year_from
        .filter(|&from| player.birth_year < from)
    {
        return Some(format!(
            "Jahrgang {} (erlaubt ab {from})",
            player.birth_year
        ));
    }
    if let Some(till) = division
        .birth_year_till
        .filter(|&till| player.birth_year > till)
    {
        return Some(format!(
            "Jahrgang {} (erlaubt bis {till})",
            player.birth_year
        ));
    }
    if let Some(from) = division.ttr_from.filter(|&from| player.ttr < from) {
        return Some(format!("TTR {} (mindestens {from})", player.ttr));
    }
    if let Some(until) = division.ttr_until.filter(|&until| player.ttr > until) {
        return Some(format!("TTR {} (höchstens {until})", player.ttr));
    }
    None
}
