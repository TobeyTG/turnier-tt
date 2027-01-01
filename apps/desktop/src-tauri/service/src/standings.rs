use crate::GroupPlayerService;
use ::entity::{group, r#match, player, set};
use domain::score::SetScore;
use domain::standings::{self, PlayedMatch, PlayerRecord};
use sea_orm::*;
use serde::Serialize;
use std::collections::HashMap;

#[derive(Clone, Debug, Serialize, specta::Type)]
pub struct GroupStanding {
    pub position: u32,
    pub player: player::Model,
    pub partner: Option<player::Model>,
    pub record: PlayerRecord,
}

pub struct StandingsService;

impl StandingsService {
    /// The group table, ranked by `domain::standings`. The draw order for full ties is by TTR.
    pub async fn group(
        db: &impl ConnectionTrait,
        group_id: i32,
    ) -> Result<Vec<GroupStanding>, DbErr> {
        let mut players = GroupPlayerService::players_in_group(db, group_id).await?;
        let partners = match group::Entity::find_by_id(group_id).one(db).await? {
            Some(g) => crate::PlayerDivisionService::partners(db, g.division_id).await?,
            None => HashMap::new(),
        };
        players.sort_by_key(|p| (std::cmp::Reverse(p.ttr), p.id));

        let matches = r#match::Entity::find()
            .filter(r#match::Column::GroupId.eq(group_id))
            .filter(r#match::Column::Done.eq(true))
            .all(db)
            .await?;
        let mut sets_by_match: HashMap<i32, Vec<SetScore>> = HashMap::new();
        for s in set::Entity::find()
            .filter(set::Column::MatchId.is_in(matches.iter().map(|m| m.id)))
            .order_by_asc(set::Column::SetNumber)
            .all(db)
            .await?
        {
            sets_by_match.entry(s.match_id).or_default().push(SetScore {
                player1: s.player1_score,
                player2: s.player2_score,
            });
        }
        let played: Vec<PlayedMatch> = matches
            .iter()
            .filter_map(|m| {
                Some(PlayedMatch {
                    player1: m.player1?,
                    player2: m.player2?,
                    sets: sets_by_match.remove(&m.id).unwrap_or_default(),
                })
            })
            .collect();

        let ids: Vec<i32> = players.iter().map(|p| p.id).collect();
        let mut by_id: HashMap<i32, player::Model> =
            players.into_iter().map(|p| (p.id, p)).collect();
        Ok(standings::standings(&ids, &played)
            .into_iter()
            .filter_map(|s| {
                Some(GroupStanding {
                    partner: partners.get(&s.player_id).cloned(),
                    position: s.position,
                    player: by_id.remove(&s.player_id)?,
                    record: s.record,
                })
            })
            .collect())
    }
}
