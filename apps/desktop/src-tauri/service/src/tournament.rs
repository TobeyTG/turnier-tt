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

    pub async fn create_or_update_tournament(
        db: &DatabaseConnection,
        form_data: tournament::Model,
    ) -> Result<tournament::ActiveModel, DbErr> {
        if let Some(existing_tournament) = tournament::Entity::find().one(db).await? {
            let mut tournament: tournament::ActiveModel = existing_tournament.into();

            tournament.name = Set(form_data.name);
            tournament.place = Set(form_data.place);
            tournament.print_on_shout = Set(form_data.print_on_shout);
            tournament.printer = Set(form_data.printer);
            tournament.sync_data = Set(form_data.sync_data);
            tournament.table_number = Set(form_data.table_number);
            tournament.sync_token = Set(form_data.sync_token);

            tournament.save(db).await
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
                ..Default::default()
            }
            .save(db)
            .await
        }
    }
}
