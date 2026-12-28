use crate::triggers::create_triggers;
use migration::{Migrator, MigratorTrait};
use sea_orm::sqlx::{self, Connection, Row, SqliteConnection};
use sea_orm::{ConnectionTrait, Database, DatabaseConnection, DbBackend, DbErr, Statement};
use std::path::Path;

/// Writes a consistent copy of the open database to `path`, replacing the file.
pub async fn backup(db: &DatabaseConnection, path: &Path) -> Result<(), DbErr> {
    // The old file goes only once the new one is complete.
    let unfinished = path.with_extension("sqlite-neu");
    let _ = std::fs::remove_file(&unfinished);
    let written = async {
        db.execute_raw(Statement::from_sql_and_values(
            DbBackend::Sqlite,
            "VACUUM INTO ?",
            [unfinished.to_string_lossy().into_owned().into()],
        ))
        .await?;
        std::fs::rename(&unfinished, path)
            .map_err(|err| DbErr::Custom(format!("Sicherung nicht gespeichert: {err}")))
    }
    .await;
    if written.is_err() {
        let _ = std::fs::remove_file(&unfinished);
    }
    written
}

/// Replaces every table with the backup's rows, in one transaction. An older backup is migrated
/// first (on a temporary copy), so both schemas match column for column.
pub async fn restore(db: &DatabaseConnection, path: &Path) -> Result<(), DbErr> {
    let copy =
        std::env::temp_dir().join(format!("turnier-tt-restore-{}.sqlite", std::process::id()));
    std::fs::copy(path, &copy)
        .map_err(|e| DbErr::Custom(format!("Sicherung nicht lesbar: {e}")))?;
    let result = restore_from(db, &copy).await;
    let _ = std::fs::remove_file(&copy);
    result
}

async fn restore_from(db: &DatabaseConnection, copy: &Path) -> Result<(), DbErr> {
    let backup = Database::connect(format!("sqlite:{}", copy.display()))
        .await
        .map_err(|_| not_a_backup())?;
    let is_ours = backup
        .query_one_raw(Statement::from_string(
            DbBackend::Sqlite,
            "SELECT 1 FROM seaql_migrations LIMIT 1",
        ))
        .await
        .is_ok_and(|row| row.is_some());
    if !is_ours {
        return Err(not_a_backup());
    }
    Migrator::up(&backup, None).await.map_err(|_| {
        DbErr::Custom("Die Sicherung stammt aus einer neueren Turnier-TT-Version".into())
    })?;
    backup.close().await?;

    let mut conn = db
        .get_sqlite_connection_pool()
        .acquire()
        .await
        .map_err(sqlx_err)?;
    let triggers: Vec<String> =
        sqlx::query("SELECT name FROM sqlite_master WHERE type = 'trigger'")
            .fetch_all(&mut *conn)
            .await
            .map_err(sqlx_err)?
            .iter()
            .map(|row| row.get(0))
            .collect();
    for name in &triggers {
        exec(&mut conn, &format!("DROP TRIGGER \"{name}\"")).await?;
    }
    let copied = async {
        exec(&mut conn, "PRAGMA foreign_keys = OFF").await?;
        sqlx::query("ATTACH DATABASE ? AS backup")
            .bind(copy.to_string_lossy().into_owned())
            .execute(&mut *conn)
            .await
            .map_err(sqlx_err)?;
        copy_tables(&mut conn).await
    }
    .await;

    // Whatever failed above, the connection goes back to the pool with its checks and triggers.
    let _ = exec(&mut conn, "DETACH DATABASE backup").await;
    exec(&mut conn, "PRAGMA foreign_keys = ON").await?;
    drop(conn);
    create_triggers(db).await?;
    copied
}

async fn copy_tables(conn: &mut SqliteConnection) -> Result<(), DbErr> {
    let tables: Vec<String> = sqlx::query(
        "SELECT name FROM main.sqlite_master WHERE type = 'table'
         AND name NOT LIKE 'sqlite_%' AND name NOT IN ('seaql_migrations', 'roster')",
    )
    .fetch_all(&mut *conn)
    .await
    .map_err(sqlx_err)?
    .iter()
    .map(|row| row.get(0))
    .collect();
    let mut txn = conn.begin().await.map_err(sqlx_err)?;
    for table in &tables {
        exec(&mut txn, &format!("DELETE FROM main.\"{table}\"")).await?;
        exec(
            &mut txn,
            &format!("INSERT INTO main.\"{table}\" SELECT * FROM backup.\"{table}\""),
        )
        .await?;
    }
    txn.commit().await.map_err(sqlx_err)
}

/// `sql` is built from names in sqlite_master, never from user input.
async fn exec(conn: &mut SqliteConnection, sql: &str) -> Result<(), DbErr> {
    sqlx::raw_sql(sqlx::AssertSqlSafe(sql.to_owned()))
        .execute(conn)
        .await
        .map_err(sqlx_err)?;
    Ok(())
}

fn sqlx_err(err: sqlx::Error) -> DbErr {
    DbErr::Custom(format!("Wiederherstellen fehlgeschlagen: {err}"))
}

fn not_a_backup() -> DbErr {
    DbErr::Custom("Die Datei ist keine Turnier-TT-Sicherung".into())
}

