import { supabase, type DbProfile } from "./supabase";

export type ApiKeys = {
  groqApiKey: string;
  elevenLabsApiKey: string;
  elevenLabsVoiceId: string;
};

export type Profile = {
  displayName: string;
  email: string;
  signature: string;
};

const KEYS_KEY    = "aria.keys";
const PROFILE_KEY = "aria.profile";

export function getApiKeys(): ApiKeys {
  try {
    const raw = localStorage.getItem(KEYS_KEY);
    if (!raw) return { groqApiKey: "", elevenLabsApiKey: "", elevenLabsVoiceId: "EXAVITQu4vr4xnSDxMaL" };
    return JSON.parse(raw) as ApiKeys;
  } catch { return { groqApiKey: "", elevenLabsApiKey: "", elevenLabsVoiceId: "EXAVITQu4vr4xnSDxMaL" }; }
}

export function setApiKeys(keys: ApiKeys) {
  localStorage.setItem(KEYS_KEY, JSON.stringify(keys));
}

export function getProfile(): Profile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { displayName: "", email: "", signature: "" };
    return JSON.parse(raw) as Profile;
  } catch { return { displayName: "", email: "", signature: "" }; }
}

export function setProfile(profile: Profile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export async function syncFromCloud(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!data) return;
  const p = data as DbProfile;
  setProfile({ displayName: p.display_name ?? "", email: p.email ?? user.email ?? "", signature: p.signature ?? "" });
  setApiKeys({ groqApiKey: p.groq_api_key ?? "", elevenLabsApiKey: p.elevenlabs_api_key ?? "", elevenLabsVoiceId: p.elevenlabs_voice_id ?? "EXAVITQu4vr4xnSDxMaL" });
}

export async function syncToCloud(profile: Profile, keys: ApiKeys): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("profiles").upsert({
    id: user.id,
    display_name: profile.displayName,
    email: profile.email,
    signature: profile.signature,
    groq_api_key: keys.groqApiKey,
    elevenlabs_api_key: keys.elevenLabsApiKey,
    elevenlabs_voice_id: keys.elevenLabsVoiceId,
  });
}
