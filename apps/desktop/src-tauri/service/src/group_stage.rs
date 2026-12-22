use crate::{GroupPlayerService, Participant, PlayerDivisionService, entry_ttr};
use ::entity::{division, group, group_player, r#match, player, player_division, set};
use domain::draw::{self, Entrant};
use rand::Rng;
use sea_orm::*;
use std::collections::HashSet;

pub struct GroupStageService;

impl GroupStageService {
    /// Replaces the division's groups with `group_count` empty groups and starts the group phase.
    pub async fn setup(
        db: &DatabaseConnection,
        division_id: i32,
        group_count: u32,
        qualifying_places: i32,
    ) -> Result<Vec<group::Model>, DbErr> {
        let txn = db.begin().await?;
        delete_groups(&txn, division_id).await?;
        let mut groups = Vec::new();
        for index in 0..group_count as usize {
            groups.push(
                group::ActiveModel {
                    name: Set(draw::group_name(index)),
                    division_id: Set(division_id),
                    ..Default::default()
                }
                .insert(&txn)
                .await?,
            );
        }
        let mut division: division::ActiveModel = find_division(&txn, division_id).await?.into();
        division.qualifying_places = Set(Some(qualifying_places));
        division.phase = Set(Some("group".into()));
        division.update(&txn).await?;
        txn.commit().await?;
        Ok(groups)
    }

    /// Draws all players of the division into its groups and creates the group matches.
    pub async fn draw(
        db: &DatabaseConnection,
        division_id: i32,
        rng: &mut impl Rng,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        let groups = groups_of(&txn, division_id).await?;
        if groups.is_empty() {
            return Err(DbErr::Custom("Es gibt noch keine Gruppen".into()));
        }
        PlayerDivisionService::ensure_paired(&txn, division_id).await?;
        clear_groups(&txn, &groups).await?;

        let partners = PlayerDivisionService::partners(&txn, division_id).await?;
        let entrants: Vec<Entrant> = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .filter(player_division::Column::DirectKo.eq(false))
            .find_also_related(player::Entity)
            .all(&txn)
            .await?
            .into_iter()
            .filter_map(|(entry, player)| {
                let player = player?;
                let partner = partners.get(&player.id);
                // A pair from two clubs is kept apart from neither.
                let club = match partner {
                    Some(p) if p.club != player.club => None,
                    _ => player.club.clone(),
                };
                Some(Entrant {
                    id: player.id,
                    club,
                    ttr: entry_ttr(&player, partner),
                    seed: entry.set_position,
                })
            })
            .collect();

        for (group, player_ids) in
            groups
                .iter()
                .zip(draw::draw_groups(&entrants, groups.len(), rng))
        {
            if !player_ids.is_empty() {
                group_player::Entity::insert_many(player_ids.iter().map(|&player_id| {
                    group_player::ActiveModel {
                        group_id: Set(group.id),
                        player_id: Set(player_id),
                    }
                }))
                .exec(&txn)
                .await?;
            }
            sync_matches(&txn, group).await?;
        }
        txn.commit().await
    }

    /// Puts a player into a group (moving them out of another group of the division)
    /// and creates their missing matches. Results already entered are kept.
    pub async fn add_player(
        db: &DatabaseConnection,
        group_id: i32,
        player_id: i32,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        let group = find_group(&txn, group_id).await?;
        for other in groups_of(&txn, group.division_id).await? {
            if other.id != group_id {
                remove_from_group(&txn, other.id, player_id).await?;
            }
        }
        let already_in = group_player::Entity::find_by_id((group_id, player_id))
            .one(&txn)
            .await?
            .is_some();
        if !already_in {
            group_player::ActiveModel {
                group_id: Set(group_id),
                player_id: Set(player_id),
            }
            .insert(&txn)
            .await?;
        }
        sync_matches(&txn, &group).await?;
        txn.commit().await
    }

    /// Takes a player out of a group together with their matches in it.
    pub async fn remove_player(
        db: &DatabaseConnection,
        group_id: i32,
        player_id: i32,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        remove_from_group(&txn, group_id, player_id).await?;
        txn.commit().await
    }

    /// Empties all groups of the division and deletes the group matches.
    pub async fn clear(db: &DatabaseConnection, division_id: i32) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        let groups = groups_of(&txn, division_id).await?;
        clear_groups(&txn, &groups).await?;
        txn.commit().await
    }

    pub async fn players_without_group(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<Participant>, DbErr> {
        let grouped: HashSet<i32> = group_player::Entity::find()
            .inner_join(group::Entity)
            .filter(group::Column::DivisionId.eq(division_id))
            .all(db)
            .await?
            .into_iter()
            .map(|gp| gp.player_id)
            .collect();
        Ok(PlayerDivisionService::participants(db, division_id)
            .await?
            .into_iter()
            .filter(|p| !p.direct_ko && !grouped.contains(&p.player.id))
            .collect())
    }

    pub async fn delete(db: &DatabaseConnection, division_id: i32) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        delete_groups(&txn, division_id).await?;
        txn.commit().await
    }
}

async fn find_division(txn: &DatabaseTransaction, id: i32) -> Result<division::Model, DbErr> {
    division::Entity::find_by_id(id)
        .one(txn)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound(format!("No division found with id: {id}")))
}

async fn find_group(txn: &DatabaseTransaction, id: i32) -> Result<group::Model, DbErr> {
    group::Entity::find_by_id(id)
        .one(txn)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound(format!("No group found with id: {id}")))
}

