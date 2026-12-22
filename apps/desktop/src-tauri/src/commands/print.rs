use crate::AppState;
use crate::error::{AppError, AppResult};
use serde::{Deserialize, Serialize};
use service::r#match::MatchService;
use service::{generate_match_pdf, generate_test_pdf};
use tauri::State;
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::Command;

/// Runs a program directly, without a shell in between, so names with spaces or quotes stay whole.
async fn run(command: Command) -> AppResult<String> {
    let output = command
        .output()
        .await
        .map_err(|err| AppError::Print(err.to_string()))?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).into_owned())
    } else {
        Err(AppError::Print(
            String::from_utf8_lossy(&output.stderr).trim().to_string(),
        ))
    }
}

#[derive(Serialize, specta::Type)]
pub struct Printers {
    /// Printing without a dialog works here: always on Windows, elsewhere with CUPS installed.
    supported: bool,
    printers: Vec<PrinterInfo>,
}

#[derive(Serialize, Deserialize, specta::Type, PartialEq, Debug)]
#[serde(rename_all(deserialize = "PascalCase"))]
pub struct PrinterInfo {
    name: String,
    #[serde(default)]
    default: bool,
    /// Switched off, unplugged or set to work offline.
    #[serde(default, rename(deserialize = "WorkOffline"))]
    offline: bool,
}

/// PowerShell turns a list of one into a bare object; both mean a list here.
fn parse_printers(json: &str) -> AppResult<Vec<PrinterInfo>> {
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum OneOrMany {
        Many(Vec<PrinterInfo>),
        One(PrinterInfo),
    }
    if json.trim().is_empty() {
        return Ok(Vec::new());
    }
    match serde_json::from_str(json) {
        Ok(OneOrMany::Many(printers)) => Ok(printers),
        Ok(OneOrMany::One(printer)) => Ok(vec![printer]),
        Err(err) => Err(AppError::Print(format!("Druckerliste unlesbar: {err}"))),
    }
}

/// `destinations` from `lpstat -e`: every printer, also the ones CUPS found on the network by itself.
/// `status` from `lpstat -p -d` in the C locale: `printer NAME disabled since …`,
/// `system default destination: NAME`. CUPS names have no spaces.
fn parse_lpstat(destinations: &str, status: &str) -> Vec<PrinterInfo> {
    let default = status
        .lines()
        .find_map(|line| line.strip_prefix("system default destination: "))
        .map(str::trim);
    let disabled: Vec<&str> = status
        .lines()
        .filter_map(|line| line.strip_prefix("printer ")?.split_once(' '))
        .filter(|(_, state)| state.starts_with("disabled"))
        .map(|(name, _)| name)
        .collect();
    destinations
        .lines()
        .map(str::trim)
        .filter(|name| !name.is_empty())
        .map(|name| PrinterInfo {
            name: name.to_string(),
            default: default == Some(name),
            offline: disabled.contains(&name),
        })
        .collect()
}

#[tauri::command]
pub async fn get_printers(state: State<'_, AppState>) -> AppResult<Printers> {
    let mut printers = if cfg!(windows) {
        let command = state.app.shell().command("powershell").args([
            "-NoProfile",
            "-Command",
            "ConvertTo-Json -Compress -InputObject @(Get-CimInstance Win32_Printer | Select-Object Name, Default, WorkOffline)",
        ]);
        parse_printers(&run(command).await?)?
    } else {
        // No printers or no running CUPS server is a failing lpstat too: that is an empty list.
        let lpstat = |args: &'static [&'static str]| {
            state
                .app
                .shell()
                .command("lpstat")
                .args(args)
                .env("LC_ALL", "C")
                .output()
        };
        match (lpstat(&["-e"]).await, lpstat(&["-p", "-d"]).await) {
            (Ok(destinations), Ok(status)) => parse_lpstat(
                &String::from_utf8_lossy(&destinations.stdout),
                &String::from_utf8_lossy(&status.stdout),
            ),
            _ => {
                return Ok(Printers {
                    supported: false,
                    printers: Vec::new(),
                });
            }
        }
    };
    printers.sort_by(|a, b| b.default.cmp(&a.default).then_with(|| a.name.cmp(&b.name)));
    Ok(Printers {
        supported: true,
        printers,
    })
}

