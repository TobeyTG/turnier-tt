use ::entity::division;
use ::entity::player;
use ::entity::player_division;

use sea_orm::*;

pub struct PlayerDivisionService;

impl PlayerDivisionService {
    pub async fn create_entry(
        db: &DatabaseConnection,
        player_id: i32,
        division_id: i32,
    ) -> Result<(), DbErr> {
        let new_entry = player_division::ActiveModel {
            player_id: Set(player_id),
            division_id: Set(division_id),
            ..Default::default()
        };
        player_division::Entity::insert(new_entry).exec(db).await?;

        Ok(())
    }

    pub async fn get_all_entries(
        db: &DatabaseConnection,
    ) -> Result<Vec<player_division::Model>, DbErr> {
        player_division::Entity::find().all(db).await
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

    pub async fn delete_all_entries_by_player_id(
        db: &DatabaseConnection,
        player_id: i32,
    ) -> Result<(), DbErr> {
        player_division::Entity::delete_many()
            .filter(player_division::Column::PlayerId.eq(player_id))
            .exec(db)
            .await?;

        Ok(())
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

    pub async fn add_player_to_division_by_name(
        db: &DatabaseConnection,
        division_name: &str,
        player_id: i32,
    ) -> Result<(), DbErr> {
        let division = division::Entity::find()
            .filter(division::Column::Name.eq(division_name))
            .one(db)
            .await?;

        let division = match division {
            Some(t) => t,
            None => return Err(DbErr::Custom("Division not found".to_string())),
        };

        let exists = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division.id))
            .filter(player_division::Column::PlayerId.eq(player_id))
            .one(db)
            .await?;

        if exists.is_some() {
            println!("Player ID {} is already in the division.", player_id);
            return Ok(());
        }

        let new_entry = player_division::ActiveModel {
            player_id: Set(player_id),
            division_id: Set(division.id),
            ..Default::default()
        };

        player_division::Entity::insert(new_entry).exec(db).await?;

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
