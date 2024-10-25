use crate::AppState;
use serde::{Deserialize, Serialize};
use service::generate_match_pdf;
use service::generate_test_pdf;
use service::r#match::MatchService;
use std::env;
use std::sync::mpsc;
use std::thread;
use tauri::async_runtime::block_on;
use tauri::State;
use tauri_plugin_shell::ShellExt;
use crate::print::remove_file;

#[tauri::command]
pub async fn get_printers(app_handle: tauri::AppHandle) -> String {
    if cfg!(not(windows)) {
        return "Unsupported OS".to_string();
    }
    let (sender, receiver) = mpsc::channel();

    thread::spawn(move || {
        let shell = app_handle.shell();

        let output = block_on(async move {
            shell
                .command("powershell")
                .args([
                    "Get-Printer | Select-Object Name, DriverName, JobCount, PrintProcessor, PortName, ShareName, ComputerName, PrinterStatus, Shared, Type, Priority | ConvertTo-Json"
                ])
                .output()
                .await
                .expect("Failed to execute PowerShell command")
        });
        if output.status.success() {
            let result =
                String::from_utf8(output.stdout).expect("Failed to convert output to String");
            sender.send(result).expect("Failed to send result");
        } else {
            let error_message = format!("Error with code: {}", output.status.code().unwrap());
            sender.send(error_message).expect("Failed to send error");
        }
    });

    let result = receiver.recv().expect("Failed to receive result");
    return result;
}

#[derive(Serialize, Deserialize)]
pub struct PrintOptions {
    pub id: String,
    pub path: String,
    pub print_setting: String,
    pub remove_after_print: bool,
}

#[tauri::command]
pub fn print_pdf(app_handle: tauri::AppHandle, options: PrintOptions) -> String {
    if cfg!(not(windows)) {
        return "Unsupported OS".to_string();
    }
    let dir: std::path::PathBuf = env::temp_dir();
    let print_setting: String = options.print_setting;

    let mut print: String = "-print-to-default".to_owned();
    if !options.id.is_empty() {
        print = format!("-print-to {}", options.id);
    }
    let shell_command = format!(
        "{}sm.exe {} {} -silent {}",
        dir.display(),
        print,
        print_setting,
        options.path
    );
    
    let (sender, receiver) = mpsc::channel();

    thread::spawn(move || {
        let shell = app_handle.shell();
        let output = block_on(async move {
            shell
                .command("powershell")
                .args([shell_command])
                .output()
                .await
                .expect("Failed to execute PowerShell command")
        });

        if output.status.success() {
            let stdout = String::from_utf8_lossy(&output.stdout).to_string();
            sender.send(stdout).unwrap();
        } else {
            let stderr = String::from_utf8_lossy(&output.stderr).to_string();
            sender.send(format!("Failed to print: {}", stderr)).unwrap();
        }
    });

    let result = receiver.recv().unwrap();

    if options.remove_after_print {
        let _ = remove_file(&options.path);
    }

    result
}

#[tauri::command]
pub async fn generate_match_sheet(state: State<'_, AppState>, id: i32) -> Result<String, String> {
    if cfg!(not(windows)) {
        return Err("Unsupported OS".to_string());
    }
    let db = &state.db;
    match MatchService::get_match_by_id(db, id).await {
        Ok(data) => match generate_match_pdf(data) {
            Ok(path) => Ok(path),
            Err(e) => Err(format!("PDF generation error: {}", e)),
        },
        Err(e) => Err(format!("Database error: {}", e)),
    }
}

#[tauri::command]
pub async fn generate_test_sheet() -> Result<String, String> {
    if cfg!(not(windows)) {
        return Err("Unsupported OS".to_string());
    }

    let path: String = generate_test_pdf().expect("Failed to generate PDF");

    Ok(path)
}