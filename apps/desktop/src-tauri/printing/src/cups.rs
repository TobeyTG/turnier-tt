use crate::{PrintError, PrinterInfo, Sheet, pdf};
use std::process::{Command, Output};
use std::sync::atomic::{AtomicU32, Ordering};

pub fn printers() -> Result<Option<Vec<PrinterInfo>>, PrintError> {
    // No printers or no running CUPS server is a failing lpstat too: that is an empty list.
    let (Ok(destinations), Ok(status)) = (lpstat(&["-e"]), lpstat(&["-p", "-d"])) else {
        return Ok(None);
    };
    Ok(Some(parse_lpstat(
        &String::from_utf8_lossy(&destinations.stdout),
        &String::from_utf8_lossy(&status.stdout),
    )))
}

fn lpstat(args: &[&str]) -> std::io::Result<Output> {
    Command::new("lpstat")
        .args(args)
        .env("LC_ALL", "C")
        .output()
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

pub fn print(sheet: &Sheet, printer: &str) -> Result<(), PrintError> {
    // One file per print: sheets printed at the same moment must not overwrite each other.
    static COUNTER: AtomicU32 = AtomicU32::new(0);
    let path = std::env::temp_dir().join(format!(
        "turnier-tt-{}-{}.pdf",
        std::process::id(),
        COUNTER.fetch_add(1, Ordering::Relaxed)
    ));
    let job_error = |err: std::io::Error| PrintError::Job(err.to_string());
    std::fs::write(&path, pdf::render(sheet)?).map_err(job_error)?;

    let mut lp = Command::new("lp");
    if !printer.is_empty() {
        lp.args(["-d", printer]);
    }
    lp.args(["-n", "1"])
        .args(["-o", "print-scaling=none"])
        .args(["-o", "sides=one-sided"])
        .args(["-o", "orientation-requested=3"])
        .arg("--")
        .arg(&path)
        .env("LC_ALL", "C");
    // `lp` hands the file to the spooler before it returns, so it may be deleted right after.
    let output = lp.output();
    let _ = std::fs::remove_file(&path);

    let output = output.map_err(job_error)?;
    if output.status.success() {
        Ok(())
    } else {
        Err(PrintError::Job(
            String::from_utf8_lossy(&output.stderr).trim().to_string(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
