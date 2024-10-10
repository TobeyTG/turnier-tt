use ::entity::division;
use ::entity::group;
use ::entity::player;
use ::entity::r#match;
use sea_orm::*;
use std::collections::HashMap;

pub struct MatchService;

impl MatchService {
    pub async fn create_match(
        db: &DatabaseConnection,
        form_data: r#match::Model,
    ) -> Result<r#match::ActiveModel, DbErr> {
        r#match::ActiveModel {
            player1: Set(form_data.player1),
            player2: Set(form_data.player2),
            division_id: Set(form_data.division_id),
            group_id: Set(form_data.group_id),
            match_date: Set(form_data.match_date),
            table_name: Set(form_data.table_name),
            ..Default::default()
        }
        .save(db)
        .await
    }

    pub async fn get_all_matches(
        db: &DatabaseConnection,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
        )>,
        DbErr,
    > {
        let matches = r#match::Entity::find().all(db).await?;

        let player_ids: Vec<i32> = matches
            .iter()
            .flat_map(|m| vec![m.player1, m.player2])
            .collect();

        let players = player::Entity::find()
            .filter(player::Column::Id.is_in(player_ids))
            .all(db)
            .await?;

        let player_map: HashMap<i32, player::Model> = players
            .into_iter()
            .map(|player| (player.id, player))
            .collect();

        let group_ids: Vec<i32> = matches.iter().filter_map(|m| m.group_id).collect();
        let division_ids: Vec<i32> = matches.iter().filter_map(|m| m.division_id).collect();

        let groups = group::Entity::find()
            .filter(group::Column::Id.is_in(group_ids))
            .all(db)
            .await?;

        let divisions = division::Entity::find()
            .filter(division::Column::Id.is_in(division_ids))
            .all(db)
            .await?;

        let group_map: HashMap<i32, group::Model> =
            groups.into_iter().map(|group| (group.id, group)).collect();

        let division_map: HashMap<i32, division::Model> = divisions
            .into_iter()
            .map(|division| (division.id, division))
            .collect();

        let results: Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
        )> = matches
            .into_iter()
            .map(|match_item| {
                let player1 = player_map.get(&match_item.player1).cloned();
                let player2 = player_map.get(&match_item.player2).cloned();
                let group = match_item
                    .group_id
                    .and_then(|id| group_map.get(&id).cloned());
                let division = match_item
                    .division_id
                    .and_then(|id| division_map.get(&id).cloned());
                (match_item, player1, player2, group, division)
            })
            .collect();

        Ok(results)
    }

    pub async fn get_match_by_id(
        db: &DatabaseConnection,
        id: i32,
    ) -> Result<Option<r#match::Model>, DbErr> {
        r#match::Entity::find()
            .filter(r#match::Column::Id.eq(id))
            .one(db)
            .await
    }

    pub async fn get_matches_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
        )>,
        DbErr,
    > {
        let matches = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        let player_ids: Vec<i32> = matches
            .iter()
            .flat_map(|m| vec![m.player1, m.player2])
            .collect();

        let players = player::Entity::find()
            .filter(player::Column::Id.is_in(player_ids))
            .all(db)
            .await?;

        let player_map: HashMap<i32, player::Model> = players
            .into_iter()
            .map(|player| (player.id, player))
            .collect();

        let group_ids: Vec<i32> = matches.iter().filter_map(|m| m.group_id).collect();

        let division_ids: Vec<i32> = matches.iter().filter_map(|m| m.division_id).collect();

        let groups = group::Entity::find()
            .filter(group::Column::Id.is_in(group_ids))
            .all(db)
            .await?;

        let divisions = division::Entity::find()
            .filter(division::Column::Id.is_in(division_ids))
            .all(db)
            .await?;

        let group_map: HashMap<i32, group::Model> =
            groups.into_iter().map(|group| (group.id, group)).collect();

        let division_map: HashMap<i32, division::Model> = divisions
            .into_iter()
            .map(|division| (division.id, division))
            .collect();

        let results: Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
        )> = matches
            .into_iter()
            .map(|match_item| {
                let player1 = player_map.get(&match_item.player1).cloned();
                let player2 = player_map.get(&match_item.player2).cloned();
                let group = match_item
                    .group_id
                    .and_then(|id| group_map.get(&id).cloned());
                let division = match_item
                    .division_id
                    .and_then(|id| division_map.get(&id).cloned());
                (match_item, player1, player2, group, division)
            })
            .collect();

        Ok(results)
    }
    pub async fn delete_matches_by_player_id_and_division_id(
        db: &DatabaseConnection,
        player_id: i32,
        division_id: i32,
    ) -> Result<(), DbErr> {
        r#match::Entity::delete_many()
            .filter(
                r#match::Column::Player1
                    .eq(player_id)
                    .or(r#match::Column::Player2.eq(player_id)),
            )
            .filter(r#match::Column::DivisionId.eq(division_id))
            .exec(db)
            .await?;

        Ok(())
    }

    pub async fn delete_matches_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<(), DbErr> {
        r#match::Entity::delete_many()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .exec(db)
            .await?;

        Ok(())
    }

    pub async fn delete_matches_by_group_id(
        db: &DatabaseConnection,
        group_id: i32,
    ) -> Result<(), DbErr> {
        r#match::Entity::delete_many()
            .filter(r#match::Column::GroupId.eq(group_id))
            .exec(db)
            .await?;

        Ok(())
    }

    pub async fn update_match_by_id(
        db: &DatabaseConnection,
        id: i32,
        form_data: r#match::Model,
    ) -> Result<r#match::ActiveModel, DbErr> {
        if let Some(existing_match) = r#match::Entity::find()
            .filter(r#match::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let mut match_active_model: r#match::ActiveModel = existing_match.into();

            match_active_model.player1 = Set(form_data.player1);
            match_active_model.player2 = Set(form_data.player2);
            match_active_model.division_id = Set(form_data.division_id);
            match_active_model.group_id = Set(form_data.group_id);
            match_active_model.match_date = Set(form_data.match_date);
            match_active_model.table_name = Set(form_data.table_name);

            match_active_model.save(db).await
        } else {
            Err(DbErr::RecordNotFound(String::from("Match not found")))
        }
    }
}
