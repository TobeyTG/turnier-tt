use crate::common;
use ::entity::{division, r#match, player, player_division, tournament};
use sea_orm::*;
use service::PlayerService;
use service::clicktt::{import, parse};

/// A participant file as click-TT writes it: ISO-8859-1, DTD, two Herren classes split by TTR,
/// a doubles class and a waiting list.
fn file() -> Vec<u8> {
    latin1(XML)
}

fn latin1(xml: &str) -> Vec<u8> {
    xml.chars()
        .map(|c| u8::try_from(u32::from(c)).unwrap())
        .collect()
}

const XML: &str = r#"<?xml version="1.0" encoding="ISO-8859-1"?>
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
        live_url: Set(String::new()),
        self_scoring: Set(false),
        clicktt_file: Set(None),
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
    assert!(again.withdrawn.is_empty());

    // Anna and the pair withdrew in click-TT; a player the desk added stays out of it.
    let walk_in = PlayerService::save(
        &db,
        None,
        player::Model {
            id: 0,
            first_name: "Vor".into(),
            last_name: "Ort".into(),
            club: None,
            birth_year: 2000,
            ttr: 1200,
            gender: "men".into(),
            start_number: None,
            paid: false,
            pin: None,
            clicktt: false,
            team: false,
            late: false,
            paid_amount: None,
            paid_at: None,
            pronunciation: None,
        },
        vec![first.id],
    )
    .await
    .unwrap();
    let later = XML
        .replace(
            r#"<player type="single" id="P2"><person firstname="Anna" lastname="Groß" birthyear="1999" sex="2" club-name="TSV Süd" ttr="1290"/></player>"#,
            "",
        )
        .replace("type=\"double\" id=\"P5\"", "type=\"double\" id=\"P5\" waiting-list-player=\"true\"");
    let withdrawn = import(&db, parse(&latin1(&later)).unwrap())
        .await
        .unwrap()
        .withdrawn;
    let names: Vec<&str> = withdrawn.iter().map(|w| w.name.as_str()).collect();
    assert_eq!(names, ["Anna Groß", "Jörg Bäcker / Kai Neu"]);
    assert!(withdrawn.iter().all(|w| !w.drawn));

    PlayerService::leave_division(&db, anna.id, first.id)
        .await
        .unwrap();
    let left: Vec<i32> = player_division::Entity::find()
        .filter(player_division::Column::DivisionId.eq(first.id))
        .all(&db)
        .await
        .unwrap()
        .into_iter()
        .map(|e| e.player_id)
        .collect();
    assert_eq!(left, [joerg.id, walk_in.id]);
}

#[test]
fn refuses_a_file_that_is_not_from_click_tt() {
    assert!(parse(b"<players/>").unwrap_err().contains("click-TT"));
    assert!(parse(b"not xml").is_err());
}

