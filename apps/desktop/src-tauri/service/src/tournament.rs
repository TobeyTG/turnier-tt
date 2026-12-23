use ::entity::tournament;
use sea_orm::*;
use uuid::Uuid;

pub struct TournamentService;

impl TournamentService {
    pub async fn get_tournament(
        db: &DatabaseConnection,
    ) -> Result<Option<tournament::Model>, DbErr> {
        tournament::Entity::find().one(db).await
    }

    pub async fn keep_live_secret(
        db: &DatabaseConnection,
        before: &tournament::Model,
    ) -> Result<(), DbErr> {
        tournament::Entity::update_many()
            .col_expr(
                tournament::Column::LiveSecret,
                before.live_secret.clone().into(),
            )
            .filter(tournament::Column::Uuid.eq(before.uuid))
            .exec(db)
            .await?;
        Ok(())
    }

    pub async fn create_or_update_tournament(
        db: &DatabaseConnection,
        form_data: tournament::Model,
    ) -> Result<tournament::ActiveModel, DbErr> {
        if let Some(existing_tournament) = tournament::Entity::find().one(db).await? {
            let existing_self_scoring = existing_tournament.self_scoring;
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
                // Rewrites nothing, but the sync triggers send every player again, now with the PIN.
                db.execute_unprepared("UPDATE player SET pin = pin").await?;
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
