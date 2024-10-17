use ::entity::set;
use sea_orm::*;

pub struct SetService;

impl SetService {
    pub async fn create_set(
        db: &DatabaseConnection,
        form_data: set::Model,
    ) -> Result<set::ActiveModel, DbErr> {
        set::ActiveModel {
            match_id: Set(form_data.match_id),
            set_number: Set(form_data.set_number),
            player1_score: Set(form_data.player1_score),
            player2_score: Set(form_data.player2_score),
            ..Default::default()
        }
        .save(db)
        .await
    }

    pub async fn delete_all_sets_by_match_id(
        db: &DatabaseConnection,
        match_id: i32,
    ) -> Result<(), DbErr> {
        let sets = set::Entity::find()
            .filter(set::Column::MatchId.eq(match_id))
            .all(db)
            .await?;
        for set in sets {
            let set_active_model: set::ActiveModel = set.into();
            set_active_model.delete(db).await?;
        }
        Ok(())
    }
}
