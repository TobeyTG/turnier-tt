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
}
