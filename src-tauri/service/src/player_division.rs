use ::entity::player;
use ::entity::player_division;

use sea_orm::*;
use serde::Serialize;

#[derive(Clone, Debug, Serialize, specta::Type)]
pub struct Participant {
    pub player: player::Model,
    pub is_present: bool,
    pub set_position: Option<i32>,
}

pub struct PlayerDivisionService;

impl PlayerDivisionService {
    /// Players of a division with their attendance and seeding, by seeding then TTR.
    pub async fn participants(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<Participant>, DbErr> {
        let mut participants: Vec<Participant> = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .find_also_related(player::Entity)
            .all(db)
            .await?
            .into_iter()
            .filter_map(|(entry, player)| {
                Some(Participant {
                    player: player?,
                    is_present: entry.is_present.unwrap_or(false),
                    set_position: entry.set_position,
                })
            })
            .collect();
        participants.sort_by_key(|p| {
            (
                p.set_position.unwrap_or(i32::MAX),
                std::cmp::Reverse(p.player.ttr),
            )
        });
        Ok(participants)
    }

    pub async fn get_entries_by_player_id(
        db: &DatabaseConnection,
        player_id: i32,
    ) -> Result<Vec<player_division::Model>, DbErr> {
        player_division::Entity::find()
            .filter(player_division::Column::PlayerId.eq(player_id))
            .all(db)
            .await
    }

    pub async fn get_entries_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<player_division::Model>, DbErr> {
        player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await
    }

    pub async fn get_players_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<player::Model>, DbErr> {
        let players = player::Entity::find()
            .join_rev(
                JoinType::InnerJoin,
                player_division::Entity::belongs_to(player::Entity)
                    .from(player_division::Column::PlayerId)
                    .to(player::Column::Id)
                    .into(),
            )
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        Ok(players)
    }

    pub async fn update_entry(
        db: &DatabaseConnection,
        player_id: i32,
        division_id: i32,
        is_present: bool,
        set_position: Option<i32>,
    ) -> Result<(), DbErr> {
        let entry = player_division::Entity::find()
            .filter(player_division::Column::PlayerId.eq(player_id))
            .filter(player_division::Column::DivisionId.eq(division_id))
            .one(db)
            .await?;

        let entry = match entry {
            Some(t) => t,
            None => return Err(DbErr::Custom("Entry not found".to_string())),
        };

        let mut entry = entry.into_active_model();
        entry.is_present = Set(Some(is_present));
        entry.set_position = Set(set_position);

        entry.save(db).await?;

        Ok(())
    }

    pub async fn set_best_players(
        db: &DatabaseConnection,
        division_id: i32,
        count: i32,
    ) -> Result<(), DbErr> {
        let entries = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        for entry in entries {
            let mut entry = entry.into_active_model();
            entry.set_position = Set(None);
            entry.save(db).await?;
        }

        let entries = player::Entity::find()
            .join_rev(
                JoinType::InnerJoin,
                player_division::Entity::belongs_to(player::Entity)
                    .from(player_division::Column::PlayerId)
                    .to(player::Column::Id)
                    .into(),
            )
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        if entries.is_empty() {
            return Err(DbErr::Custom("No players found in division.".to_string()));
        }

        let mut players_sorted = entries;
        players_sorted.sort_by_key(|p| std::cmp::Reverse(p.ttr));

        let players_to_update = if count == -1 {
            players_sorted
        } else {
            players_sorted
                .into_iter()
                .take(count as usize)
                .collect::<Vec<_>>()
        };

        for (position, player) in players_to_update.into_iter().enumerate() {
            let mut entry = player_division::Entity::find()
                .filter(player_division::Column::DivisionId.eq(division_id))
                .filter(player_division::Column::PlayerId.eq(player.id))
                .one(db)
                .await?
                .ok_or_else(|| {
                    DbErr::Custom(format!("Player {} not found in division.", player.id))
                })?
                .into_active_model();

            entry.set_position = Set(Some(position as i32 + 1));
            entry.save(db).await?;
        }

        Ok(())
    }
}
