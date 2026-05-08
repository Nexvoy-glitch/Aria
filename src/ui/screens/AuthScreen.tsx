import { useState } from "react";
import { supabase } from "../../shared/supabase";

type AuthView = "login" | "register" | "forgot";

export function AuthScreen({ onAuth }: { onAuth: () => void }) {
  const [view, setView]         = useState<AuthView>("login");
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [name, setName]         = useState("");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [success, setSuccess]   = useState("");

  async function handleLogin() {
    setError(""); setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (err) { setError(err.message); return; }
    onAuth();
  }

  async function handleRegister() {
    setError(""); setLoading(true);
    if (!name.trim()) { setError("Bitte gib deinen Namen ein."); setLoading(false); return; }
    if (password.length < 8) { setError("Passwort muss mindestens 8 Zeichen haben."); setLoading(false); return; }
    const { data, error: err } = await supabase.auth.signUp({ email, password });
    if (err) { setError(err.message); setLoading(false); return; }
    // Save display name
    if (data.user) {
      await supabase.from("profiles").upsert({ id: data.user.id, display_name: name, email });
    }
    setLoading(false);
    setSuccess("Bestätigungsmail gesendet! Bitte check deine E-Mails und klicke den Link.");
  }

  async function handleForgot() {
    setError(""); setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "https://nexora.app/reset-password",
    });
    setLoading(false);
    if (err) { setError(err.message); return; }
    setSuccess("Passwort-Reset E-Mail gesendet! Check dein Postfach.");
  }

  return (
    <div style={{
      height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <div style={{
        width: 380, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: 20, padding: 32, backdropFilter: "blur(12px)",
      }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{
            fontSize: 28, fontWeight: 700, letterSpacing: "-0.5px",
            background: "linear-gradient(135deg, #a78fff, #00d4ff)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>Nexvoy</div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
            {view === "login"    ? "Willkommen zurück"
           : view === "register" ? "Konto erstellen"
           :                       "Passwort zurücksetzen"}
          </div>
        </div>

        {/* Error / Success */}
        {error   && <div style={{ background: "rgba(255,77,109,0.15)", border: "1px solid rgba(255,77,109,0.4)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#ff4d6d", marginBottom: 16 }}>{error}</div>}
        {success && <div style={{ background: "rgba(0,212,160,0.12)", border: "1px solid rgba(0,212,160,0.35)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#00d4a0", marginBottom: 16 }}>{success}</div>}

        {/* Fields */}
        <div style={{ display: "grid", gap: 12 }}>
          {view === "register" && (
            <div className="field">
              <label>Dein Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Max Mustermann" />
            </div>
          )}
          <div className="field">
            <label>E-Mail</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="max@example.com"
              onKeyDown={(e) => e.key === "Enter" && (view === "login" ? handleLogin() : view === "register" ? handleRegister() : handleForgot())} />
          </div>
          {view !== "forgot" && (
            <div className="field">
              <label>Passwort</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
                onKeyDown={(e) => e.key === "Enter" && (view === "login" ? handleLogin() : handleRegister())} />
            </div>
          )}
        </div>

        {/* Primary action */}
        <button
          className="btn btnPrimary"
          style={{ width: "100%", marginTop: 20, padding: "12px", fontSize: 14, fontWeight: 600, opacity: loading ? 0.6 : 1 }}
          disabled={loading}
          onClick={view === "login" ? handleLogin : view === "register" ? handleRegister : handleForgot}
        >
          {loading ? "…"
           : view === "login"    ? "Anmelden"
           : view === "register" ? "Konto erstellen"
           :                       "Reset-E-Mail senden"}
        </button>

        {/* Footer links */}
        <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
          {view === "login" && <>
            <button className="btn" style={{ fontSize: 12, padding: "4px 8px", background: "none", border: "none", color: "rgba(255,255,255,0.5)" }}
              onClick={() => { setError(""); setSuccess(""); setView("forgot"); }}>
              Passwort vergessen?
            </button>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.45)" }}>
              Noch kein Konto?{" "}
              <button className="btn" style={{ fontSize: 13, padding: 0, background: "none", border: "none", color: "rgba(167,143,255,0.9)" }}
                onClick={() => { setError(""); setSuccess(""); setView("register"); }}>
                Registrieren
              </button>
            </div>
          </>}
          {view === "register" && (
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.45)" }}>
              Schon ein Konto?{" "}
              <button className="btn" style={{ fontSize: 13, padding: 0, background: "none", border: "none", color: "rgba(167,143,255,0.9)" }}
                onClick={() => { setError(""); setSuccess(""); setView("login"); }}>
                Anmelden
              </button>
            </div>
          )}
          {view === "forgot" && (
            <button className="btn" style={{ fontSize: 13, padding: "4px 8px", background: "none", border: "none", color: "rgba(255,255,255,0.5)" }}
              onClick={() => { setError(""); setSuccess(""); setView("login"); }}>
              ← Zurück zur Anmeldung
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