const AUTO_KEEP: usize = 12;
/// Of the ones made before something is replaced. Counted apart, or an hour of work would push them out.
const REPLACED_KEEP: usize = 5;
const REPLACED: &str = "vorher-";
/// Counted apart as well: trying an update again and again must not push out what undoes a wrong restore.
const UPDATED_KEEP: usize = 2;
const UPDATED: &str = "update-";

pub fn auto_dir(app: &tauri::AppHandle) -> std::path::PathBuf {
    crate::data_dir(app).join("backups")
}

/// A backup before everything is replaced or deleted; `prune` the folder afterwards.
/// With seconds in its name, or it could overwrite the very file that is about to be restored.
pub async fn before_replacing(
    state: &crate::app_state::AppState,
) -> Result<std::path::PathBuf, DbErr> {
    backup_as(state, REPLACED).await
}

pub async fn before_update(
    state: &crate::app_state::AppState,
) -> Result<std::path::PathBuf, DbErr> {
    backup_as(state, UPDATED).await
}

async fn backup_as(
    state: &crate::app_state::AppState,
    prefix: &str,
) -> Result<std::path::PathBuf, DbErr> {
    let dir = auto_dir(&state.app);
    let _ = std::fs::create_dir_all(&dir);
    let name = chrono::Local::now().format("%Y-%m-%d-%H%M%S.sqlite");
    backup(&state.db, &dir.join(format!("{prefix}{name}"))).await?;
    Ok(dir)
}

/// Every 5 minutes with changes, a backup into `dir`; the newest 12 are kept. Only `auto-` files
/// are pruned: a manual backup saved into the same folder stays.
pub fn spawn_auto_backup(state: &crate::app_state::AppState, dir: std::path::PathBuf) {
    let db = state.db.clone();
    let mut changes = state.changes.subscribe();
    tauri::async_runtime::spawn(async move {
        let mut failed = false;
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(300)).await;
            if !failed && !changes.has_changed().unwrap_or(false) {
                continue;
            }
            changes.mark_unchanged();
            let _ = std::fs::create_dir_all(&dir);
            let name = chrono::Local::now().format("auto-%Y-%m-%d-%H%M.sqlite");
            failed = backup(&db, &dir.join(name.to_string())).await.is_err();
            if failed {
                eprintln!("Automatic backup failed, trying again in 5 minutes");
                continue;
            }
            prune(&dir);
        }
    });
}

/// `auto-…`, or `turnier-tt-YYYY-MM-DD-HHMM.sqlite` from older versions; manual ones have no time.
fn is_auto_backup(name: &str) -> bool {
    let old = name
        .strip_prefix("turnier-tt-")
        .and_then(|n| n.strip_suffix(".sqlite"))
        .is_some_and(|n| n.len() == 15 && n.bytes().filter(u8::is_ascii_digit).count() == 12);
    old || (name.starts_with("auto-") && name.ends_with(".sqlite"))
}

pub fn prune(dir: &Path) {
    keep_newest(dir, AUTO_KEEP, is_auto_backup);
    for (prefix, keep) in [(REPLACED, REPLACED_KEEP), (UPDATED, UPDATED_KEEP)] {
        keep_newest(dir, keep, |name| {
            name.starts_with(prefix) && name.ends_with(".sqlite")
        });
    }
}

fn keep_newest(dir: &Path, keep: usize, ours: impl Fn(&str) -> bool) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    let mut files: Vec<_> = entries
        .flatten()
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|name| ours(name))
        .collect();
    // By date and time, whichever prefix.
    files.sort_by_key(|name| {
        name.trim_start_matches("auto-")
            .trim_start_matches("turnier-tt-")
            .to_owned()
    });
    for old in files.iter().rev().skip(keep) {
        let _ = std::fs::remove_file(dir.join(old));
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn prune_keeps_the_newest() {
        let dir = std::env::temp_dir().join(format!("turnier-tt-prune-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        for i in 0..15 {
            std::fs::write(dir.join(format!("auto-2026-12-22-10{i:02}.sqlite")), "").unwrap();
        }
        for i in 0..7 {
            std::fs::write(dir.join(format!("vorher-2026-12-20-10000{i}.sqlite")), "").unwrap();
        }
        for i in 0..3 {
            std::fs::write(dir.join(format!("update-2026-12-20-10000{i}.sqlite")), "").unwrap();
        }
        std::fs::write(dir.join("turnier-tt-2026-12-22.sqlite"), "").unwrap();
        std::fs::write(dir.join("turnier-tt-2026-12-21-0900.sqlite"), "").unwrap();
        std::fs::write(dir.join("turnier-tt-2026-12-21-09-00.sqlite"), "").unwrap();
        super::prune(&dir);
        let mut left: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .map(|e| e.file_name().into_string().unwrap())
            .collect();
        left.sort();
        assert_eq!(
            left.len(),
            super::AUTO_KEEP + 2 + super::UPDATED_KEEP + super::REPLACED_KEEP
        );
        assert_eq!(
            left[super::AUTO_KEEP + 2],
            "update-2026-12-20-100001.sqlite"
        );
        assert_eq!(left[0], "auto-2026-12-22-1003.sqlite");
        assert_eq!(
            left[super::AUTO_KEEP + 2 + super::UPDATED_KEEP],
            "vorher-2026-12-20-100002.sqlite"
        );
        assert_eq!(left[super::AUTO_KEEP + 1], "turnier-tt-2026-12-22.sqlite");
        std::fs::remove_dir_all(dir).unwrap();
    }
}
