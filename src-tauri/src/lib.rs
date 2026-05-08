pub mod commands;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .setup(|app| {
      let salt_path = app
        .path()
        .app_local_data_dir()
        .expect("could not resolve app local data path")
        .join("salt.txt");
      app
        .handle()
        .plugin(tauri_plugin_stronghold::Builder::with_argon2(&salt_path).build())?;
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      commands::ping,
      commands::get_profile,
      commands::set_profile,
      commands::get_api_keys,
      commands::set_api_keys
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