/// Prints on the paper in the printer, unscaled: the A6 sheet lands on A4 as it is.
async fn print_pdf(state: &AppState, path: &str, printer: &str) -> AppResult<()> {
    let result = if cfg!(windows) {
        print_with_sumatra(state, path, printer).await
    } else {
        print_with_cups(state, path, printer).await
    };
    let _ = std::fs::remove_file(path);
    result
}

/// `lp` hands the file to the spooler before it returns, so it may be deleted right after.
async fn print_with_cups(state: &AppState, path: &str, printer: &str) -> AppResult<()> {
    let mut args = Vec::new();
    if !printer.is_empty() {
        args.extend(["-d", printer]);
    }
    args.extend([
        "-n",
        "1",
        "-o",
        "print-scaling=none",
        "-o",
        "sides=one-sided",
        "-o",
        "orientation-requested=3",
        "--",
        path,
    ]);
    let command = state
        .app
        .shell()
        .command("lp")
        .args(args)
        .env("LC_ALL", "C");
    run(command).await.map(|_| ())
}

async fn print_with_sumatra(state: &AppState, path: &str, printer: &str) -> AppResult<()> {
    let target = if printer.is_empty() {
        vec!["-print-to-default".to_string()]
    } else {
        vec!["-print-to".to_string(), printer.to_string()]
    };
    let command = state
        .app
        .shell()
        .command(crate::print::sumatra()?)
        .args(target)
        .args([
            "-print-settings",
            "1-1,simplex,noscale,portrait,1x",
            "-silent",
            path,
        ]);
    run(command).await.map(|_| ())
}

/// Prints the match's A6 score sheet without a dialog. In the network mode on the host.
#[tauri::command]
pub async fn print_match_sheet(
    state: State<'_, AppState>,
    id: i32,
    printer: String,
) -> AppResult<()> {
    let details = MatchService::get_match_by_id(&state.db, id).await?;
    let path = generate_match_pdf(details).map_err(|err| AppError::Print(err.to_string()))?;
    print_pdf(&state, &path, &printer).await
}

#[tauri::command]
pub async fn print_test_sheet(state: State<'_, AppState>, printer: String) -> AppResult<()> {
    let path = generate_test_pdf().map_err(|err| AppError::Print(err.to_string()))?;
    print_pdf(&state, &path, &printer).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_printer_list_of_any_length() {
        let many = r#"[{"Name":"Brother HL","Default":true,"WorkOffline":false},{"Name":"Büro","Default":false,"WorkOffline":true}]"#;
        let printers = parse_printers(many).unwrap();
        assert_eq!(printers.len(), 2);
        assert!(printers[0].default && printers[1].offline);

        let one = r#"{"Name":"Brother HL","Default":true,"WorkOffline":false}"#;
        assert_eq!(parse_printers(one).unwrap()[0].name, "Brother HL");
        assert!(parse_printers("").unwrap().is_empty());
        assert!(parse_printers("Get-CimInstance : Zugriff verweigert").is_err());
    }

    #[test]
    fn reads_the_cups_printers() {
        let destinations = "Brother_HL\nBuero\nNetzwerkdrucker\n";
        let status = "printer Brother_HL is idle.  enabled since Sat Dec 20 10:00:00 2026\n\
                      printer Buero disabled since Sat Dec 20 09:00:00 2026 -\n\
                      \tPaused\n\
                      system default destination: Brother_HL\n";
        let printers = parse_lpstat(destinations, status);
        assert_eq!(printers.len(), 3);
        assert!(printers[0].default && !printers[0].offline);
        assert!(printers[1].offline);
        assert!(!printers[2].default && !printers[2].offline);
        assert!(parse_lpstat("", "lpstat: No destinations added.\n").is_empty());
    }
}
