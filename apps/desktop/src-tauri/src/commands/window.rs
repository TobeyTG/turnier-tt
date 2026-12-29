use crate::error::{AppError, AppResult};
use serde::Serialize;
use tauri::webview::Color;
use tauri::{Manager as _, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

#[tauri::command]
pub async fn create_window(
    app: tauri::AppHandle,
    url: String,
    label: String,
    title: String,
) -> AppResult<()> {
    if let Some(window) = app.get_webview_window(&label) {
        let _ = window.set_focus();
        return Ok(());
    }
    build(&app, &url, &label, &title)?;
    Ok(())
}

fn build(app: &tauri::AppHandle, url: &str, label: &str, title: &str) -> AppResult<WebviewWindow> {
    let url = url
        .parse()
        .map_err(|_| AppError::NotFound(format!("Invalid window url: {url}")))?;
    WebviewWindowBuilder::new(app, label, WebviewUrl::App(url))
        .title(title)
        .build()
        .map_err(window_error)
}

fn window_error(err: tauri::Error) -> AppError {
    AppError::NotFound(err.to_string())
}

/// Called by index.html before anything else loads: only the page knows the chosen theme, and the
/// window needs its colour (the app's `--background`) before it appears, or it flashes white.
#[tauri::command]
pub async fn show_main_window(window: WebviewWindow, dark: bool) {
    let background = if dark {
        Color(12, 10, 9, 255)
    } else {
        Color(255, 255, 255, 255)
    };
    let _ = window.set_background_color(Some(background));
    let _ = window.show();
}

/// Managed once the main window exists. Until then a second start has nothing to open: the window is
/// about to come. The lock keeps two starts in a row from opening it twice.
#[derive(Default)]
pub struct Reopening(tokio::sync::Mutex<()>);

/// The app was started again while it is running: two copies would work on the same database.
pub fn focus_main_window(app: &tauri::AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.unminimize();
        let _ = main.set_focus();
        return;
    }
    // Closed, but a hall display keeps the app running. On Windows, creating a window right here would hang.
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let Some(reopening) = app.try_state::<Reopening>() else {
            return;
        };
        let _one = reopening.0.lock().await;
        if app.get_webview_window("main").is_some() {
            return;
        }
        if let Some(config) = app.config().app.windows.first()
            && let Err(err) =
                WebviewWindowBuilder::from_config(&app, config).and_then(|main| main.build())
        {
            eprintln!("Could not open the main window again: {err}");
        }
    });
}

#[derive(Serialize, specta::Type)]
pub struct Monitor {
    /// The system's name for it; screens of the same name are numbered from left to right.
    pub id: String,
    pub width: u32,
    pub height: u32,
    /// The main window is on it.
    pub current: bool,
}

/// From left to right, so the first one is screen 1.
#[tauri::command]
pub async fn get_monitors(app: tauri::AppHandle) -> AppResult<Vec<Monitor>> {
    let current = app
        .get_webview_window("main")
        .and_then(|main| main.current_monitor().ok().flatten())
        .map(|monitor| *monitor.position());
    let monitors = app.available_monitors().map_err(window_error)?;
    let ids = ids_of(&monitors);
    Ok(left_to_right(&monitors)
        .into_iter()
        .map(|index| {
            let monitor = &monitors[index];
            Monitor {
                id: ids[index].clone(),
                width: monitor.size().width,
                height: monitor.size().height,
                current: Some(*monitor.position()) == current,
            }
        })
        .collect())
}

fn left_to_right(monitors: &[tauri::Monitor]) -> Vec<usize> {
    let mut order: Vec<usize> = (0..monitors.len()).collect();
    order.sort_by_key(|&index| (monitors[index].position().x, monitors[index].position().y));
    order
}

const SCREEN_NUMBER: &str = "display-screen-";

/// Shows every screen its number for a few seconds.
#[tauri::command]
pub async fn identify_monitors(app: tauri::AppHandle) -> AppResult<()> {
    let monitors = app.available_monitors().map_err(window_error)?;
    let mut windows = Vec::new();
    for (number, index) in (1..).zip(left_to_right(&monitors)) {
        let label = format!("{SCREEN_NUMBER}{number}");
        if app.get_webview_window(&label).is_some() {
            continue;
        }
        let window = build(&app, &format!("/screen?number={number}"), &label, &label)?;
        fullscreen_on(&window, index, *monitors[index].position()).map_err(window_error)?;
        windows.push(window);
    }
    tokio::time::sleep(std::time::Duration::from_secs(4)).await;
    for window in windows {
        let _ = window.close();
    }
    Ok(())
}

