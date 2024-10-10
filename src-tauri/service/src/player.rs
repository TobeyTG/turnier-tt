use ::entity::player;
use sea_orm::*;

pub struct PlayerService;

impl PlayerService {
    pub async fn create_player(
        db: &DatabaseConnection,
        form_data: player::Model,
    ) -> Result<player::ActiveModel, DbErr> {
        player::ActiveModel {
            first_name: Set(form_data.first_name),
            last_name: Set(form_data.last_name),
            club: Set(form_data.club),
            birth_year: Set(form_data.birth_year),
            ttr: Set(form_data.ttr),
            paid: Set(form_data.paid),
            gender: Set(form_data.gender),
            ..Default::default()
        }
        .save(db)
        .await
    }

    pub async fn get_all_players(db: &DatabaseConnection) -> Result<Vec<player::Model>, DbErr> {
        player::Entity::find().all(db).await
    }

    pub async fn get_player_by_id(
        db: &DatabaseConnection,
        id: i32,
    ) -> Result<Option<player::Model>, DbErr> {
        player::Entity::find()
            .filter(player::Column::Id.eq(id))
            .one(db)
            .await
    }

    pub async fn delete_player_by_id(db: &DatabaseConnection, id: i32) -> Result<(), DbErr> {
        if let Some(player) = player::Entity::find()
            .filter(player::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let player_active_model: player::ActiveModel = player.into();
            player_active_model.delete(db).await?;
            Ok(())
        } else {
            Err(DbErr::RecordNotFound(String::from("Player not found")))
        }
    }

    pub async fn update_by_id(
        db: &DatabaseConnection,
        id: i32,
        form_data: player::Model,
    ) -> Result<player::ActiveModel, DbErr> {
        if let Some(player) = player::Entity::find()
            .filter(player::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let mut player_active_model: player::ActiveModel = player.into();
            player_active_model.first_name = Set(form_data.first_name);
            player_active_model.last_name = Set(form_data.last_name);
            player_active_model.club = Set(form_data.club);
            player_active_model.birth_year = Set(form_data.birth_year);
            player_active_model.ttr = Set(form_data.ttr);
            player_active_model.paid = Set(form_data.paid);
            player_active_model.gender = Set(form_data.gender);
            player_active_model.save(db).await
        } else {
            Err(DbErr::RecordNotFound(String::from("Player not found")))
        }
    }
}
