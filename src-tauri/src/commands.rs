use serde::{Deserialize, Serialize};
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Profile {
  pub display_name: String,
  pub email: String,
  pub signature: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ApiKeys {
  pub groq_api_key: String,
  pub elevenlabs_api_key: String,
  pub elevenlabs_voice_id: String,
}

// MVP storage: in-memory only. Will be replaced with secure storage plugin later.
static PROFILE: Mutex<Profile> = Mutex::new(Profile {
  display_name: String::new(),
  email: String::new(),
  signature: String::new(),
});
static API_KEYS: Mutex<ApiKeys> = Mutex::new(ApiKeys {
  groq_api_key: String::new(),
  elevenlabs_api_key: String::new(),
  elevenlabs_voice_id: String::new(),
});

#[tauri::command]
pub fn ping() -> String {
  "pong".to_string()
}

#[tauri::command]
pub fn get_profile() -> Profile {
  PROFILE.lock().unwrap().clone()
}

#[tauri::command]
pub fn set_profile(profile: Profile) {
  *PROFILE.lock().unwrap() = profile;
}

#[tauri::command]
pub fn get_api_keys() -> ApiKeys {
  API_KEYS.lock().unwrap().clone()
}

#[tauri::command]
pub fn set_api_keys(keys: ApiKeys) {
  *API_KEYS.lock().unwrap() = keys;
}

