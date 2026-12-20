use ::entity::event_consumer;
use sea_orm::*;

pub struct EventConsumerService;

impl EventConsumerService {
    pub async fn get_event_consumer(
        db: &DatabaseConnection,
    ) -> Result<Option<event_consumer::Model>, DbErr> {
        event_consumer::Entity::find().one(db).await
    }

    pub async fn create_or_update_event_consumer(
        db: &DatabaseConnection,
        latest_event_id: Option<i32>,
    ) -> Result<event_consumer::ActiveModel, DbErr> {
        if let Some(existing_event_consumer) = event_consumer::Entity::find().one(db).await? {
            let mut event_consumer: event_consumer::ActiveModel = existing_event_consumer.into();
            event_consumer.latest_event_id = Set(latest_event_id);
            event_consumer.save(db).await
        } else {
            let new_event_consumer = event_consumer::ActiveModel {
                latest_event_id: Set(latest_event_id),
                ..Default::default()
            };
            new_event_consumer.save(db).await
        }
    }
}
