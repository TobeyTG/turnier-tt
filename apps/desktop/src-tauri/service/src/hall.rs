use ::entity::hall_table;
use sea_orm::sea_query::{Expr, OnConflict};
use sea_orm::*;
use serde::Deserialize;
use std::collections::{HashMap, HashSet};

/// The largest hall that can be laid out, in both directions.
const GRID: i32 = 20;

#[derive(Clone, Copy, Debug, Deserialize, specta::Type)]
pub struct TablePosition {
    pub number: i32,
    pub column: i32,
    pub row: i32,
}

pub struct HallService;

impl HallService {
    /// Only tables that were locked or placed; every other one is free and in order.
    pub async fn tables(db: &impl ConnectionTrait) -> Result<Vec<hall_table::Model>, DbErr> {
        hall_table::Entity::find()
            .order_by_asc(hall_table::Column::Number)
            .all(db)
            .await
    }

    pub async fn set_locked(
        db: &DatabaseConnection,
        number: i32,
        locked: bool,
    ) -> Result<(), DbErr> {
        hall_table::Entity::insert(hall_table::ActiveModel {
            number: Set(number),
            locked: Set(locked),
            ..Default::default()
        })
        .on_conflict(
            OnConflict::column(hall_table::Column::Number)
                .update_column(hall_table::Column::Locked)
                .to_owned(),
        )
        .exec_without_returning(db)
        .await?;
        Ok(())
    }

    /// Puts one table on a cell; a table already there takes its old one. `shown` is the layout
    /// the user saw: it counts for tables that nobody has placed yet.
    pub async fn move_table(
        db: &DatabaseConnection,
        table: TablePosition,
        shown: Vec<TablePosition>,
    ) -> Result<(), DbErr> {
        // Locked for writing from the start, so a move at the same time cannot get lost.
        let txn = db
            .begin_with_options(TransactionOptions {
                sqlite_transaction_mode: Some(SqliteTransactionMode::Immediate),
                ..Default::default()
            })
            .await?;
        let mut cells: HashMap<i32, (i32, i32)> = Self::tables(&txn)
            .await?
            .into_iter()
            .filter_map(|t| Some((t.number, (t.grid_column?, t.grid_row?))))
            .collect();
        for p in shown {
            let cell = (p.column, p.row);
            if !cells.contains_key(&p.number) && !cells.values().any(|taken| *taken == cell) {
                cells.insert(p.number, cell);
            }
        }
        let to = (table.column, table.row);
        let from = cells.insert(table.number, to);
        let other = cells
            .iter()
            .find(|(number, cell)| **number != table.number && **cell == to)
            .map(|(number, _)| *number);
        if let (Some(other), Some(from)) = (other, from) {
            cells.insert(other, from);
        }
        let positions = cells
            .into_iter()
            .map(|(number, (column, row))| TablePosition {
                number,
                column,
                row,
            })
            .collect();
        save_layout(&txn, positions).await?;
        txn.commit().await
    }

    /// Replaces the layout of the hall; without positions the tables stand in order again.
    pub async fn arrange(
        db: &DatabaseConnection,
        positions: Vec<TablePosition>,
    ) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        save_layout(&txn, positions).await?;
        txn.commit().await
    }
}

async fn save_layout(
    txn: &DatabaseTransaction,
    positions: Vec<TablePosition>,
) -> Result<(), DbErr> {
    let mut cells = HashSet::new();
    for p in &positions {
        if !(0..GRID).contains(&p.column) || !(0..GRID).contains(&p.row) {
            return Err(DbErr::Custom(format!(
                "Tisch {} steht außerhalb der Halle",
                p.number
            )));
        }
        if !cells.insert((p.column, p.row)) {
            return Err(DbErr::Custom(format!(
                "Auf dem Platz von Tisch {} steht schon ein anderer",
                p.number
            )));
        }
    }
    hall_table::Entity::update_many()
        .col_expr(
            hall_table::Column::GridColumn,
            Expr::value(Option::<i32>::None),
        )
        .col_expr(
            hall_table::Column::GridRow,
            Expr::value(Option::<i32>::None),
        )
        .exec(txn)
        .await?;
    for p in positions {
        hall_table::Entity::insert(hall_table::ActiveModel {
            number: Set(p.number),
            locked: Set(false),
            grid_column: Set(Some(p.column)),
            grid_row: Set(Some(p.row)),
        })
        .on_conflict(
            OnConflict::column(hall_table::Column::Number)
                .update_columns([hall_table::Column::GridColumn, hall_table::Column::GridRow])
                .to_owned(),
        )
        .exec_without_returning(txn)
        .await?;
    }
    Ok(())
}