async fn groups_of(
    txn: &DatabaseTransaction,
    division_id: i32,
) -> Result<Vec<group::Model>, DbErr> {
    group::Entity::find()
        .filter(group::Column::DivisionId.eq(division_id))
        .order_by_asc(group::Column::Id)
        .all(txn)
        .await
}

async fn clear_groups(txn: &DatabaseTransaction, groups: &[group::Model]) -> Result<(), DbErr> {
    let ids: Vec<i32> = groups.iter().map(|g| g.id).collect();
    r#match::Entity::delete_many()
        .filter(r#match::Column::GroupId.is_in(ids.clone()))
        .exec(txn)
        .await?;
    group_player::Entity::delete_many()
        .filter(group_player::Column::GroupId.is_in(ids))
        .exec(txn)
        .await?;
    Ok(())
}

async fn delete_groups(txn: &DatabaseTransaction, division_id: i32) -> Result<(), DbErr> {
    let groups = groups_of(txn, division_id).await?;
    clear_groups(txn, &groups).await?;
    group::Entity::delete_many()
        .filter(group::Column::DivisionId.eq(division_id))
        .exec(txn)
        .await?;
    Ok(())
}

async fn remove_from_group(
    txn: &DatabaseTransaction,
    group_id: i32,
    player_id: i32,
) -> Result<(), DbErr> {
    group_player::Entity::delete_by_id((group_id, player_id))
        .exec(txn)
        .await?;
    r#match::Entity::delete_many()
        .filter(r#match::Column::GroupId.eq(group_id))
        .filter(
            Condition::any()
                .add(r#match::Column::Player1.eq(player_id))
                .add(r#match::Column::Player2.eq(player_id)),
        )
        .exec(txn)
        .await?;
    Ok(())
}

/// Adds the matches missing for a full round robin of the group's current players.
/// Existing matches, played or called to a table, stay as they are. In an Endrunde, players who
/// already met in its Vorrunde get that match, sets and all.
async fn sync_matches(txn: &DatabaseTransaction, group: &group::Model) -> Result<(), DbErr> {
    let existing: HashSet<(i32, i32)> = r#match::Entity::find()
        .filter(r#match::Column::GroupId.eq(group.id))
        .all(txn)
        .await?
        .into_iter()
        .filter_map(|m| Some(pair(m.player1?, m.player2?)))
        .collect();

    let mut players = GroupPlayerService::players_in_group(txn, group.id).await?;
    players.sort_by_key(|p| std::cmp::Reverse(p.ttr));
    let ids = draw::club_mates_first(
        &players
            .iter()
            .map(|p| (p.id, p.club.as_deref()))
            .collect::<Vec<_>>(),
    );
    let missing: Vec<r#match::ActiveModel> = draw::round_robin(&ids)
        .into_iter()
        .filter(|p| !existing.contains(&pair(p.player1, p.player2)))
        .map(|p| r#match::ActiveModel {
            player1: Set(Some(p.player1)),
            player2: Set(Some(p.player2)),
            division_id: Set(Some(group.division_id)),
            group_id: Set(Some(group.id)),
            match_type: Set("group".into()),
            round: Set(Some(p.round)),
            done: Set(false),
            ..Default::default()
        })
        .collect();
    let source = division::Entity::find_by_id(group.division_id)
        .one(txn)
        .await?
        .and_then(|d| d.carry_over_from);
    let mut fresh = Vec::new();
    for m in missing {
        let played = match source {
            Some(source) => {
                earlier_match(
                    txn,
                    source,
                    m.player1.clone().unwrap(),
                    m.player2.clone().unwrap(),
                )
                .await?
            }
            None => None,
        };
        let Some(played) = played else {
            fresh.push(m);
            continue;
        };
        let carried = r#match::ActiveModel {
            player1: Set(played.player1),
            player2: Set(played.player2),
            winner: Set(played.winner),
            done: Set(true),
            walkover: Set(played.walkover),
            finished_at: Set(played.finished_at),
            carried_from: Set(Some(played.id)),
            ..m
        }
        .insert(txn)
        .await?;
        let sets: Vec<set::ActiveModel> = set::Entity::find()
            .filter(set::Column::MatchId.eq(played.id))
            .all(txn)
            .await?
            .into_iter()
            .map(|s| set::ActiveModel {
                match_id: Set(carried.id),
                set_number: Set(s.set_number),
                player1_score: Set(s.player1_score),
                player2_score: Set(s.player2_score),
                ..Default::default()
            })
            .collect();
        if !sets.is_empty() {
            set::Entity::insert_many(sets).exec(txn).await?;
        }
    }
    if !fresh.is_empty() {
        r#match::Entity::insert_many(fresh).exec(txn).await?;
    }
    Ok(())
}

async fn earlier_match(
    txn: &DatabaseTransaction,
    division_id: i32,
    a: Option<i32>,
    b: Option<i32>,
) -> Result<Option<r#match::Model>, DbErr> {
    let (Some(a), Some(b)) = (a, b) else {
        return Ok(None);
    };
    r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("group"))
        .filter(r#match::Column::Done.eq(true))
        .filter(
            Condition::any()
                .add(
                    Condition::all()
                        .add(r#match::Column::Player1.eq(a))
                        .add(r#match::Column::Player2.eq(b)),
                )
                .add(
                    Condition::all()
                        .add(r#match::Column::Player1.eq(b))
                        .add(r#match::Column::Player2.eq(a)),
                ),
        )
        .one(txn)
        .await
}

fn pair(a: i32, b: i32) -> (i32, i32) {
    if a < b { (a, b) } else { (b, a) }
}
