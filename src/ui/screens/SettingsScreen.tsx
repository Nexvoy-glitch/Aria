import { useEffect, useMemo, useState } from "react";
import { getApiKeys, getProfile, setApiKeys, setProfile, syncToCloud, type ApiKeys, type Profile } from "../../shared/keyStore";
import { clearMemory, loadMemory } from "../../shared/memory";

const DEFAULT_PROFILE: Profile = { displayName: "", email: "", signature: "" };
const DEFAULT_KEYS: ApiKeys    = {
  groqApiKey: "",
  elevenLabsApiKey: "",   // Narakeet API Key
  elevenLabsVoiceId: "ilse", // Narakeet voice name
};

// Popular German Narakeet voices
const NARAKEET_VOICES = [
  { id: "ilse",     label: "Ilse",     desc: "Weiblich · Warm & natürlich" },
  { id: "maja",     label: "Maja",     desc: "Weiblich · Modern & klar" },
  { id: "hannah",   label: "Hannah",   desc: "Weiblich · Ruhig & professionell" },
  { id: "lena",     label: "Lena",     desc: "Weiblich · Jung & freundlich" },
  { id: "thomas",   label: "Thomas",   desc: "Männlich · Seriös & klar" },
  { id: "bernd",    label: "Bernd",    desc: "Männlich · Warm & vertrauensvoll" },
];

export function SettingsScreen() {
  const [profile, setProfileState] = useState<Profile>(DEFAULT_PROFILE);
  const [keys, setKeysState]       = useState<ApiKeys>(DEFAULT_KEYS);
  const [memoryCount, setMemoryCount] = useState(0);
  const [showKey, setShowKey]      = useState(false);
  const [saving, setSaving]        = useState(false);
  const [saved, setSaved]          = useState(false);

  useEffect(() => {
    setProfileState({ ...DEFAULT_PROFILE, ...getProfile() });
    setKeysState({ ...DEFAULT_KEYS, ...getApiKeys() });
    setMemoryCount(loadMemory().facts.length);
  }, []);

  async function handleSave() {
    setSaving(true);
    setProfile(profile);
    setApiKeys(keys);
    await syncToCloud(profile, keys);
    setSaving(false); setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const isProfileValid = useMemo(
    () => profile.displayName.trim().length > 0 && profile.email.trim().length > 0,
    [profile.displayName, profile.email],
  );

  return (
    <div className="panel">
      <div className="panelHeader">
        <h1>Einstellungen</h1>
        {saved  && <span style={{ color: "#00d4a0", fontSize: 13 }}>✓ Gespeichert</span>}
        {saving && <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 13 }}>Speichere…</span>}
      </div>
      <div className="panelBody">
        <div className="row">

          {/* Profile */}
          <div className="grid2">
            <div className="field">
              <label>Dein Name</label>
              <input value={profile.displayName} onChange={(e) => setProfileState((p) => ({ ...p, displayName: e.target.value }))} placeholder="Max Mustermann" />
            </div>
            <div className="field">
              <label>E‑Mail</label>
              <input value={profile.email} onChange={(e) => setProfileState((p) => ({ ...p, email: e.target.value }))} placeholder="max@example.com" />
            </div>
          </div>
          <div className="field">
            <label>Signatur (optional)</label>
            <textarea value={profile.signature} onChange={(e) => setProfileState((p) => ({ ...p, signature: e.target.value }))} placeholder={"Viele Grüße,\nMax"} />
          </div>

          <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "10px 0" }} />

          {/* Groq Key */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 13, color: "var(--muted)" }}>Groq API Key</span>
            <button className="btn" style={{ fontSize: 11, padding: "4px 10px" }} onClick={() => setShowKey((v) => !v)}>
              {showKey ? "Verbergen" : "Anzeigen"}
            </button>
          </div>
          <div className="field">
            <input type={showKey ? "text" : "password"} value={keys.groqApiKey}
              onChange={(e) => setKeysState((k) => ({ ...k, groqApiKey: e.target.value }))} placeholder="gsk_..." />
          </div>
          <div className="muted" style={{ fontSize: 11 }}>🔒 Für Spracheingabe und KI-Antworten (Groq).</div>

          <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "10px 0" }} />

          {/* Narakeet Key */}
          <div style={{ fontSize: 13, marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span>🎙️ Narakeet API Key <span style={{ fontSize: 11, color: "var(--muted)" }}>(Sprachausgabe)</span></span>
            <a href="https://www.narakeet.com/app/api-key.html" target="_blank" rel="noreferrer"
              style={{ fontSize: 11, color: "var(--accent)", textDecoration: "none" }}>Key holen →</a>
          </div>
          <div className="field">
            <input type={showKey ? "text" : "password"} value={keys.elevenLabsApiKey}
              onChange={(e) => setKeysState((k) => ({ ...k, elevenLabsApiKey: e.target.value }))} placeholder="narakeet api key…" />
          </div>
          <div className="muted" style={{ fontSize: 11 }}>🔒 Für realistische deutsche Sprachausgabe (Narakeet).</div>

          <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "10px 0" }} />

          {/* Voice selection */}
          <div style={{ fontSize: 13, marginBottom: 10 }}>🗣️ Aria Stimme</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {NARAKEET_VOICES.map((v) => (
              <button key={v.id}
                onClick={() => setKeysState((k) => ({ ...k, elevenLabsVoiceId: v.id }))}
                style={{
                  all: "unset", cursor: "pointer", padding: "10px 12px", borderRadius: 12,
                  border: `1px solid ${keys.elevenLabsVoiceId === v.id ? "rgba(167,143,255,0.6)" : "rgba(255,255,255,0.1)"}`,
                  background: keys.elevenLabsVoiceId === v.id ? "rgba(167,143,255,0.12)" : "rgba(255,255,255,0.03)",
                }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.9)" }}>{v.label}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>{v.desc}</div>
              </button>
            ))}
          </div>

          <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "10px 0" }} />

          {/* Memory */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 13 }}>🧠 Gedächtnis</div>
              <div className="muted" style={{ marginTop: 3 }}>{memoryCount > 0 ? `${memoryCount} Fakten gespeichert` : "Noch keine Erinnerungen"}</div>
            </div>
            {memoryCount > 0 && (
              <button className="btn btnDanger" style={{ fontSize: 11, padding: "5px 12px" }} onClick={() => { clearMemory(); setMemoryCount(0); }}>Löschen</button>
            )}
          </div>

          <div className="panelFooter">
            <div className="muted">{isProfileValid ? "✓ Profil vollständig" : "Bitte Name + E‑Mail ausfüllen"}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btnDanger" onClick={() => { localStorage.clear(); setProfileState(DEFAULT_PROFILE); setKeysState(DEFAULT_KEYS); setMemoryCount(0); }}>Reset</button>
              <button className="btn btnPrimary" disabled={saving} onClick={() => void handleSave()}>{saving ? "…" : "Speichern"}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
