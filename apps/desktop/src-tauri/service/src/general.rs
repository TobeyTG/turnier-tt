use crate::TournamentService;
use ::entity::{division, tournament};
use sea_orm::*;
use uuid::Uuid;

pub struct GeneralService;

impl GeneralService {
    /// Next year's edition: the classes and settings stay, players, draws and results go.
    /// Endrunden and Trostrunden go too, they come from a played Vorrunde.
    pub async fn start_next(db: &DatabaseConnection) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        for table in [
            "team_game",
            "team_lineup",
            "team_member",
            "set",
            "match",
            "plan_row",
            "group_player",
            "player_division",
            "player",
            "group",
        ] {
            txn.execute_raw(Statement::from_string(
                DbBackend::Sqlite,
                format!("DELETE FROM \"{table}\""),
            ))
            .await?;
        }
        division::Entity::delete_many()
            .filter(division::Column::CarryOverFrom.is_not_null())
            .exec(&txn)
            .await?;
        let divisions = division::Entity::find().all(&txn).await?;
        let tournament = tournament::Entity::find().one(&txn).await?;
        // Deleted and inserted again, so the log holds the new tournament and every class, which
        // Live has never seen. The log goes last, so the
        // deletes are not sent (Live keeps last year), and after its consumer, which points into it.
        for table in ["division", "tournament", "event_consumer", "event"] {
            txn.execute_raw(Statement::from_string(
                DbBackend::Sqlite,
                format!("DELETE FROM \"{table}\""),
            ))
            .await?;
        }
        if let Some(t) = tournament {
            let mut active = t.into_active_model().reset_all();
            active.uuid = Set(Some(Uuid::new_v4()));
            active.clicktt_file = Set(None);
            active.sync_data = Set(false);
            active.self_scoring = Set(false);
            tournament::Entity::insert(active)
                .exec_without_returning(&txn)
                .await?;
        }
        for d in divisions {
            let phase = crate::division::first_phase(&d.system);
            let mut active = d.into_active_model().reset_all();
            active.phase = Set(Some(phase.into()));
            active.certificates_printed = Set(false);
            division::Entity::insert(active)
                .exec_without_returning(&txn)
                .await?;
        }
        txn.commit().await
    }

    pub async fn truncate_all_tables(db: &DatabaseConnection) -> Result<(), DbErr> {
        let queries = vec![
            "DELETE FROM \"event_consumer\"",
            "DELETE FROM \"event\"",
            "DELETE FROM \"set\"",
            "DELETE FROM \"match\"",
            "DELETE FROM \"group_player\"",
            "DELETE FROM \"player_division\"",
            "DELETE FROM \"player\"",
            "DELETE FROM \"group\"",
            "DELETE FROM \"division\"",
            "DELETE FROM \"tournament\"",
            "DELETE FROM \"hall_table\"",
            "DELETE FROM \"plan_row\"",
            "DELETE FROM \"event_consumer\"",
            "DELETE FROM \"event\"",
        ];

        for query in queries {
            let stmt = Statement::from_string(db.get_database_backend(), query.to_owned());
            db.execute_raw(stmt).await?;
        }

        TournamentService::create_or_update_tournament(
            db,
            tournament::Model {
                id: 1,
                uuid: Some(Uuid::new_v4()),
                name: "".to_string(),
                sync_data: false,
                place: "".to_string(),
                print_on_shout: false,
                printer: "".to_string(),
                table_number: 10,
                sync_token: String::new(),
                live_url: String::new(),
                self_scoring: false,
                clicktt_file: None,
                live_secret: String::new(),
            },
        )
        .await?;

        Ok(())
    }
}
