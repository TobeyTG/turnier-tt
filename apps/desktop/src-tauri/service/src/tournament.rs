use ::entity::{r#match, tournament};
use sea_orm::*;
use uuid::Uuid;

pub struct TournamentService;

impl TournamentService {
    pub async fn get_tournament(
        db: &DatabaseConnection,
    ) -> Result<Option<tournament::Model>, DbErr> {
        tournament::Entity::find().one(db).await
    }

    /// After a restore: the same tournament stays on Turnier-TT Live the way it was, with the same server and secret.
    pub async fn keep_live(
        db: &DatabaseConnection,
        before: &tournament::Model,
    ) -> Result<(), DbErr> {
        use tournament::Column;
        let kept = tournament::Entity::update_many()
            .col_expr(Column::LiveSecret, before.live_secret.clone().into())
            .col_expr(Column::LiveUrl, before.live_url.clone().into())
            .col_expr(Column::SyncToken, before.sync_token.clone().into())
            .col_expr(Column::SyncData, before.sync_data.into())
            .col_expr(Column::SelfScoring, before.self_scoring.into())
            .filter(tournament::Column::Uuid.eq(before.uuid))
            .exec(db)
            .await?;
        if kept.rows_affected > 0 && before.self_scoring {
            send_pins_again(db).await?;
        }
        Ok(())
    }

    pub async fn create_or_update_tournament(
        db: &DatabaseConnection,
        form_data: tournament::Model,
    ) -> Result<tournament::ActiveModel, DbErr> {
        if let Some(existing_tournament) = tournament::Entity::find().one(db).await? {
            let existing_self_scoring = existing_tournament.self_scoring;
            if form_data.table_number < existing_tournament.table_number {
                refuse_hiding_matches(db, form_data.table_number).await?;
            }
            let mut tournament: tournament::ActiveModel = existing_tournament.into();

            tournament.name = Set(form_data.name);
            tournament.place = Set(form_data.place);
            tournament.print_on_shout = Set(form_data.print_on_shout);
            tournament.printer = Set(form_data.printer);
            tournament.sync_data = Set(form_data.sync_data);
            tournament.table_number = Set(form_data.table_number);
            tournament.sync_token = Set(form_data.sync_token);
            tournament.live_url = Set(form_data.live_url.trim().to_string());
            let switched_on = form_data.self_scoring && !existing_self_scoring;
            tournament.self_scoring = Set(form_data.self_scoring);

            let saved = tournament.save(db).await?;
            if switched_on {
                send_pins_again(db).await?;
            }
            Ok(saved)
        } else {
            let id = Uuid::new_v4();
            tournament::ActiveModel {
                name: Set(form_data.name),
                place: Set(form_data.place),
                print_on_shout: Set(form_data.print_on_shout),
                printer: Set(form_data.printer),
                sync_data: Set(form_data.sync_data),
                uuid: Set(Some(id)),
                table_number: Set(form_data.table_number),
                sync_token: Set(form_data.sync_token),
                live_url: Set(form_data.live_url.trim().to_string()),
                self_scoring: Set(form_data.self_scoring),
                live_secret: Set(format!(
                    "{}{}",
                    Uuid::new_v4().simple(),
                    Uuid::new_v4().simple()
                )),
                ..Default::default()
            }
            .save(db)
            .await
        }
    }
}

/// Rewrites nothing, but the sync triggers send every player again, now with the PIN.
async fn send_pins_again(db: &DatabaseConnection) -> Result<(), DbErr> {
    db.execute_unprepared("UPDATE player SET pin = pin").await?;
    Ok(())
}

/// The hall shows no table beyond the number, so a match there would be gone from the screen.
async fn refuse_hiding_matches(db: &DatabaseConnection, tables: i32) -> Result<(), DbErr> {
    let highest = r#match::Entity::find()
        .filter(r#match::Column::Done.eq(false))
        .filter(r#match::Column::TableName.is_not_null())
        .all(db)
        .await?
        .into_iter()
        .filter_map(|m| m.table_name?.parse::<i32>().ok())
        .max();
    match highest {
        Some(table) if table > tables => Err(DbErr::Custom(format!(
            "An Tisch {table} läuft noch ein Spiel. Lege es zuerst an einen anderen Tisch."
        ))),
        _ => Ok(()),
    }
}
