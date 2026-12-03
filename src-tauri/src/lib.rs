// Masaüstü kabuğu: kare'nin derlenmiş web arayüzünü tek bir pencerede açar. Uygulamanın kendisi
// tarayıcıdaki ile aynıdır; çalışma tarayıcı deposunda (pencerenin kendi deposunda) saklanır.
//
// Dosya ilişkilendirmesi (v2.21.2): kurulum `.kare` dosyalarını kare'ye bağlar. Çift tıklanan
// dosyanın yolu Windows ve Linux'ta komut satırından, macOS'ta "Opened" olayından gelir. Arayüz
// yalnızca bu dosyayı, yalnızca bir kez okuyabilir (`read_launch_file`); başka bir yolu okuyamaz.

use std::{
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{ipc::Response, State};

/// Açılışta verilen ve henüz okunmamış proje dosyası.
#[derive(Default)]
struct LaunchFile(Mutex<Option<PathBuf>>);

/// kare projesi mi (`.kare` ya da `.json`)?
fn is_project(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("kare") || e.eq_ignore_ascii_case("json"))
        .unwrap_or(false)
}

/// Açılışta verilen dosyanın adı; yoksa `null`.
#[tauri::command]
fn launch_file_name(state: State<'_, LaunchFile>) -> Option<String> {
    let slot = state.0.lock().ok()?;
    let name = slot.as_ref()?.file_name()?.to_str()?;
    Some(name.to_string())
}

/// Açılışta verilen dosyanın içeriği (ham bayt). Bir kez okunur, sonra unutulur.
#[tauri::command]
fn read_launch_file(state: State<'_, LaunchFile>) -> Result<Response, String> {
    let path = state
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .take()
        .ok_or_else(|| "No file was opened with kare".to_string())?;
    std::fs::read(&path).map(Response::new).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let from_args = std::env::args_os()
        .skip(1)
        .map(PathBuf::from)
        .find(|p| is_project(p));
    let app = tauri::Builder::default()
        // Yerel dosya pencereleri ve seçilen dosyalara okuma/yazma (v2.24).
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(LaunchFile(Mutex::new(from_args)))
        .invoke_handler(tauri::generate_handler![launch_file_name, read_launch_file])
        .build(tauri::generate_context!())
        .expect("error while building kare");
    app.run(|_handle, _event| {
        // macOS dosyayı komut satırıyla değil bu olayla verir (uygulama açıkken de).
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = &_event {
            use tauri::{Emitter, Manager};
            let path = urls
                .iter()
                .filter_map(|u| u.to_file_path().ok())
                .find(|p| is_project(p));
            if let Some(path) = path {
                if let Ok(mut slot) = _handle.state::<LaunchFile>().0.lock() {
                    *slot = Some(path);
                }
                let _ = _handle.emit("launch-file", ());
            }
        }
    });
}
