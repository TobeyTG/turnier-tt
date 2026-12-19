use crate::TournamentService;
use ::entity::tournament;
use sea_orm::*;
use uuid::Uuid;

pub struct GeneralService;

impl GeneralService {
    pub async fn truncate_all_tables(db: &DatabaseConnection) -> Result<String, String> {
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
            "DELETE FROM \"event_consumer\"",
            "DELETE FROM \"event\"",
        ];

        for query in queries {
            let stmt = Statement::from_string(db.get_database_backend(), query.to_owned());
            match db.execute_raw(stmt).await {
                Ok(_) => continue,
                Err(err) => return Err(format!("Failed to execute query '{}': {}", query, err)),
            }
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
            },
        )
        .await
        .expect("Failed to create default tournament");

        Ok("All tables truncated successfully".to_string())
    }
}
