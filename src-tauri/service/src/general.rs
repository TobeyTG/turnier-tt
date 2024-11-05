use sea_orm::*;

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
        ];

        for query in queries {
            let stmt = Statement::from_string(db.get_database_backend(), query.to_owned());
            match db.execute(stmt).await {
                Ok(_) => continue,
                Err(err) => return Err(format!("Failed to execute query '{}': {}", query, err)),
            }
        }

        Ok("All tables truncated successfully".to_string())
    }
}
