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
//
// Beta kanalı (v2.26): güncelleyicinin adresi tauri.conf.json'da en son kararlı sürüm; beta
// kanalındaki arayüz bunun yerine bir sürüm etiketi verir, kabuk o sürümün latest.json'ına bakar
// (`check_release_update`, `install_release_update`; ADR 0070).

use std::{
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{
    ipc::{Channel, Response},
    AppHandle, Emitter, Manager, State,
};
use tauri_plugin_updater::{Update, UpdaterExt};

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

/// Beta kanalında bulunmuş, kurulmayı bekleyen güncelleme (v2.26).
#[derive(Default)]
struct PendingUpdate(Mutex<Option<Update>>);

/// kare'nin sürüm etiketi mi: `v2.26.0` ya da beta `v2.26.0-3` (yalnızca rakamlar)?
fn is_release_tag(tag: &str) -> bool {
    let digits = |s: &str| !s.is_empty() && s.len() <= 5 && s.bytes().all(|b| b.is_ascii_digit());
    let Some(rest) = tag.strip_prefix('v') else {
        return false;
    };
    let (core, beta) = match rest.split_once('-') {
        Some((core, beta)) => (core, Some(beta)),
        None => (rest, None),
    };
    let parts: Vec<&str> = core.split('.').collect();
    parts.len() == 3 && parts.iter().all(|p| digits(p)) && beta.map_or(true, digits)
}

/// Beta kanalı (v2.26): verilen sürüm etiketinin latest.json'ına güncelleyiciyle bakar. Adres
/// burada kurulur ve yalnızca kare'nin GitHub sürümleri olabilir; imza tauri.conf.json'daki açık
/// anahtarla denetlenir. Kurulabilir sürüm ya da `null` (güncel).
#[tauri::command]
async fn check_release_update(
    app: AppHandle,
    tag: String,
    pending: State<'_, PendingUpdate>,
) -> Result<Option<String>, String> {
    if !is_release_tag(&tag) {
        return Err(format!("Not a kare release: {tag}"));
    }
    let url = tauri::Url::parse(&format!(
        "https://github.com/mcertas/kare/releases/download/{tag}/latest.json"
    ))
    .map_err(|e| e.to_string())?;
    let update = app
        .updater_builder()
        .endpoints(vec![url])
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())?;
    let version = update.as_ref().map(|u| u.version.clone());
    *pending.0.lock().map_err(|e| e.to_string())? = update;
    Ok(version)
}

/// Bekleyen beta güncellemesini indirip kurar; ilerleme `on_progress` ile (indirilen ve toplam
/// bayt; toplam bilinmiyorsa `null`). Yeniden başlatmayı arayüz yapar.
#[tauri::command]
async fn install_release_update(
    pending: State<'_, PendingUpdate>,
    on_progress: Channel<serde_json::Value>,
) -> Result<(), String> {
    let update = pending
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .take()
        .ok_or_else(|| "No update to install".to_string())?;
    let mut done: u64 = 0;
    update
        .download_and_install(
            |chunk, total| {
                done += chunk as u64;
                let _ = on_progress.send(serde_json::json!({ "done": done, "total": total }));
            },
            || {},
        )
        .await
        .map_err(|e| e.to_string())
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
        .manage(PendingUpdate::default())
        .invoke_handler(tauri::generate_handler![
            launch_file_name,
            read_launch_file,
            check_release_update,
            install_release_update
        ])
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
