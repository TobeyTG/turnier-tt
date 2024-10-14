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
}
