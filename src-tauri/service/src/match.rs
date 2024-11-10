use ::entity::division;
use ::entity::group;
use ::entity::player;
use ::entity::r#match;
use ::entity::set;
use sea_orm::*;
use std::collections::HashMap;

pub struct MatchService;

impl MatchService {
    async fn fetch_players(
        db: &DatabaseConnection,
        player_ids: Vec<i32>,
    ) -> Result<HashMap<i32, player::Model>, DbErr> {
        let players = player::Entity::find()
            .filter(player::Column::Id.is_in(player_ids))
            .all(db)
            .await?;

        Ok(players.into_iter().map(|p| (p.id, p)).collect())
    }

    async fn fetch_groups(
        db: &DatabaseConnection,
        group_ids: Vec<i32>,
    ) -> Result<HashMap<i32, group::Model>, DbErr> {
        let groups = group::Entity::find()
            .filter(group::Column::Id.is_in(group_ids))
            .all(db)
            .await?;

        Ok(groups.into_iter().map(|g| (g.id, g)).collect())
    }

    async fn fetch_divisions(
        db: &DatabaseConnection,
        division_ids: Vec<i32>,
    ) -> Result<HashMap<i32, division::Model>, DbErr> {
        let divisions = division::Entity::find()
            .filter(division::Column::Id.is_in(division_ids))
            .all(db)
            .await?;

        Ok(divisions.into_iter().map(|d| (d.id, d)).collect())
    }

    async fn fetch_sets(
        db: &DatabaseConnection,
        match_ids: Vec<i32>,
    ) -> Result<HashMap<i32, Vec<set::Model>>, DbErr> {
        let sets = set::Entity::find()
            .filter(set::Column::MatchId.is_in(match_ids))
            .all(db)
            .await?;

        let mut set_map: HashMap<i32, Vec<set::Model>> = HashMap::new();
        for set in sets {
            set_map.entry(set.match_id).or_default().push(set);
        }

        Ok(set_map)
    }