#[tokio::test]
async fn writes_the_results_back_into_the_click_tt_file() {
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
        live_url: Set(String::new()),
        self_scoring: Set(false),
        clicktt_file: Set(None),
        ..Default::default()
    }
    .insert(&db)
    .await
    .unwrap();
    assert!(
        service::clicktt::export(&db, false)
            .await
            .unwrap()
            .is_none()
    );
    import(&db, parse(&file()).unwrap()).await.unwrap();

    let division = division::Entity::find().one(&db).await.unwrap().unwrap();
    let id_of = |name: &'static str| {
        let db = &db;
        async move {
            player::Entity::find()
                .filter(player::Column::LastName.eq(name))
                .one(db)
                .await
                .unwrap()
                .unwrap()
                .id
        }
    };
    let (joerg, anna) = (id_of("Bäcker").await, id_of("Groß").await);
    let local = common::add_player(&db, "Lokal").await;
    let played = common::add_match(&db, division.id, "ko", (Some(anna), Some(joerg)), None).await;
    let unknown = common::add_match(&db, division.id, "ko", (Some(joerg), Some(local)), None).await;
    service::ResultService::enter_result(&db, played, "-9 7 -12 5 3")
        .await
        .unwrap();
    service::ResultService::enter_result(&db, unknown, "1 1 1")
        .await
        .unwrap();

    let export = service::clicktt::export(&db, false).await.unwrap().unwrap();
    assert_eq!((export.matches, export.skipped), (1, 1));
    assert!(
        export
            .xml
            .starts_with(r#"<?xml version="1.0" encoding="UTF-8"?>"#)
    );
    assert!(
        export.xml.contains("Wöllstadt"),
        "names survive the re-encoding"
    );

    let document = roxmltree::Document::parse_with_options(
        &export.xml,
        roxmltree::ParsingOptions {
            allow_dtd: true,
            ..Default::default()
        },
    )
    .unwrap();
    let competitions: Vec<_> = document
        .descendants()
        .filter(|n| n.has_tag_name("competition"))
        .collect();
    assert!(
        competitions
            .iter()
            .all(|c| c.children().any(|n| n.has_tag_name("matches"))),
        "every competition gets its <matches>, empty ones too"
    );
    let m = document
        .descendants()
        .find(|n| n.has_tag_name("match"))
        .unwrap();
    let attr = |name| m.attribute(name).unwrap();
    assert_eq!((attr("player-a"), attr("player-b")), ("P2", "P1"));
    assert_eq!((attr("set-a-1"), attr("set-b-1")), ("9", "11"));
    assert_eq!((attr("set-a-5"), attr("set-b-5")), ("11", "3"));
    assert_eq!((attr("set-a-6"), attr("set-a-7")), ("0", "0"));
    assert_eq!((attr("sets-a"), attr("sets-b")), ("3", "2"));
    assert_eq!((attr("matches-a"), attr("matches-b")), ("1", "0"));
    assert_eq!(attr("games-a"), (9 + 11 + 12 + 11 + 11).to_string());

    // The Endrunde is a class of its own; its matches belong to the competition, carried-over
    // ones only once.
    let endrunde = division::ActiveModel {
        name: Set(format!("{} – Endrunde", division.name)),
        carry_over_from: Set(Some(division.id)),
        ..Default::default()
    }
    .insert(&db)
    .await
    .unwrap()
    .id;
    let carried = common::add_match(&db, endrunde, "ko", (Some(anna), Some(joerg)), None).await;
    let fresh = common::add_match(&db, endrunde, "ko", (Some(joerg), Some(anna)), None).await;
    for m in [carried, fresh] {
        service::ResultService::enter_result(&db, m, "1 1 1")
            .await
            .unwrap();
    }
    r#match::ActiveModel {
        id: Unchanged(carried),
        carried_from: Set(Some(played)),
        ..Default::default()
    }
    .update(&db)
    .await
    .unwrap();
    let export = service::clicktt::export(&db, false).await.unwrap().unwrap();
    assert_eq!(export.matches, 2);
    division::ActiveModel {
        id: Unchanged(division.id),
        division_type: Set(Some("double".into())),
        ..Default::default()
    }
    .update(&db)
    .await
    .unwrap();
    let singles = service::clicktt::export(&db, true).await.unwrap().unwrap();
    assert_eq!(singles.matches, 0);
    assert!(export.xml.contains(r#"group="Endrunde KO Runde 0""#));
}

#[tokio::test]
async fn players_from_click_tt_keep_name_and_birth_year() {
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
        live_url: Set(String::new()),
        self_scoring: Set(false),
        clicktt_file: Set(None),
        ..Default::default()
    }
    .insert(&db)
    .await
    .unwrap();
    import(&db, parse(&file()).unwrap()).await.unwrap();
    let anna = player::Entity::find()
        .filter(player::Column::FirstName.eq("Anna"))
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert!(anna.clicktt);

    let edited = player::Model {
        first_name: "Hanna".into(),
        birth_year: 2000,
        ttr: 1400,
        ..anna.clone()
    };
    let saved = service::PlayerService::save(&db, Some(anna.id), edited, vec![])
        .await
        .unwrap();
    assert_eq!(
        (saved.first_name.as_str(), saved.birth_year),
        ("Anna", 1999)
    );
    assert_eq!(saved.ttr, 1400, "everything else can still change");
}
