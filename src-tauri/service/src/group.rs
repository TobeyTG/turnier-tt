use ::entity::group;
use ::entity::group_player;
use sea_orm::*;

pub struct GroupService;

impl GroupService {
    pub async fn create_group(
        db: &DatabaseConnection,
        form_data: group::Model,
    ) -> Result<group::ActiveModel, DbErr> {
        group::ActiveModel {
            name: Set(form_data.name),
            division_id: Set(form_data.division_id),
            qualifying_places: Set(form_data.qualifying_places),
            ..Default::default()
        }
        .save(db)
        .await
    }

    pub async fn get_all_groups(db: &DatabaseConnection) -> Result<Vec<group::Model>, DbErr> {
        group::Entity::find().all(db).await
    }

    pub async fn get_group_by_id(
        db: &DatabaseConnection,
        id: i32,
    ) -> Result<Option<group::Model>, DbErr> {
        group::Entity::find()
            .filter(group::Column::Id.eq(id))
            .one(db)
            .await
    }

    pub async fn delete_group_by_id(db: &DatabaseConnection, id: i32) -> Result<(), DbErr> {
        if let Some(group) = group::Entity::find()
            .filter(group::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let group_active_model: group::ActiveModel = group.into();
            group_active_model.delete(db).await?;
            Ok(())
        } else {
            Err(DbErr::RecordNotFound(String::from("Group not found")))
        }
    }

    pub async fn update_group_by_id(
        db: &DatabaseConnection,
        id: i32,
        form_data: group::Model,
    ) -> Result<group::ActiveModel, DbErr> {
        if let Some(group) = group::Entity::find()
            .filter(group::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let mut group_active_model: group::ActiveModel = group.into();
            group_active_model.name = Set(form_data.name);
            group_active_model.division_id = Set(form_data.division_id);
            group_active_model.qualifying_places = Set(form_data.qualifying_places);
            group_active_model.save(db).await
        } else {
            Err(DbErr::RecordNotFound(String::from("Group not found")))
        }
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

    pub async fn create_groups(
        db: &DatabaseConnection,
        division_id: i32,
        group_count: i32,
        qualifying_places: i32,
    ) -> Result<Vec<group::ActiveModel>, DbErr> {
        let mut groups = Vec::new();
        for i in 0..group_count {
            let group_name = (65 + i as u8) as char;
            let new_group = group::ActiveModel {
                name: Set(format!("Group {}", group_name)),
                division_id: Set(division_id),
                qualifying_places: Set(qualifying_places),
                ..Default::default()
            };
            groups.push(new_group.save(db).await?);
        }
        Ok(groups)
    }

    pub async fn remove_all_players_from_division_groups(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<(), DbErr> {
        let group_ids = Self::get_groups_by_division_id(db, division_id)
            .await?
            .iter()
            .map(|group| group.id)
            .collect::<Vec<i32>>();

        for group_id in group_ids {
            group_player::Entity::delete_many()
                .filter(group_player::Column::GroupId.eq(group_id))
                .exec(db)
                .await?;
        }
        Ok(())
    }

    pub async fn delete_all_groups_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<(), DbErr> {
        let group_ids = Self::get_groups_by_division_id(db, division_id)
            .await?
            .iter()
            .map(|group| group.id)
            .collect::<Vec<i32>>();

        for group_id in group_ids {
            Self::delete_group_by_id(db, group_id).await?;
        }
        Ok(())
    }
}
