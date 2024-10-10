use ::entity::division;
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
}
