use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, specta::Type)]
pub struct SetScore {
    pub player1: i32,
    pub player2: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename_all = "snake_case")]
pub enum Side {
    Player1,
    Player2,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, specta::Type)]
pub struct ScoreSheet {
    pub sets: Vec<SetScore>,
    pub winner: Option<Side>,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum ScoreError {
    #[error("Ungültiger Satz: {0}")]
    InvalidSet(String),
    #[error("Das Spiel war nach {0} Sätzen bereits entschieden")]
    TooManySets(usize),
    #[error("Noch kein Sieger: {0} Gewinnsätze nötig")]
    Undecided(u8),
}

impl SetScore {
    fn winner(self) -> Side {
        if self.player1 > self.player2 {
            Side::Player1
        } else {
            Side::Player2
        }
    }

    fn is_valid(self) -> bool {
        let (won, lost) = (
            self.player1.max(self.player2),
            self.player1.min(self.player2),
        );
        lost >= 0 && (won == 11 && lost <= 9 || won > 11 && won - lost == 2)
    }
}

/// Sets needed to win. The division setting `34` means 3 in groups and 4 in KO.
pub fn win_sets(setting: Option<i32>, is_ko: bool) -> u8 {
    match setting {
        Some(34) => {
            if is_ko {
                4
            } else {
                3
            }
        }
        Some(n @ 1..=7) => n as u8,
        _ => 3,
    }
}

/// One set in click-TT notation: `4` = 11:4, `-5` = 5:11, `12` = 14:12, `0` = 11:0, `-0` = 0:11.
/// The explicit form `11:4` is accepted too.
pub fn parse_set(token: &str) -> Result<SetScore, ScoreError> {
    let invalid = || ScoreError::InvalidSet(token.to_owned());
    let set = if let Some((a, b)) = token.split_once(':') {
        SetScore {
            player1: a.trim().parse().map_err(|_| invalid())?,
            player2: b.trim().parse().map_err(|_| invalid())?,
        }
    } else {
        let lost_by_player1 = token.starts_with('-');
        let digits = token.strip_prefix(['-', '+']).unwrap_or(token);
        if !digits.bytes().all(|b| b.is_ascii_digit()) {
            return Err(invalid());
        }
        let points: i32 = digits.parse().map_err(|_| invalid())?;
        let winner_points = if points < 10 { 11 } else { points + 2 };
        if lost_by_player1 {
            SetScore {
                player1: points,
                player2: winner_points,
            }
        } else {
            SetScore {
                player1: winner_points,
                player2: points,
            }
        }
    };
    if set.is_valid() {
        Ok(set)
    } else {
        Err(invalid())
    }
}

/// Parses a (possibly incomplete) result. Separators: space, comma, semicolon.
pub fn parse_sets(input: &str, win_sets: u8) -> Result<ScoreSheet, ScoreError> {
    let mut sheet = ScoreSheet {
        sets: Vec::new(),
        winner: None,
    };
    let (mut won1, mut won2) = (0u8, 0u8);
    for token in input.split([' ', ',', ';']).filter(|t| !t.is_empty()) {
        if sheet.winner.is_some() {
            return Err(ScoreError::TooManySets(sheet.sets.len()));
        }
        let set = parse_set(token)?;
        match set.winner() {
            Side::Player1 => won1 += 1,
            Side::Player2 => won2 += 1,
        }
        sheet.sets.push(set);
        if won1 == win_sets {
            sheet.winner = Some(Side::Player1);
        } else if won2 == win_sets {
            sheet.winner = Some(Side::Player2);
        }
    }
    Ok(sheet)
}

/// Parses a finished result: the winner must be decided.
pub fn parse_result(input: &str, win_sets: u8) -> Result<(Vec<SetScore>, Side), ScoreError> {
    let sheet = parse_sets(input, win_sets)?;
    match sheet.winner {
        Some(winner) => Ok((sheet.sets, winner)),
        None => Err(ScoreError::Undecided(win_sets)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn s(player1: i32, player2: i32) -> SetScore {
        SetScore { player1, player2 }
    }

    #[test]
    fn short_notation() {
        assert_eq!(parse_set("4"), Ok(s(11, 4)));
        assert_eq!(parse_set("-5"), Ok(s(5, 11)));
        assert_eq!(parse_set("9"), Ok(s(11, 9)));
        assert_eq!(parse_set("10"), Ok(s(12, 10)));
        assert_eq!(parse_set("-13"), Ok(s(13, 15)));
        assert_eq!(parse_set("0"), Ok(s(11, 0)));
        assert_eq!(parse_set("+0"), Ok(s(11, 0)));
        assert_eq!(parse_set("-0"), Ok(s(0, 11)));
    }

    #[test]
    fn explicit_notation() {
        assert_eq!(parse_set("11:7"), Ok(s(11, 7)));
        assert_eq!(parse_set("16:18"), Ok(s(16, 18)));
        assert!(parse_set("11:10").is_err());
        assert!(parse_set("15:11").is_err());
        assert!(parse_set("10:8").is_err());
        assert!(parse_set("x").is_err());
        assert!(parse_set("--4").is_err());
    }

    #[test]
    fn best_of_five() {
        let (sets, winner) = parse_result("4, -5 9;3", 3).unwrap();
        assert_eq!(sets, vec![s(11, 4), s(5, 11), s(11, 9), s(11, 3)]);
        assert_eq!(winner, Side::Player1);
    }

    #[test]
    fn best_of_seven_needs_four_sets() {
        assert_eq!(parse_result("1 2 3", 4), Err(ScoreError::Undecided(4)));
        assert_eq!(
            parse_result("1 2 3 -4 -5 -6 -7", 4).unwrap().1,
            Side::Player2
        );
    }

    #[test]
    fn rejects_sets_after_the_match_is_decided() {
        assert_eq!(parse_result("1 2 3 4", 3), Err(ScoreError::TooManySets(3)));
    }

    #[test]
    fn incomplete_input_is_a_preview() {
        let sheet = parse_sets("4 -5", 3).unwrap();
        assert_eq!(sheet.sets.len(), 2);
        assert_eq!(sheet.winner, None);
        assert_eq!(parse_sets("", 3).unwrap().sets, vec![]);
    }

    #[test]
    fn win_sets_setting() {
        assert_eq!(win_sets(None, false), 3);
        assert_eq!(win_sets(Some(4), false), 4);
        assert_eq!(win_sets(Some(34), false), 3);
        assert_eq!(win_sets(Some(34), true), 4);
        assert_eq!(win_sets(Some(2), true), 2);
    }
}
