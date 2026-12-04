// Masaüstü kabuğu: kare'nin derlenmiş web arayüzünü tek bir pencerede açar. Uygulamanın kendisi
// tarayıcıdaki ile aynıdır; çalışma tarayıcı deposunda (pencerenin kendi deposunda) saklanır.
//
// Dosya ilişkilendirmesi (v2.21.2): kurulum `.kare` dosyalarını kare'ye bağlar. Çift tıklanan
// dosyanın yolu Windows ve Linux'ta komut satırından, macOS'ta "Opened" olayından gelir. Arayüz
// yalnızca bu dosyayı, yalnızca bir kez okuyabilir (`read_launch_file`); başka bir yolu okuyamaz.
//
// Tek pencere (v2.25): uygulama açıkken başka bir dosyaya çift tıklanınca (Windows, Linux) ikinci
// kopya başlamaz; dosya yolu açık olana iletilir, o da arayüze "launch-file" olayını gönderir ve
// penceresini öne getirir (macOS bunu zaten "Opened" olayıyla yapar).

use std::{
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{ipc::Response, AppHandle, Emitter, Manager, State};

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

/// Yeni bir açılış dosyasını kaydeder ve arayüze haber verir (arayüz onu `read_launch_file`
/// ile okur).
fn offer_launch_file(handle: &AppHandle, path: PathBuf) {
    if let Ok(mut slot) = handle.state::<LaunchFile>().0.lock() {
        *slot = Some(path);
    }
    let _ = handle.emit("launch-file", ());
}

/// Ana pencereyi öne getirir (simge durumundaysa açar).
fn focus_main(handle: &AppHandle) {
    if let Some(window) = handle.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let from_args = std::env::args_os()
        .skip(1)
        .map(PathBuf::from)
        .find(|p| is_project(p));
    let app = tauri::Builder::default()
        // Tek pencere (v2.25): ilk eklenti olmalı. İkinci açılışın komut satırındaki proje dosyası
        // (göreli yolsa o açılışın klasörüne göre) açık olan pencereye iletilir.
        .plugin(tauri_plugin_single_instance::init(|handle, argv, cwd| {
            let path = argv
                .iter()
                .skip(1)
                .map(PathBuf::from)
                .map(|p| if p.is_relative() { Path::new(&cwd).join(p) } else { p })
                .find(|p| is_project(p));
            if let Some(path) = path {
                offer_launch_file(handle, path);
            }
            focus_main(handle);
        }))
        // Yerel dosya pencereleri ve seçilen dosyalara okuma/yazma (v2.24).
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        // Güncelleme bildirimindeki sürüm sayfası sistemin tarayıcısında (v2.25).
        .plugin(tauri_plugin_opener::init())
        // Kendiliğinden güncelleme ve kurulumdan sonra yeniden başlatma (v2.25).
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(LaunchFile(Mutex::new(from_args)))
        .invoke_handler(tauri::generate_handler![launch_file_name, read_launch_file])
        .build(tauri::generate_context!())
        .expect("error while building kare");
    app.run(|_handle, _event| {
        // macOS dosyayı komut satırıyla değil bu olayla verir (uygulama açıkken de).
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = &_event {
            let path = urls
                .iter()
                .filter_map(|u| u.to_file_path().ok())
                .find(|p| is_project(p));
            if let Some(path) = path {
                offer_launch_file(_handle, path);
            }
        }
    });
}
