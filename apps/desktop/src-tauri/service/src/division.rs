use crate::StandingsService;
use ::entity::{division, group, r#match, player_division};
use sea_orm::*;

pub struct DivisionService;

impl DivisionService {
    pub async fn create_division(
        db: &DatabaseConnection,
        form_data: division::Model,
    ) -> Result<division::ActiveModel, DbErr> {
        division::ActiveModel {
            name: Set(form_data.name),
            division_type: Set(form_data.division_type),
            gender: Set(form_data.gender),
            birth_year_from: Set(form_data.birth_year_from),
            birth_year_till: Set(form_data.birth_year_till),
            ttr_from: Set(form_data.ttr_from),
            ttr_until: Set(form_data.ttr_until),
            date: Set(form_data.date),
            time: Set(form_data.time),
            win_sets: Set(form_data.win_sets),
            start_money: Set(form_data.start_money),
            late_registration_fee: Set(form_data.late_registration_fee),
            winning_points: Set(form_data.winning_points),
            ko_rounds: Set(form_data.ko_rounds),
            play_out_third_place: Set(form_data.play_out_third_place),
            play_out_all_ko_places: Set(form_data.play_out_all_ko_places),
            ko_troust_round: Set(form_data.ko_troust_round),
            qualifying_places: Set(form_data.qualifying_places),
            system: Set(form_data.system.clone()),
            final_rematch: Set(form_data.final_rematch),
            match_minutes: Set(form_data.match_minutes),
            team_system: Set(form_data.team_system),
            play_all: Set(form_data.play_all),
            phase: Set(Some(first_phase(&form_data.system).into())),
            ..Default::default()
        }
        .save(db)
        .await
    }

    pub async fn get_all_divisions(db: &DatabaseConnection) -> Result<Vec<division::Model>, DbErr> {
        division::Entity::find().all(db).await
    }

    pub async fn get_division_by_id(
        db: &DatabaseConnection,
        id: i32,
    ) -> Result<Option<division::Model>, DbErr> {
        division::Entity::find()
            .filter(division::Column::Id.eq(id))
            .one(db)
            .await
    }

    /// Starts a follow-up class from a finished group stage, like MKTT's Endrunde (the qualified
    /// players) or Trostrunde (the others): same settings, the players seeded by their group place,
    /// then group order, and marked present. Returns the new class's id.
    pub async fn create_follow_up(
        db: &DatabaseConnection,
        division_id: i32,
        consolation: bool,
    ) -> Result<i32, DbErr> {
        let txn = db.begin().await?;
        let source = division::Entity::find_by_id(division_id)
            .one(&txn)
            .await?
            .ok_or_else(|| {
                DbErr::RecordNotFound(format!("No division found with id: {division_id}"))
            })?;
        let groups = group::Entity::find()
            .filter(group::Column::DivisionId.eq(division_id))
            .order_by_asc(group::Column::Id)
            .all(&txn)
            .await?;
        let open = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .filter(r#match::Column::MatchType.eq("group"))
            .filter(r#match::Column::Done.eq(false))
            .count(&txn)
            .await?;
        if groups.is_empty() || open > 0 {
            return Err(DbErr::Custom(
                "Die Gruppenphase ist noch nicht abgeschlossen".into(),
            ));
        }
        let withdrawn: Vec<i32> = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .filter(player_division::Column::Withdrawn.eq(true))
            .all(&txn)
            .await?
            .into_iter()
            .map(|entry| entry.player_id)
            .collect();
        let places = Ord::max(source.qualifying_places.unwrap_or(2), 1) as u32;
        let mut entries = Vec::new();
        for (index, g) in groups.iter().enumerate() {
            for standing in StandingsService::group(&txn, g.id).await? {
                if (standing.position > places) == consolation
                    && !withdrawn.contains(&standing.player.id)
                {
                    entries.push((
                        standing.position,
                        index,
                        standing.player.id,
                        standing.partner.map(|p| p.id),
                    ));
                }
            }
        }
        if entries.len() < 2 {
            return Err(DbErr::Custom(
                "Zu wenige Spieler für eine eigene Spielklasse".into(),
            ));
        }
        entries.sort();

        let mut copy = source.clone().into_active_model().reset_all();
        copy.id = NotSet;
        copy.name = Set(format!(
            "{} – {}",
            source.name,
            if consolation {
                "Trostrunde"
            } else {
                "Endrunde"
            }
        ));
        copy.phase = Set(Some("group".into()));
        copy.certificates_printed = Set(false);
        copy.carry_over_from = Set(Some(division_id));
        // Paid with the Vorrunde.
        copy.start_money = Set(None);
        copy.late_registration_fee = Set(None);
        let created = copy.insert(&txn).await?;
        for (seed, (_, _, player_id, partner_id)) in entries.into_iter().enumerate() {
            player_division::ActiveModel {
                player_id: Set(player_id),
                division_id: Set(created.id),
                is_present: Set(Some(true)),
                set_position: Set(Some(seed as i32 + 1)),
                partner_id: Set(partner_id),
                withdrawn: Set(false),
                direct_ko: Set(false),
            }
            .insert(&txn)
            .await?;
        }
        txn.commit().await?;
        Ok(created.id)
    }

    pub async fn delete_division_by_id(
        db: &DatabaseConnection,
        id: i32,
    ) -> Result<DeleteResult, DbErr> {
        if let Some(division) = division::Entity::find()
            .filter(division::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let division_active_model: division::ActiveModel = division.into();

            division_active_model.delete(db).await
        } else {
            Err(DbErr::RecordNotFound(String::from("Division not found")))
        }
    }

    pub async fn update_by_id(
        db: &DatabaseConnection,
        id: i32,
        form_data: division::Model,
    ) -> Result<division::ActiveModel, DbErr> {
        let txn = db.begin().await?;
        if let Some(division) = division::Entity::find()
            .filter(division::Column::Id.eq(id))
            .one(&txn)
            .await?
        {
            // Systems do not mix: switching takes every match back, except that groups stay
            // between "groups with KO" and "groups only"; only the KO goes.
            let with_groups = |system: &str| matches!(system, "groups_ko" | "groups");
            let keeps_groups = with_groups(&division.system) && with_groups(&form_data.system);
            let switches = division.system != form_data.system && !keeps_groups;
            let drops_ko = division.system != form_data.system && keeps_groups;
            let mut division_active_model: division::ActiveModel = division.into();
            division_active_model.name = Set(form_data.name);
            division_active_model.division_type = Set(form_data.division_type);
            division_active_model.system = Set(form_data.system.clone());
            division_active_model.final_rematch = Set(form_data.final_rematch);
            division_active_model.match_minutes = Set(form_data.match_minutes);
            division_active_model.team_system = Set(form_data.team_system);
            division_active_model.play_all = Set(form_data.play_all);
            division_active_model.gender = Set(form_data.gender);
            division_active_model.birth_year_from = Set(form_data.birth_year_from);
            division_active_model.birth_year_till = Set(form_data.birth_year_till);
            division_active_model.ttr_from = Set(form_data.ttr_from);
            division_active_model.ttr_until = Set(form_data.ttr_until);
            division_active_model.date = Set(form_data.date);
            division_active_model.time = Set(form_data.time);
            division_active_model.win_sets = Set(form_data.win_sets);
            division_active_model.start_money = Set(form_data.start_money);
            division_active_model.late_registration_fee = Set(form_data.late_registration_fee);
            division_active_model.winning_points = Set(form_data.winning_points);
            division_active_model.ko_rounds = Set(form_data.ko_rounds);
            division_active_model.play_out_third_place = Set(form_data.play_out_third_place);
            division_active_model.play_out_all_ko_places = Set(form_data.play_out_all_ko_places);
            division_active_model.ko_troust_round = Set(form_data.ko_troust_round);
            if switches {
                r#match::Entity::delete_many()
                    .filter(r#match::Column::DivisionId.eq(id))
                    .exec(&txn)
                    .await?;
                group::Entity::delete_many()
                    .filter(group::Column::DivisionId.eq(id))
                    .exec(&txn)
                    .await?;
                division_active_model.phase = Set(Some(first_phase(&form_data.system).into()));
            }
            if drops_ko {
                r#match::Entity::delete_many()
                    .filter(r#match::Column::DivisionId.eq(id))
                    .filter(r#match::Column::MatchType.eq("ko"))
                    .exec(&txn)
                    .await?;
            }
            let saved = division_active_model.save(&txn).await?;
            txn.commit().await?;
            Ok(saved)
        } else {
            Err(DbErr::RecordNotFound(String::from("Division not found")))
        }
    }
}

pub(crate) fn first_phase(system: &str) -> &'static str {
    match system {
        "ko" | "double_ko" => "ko",
        "cup" => "cup",
        _ => "group",
    }
}
