use sea_orm::ConnectionTrait;
use sea_orm::DatabaseConnection;
use sea_orm::DbBackend;
use sea_orm::DbErr;
use sea_orm::Statement;

pub async fn create_triggers(db: &DatabaseConnection) -> std::result::Result<(), DbErr> {
    let division_trigger = "
        CREATE TRIGGER IF NOT EXISTS log_division_insert
        AFTER INSERT ON \"division\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'division',
                'INSERT',
                json_object(
                    'id', NEW.id,
                    'name', NEW.name,
                    'division_type', NEW.division_type,
                    'gender', NEW.gender,
                    'birth_year_from', NEW.birth_year_from,
                    'birth_year_till', NEW.birth_year_till,
                    'date', NEW.date,
                    'time', NEW.time,
                    'ttr_from', NEW.ttr_from,
                    'ttr_until', NEW.ttr_until,
                    'win_sets', NEW.win_sets,
                    'start_money', NEW.start_money,
                    'late_registration_fee', NEW.late_registration_fee,
                    'winning_points', NEW.winning_points,
                    'ko_rounds', NEW.ko_rounds,
                    'play_out_third_place', NEW.play_out_third_place,
                    'play_out_all_ko_places', NEW.play_out_all_ko_places,
                    'ko_troust_round', NEW.ko_troust_round,
                    'qualifying_places', NEW.qualifying_places
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_division_update
        AFTER UPDATE ON \"division\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'division',
                'UPDATE',
                json_object(
                    'id', NEW.id,
                    'name', NEW.name,
                    'division_type', NEW.division_type,
                    'gender', NEW.gender,
                    'birth_year_from', NEW.birth_year_from,
                    'birth_year_till', NEW.birth_year_till,
                    'date', NEW.date,
                    'time', NEW.time,
                    'ttr_from', NEW.ttr_from,
                    'ttr_until', NEW.ttr_until,
                    'win_sets', NEW.win_sets,
                    'start_money', NEW.start_money,
                    'late_registration_fee', NEW.late_registration_fee,
                    'winning_points', NEW.winning_points,
                    'ko_rounds', NEW.ko_rounds,
                    'play_out_third_place', NEW.play_out_third_place,
                    'play_out_all_ko_places', NEW.play_out_all_ko_places,
                    'ko_troust_round', NEW.ko_troust_round,
                    'qualifying_places', NEW.qualifying_places
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_division_delete
        AFTER DELETE ON \"division\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'division',
                'DELETE',
                json_object(
                    'id', OLD.id,
                    'name', OLD.name,
                    'division_type', OLD.division_type,
                    'gender', OLD.gender,
                    'birth_year_from', OLD.birth_year_from,
                    'birth_year_till', OLD.birth_year_till,
                    'date', OLD.date,
                    'time', OLD.time,
                    'ttr_from', OLD.ttr_from,
                    'ttr_until', OLD.ttr_until,
                    'win_sets', OLD.win_sets,
                    'start_money', OLD.start_money,
                    'late_registration_fee', OLD.late_registration_fee,
                    'winning_points', OLD.winning_points,
                    'ko_rounds', OLD.ko_rounds,
                    'play_out_third_place', OLD.play_out_third_place,
                    'play_out_all_ko_places', OLD.play_out_all_ko_places,
                    'ko_troust_round', OLD.ko_troust_round,
                    'qualifying_places', OLD.qualifying_places
                )
            );
        END;
    "
    .to_string();

    let set_trigger = "
        CREATE TRIGGER IF NOT EXISTS log_set_insert
        AFTER INSERT ON \"set\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'set',
                'INSERT',
                json_object(
                    'id', NEW.id,
                    'match_id', NEW.match_id,
                    'set_number', NEW.set_number,
                    'player1_score', NEW.player1_score,
                    'player2_score', NEW.player2_score
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_set_update
        AFTER UPDATE ON \"set\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'set',
                'UPDATE',
                json_object(
                    'id', NEW.id,
                    'match_id', NEW.match_id,
                    'set_number', NEW.set_number,
                    'player1_score', NEW.player1_score,
                    'player2_score', NEW.player2_score
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_set_delete
        AFTER DELETE ON \"set\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'set',
                'DELETE',
                json_object(
                    'id', OLD.id,
                    'match_id', OLD.match_id,
                    'set_number', OLD.set_number,
                    'player1_score', OLD.player1_score,
                    'player2_score', OLD.player2_score
                )
            );
        END;
    "
    .to_string();

    let player_trigger = "
        DROP TRIGGER IF EXISTS log_player_insert;
        DROP TRIGGER IF EXISTS log_player_update;
        DROP TRIGGER IF EXISTS log_player_delete;
        CREATE TRIGGER IF NOT EXISTS log_player_insert
        AFTER INSERT ON \"player\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'player',
                'INSERT',
                json_object(
                    'id', NEW.id,
                    'first_name', NEW.first_name,
                    'last_name', NEW.last_name,
                    'club', NEW.club,
                    'birth_year', NEW.birth_year,
                    'ttr', NEW.ttr,
                    'gender', NEW.gender,
                    'pin', NEW.pin
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_player_update
        AFTER UPDATE ON \"player\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'player',
                'UPDATE',
                 json_object(
                    'id', NEW.id,
                    'first_name', NEW.first_name,
                    'last_name', NEW.last_name,
                    'club', NEW.club,
                    'birth_year', NEW.birth_year,
                    'ttr', NEW.ttr,
                    'gender', NEW.gender,
                    'pin', NEW.pin
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_player_delete
        AFTER DELETE ON \"player\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'player',
                'DELETE',
                 json_object(
                    'id', OLD.id,
                    'first_name', OLD.first_name,
                    'last_name', OLD.last_name,
                    'club', OLD.club,
                    'birth_year', OLD.birth_year,
                    'ttr', OLD.ttr,
                    'gender', OLD.gender
                )
            );
        END;
    "
    .to_string();

    let player_division_trigger = "
        DROP TRIGGER IF EXISTS log_player_division_insert;
        DROP TRIGGER IF EXISTS log_player_division_update;
        DROP TRIGGER IF EXISTS log_player_division_delete;
        CREATE TRIGGER IF NOT EXISTS log_player_division_insert
        AFTER INSERT ON \"player_division\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'player_division',
                'INSERT',
                json_object(
                    'player_id', NEW.player_id,
                    'division_id', NEW.division_id,
                    'partner_id', NEW.partner_id
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_player_division_update
        AFTER UPDATE ON \"player_division\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'player_division',
                'UPDATE',
                json_object(
                    'player_id', NEW.player_id,
                    'division_id', NEW.division_id,
                    'partner_id', NEW.partner_id
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_player_division_delete
        AFTER DELETE ON \"player_division\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'player_division',
                'DELETE',
                json_object(
                    'player_id', OLD.player_id,
                    'division_id', OLD.division_id
                )
            );
        END;
    "
    .to_string();

    // Dropped first so databases created before a column was added get the new payload.
    let match_trigger = "
        DROP TRIGGER IF EXISTS log_match_insert;
        DROP TRIGGER IF EXISTS log_match_update;
        DROP TRIGGER IF EXISTS log_match_delete;

        CREATE TRIGGER IF NOT EXISTS log_match_insert
        AFTER INSERT ON \"match\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'match',
                'INSERT',
                json_object(
                    'id', NEW.id,
                    'group_id', NEW.group_id,
                    'player1', NEW.player1,
                    'player2', NEW.player2,
                    'division_id', NEW.division_id,
                    'match_date', NEW.match_date,
                    'table_name', NEW.table_name,
                    'match_type', NEW.match_type,
                    'winner', NEW.winner,
                    'parent_match_id', NEW.parent_match_id,
                    'round', NEW.round,
                    'done', NEW.done,
                    'place', NEW.place,
                    'walkover', NEW.walkover,
                    'bracket', NEW.bracket
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_match_update
        AFTER UPDATE ON \"match\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'match',
                'UPDATE',
                   json_object(
                    'id', NEW.id,
                    'group_id', NEW.group_id,
                    'player1', NEW.player1,
                    'player2', NEW.player2,
                    'division_id', NEW.division_id,
                    'match_date', NEW.match_date,
                    'table_name', NEW.table_name,
                    'match_type', NEW.match_type,
                    'winner', NEW.winner,
                    'parent_match_id', NEW.parent_match_id,
                    'round', NEW.round,
                    'done', NEW.done,
                    'place', NEW.place,
                    'walkover', NEW.walkover,
                    'bracket', NEW.bracket
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_match_delete
        AFTER DELETE ON \"match\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'match',
                'DELETE',
                   json_object(
                    'id', OLD.id,
                    'group_id', OLD.group_id,
                    'player1', OLD.player1,
                    'player2', OLD.player2,
                    'division_id', OLD.division_id,
                    'match_date', OLD.match_date,
                    'table_name', OLD.table_name,
                    'match_type', OLD.match_type,
                    'winner', OLD.winner,
                    'parent_match_id', OLD.parent_match_id,
                    'round', OLD.round,
                    'done', OLD.done,
                    'place', OLD.place,
                    'walkover', OLD.walkover,
                    'bracket', OLD.bracket
                )
            );
        END;
    "
    .to_string();

    let group_trigger = "
        CREATE TRIGGER IF NOT EXISTS log_group_insert
        AFTER INSERT ON \"group\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'group',
                'INSERT',
                json_object(
                    'id', NEW.id,
                    'name', NEW.name,
                    'division_id', NEW.division_id
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_group_update
        AFTER UPDATE ON \"group\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'group',
                'UPDATE',
                json_object(
                    'id', NEW.id,
                    'name', NEW.name,
                    'division_id', NEW.division_id
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_group_delete
        AFTER DELETE ON \"group\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'group',
                'DELETE',
                json_object(
                    'id', OLD.id,
                    'name', OLD.name,
                    'division_id', OLD.division_id
                )
            );
        END;
    "
    .to_string();

    let group_player_trigger = "
        CREATE TRIGGER IF NOT EXISTS log_group_player_insert
        AFTER INSERT ON \"group_player\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'group_player',
                'INSERT',
                json_object(
                    'group_id', NEW.group_id,
                    'player_id', NEW.player_id
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_group_player_update
        AFTER UPDATE ON \"group_player\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'group_player',
                'UPDATE',
                json_object(
                    'group_id', NEW.group_id,
                    'player_id', NEW.player_id
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_group_player_delete
        AFTER DELETE ON \"group_player\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'group_player',
                'DELETE',
                json_object(
                    'group_id', OLD.group_id,
                    'player_id', OLD.player_id
                )
            );
        END;
    "
    .to_string();

    let tournament_trigger = "
    DROP TRIGGER IF EXISTS log_tournament_insert;
        DROP TRIGGER IF EXISTS log_tournament_update;
        DROP TRIGGER IF EXISTS log_tournament_delete;
        CREATE TRIGGER IF NOT EXISTS log_tournament_insert
    AFTER INSERT ON \"tournament\"
    BEGIN
    INSERT INTO event (destination_table, method, data)
    VALUES (
        'tournament',
        'INSERT',
        json_object(
            'id', NEW.id,
             'uuid', lower(substr(hex(NEW.uuid), 1, 8)) || '-' ||
                     lower(substr(hex(NEW.uuid), 9, 4)) || '-' ||
                     lower(substr(hex(NEW.uuid), 13, 4)) || '-' ||
                     lower(substr(hex(NEW.uuid), 17, 4)) || '-' ||
                     lower(substr(hex(NEW.uuid), 21, 12)),
            'name', NEW.name,
            'place', NEW.place,
            'print_on_shout', NEW.print_on_shout,
            'sync_data', NEW.sync_data,
            'printer', NEW.printer,
            'self_scoring', NEW.self_scoring
        )
    );
    END;

    CREATE TRIGGER IF NOT EXISTS log_tournament_update
    AFTER UPDATE ON \"tournament\"
    BEGIN
    INSERT INTO event (destination_table, method, data)
    VALUES (
        'tournament',
        'UPDATE',
        json_object(
            'id', NEW.id,
             'uuid', lower(substr(hex(NEW.uuid), 1, 8)) || '-' ||
                     lower(substr(hex(NEW.uuid), 9, 4)) || '-' ||
                     lower(substr(hex(NEW.uuid), 13, 4)) || '-' ||
                     lower(substr(hex(NEW.uuid), 17, 4)) || '-' ||
                     lower(substr(hex(NEW.uuid), 21, 12)),
            'name', NEW.name,
            'place', NEW.place,
            'print_on_shout', NEW.print_on_shout,
            'sync_data', NEW.sync_data,
            'printer', NEW.printer,
            'self_scoring', NEW.self_scoring
        )
    );
    END;

    CREATE TRIGGER IF NOT EXISTS log_tournament_delete
    AFTER DELETE ON \"tournament\"
    BEGIN
    INSERT INTO event (destination_table, method, data)
    VALUES (
        'tournament',
        'DELETE',
        json_object(
            'id', OLD.id,
             'uuid', lower(substr(hex(OLD.uuid), 1, 8)) || '-' ||
                     lower(substr(hex(OLD.uuid), 9, 4)) || '-' ||
                     lower(substr(hex(OLD.uuid), 13, 4)) || '-' ||
                     lower(substr(hex(OLD.uuid), 17, 4)) || '-' ||
                     lower(substr(hex(OLD.uuid), 21, 12)),
            'name', OLD.name,
            'place', OLD.place,
            'print_on_shout', OLD.print_on_shout,
            'sync_data', OLD.sync_data,
            'printer', OLD.printer
        )
    );
    END"
    .to_string();

    let team_game_trigger = "
        CREATE TRIGGER IF NOT EXISTS log_team_game_insert
        AFTER INSERT ON \"team_game\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES (
                'team_game',
                'INSERT',
                json_object(
                    'id', NEW.id,
                    'match_id', NEW.match_id,
                    'number', NEW.number,
                    'sets', NEW.sets,
                    'winner', NEW.winner,
                    'home', NEW.home,
                    'away', NEW.away
                )
            );
        END;

        CREATE TRIGGER IF NOT EXISTS log_team_game_delete
        AFTER DELETE ON \"team_game\"
        BEGIN
            INSERT INTO event (destination_table, method, data)
            VALUES ('team_game', 'DELETE', json_object('id', OLD.id));
        END;
    "
    .to_string();

    let triggers = vec![
        division_trigger,
        set_trigger,
        player_trigger,
        player_division_trigger,
        match_trigger,
        group_trigger,
        group_player_trigger,
        tournament_trigger,
        team_game_trigger,
    ];

    for trigger in triggers {
        match db
            .execute_raw(Statement::from_string(DbBackend::Sqlite, trigger))
            .await
        {
            Ok(_) => {}
            Err(err) => {
                println!("Error executing trigger: {}", err);
                return Err(err);
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use migration::{Migrator, MigratorTrait};
    use sea_orm::{ConnectionTrait, Database};

    #[tokio::test]
    async fn match_events_carry_the_placement_and_triggers_can_be_reinstalled() {
        let db = Database::connect("sqlite::memory:").await.unwrap();
        Migrator::up(&db, None).await.unwrap();
        create_triggers(&db).await.unwrap();
        create_triggers(&db).await.unwrap();
        db.execute_unprepared(
            "INSERT INTO division (name, division_type) VALUES ('D', 'single');
             INSERT INTO \"match\" (division_id, match_type, done, place) VALUES (1, 'ko', 0, 5);",
        )
        .await
        .unwrap();
        let row = db
            .query_one_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT data FROM event WHERE destination_table = 'match'",
            ))
            .await
            .unwrap()
            .unwrap();
        let data: String = row.try_get("", "data").unwrap();
        assert!(data.contains("\"place\":5"), "{data}");
    }

    #[tokio::test]
    async fn team_games_reach_live_with_their_players() {
        let db = Database::connect("sqlite::memory:").await.unwrap();
        Migrator::up(&db, None).await.unwrap();
        create_triggers(&db).await.unwrap();
        db.execute_unprepared(
            "INSERT INTO division (name, division_type) VALUES ('D', 'team');
             INSERT INTO \"match\" (division_id, match_type, done) VALUES (1, 'group', 0);
             INSERT INTO team_game (match_id, number, sets, winner, home, away)
             VALUES (1, 1, '11:7 11:5 11:3', 1, 'Anna Berg', 'Carl Dorn');
             DELETE FROM team_game;",
        )
        .await
        .unwrap();
        let rows = db
            .query_all_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT method, data FROM event WHERE destination_table = 'team_game' ORDER BY id",
            ))
            .await
            .unwrap();
        let data: String = rows[0].try_get("", "data").unwrap();
        assert!(data.contains("\"home\":\"Anna Berg\""), "{data}");
        let method: String = rows[1].try_get("", "method").unwrap();
        assert_eq!(method, "DELETE");
    }

    #[tokio::test]
    async fn the_next_edition_reaches_live_as_a_new_tournament_with_its_classes() {
        let db = Database::connect("sqlite::memory:").await.unwrap();
        Migrator::up(&db, None).await.unwrap();
        create_triggers(&db).await.unwrap();
        db.execute_unprepared(
            "INSERT INTO tournament (id, uuid, name, place, print_on_shout, sync_data, printer, table_number, sync_token)
             VALUES (1, randomblob(16), 'T', '', 0, 1, '', 8, '');
             INSERT INTO division (name, division_type) VALUES ('Herren', 'single'), ('Damen', 'single');
             INSERT INTO player (first_name, last_name, birth_year, ttr, gender) VALUES ('A', 'B', 2000, 1500, 'men');
             INSERT INTO event_consumer (latest_event_id) SELECT max(id) FROM event;",
        )
        .await
        .unwrap();

        service::GeneralService::start_next(&db).await.unwrap();

        let rows = db
            .query_all_raw(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT destination_table || ' ' || method AS e FROM event ORDER BY id",
            ))
            .await
            .unwrap();
        let events: Vec<String> = rows.iter().map(|r| r.try_get("", "e").unwrap()).collect();
        assert_eq!(
            events,
            ["tournament INSERT", "division INSERT", "division INSERT"]
        );
    }
}
