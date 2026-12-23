use ::entity::event;
use sea_orm::*;

pub struct EventService;

impl EventService {
    pub async fn get_events_above_id(
        db: &DatabaseConnection,
        id: i32,
    ) -> Result<Vec<event::Model>, DbErr> {
        event::Entity::find()
            .filter(event::Column::Id.gt(id))
            .order_by_asc(event::Column::Id)
            .all(db)
            .await
    }
}
