use ::entity::group;
use ::entity::group_player;
use ::entity::player;
use sea_orm::*;

pub struct GroupPlayerService;

impl GroupPlayerService {
    pub async fn create_entry(
        db: &DatabaseConnection,
        group_id: i32,
        player_id: i32,
    ) -> Result<(), DbErr> {
        let new_entry = group_player::ActiveModel {
            group_id: Set(group_id),
            player_id: Set(player_id),
        };
        group_player::Entity::insert(new_entry).exec(db).await?;

        Ok(())
    }

    pub async fn get_all_entries(
        db: &DatabaseConnection,
    ) -> Result<Vec<group_player::Model>, DbErr> {
        group_player::Entity::find().all(db).await
    }

    pub async fn get_entries_by_player_id(
        db: &DatabaseConnection,
        player_id: i32,
    ) -> Result<Vec<group_player::Model>, DbErr> {
        group_player::Entity::find()
            .filter(group_player::Column::PlayerId.eq(player_id))
            .all(db)
            .await
    }

    pub async fn delete_all_entries_by_player_id(
        db: &DatabaseConnection,
        player_id: i32,
    ) -> Result<(), DbErr> {
        group_player::Entity::delete_many()
            .filter(group_player::Column::PlayerId.eq(player_id))
            .exec(db)
            .await?;

        Ok(())
    }

    pub async fn get_entries_by_group_id(
        db: &DatabaseConnection,
        group_id: i32,
    ) -> Result<Vec<group_player::Model>, DbErr> {
        group_player::Entity::find()
            .filter(group_player::Column::GroupId.eq(group_id))
            .all(db)
            .await
    }

    pub async fn get_players_by_group_id(
        db: &DatabaseConnection,
        group_id: i32,
    ) -> Result<Vec<player::Model>, DbErr> {
        Self::players_in_group(db, group_id).await
    }

    pub async fn players_in_group(
        db: &impl ConnectionTrait,
        group_id: i32,
    ) -> Result<Vec<player::Model>, DbErr> {
        let players = player::Entity::find()
            .join_rev(
                JoinType::InnerJoin,
                group_player::Entity::belongs_to(player::Entity)
                    .from(group_player::Column::PlayerId)
                    .to(player::Column::Id)
                    .into(),
            )
            .filter(group_player::Column::GroupId.eq(group_id))
            .all(db)
            .await?;

        Ok(players)
    }

    pub async fn get_groups_by_player_id(
        db: &DatabaseConnection,
        player_id: i32,
    ) -> Result<Vec<group::Model>, DbErr> {
        let groups = group::Entity::find()
            .join_rev(
                JoinType::InnerJoin,
                group_player::Entity::belongs_to(group::Entity)
                    .from(group_player::Column::GroupId)
                    .to(group::Column::Id)
                    .into(),
            )
            .filter(group_player::Column::PlayerId.eq(player_id))
            .all(db)
            .await?;

        Ok(groups)
    }

    pub async fn delete_entry_by_player_and_group(
        db: &DatabaseConnection,
        group_id: i32,
        player_id: i32,
    ) -> Result<(), DbErr> {
        let _result = group_player::Entity::delete_many()
            .filter(group_player::Column::PlayerId.eq(player_id))
            .filter(group_player::Column::GroupId.eq(group_id))
            .exec(db)
            .await?;
        Ok(())
    }

    pub async fn get_entries_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<group_player::Model>, DbErr> {
        let entries = group_player::Entity::find()
            .join_rev(
                JoinType::InnerJoin,
                group::Entity::belongs_to(group_player::Entity)
                    .from(group::Column::Id)
                    .to(group_player::Column::GroupId)
                    .into(),
            )
            .filter(group::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        Ok(entries)
    }
}
