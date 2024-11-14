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
            qualifying_places: Set(form_data.qualifying_places),
            phase: Set(Some("group".to_string())),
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

            division_active_model.delete(db).await?;
            Ok(DeleteResult { rows_affected: 1 })
        } else {
            Err(DbErr::RecordNotFound(String::from("Division not found")))
        }
    }

    pub async fn update_by_id(
        db: &DatabaseConnection,
        id: i32,
        form_data: division::Model,
    ) -> Result<division::ActiveModel, DbErr> {
        if let Some(division) = division::Entity::find()
            .filter(division::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let mut division_active_model: division::ActiveModel = division.into();
            division_active_model.name = Set(form_data.name);
            division_active_model.division_type = Set(form_data.division_type);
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
            division_active_model.qualifying_places = Set(form_data.qualifying_places);
            division_active_model.phase = Set(form_data.phase);
            division_active_model.save(db).await
        } else {
            Err(DbErr::RecordNotFound(String::from("Division not found")))
        }
    }

    pub async fn set_qualifying_places(
        db: &DatabaseConnection,
        id: i32,
        qualifying_places: i32,
    ) -> Result<division::ActiveModel, DbErr> {
        if let Some(division) = division::Entity::find()
            .filter(division::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let mut division_active_model: division::ActiveModel = division.into();
            division_active_model.qualifying_places = Set(Some(qualifying_places));
            division_active_model.save(db).await
        } else {
            Err(DbErr::RecordNotFound(String::from("Division not found")))
        }
    }

    pub async fn set_phase(
        db: &DatabaseConnection,
        id: i32,
        phase: String,
    ) -> Result<division::ActiveModel, DbErr> {
        if let Some(division) = division::Entity::find()
            .filter(division::Column::Id.eq(id))
            .one(db)
            .await?
        {
            let mut division_active_model: division::ActiveModel = division.into();
            division_active_model.phase = Set(Some(phase));
            division_active_model.save(db).await
        } else {
            Err(DbErr::RecordNotFound(String::from("Division not found")))
        }
    }
}
