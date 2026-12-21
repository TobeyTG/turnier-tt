mod common;

use ::entity::{division, player, player_division, tournament};
use sea_orm::*;
use service::clicktt::{import, parse};

/// A participant file as click-TT writes it: ISO-8859-1, DTD, two Herren classes split by TTR,
/// a doubles class and a waiting list.
fn file() -> Vec<u8> {
    let xml = r#"<?xml version="1.0" encoding="ISO-8859-1"?>
<!DOCTYPE tournament SYSTEM "http://www.datenautomaten.nu/dtd/nuLiga/TournamentPortal.dtd">
<tournament name="Herbstturnier Wöllstadt" start-date="2026-10-03" winning-sets="3" table-count="12">
  <tournament-location name="Sporthalle Nord" city="Wöllstadt"/>
  <competition competition-id="C1" age-group="Herren" type="Einzel" start-date="2026-10-03 09:30" ttr-from="0" ttr-to="1400" entry-fee="7.0" sex="male">
    <players>
      <player type="single" id="P1"><person firstname="Jörg" lastname="Bäcker" birthyear="1980" sex="1" club-name="TV Nord" ttr="1350"/></player>
      <player type="single" id="P2"><person firstname="Anna" lastname="Groß" birthyear="1999" sex="2" club-name="TSV Süd" ttr="1290"/></player>
      <player type="single" id="P3" waiting-list-player="true"><person firstname="Ole" lastname="Wartend" birthyear="2001" sex="1" ttr="1100"/></player>
    </players>
  </competition>
  <competition competition-id="C2" age-group="Herren" type="Einzel" start-date="2026-10-03 13:00" ttr-from="0" ttr-to="9999">
    <players>
      <player type="single" id="P4"><person firstname="Jörg" lastname="Bäcker" birthyear="1980" sex="1" club-name="TV Nord" ttr="1350"/></player>
    </players>
  </competition>
  <competition competition-id="C3" age-group="Herren" type="Doppel" start-date="2026-10-04 10:00">
    <players>
      <player type="double" id="P5">
        <person firstname="Jörg" lastname="Bäcker" birthyear="1980" sex="1" club-name="TV Nord" ttr="1350"/>
        <person firstname="Kai" lastname="Neu" birthyear="1990" sex="1" club-name="TV Nord" ttr="1500"/>
      </player>
    </players>
  </competition>
</tournament>"#;
    xml.chars()
        .map(|c| u8::try_from(u32::from(c)).unwrap())
        .collect()
}

#[tokio::test]
async fn takes_over_classes_players_and_pairs_from_click_tt() {
    let db = common::db().await;
    tournament::ActiveModel {
        id: Set(1),
        name: Set(String::new()),
        place: Set(String::new()),
        table_number: Set(10),
        sync_data: Set(false),
        print_on_shout: Set(false),
        printer: Set(String::new()),
        sync_token: Set(String::new()),
        self_scoring: Set(false),
        ..Default::default()
    }
    .insert(&db)
    .await
    .unwrap();

    let summary = import(&db, parse(&file()).unwrap()).await.unwrap();
    assert_eq!(summary.divisions_created, 3);
    assert_eq!(summary.players_created, 3);
    assert_eq!(summary.entries, 4);
    assert_eq!(
        summary.waiting_list,
        ["Ole Wartend (Herren Einzel bis 1400)"]
    );

    let names: Vec<String> = division::Entity::find()
        .order_by_asc(division::Column::Id)
        .all(&db)
        .await
        .unwrap()
        .into_iter()
        .map(|d| d.name)
        .collect();
    assert_eq!(
        names,
        ["Herren Einzel bis 1400", "Herren Einzel", "Herren Doppel"]
    );
    let first = division::Entity::find().one(&db).await.unwrap().unwrap();
    assert_eq!(
        (first.date.as_deref(), first.time.as_deref()),
        (Some("2026-10-03"), Some("09:30"))
    );
    assert_eq!(
        (first.ttr_until, first.start_money, first.win_sets),
        (Some(1400), Some(7), Some(3))
    );

    let joerg = player::Entity::find()
        .filter(player::Column::LastName.eq("Bäcker"))
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(joerg.first_name, "Jörg");
    let anna = player::Entity::find()
        .filter(player::Column::FirstName.eq("Anna"))
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(anna.gender, "woman");
    let pair = player_division::Entity::find()
        .filter(player_division::Column::PartnerId.is_not_null())
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(pair.player_id, joerg.id);

    let tournament = tournament::Entity::find().one(&db).await.unwrap().unwrap();
    assert_eq!(tournament.name, "Herbstturnier Wöllstadt");
    assert_eq!(tournament.place, "Sporthalle Nord, Wöllstadt");
    assert_eq!(tournament.table_number, 12);

    // The same file again, e.g. after late entries: nothing doubles.
    let again = import(&db, parse(&file()).unwrap()).await.unwrap();
    assert_eq!(
        (
            again.divisions_created,
            again.players_created,
            again.entries
        ),
        (0, 0, 0)
    );
}

#[test]
fn refuses_a_file_that_is_not_from_click_tt() {
    assert!(parse(b"<players/>").unwrap_err().contains("click-TT"));
    assert!(parse(b"not xml").is_err());
}
