use ::entity::group;
use sea_orm::*;

pub struct GroupService;

impl GroupService {
    pub async fn get_group_by_id(
        db: &DatabaseConnection,
        id: i32,
    ) -> Result<Option<group::Model>, DbErr> {
        group::Entity::find()
            .filter(group::Column::Id.eq(id))
            .one(db)
            .await
    }

    pub async fn get_groups_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<group::Model>, DbErr> {
        group::Entity::find()
            .filter(group::Column::DivisionId.eq(division_id))
            .all(db)
            .await
    }
}
