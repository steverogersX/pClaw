use std::collections::HashMap;
use std::sync::Mutex;
use std::sync::OnceLock;

fn cache() -> &'static Mutex<HashMap<String, Option<String>>> {
    static CACHE: OnceLock<Mutex<HashMap<String, Option<String>>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Resolve an app's real icon as a base64 PNG, keyed by its display/process name
/// (e.g. "Google Chrome", "Slack") — not an exe filename. Mirrors screenpipe's own
/// approach (apps/screenpipe-app-tauri/src-tauri/src/icons.rs): resolve the exe
/// path via the registry, then extract its icon.
#[tauri::command]
pub fn get_app_icon(app_name: String) -> Result<Option<String>, String> {
    let key = app_name.to_lowercase();
    if let Some(hit) = cache().lock().unwrap().get(&key) {
        return Ok(hit.clone());
    }

    let result = platform::resolve(&app_name);
    cache().lock().unwrap().insert(key, result.clone());
    Ok(result)
}

#[cfg(target_os = "windows")]
mod platform {
    use winreg::enums::*;
    use winreg::RegKey;

    /// Try the cheap, exact "App Paths" registry lookup first (keyed by exe
    /// filename), then fall back to scanning "Uninstall" entries by display
    /// name — that's where the friendly names screenpipe reports (e.g. "Google
    /// Chrome") actually live, tied to a DisplayIcon/InstallLocation.
    pub fn resolve(app_name: &str) -> Option<String> {
        let exe_path = find_via_app_paths(app_name).or_else(|| find_via_uninstall(app_name))?;
        windows_icons::get_icon_base64_by_path(&exe_path).ok()
    }

    fn find_via_app_paths(app_name: &str) -> Option<String> {
        let candidates = [
            format!("{}.exe", app_name),
            format!("{}.exe", app_name.replace(' ', "")),
        ];
        for hive in [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER] {
            let root = RegKey::predef(hive);
            let Ok(app_paths) =
                root.open_subkey("SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths")
            else {
                continue;
            };
            for candidate in &candidates {
                if let Ok(key) = app_paths.open_subkey(candidate) {
                    if let Ok(path) = key.get_value::<String, _>("") {
                        return Some(path);
                    }
                }
            }
        }
        None
    }

    fn find_via_uninstall(app_name: &str) -> Option<String> {
        let needle = app_name.to_lowercase();
        const UNINSTALL_PATHS: [&str; 2] = [
            "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
            "SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
        ];
        for hive in [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER] {
            let root = RegKey::predef(hive);
            for base in UNINSTALL_PATHS {
                let Ok(uninstall) = root.open_subkey(base) else {
                    continue;
                };
                for name in uninstall.enum_keys().flatten() {
                    let Ok(entry) = uninstall.open_subkey(&name) else {
                        continue;
                    };
                    let Ok(display_name) = entry.get_value::<String, _>("DisplayName") else {
                        continue;
                    };
                    if !display_name.to_lowercase().contains(&needle) {
                        continue;
                    }
                    if let Ok(icon) = entry.get_value::<String, _>("DisplayIcon") {
                        // DisplayIcon is often "C:\path\app.exe,0" — strip the index.
                        let path = icon.split(',').next().unwrap_or(&icon).trim();
                        if !path.is_empty() {
                            return Some(path.to_string());
                        }
                    }
                }
            }
        }
        None
    }
}

#[cfg(not(target_os = "windows"))]
mod platform {
    pub fn resolve(_app_name: &str) -> Option<String> {
        None
    }
}