    async fn get_match_data(
        db: &DatabaseConnection,
        match_filter: Option<Condition>,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        let mut query = r#match::Entity::find();
        if let Some(filter) = match_filter {
            query = query.filter(filter);
        }
        let matches = query.all(db).await?;

        let player_ids: Vec<i32> = matches
            .iter()
            .flat_map(|m| vec![m.player1, m.player2].into_iter().filter_map(|id| id))
            .collect();
        let group_ids: Vec<i32> = matches.iter().filter_map(|m| m.group_id).collect();
        let division_ids: Vec<i32> = matches.iter().filter_map(|m| m.division_id).collect();
        let match_ids: Vec<i32> = matches.iter().map(|m| m.id).collect();

        let player_map = Self::fetch_players(db, player_ids).await?;
        let group_map = Self::fetch_groups(db, group_ids).await?;
        let division_map = Self::fetch_divisions(db, division_ids).await?;
        let set_map = Self::fetch_sets(db, match_ids).await?;

        let results = matches
            .into_iter()
            .map(|match_item| {
                let player1 = match_item
                    .player1
                    .and_then(|id| player_map.get(&id).cloned());
                let player2 = match_item
                    .player2
                    .and_then(|id| player_map.get(&id).cloned());
                let group = match_item
                    .group_id
                    .and_then(|id| group_map.get(&id).cloned());
                let division = match_item
                    .division_id
                    .and_then(|id| division_map.get(&id).cloned());
                let sets = set_map.get(&match_item.id).cloned().unwrap_or_default();
                (match_item, player1, player2, group, division, sets)
            })
            .collect();

        Ok(results)
    }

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
            done: Set(form_data.done),
            winner: Set(form_data.winner),
            round: Set(form_data.round),
            match_type: Set(form_data.match_type),
            parent_match_id: Set(form_data.parent_match_id),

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
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        Self::get_match_data(db, None).await
    }

    pub async fn get_all_matches_not_done(
        db: &DatabaseConnection,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        let filter = Condition::all().add(r#match::Column::Done.eq(false));
        Self::get_match_data(db, Some(filter)).await
    }

    pub async fn get_all_matches_done(
        db: &DatabaseConnection,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        let filter = Condition::all().add(r#match::Column::Done.eq(true));
        Self::get_match_data(db, Some(filter)).await
    }

    pub async fn get_match_by_id(
        db: &DatabaseConnection,
        id: i32,
    ) -> Result<
        (
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
            Vec<set::Model>,
        ),
        DbErr,
    > {
        let filter = Condition::all().add(r#match::Column::Id.eq(id));
        let matches = Self::get_match_data(db, Some(filter)).await?;
        if matches.is_empty() {
            return Err(DbErr::RecordNotFound(format!(
                "No match found with id: {}",
                id
            )));
        }
        let (match_item, player1, player2, group, division, sets) =
            matches.into_iter().next().unwrap();

        Ok((match_item, player1, player2, group, division, sets))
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
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        let filter = Condition::all().add(r#match::Column::DivisionId.eq(division_id));
        Self::get_match_data(db, Some(filter)).await
    }

    pub async fn get_matches_by_group_id(
        db: &DatabaseConnection,
        group_id: i32,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        let filter = Condition::all().add(r#match::Column::GroupId.eq(group_id));
        Self::get_match_data(db, Some(filter)).await
    }

    pub async fn get_ko_matches_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        let filter = Condition::all()
            .add(r#match::Column::MatchType.eq("ko"))
            .add(r#match::Column::DivisionId.eq(division_id));

        Self::get_match_data(db, Some(filter)).await
    }

    pub async fn delete_ko_matches_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<(), DbErr> {
        r#match::Entity::delete_many()
            .filter(r#match::Column::MatchType.eq("ko"))
            .filter(r#match::Column::DivisionId.eq(division_id))
            .exec(db)
            .await?;

        Ok(())
    }

    pub async fn get_matches_by_division_id_not_done(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        let filter = Condition::all()
            .add(r#match::Column::DivisionId.eq(division_id))
            .add(r#match::Column::Done.eq(false));
        Self::get_match_data(db, Some(filter)).await
    }

    pub async fn get_matches_by_division_id_done(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<
        Vec<(
            r#match::Model,
            Option<player::Model>,
            Option<player::Model>,
            Option<group::Model>,
            Option<division::Model>,
            Vec<set::Model>,
        )>,
        DbErr,
    > {
        let filter = Condition::all()
            .add(r#match::Column::DivisionId.eq(division_id))
            .add(r#match::Column::Done.eq(true));
        Self::get_match_data(db, Some(filter)).await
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

    pub async fn remove_all_players_from_ko_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<(), DbErr> {
        let existing_matches = r#match::Entity::find()
            .filter(r#match::Column::MatchType.eq("ko"))
            .filter(r#match::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        for existing_match in existing_matches {
            let mut match_active_model: r#match::ActiveModel = existing_match.into();

            match_active_model.player1 = ActiveValue::Set(None);
            match_active_model.player2 = ActiveValue::Set(None);
            match_active_model.save(db).await?;
        }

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
            match_active_model.done = Set(form_data.done);
            match_active_model.winner = Set(form_data.winner);
            match_active_model.round = Set(form_data.round);
            match_active_model.match_type = Set(form_data.match_type);
            match_active_model.parent_match_id = Set(form_data.parent_match_id);

            match_active_model.save(db).await
        } else {
            Err(DbErr::RecordNotFound(format!(
                "No match found with id: {}",
                id
            )))
        }
    }

    pub async fn count_all_group_matches_by_division_id_not_done(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<u64, DbErr> {
        let count = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .filter(r#match::Column::Done.eq(false))
            .filter(r#match::Column::GroupId.is_not_null())
            .count(db)
            .await?;

        Ok(count)
    }
}
