use ::entity::roster;
use sea_orm::*;

pub struct RosterService;

impl RosterService {
    /// Replaces the whole list with `rows`.
    pub async fn replace(
        db: &DatabaseConnection,
        rows: Vec<roster::Model>,
    ) -> Result<usize, DbErr> {
        let txn = db.begin().await?;
        roster::Entity::delete_many().exec(&txn).await?;
        let count = rows.len();
        for chunk in rows.chunks(500) {
            roster::Entity::insert_many(chunk.iter().map(|r| roster::ActiveModel {
                first_name: Set(r.first_name.clone()),
                last_name: Set(r.last_name.clone()),
                club: Set(r.club.clone()),
                birth_year: Set(r.birth_year),
                ttr: Set(r.ttr),
                gender: Set(r.gender.clone()),
                ..Default::default()
            }))
            .exec(&txn)
            .await?;
        }
        txn.commit().await?;
        Ok(count)
    }

    pub async fn count(db: &DatabaseConnection) -> Result<u64, DbErr> {
        roster::Entity::find().count(db).await
    }

    /// Every word of `query` must be part of the first name, last name or club; best TTR first.
    pub async fn search(db: &DatabaseConnection, query: &str) -> Result<Vec<roster::Model>, DbErr> {
        let mut find = roster::Entity::find();
        for word in query.split_whitespace() {
            find = find.filter(
                Condition::any()
                    .add(roster::Column::FirstName.contains(word))
                    .add(roster::Column::LastName.contains(word))
                    .add(roster::Column::Club.contains(word)),
            );
        }
        find.order_by_desc(roster::Column::Ttr)
            .order_by_asc(roster::Column::LastName)
            .limit(20)
            .all(db)
            .await
    }
}
