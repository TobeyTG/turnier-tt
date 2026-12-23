use tauri::webview::{Color, PageLoadEvent, PageLoadPayload};
use tauri::{Manager, Theme, Webview, WebviewWindow};

/// The app's `--background`, light and dark, for the moment before the page paints itself.
fn background(dark: bool) -> Color {
    if dark {
        Color(12, 10, 9, 255)
    } else {
        Color(255, 255, 255, 255)
    }
}

/// The splash screen appears once its page has loaded, not as an empty window.
pub fn show_when_loaded(webview: &Webview, payload: &PageLoadPayload<'_>) {
    if webview.label() != "splashscreen" || payload.event() != PageLoadEvent::Finished {
        return;
    }
    let window = webview.window();
    let dark = matches!(window.theme(), Ok(Theme::Dark));
    let _ = window.set_background_color(Some(background(dark)));
    let _ = webview.set_background_color(Some(background(dark)));
    let _ = window.show();
}

/// Swaps the splash screen for the main window, which calls this once its first page is there.
#[tauri::command]
pub async fn close_splashscreen(window: WebviewWindow, dark: bool) {
    if window.label() != "main" {
        return;
    }
    let _ = window.set_background_color(Some(background(dark)));
    let _ = window.show();
    if let Some(splashscreen) = window.get_webview_window("splashscreen") {
        let _ = splashscreen.close();
    }
}
