import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://hhyraawxecdvrecobpdu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6NEXu9D3dLhkVQGkMwoR6g_MxHld5UU";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export type DbProfile = {
  id: string;
  display_name: string | null;
  email: string | null;
  signature: string | null;
  groq_api_key: string | null;
  elevenlabs_api_key: string | null;
  elevenlabs_voice_id: string | null;
};
