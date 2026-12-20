use ::entity::{division, player, player_division};
use sea_orm::*;
use serde::Deserialize;
use std::collections::HashMap;

#[derive(Clone, Debug, Deserialize, specta::Type)]
pub struct PlayerImport {
    pub player: player::Model,
    pub division: String,
}

pub struct PlayerService;

impl PlayerService {
    pub async fn get_all_players(db: &DatabaseConnection) -> Result<Vec<player::Model>, DbErr> {
        player::Entity::find().all(db).await
    }

    pub async fn delete_player_by_id(db: &DatabaseConnection, id: i32) -> Result<(), DbErr> {
        let result = player::Entity::delete_by_id(id).exec(db).await?;
        if result.rows_affected == 0 {
            return Err(DbErr::RecordNotFound(format!(
                "No player found with id: {id}"
            )));
        }
        Ok(())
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
        active.first_name = Set(data.first_name);
        active.last_name = Set(data.last_name);
        active.club = Set(data.club);
        active.birth_year = Set(data.birth_year);
        active.ttr = Set(data.ttr);
        active.gender = Set(data.gender);
        let player = active.save(&txn).await?.try_into_model()?;

        player_division::Entity::delete_many()
            .filter(player_division::Column::PlayerId.eq(player.id))
            .filter(player_division::Column::DivisionId.is_not_in(division_ids.clone()))
            .exec(&txn)
            .await?;
        for division_id in division_ids {
            enroll(&txn, player.id, division_id).await?;
        }
        txn.commit().await?;
        Ok(player)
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
            enroll(&txn, player.id, division_id).await?;
        }
        txn.commit().await?;
        Ok(count)
    }
}

async fn enroll(db: &impl ConnectionTrait, player_id: i32, division_id: i32) -> Result<(), DbErr> {
    let exists = player_division::Entity::find()
        .filter(player_division::Column::PlayerId.eq(player_id))
        .filter(player_division::Column::DivisionId.eq(division_id))
        .one(db)
        .await?
        .is_some();
    if !exists {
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