/// The ids of the displays that are running.
#[tauri::command]
pub async fn get_open_displays(app: tauri::AppHandle) -> AppResult<Vec<String>> {
    Ok(app
        .webview_windows()
        .into_keys()
        .filter(|label| !label.starts_with(SCREEN_NUMBER))
        .filter_map(|label| label.strip_prefix("display-").map(str::to_owned))
        .collect())
}

/// The ids in the order given; screens of the same model are numbered from left to right,
/// because the system's order changes.
fn unique_ids(monitors: &[(Option<&String>, PhysicalPosition<i32>)]) -> Vec<String> {
    let name = |index: usize| monitors[index].0.map_or("Bildschirm", String::as_str);
    let place = |index: usize| (monitors[index].1.x, monitors[index].1.y, index);
    (0..monitors.len())
        .map(|own| {
            let before = (0..monitors.len())
                .filter(|&other| name(other) == name(own) && place(other) < place(own))
                .count();
            match before {
                0 => name(own).to_owned(),
                _ => format!("{} ({})", name(own), before + 1),
            }
        })
        .collect()
}

fn ids_of(monitors: &[tauri::Monitor]) -> Vec<String> {
    let screens: Vec<_> = monitors.iter().map(|m| (m.name(), *m.position())).collect();
    unique_ids(&screens)
}

/// Opens a hall display, or moves the open one: full screen on `monitor`, without one in a window.
#[tauri::command]
pub async fn open_display(
    app: tauri::AppHandle,
    id: String,
    title: String,
    monitor: Option<String>,
) -> AppResult<()> {
    let target = match &monitor {
        None => None,
        Some(wanted) => {
            let monitors = app.available_monitors().map_err(window_error)?;
            let ids = ids_of(&monitors);
            let index = ids.iter().position(|id| id == wanted).ok_or_else(|| {
                AppError::NotFound(format!("Der Bildschirm „{wanted}“ ist nicht angeschlossen"))
            })?;
            Some((index, *monitors[index].position()))
        }
    };
    let label = format!("display-{id}");
    let window = match app.get_webview_window(&label) {
        Some(window) => window,
        None => build(&app, &format!("/display?id={id}"), &label, &title)?,
    };
    match target {
        None => window.set_fullscreen(false),
        Some((index, position)) => fullscreen_on(&window, index, position),
    }
    .and_then(|()| window.set_focus())
    .map_err(window_error)
}

/// Wayland ignores window positions, so GTK has to be told the monitor.
#[cfg(target_os = "linux")]
fn fullscreen_on(
    window: &WebviewWindow,
    index: usize,
    _position: PhysicalPosition<i32>,
) -> tauri::Result<()> {
    use gtk::prelude::{GtkWindowExt as _, WidgetExt};
    let target = window.clone();
    window.run_on_main_thread(move || {
        if let Ok(gtk_window) = target.gtk_window()
            && let Some(screen) = WidgetExt::screen(&gtk_window)
        {
            gtk_window.unfullscreen();
            gtk_window.fullscreen_on_monitor(&screen, index as i32);
        }
    })
}

#[cfg(not(target_os = "linux"))]
fn fullscreen_on(
    window: &WebviewWindow,
    _index: usize,
    position: PhysicalPosition<i32>,
) -> tauri::Result<()> {
    window.set_fullscreen(false)?;
    window.set_position(position)?;
    window.set_fullscreen(true)
}

#[tauri::command]
pub async fn close_display(app: tauri::AppHandle, id: String) -> AppResult<()> {
    match app.get_webview_window(&format!("display-{id}")) {
        Some(window) => window.close().map_err(window_error),
        None => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use tauri::PhysicalPosition;

    #[test]
    fn two_screens_of_the_same_model_stay_apart_whatever_the_order() {
        let dell = "DELL".to_owned();
        let left = (Some(&dell), PhysicalPosition::new(0, 0));
        let right = (Some(&dell), PhysicalPosition::new(1920, 0));
        let other = (None, PhysicalPosition::new(3840, 0));
        assert_eq!(
            super::unique_ids(&[left, other, right]),
            ["DELL", "Bildschirm", "DELL (2)"]
        );
        assert_eq!(super::unique_ids(&[right, left]), ["DELL (2)", "DELL"]);
    }
}
