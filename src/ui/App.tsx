import { useEffect, useMemo, useState } from "react";
import { ChatScreen } from "./screens/ChatScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { AuthScreen } from "./screens/AuthScreen";
import { supabase } from "../shared/supabase";
import { syncFromCloud } from "../shared/keyStore";
import type { User } from "@supabase/supabase-js";

type Route = "chat" | "settings";

export function App() {
  const [user, setUser]               = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [route, setRoute]             = useState<Route>("chat");
  const [menuOpen, setMenuOpen]       = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) void syncFromCloud();
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) void syncFromCloud();
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    setMenuOpen(false); setRoute("chat");
  }

  const screen = useMemo(() => {
    if (route === "settings") return <SettingsScreen />;
    return <ChatScreen />;
  }, [route]);

  if (authLoading) return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontSize: 28, fontWeight: 700, background: "linear-gradient(135deg, #a78fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Nexvoy</div>
    </div>
  );

  if (!user) return (
    <div className="appShell" style={{ gridTemplateRows: "1fr" }}>
      <AuthScreen onAuth={() => setRoute("chat")} />
    </div>
  );

  return (
    <div className="appShell">
      <header className="topBar">
        <div className="topLeft">
          <button className="hamburger" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu">≡</button>
          <div style={{ fontSize: 16, fontWeight: 700, background: "linear-gradient(135deg, #a78fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", padding: "6px 10px" }}>Nexvoy</div>
        </div>
        <div className="topRight">
          <div style={{ padding: "6px 12px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)", fontSize: 12, color: "rgba(255,255,255,0.7)" }}>
            {user.email}
          </div>
        </div>
      </header>
      <main className="content">{screen}</main>
      {menuOpen && (
        <>
          <div className="drawerBackdrop" onClick={() => setMenuOpen(false)} />
          <div className="drawer">
            <div style={{ padding: "12px 14px", borderRadius: 12, background: "rgba(167,143,255,0.08)", border: "1px solid rgba(167,143,255,0.2)", marginBottom: 4 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{user.email?.split("@")[0]}</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>{user.email}</div>
            </div>
            <button className="drawerItem" data-active={route === "chat"} onClick={() => { setRoute("chat"); setMenuOpen(false); }}>🔮 Home / Orb</button>
            <button className="drawerItem" data-active={route === "settings"} onClick={() => { setRoute("settings"); setMenuOpen(false); }}>⚙️ Einstellungen</button>
            <hr style={{ border: "none", borderTop: "1px solid rgba(255,255,255,0.08)", margin: "6px 0" }} />
            <button className="drawerItem" style={{ color: "rgba(255,100,100,0.9)" }} onClick={() => void handleLogout()}>Abmelden</button>
          </div>
        </>
      )}
    </div>
  );
}
