use ::entity::{division, group, group_player, r#match, player, player_division};
use sea_orm::*;
use serde::Serialize;
use std::collections::HashMap;

#[derive(Clone, Debug, Serialize, specta::Type)]
pub struct Participant {
    pub player: player::Model,
    /// Doubles and mixed: the partner; the pair is one participant.
    pub partner: Option<player::Model>,
    pub is_present: bool,
    pub set_position: Option<i32>,
    /// Withdrew (injury); remaining matches are lost by walkover.
    pub withdrawn: bool,
    /// Directly qualified for the KO stage: not drawn into a group.
    pub direct_ko: bool,
}

/// Doubles and mixed pairs are seeded by the sum of both TTRs.
pub fn entry_ttr(player: &player::Model, partner: Option<&player::Model>) -> i32 {
    player.ttr + partner.map_or(0, |p| p.ttr)
}

pub struct PlayerDivisionService;

impl PlayerDivisionService {
    /// Players (or pairs) of a division with their attendance and seeding, by seeding then TTR.
    pub async fn participants(
        db: &impl ConnectionTrait,
        division_id: i32,
    ) -> Result<Vec<Participant>, DbErr> {
        let partners = Self::partners(db, division_id).await?;
        let mut participants: Vec<Participant> = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .find_also_related(player::Entity)
            .all(db)
            .await?
            .into_iter()
            .filter_map(|(entry, player)| {
                let player = player?;
                Some(Participant {
                    partner: partners.get(&player.id).cloned(),
                    player,
                    is_present: entry.is_present.unwrap_or(false),
                    set_position: entry.set_position,
                    withdrawn: entry.withdrawn,
                    direct_ko: entry.direct_ko,
                })
            })
            .collect();
        participants.sort_by_key(|p| {
            (
                p.set_position.unwrap_or(i32::MAX),
                std::cmp::Reverse(entry_ttr(&p.player, p.partner.as_ref())),
            )
        });
        Ok(participants)
    }

    /// Partner of every paired player of a division, keyed by the registered player's id.
    pub async fn partners(
        db: &impl ConnectionTrait,
        division_id: i32,
    ) -> Result<HashMap<i32, player::Model>, DbErr> {
        Ok(Self::partners_in(db, [division_id])
            .await?
            .into_iter()
            .map(|((_, player_id), partner)| (player_id, partner))
            .collect())
    }

    /// Partners in several divisions, keyed by (division id, registered player id).
    pub async fn partners_in(
        db: &impl ConnectionTrait,
        division_ids: impl IntoIterator<Item = i32>,
    ) -> Result<HashMap<(i32, i32), player::Model>, DbErr> {
        let entries = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.is_in(division_ids))
            .filter(player_division::Column::PartnerId.is_not_null())
            .all(db)
            .await?;
        let partner_ids: Vec<i32> = entries.iter().filter_map(|e| e.partner_id).collect();
        let players: HashMap<i32, player::Model> = player::Entity::find()
            .filter(player::Column::Id.is_in(partner_ids))
            .all(db)
            .await?
            .into_iter()
            .map(|p| (p.id, p))
            .collect();
        Ok(entries
            .into_iter()
            .filter_map(|e| {
                Some((
                    (e.division_id, e.player_id),
                    players.get(&e.partner_id?)?.clone(),
                ))
            })
            .collect())
    }

    /// Marks a player (or pair) as directly qualified for the KO stage, or takes it back.
    pub async fn set_direct_ko(
        db: &DatabaseConnection,
        division_id: i32,
        player_id: i32,
        direct_ko: bool,
    ) -> Result<(), DbErr> {
        player_division::Entity::update_many()
            .col_expr(player_division::Column::DirectKo, direct_ko.into())
            .filter(player_division::Column::DivisionId.eq(division_id))
            .filter(player_division::Column::PlayerId.eq(player_id))
            .exec(db)
            .await?;
        Ok(())
    }

    /// Refuses to draw a doubles or mixed division while players are still without a partner.
    pub async fn ensure_paired(db: &impl ConnectionTrait, division_id: i32) -> Result<(), DbErr> {
        let division = find_division(db, division_id).await?;
        if !is_doubles(&division) {
            return Ok(());
        }
        let unpaired = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .filter(player_division::Column::PartnerId.is_null())
            .count(db)
            .await?;
        match unpaired {
            0 => Ok(()),
            1 => Err(DbErr::Custom("1 Spieler hat noch keinen Partner".into())),
            n => Err(DbErr::Custom(format!(
                "{n} Spieler haben noch keinen Partner"
            ))),
        }
    }

    /// Pairs two players registered in a doubles or mixed division. The partner's own
    /// registration becomes part of the player's.
    pub async fn pair(
        db: &DatabaseConnection,
        division_id: i32,
        player_id: i32,
        partner_id: i32,
    ) -> Result<(), DbErr> {
        if player_id == partner_id {
            return Err(DbErr::Custom(
                "Ein Spieler kann nicht mit sich selbst spielen".into(),
            ));
        }
        let txn = db.begin().await?;
        let division = find_division(&txn, division_id).await?;
        if !is_doubles(&division) {
            return Err(DbErr::Custom(
                "Paare gibt es nur im Doppel und Mixed".into(),
            ));
        }
        ensure_not_drawn(&txn, division_id).await?;
        let entry = single_entry(&txn, division_id, player_id).await?;
        let partner_entry = single_entry(&txn, division_id, partner_id).await?;
        if division.division_type.as_deref() == Some("mixed") {
            let genders: Vec<String> = player::Entity::find()
                .filter(player::Column::Id.is_in([player_id, partner_id]))
                .all(&txn)
                .await?
                .into_iter()
                .map(|p| p.gender)
                .collect();
            if !(genders.contains(&"men".to_string()) && genders.contains(&"woman".to_string())) {
                return Err(DbErr::Custom(
                    "Im Mixed spielt eine Frau mit einem Mann".into(),
                ));
            }
        }
        let is_present =
            entry.is_present.unwrap_or(false) && partner_entry.is_present.unwrap_or(false);
        partner_entry.delete(&txn).await?;
        let mut entry = entry.into_active_model();
        entry.partner_id = Set(Some(partner_id));
        entry.is_present = Set(Some(is_present));
        entry.update(&txn).await?;
        txn.commit().await
    }

    /// Splits a pair: the partner gets their own registration back.
    pub async fn unpair(
        db: &DatabaseConnection,
        division_id: i32,
        player_id: i32,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        ensure_not_drawn(&txn, division_id).await?;
        let entry = player_division::Entity::find_by_id((player_id, division_id))
            .one(&txn)
            .await?
            .ok_or_else(|| DbErr::RecordNotFound("Spieler ist nicht gemeldet".into()))?;
        let Some(partner_id) = entry.partner_id else {
            return Ok(());
        };
        player_division::ActiveModel {
            player_id: Set(partner_id),
            division_id: Set(division_id),
            is_present: Set(entry.is_present),
            set_position: Set(None),
            partner_id: Set(None),
            withdrawn: Set(false),
            direct_ko: Set(false),
        }
        .insert(&txn)
        .await?;
        let mut entry = entry.into_active_model();
        entry.partner_id = Set(None);
        entry.update(&txn).await?;
        txn.commit().await
    }

    pub async fn get_entries_by_player_id(
        db: &DatabaseConnection,
        player_id: i32,
    ) -> Result<Vec<player_division::Model>, DbErr> {
        player_division::Entity::find()
            .filter(player_division::Column::PlayerId.eq(player_id))
            .all(db)
            .await
    }

    pub async fn get_entries_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<player_division::Model>, DbErr> {
        player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await
    }

    pub async fn get_players_by_division_id(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<Vec<player::Model>, DbErr> {
        let players = player::Entity::find()
            .join_rev(
                JoinType::InnerJoin,
                player_division::Entity::belongs_to(player::Entity)
                    .from(player_division::Column::PlayerId)
                    .to(player::Column::Id)
                    .into(),
            )
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        Ok(players)
    }

    pub async fn update_entry(
        db: &DatabaseConnection,
        player_id: i32,
        division_id: i32,
        is_present: bool,
        set_position: Option<i32>,
    ) -> Result<(), DbErr> {
        let entry = player_division::Entity::find()
            .filter(player_division::Column::PlayerId.eq(player_id))
            .filter(player_division::Column::DivisionId.eq(division_id))
            .one(db)
            .await?;

        let entry = match entry {
            Some(t) => t,
            None => return Err(DbErr::Custom("Entry not found".to_string())),
        };

        let mut entry = entry.into_active_model();
        entry.is_present = Set(Some(is_present));
        entry.set_position = Set(set_position);

        entry.save(db).await?;

        Ok(())
    }

    pub async fn set_best_players(
        db: &DatabaseConnection,
        division_id: i32,
        count: i32,
    ) -> Result<(), DbErr> {
        let entries = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        for entry in entries {
            let mut entry = entry.into_active_model();
            entry.set_position = Set(None);
            entry.save(db).await?;
        }

        let entries = player::Entity::find()
            .join_rev(
                JoinType::InnerJoin,
                player_division::Entity::belongs_to(player::Entity)
                    .from(player_division::Column::PlayerId)
                    .to(player::Column::Id)
                    .into(),
            )
            .filter(player_division::Column::DivisionId.eq(division_id))
            .all(db)
            .await?;

        if entries.is_empty() {
            return Err(DbErr::Custom("No players found in division.".to_string()));
        }

        let partners = Self::partners(db, division_id).await?;
        let mut players_sorted = entries;
        players_sorted.sort_by_key(|p| std::cmp::Reverse(entry_ttr(p, partners.get(&p.id))));

        let players_to_update = if count == -1 {
            players_sorted
        } else {
            players_sorted
                .into_iter()
                .take(count as usize)
                .collect::<Vec<_>>()
        };

        for (position, player) in players_to_update.into_iter().enumerate() {
            let mut entry = player_division::Entity::find()
                .filter(player_division::Column::DivisionId.eq(division_id))
                .filter(player_division::Column::PlayerId.eq(player.id))
                .one(db)
                .await?
                .ok_or_else(|| {
                    DbErr::Custom(format!("Player {} not found in division.", player.id))
                })?
                .into_active_model();

            entry.set_position = Set(Some(position as i32 + 1));
            entry.save(db).await?;
        }

        Ok(())
    }
}

fn is_doubles(division: &division::Model) -> bool {
    matches!(division.division_type.as_deref(), Some("double" | "mixed"))
}

async fn find_division(db: &impl ConnectionTrait, id: i32) -> Result<division::Model, DbErr> {
    division::Entity::find_by_id(id)
        .one(db)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound(format!("No division found with id: {id}")))
}

/// A registration of its own, not already part of a pair.
async fn single_entry(
    db: &impl ConnectionTrait,
    division_id: i32,
    player_id: i32,
) -> Result<player_division::Model, DbErr> {
    let entry = player_division::Entity::find_by_id((player_id, division_id))
        .one(db)
        .await?
        .ok_or_else(|| {
            DbErr::Custom("Beide Spieler müssen in der Spielklasse gemeldet sein".into())
        })?;
    if entry.partner_id.is_some() {
        return Err(DbErr::Custom("Der Spieler hat schon einen Partner".into()));
    }
    Ok(entry)
}

/// Pairs are fixed once players are in groups or matches exist.
async fn ensure_not_drawn(db: &impl ConnectionTrait, division_id: i32) -> Result<(), DbErr> {
    let has_matches = r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .count(db)
        .await?
        > 0;
    let in_groups = group_player::Entity::find()
        .inner_join(group::Entity)
        .filter(group::Column::DivisionId.eq(division_id))
        .count(db)
        .await?
        > 0;
    if has_matches || in_groups {
        return Err(DbErr::Custom(
            "Die Spielklasse ist schon ausgelost; Paare lassen sich nicht mehr ändern".into(),
        ));
    }
    Ok(())
}
