use ::entity::event;
use sea_orm::*;

pub struct EventService;

impl EventService {
    pub async fn get_all_events(db: &DatabaseConnection) -> Result<Vec<event::Model>, DbErr> {
        event::Entity::find().all(db).await
    }

    pub async fn get_events_above_id(
        db: &DatabaseConnection,
        id: i32,
        limit: usize, // Add limit as a parameter
    ) -> Result<Vec<event::Model>, DbErr> {
        event::Entity::find()
            .filter(event::Column::Id.gt(id))
            .limit(limit as u64)
            .order_by_asc(event::Column::Id)
            .all(db)
            .await
    }
}
