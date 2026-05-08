import { useCallback, useEffect, useRef, useState } from "react";
import { audioBlobToWav } from "../features/voice/wav";
import { groqTranscribeWhisper } from "../features/groq/groq";
import { groqChatCompletionsStream } from "../features/groq/chatStream";
import { ariaSystemPrompt, mightContainPersonalInfo } from "../../shared/prompts/ariaSystemPrompt";
import { elevenLabsTTS } from "../features/elevenlabs/tts";
import { AriaOrb, type AriaOrbMode } from "../components/AriaOrb";
import { getApiKeys, getProfile } from "../../shared/keyStore";
import { loadMemory, addFact, memoryToSystemSnippet, type Memory } from "../../shared/memory";

type ChatMsg = { id: string; role: "user" | "assistant"; content: string };

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Date.now() + Math.random());
}

interface MicMeter { getLevel: () => number; dispose: () => void; }

function createInlineMicMeter(stream: MediaStream): MicMeter {
  let level = 0, rafId = 0, closed = false;
  try {
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      if (closed) return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) { const v = (data[i]! - 128) / 128; sum += v * v; }
      level = Math.max(0, Math.min(1, Math.sqrt(sum / data.length) * 3.0));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return {
      getLevel: () => level,
      dispose: () => { closed = true; cancelAnimationFrame(rafId); void ctx.close().catch(() => {}); },
    };
  } catch { return { getLevel: () => 0, dispose: () => {} }; }
}

function splitIntoSentences(text: string): string[] {
  const raw = text.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) ?? [text];
  return raw.map((s) => s.trim()).filter((s) => s.length > 2);
}

export function ChatScreen() {
  const [messages, setMessages]             = useState<ChatMsg[]>([
    { id: newId(), role: "assistant", content: "Hi, ich bin Aria. Sag mir, was du machen willst." },
  ]);
  const [isRecording, setIsRecording]       = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isGenerating, setIsGenerating]     = useState(false);
  const [isSpeaking, setIsSpeaking]         = useState(false);
  const [isWaking, setIsWaking]             = useState(false);
  const [micLevel, setMicLevel]             = useState(0);
  const [memory, setMemory]                 = useState<Memory>(() => loadMemory());
  const [language, setLanguage]             = useState("auto");

  const currentAudioRef  = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef      = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef        = useRef<BlobPart[]>([]);
  const timerRef         = useRef<number | null>(null);
  const micMeterRef      = useRef<MicMeter | null>(null);
  const micRafRef        = useRef<number | null>(null);
  const silenceTimerRef  = useRef<number | null>(null);
  const lastSpeechRef    = useRef(Date.now());
  const isRecordingRef   = useRef(false);
  isRecordingRef.current = isRecording;

  const canRecord = typeof MediaRecorder !== "undefined";

  function stopSpeaking() {
    ttsAbortRef.current = true;
    const a = currentAudioRef.current;
    if (a) { try { a.pause(); a.src = ""; } catch { /**/ } currentAudioRef.current = null; }
    setIsSpeaking(false);
  }

  async function playBlob(blob: Blob, abortCheck: () => boolean): Promise<void> {
    if (abortCheck()) return;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudioRef.current = audio;
    return new Promise<void>((resolve) => {
      const cleanup = () => { URL.revokeObjectURL(url); if (currentAudioRef.current === audio) currentAudioRef.current = null; resolve(); };
      audio.onended  = cleanup;
      audio.onerror  = cleanup;
      void audio.play().catch(cleanup);
    });
  }

  // ── LLM + TTS ──────────────────────────────────────────────────────────────

  const runLLMFromMessages = useCallback(async (nextMessages: ChatMsg[]) => {
    const keys    = getApiKeys();
    const profile = getProfile();

    if (!keys.groqApiKey) {
      setMessages((ms) => [...ms, { id: newId(), role: "assistant", content: "Bitte trage zuerst deinen Groq API Key in den Einstellungen ein." }]);
      return;
    }

    const userIdentity = profile.displayName || profile.email
      ? `User: name=${profile.displayName}, email=${profile.email}, signature=${profile.signature}` : "";
    const memSnippet = memoryToSystemSnippet(memory);
    const langHint   = language !== "auto" ? `Always respond in: ${language}.` : "";

    const promptMessages = [
      { role: "system" as const, content: ariaSystemPrompt },
      ...(userIdentity ? [{ role: "system" as const, content: userIdentity }] : []),
      ...(memSnippet   ? [{ role: "system" as const, content: memSnippet  }] : []),
      ...(langHint     ? [{ role: "system" as const, content: langHint    }] : []),
      ...nextMessages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    ];

    setIsGenerating(true);
    const assistantId = newId();
    setMessages((ms) => [...ms, { id: assistantId, role: "assistant", content: "" }]);

    const narakeetKey = keys.elevenLabsApiKey; // reusing field for Narakeet key
    const voiceId     = keys.elevenLabsVoiceId || "ilse";
    const ttsEnabled  = !!narakeetKey;
    ttsAbortRef.current = false;

    let acc = "", ttsBuffer = "";
    let ttsQueue = Promise.resolve();

    const enqueueTTS = (sentence: string) => {
      if (!ttsEnabled || ttsAbortRef.current || sentence.trim().length < 3) return;
      ttsQueue = ttsQueue.then(async () => {
        if (ttsAbortRef.current) return;
        try {
          setIsSpeaking(true);
          const blob = await elevenLabsTTS({ apiKey: narakeetKey, voiceId, text: sentence });
          if (!ttsAbortRef.current) await playBlob(blob, () => ttsAbortRef.current);
        } catch (e) { console.warn("TTS error:", e); }
      });
    };

    try {
      for await (const token of groqChatCompletionsStream({
        apiKey: keys.groqApiKey,
        model: "llama-3.3-70b-versatile",
        messages: promptMessages,
        temperature: 0.5,
      })) {
        acc += token; ttsBuffer += token;
        setMessages((ms) => ms.map((m) => m.id === assistantId ? { ...m, content: acc } : m));
        if (!ttsAbortRef.current && /[.!?…]\s*$/.test(ttsBuffer.trimEnd())) {
          const sentences = splitIntoSentences(ttsBuffer);
          const toSpeak   = sentences.slice(0, -1);
          ttsBuffer       = sentences[sentences.length - 1] ?? "";
          for (const s of toSpeak) enqueueTTS(s);
        }
      }
      if (!ttsAbortRef.current && ttsBuffer.trim()) {
        for (const s of splitIntoSentences(ttsBuffer)) enqueueTTS(s);
      }
      await ttsQueue;
    } catch (e) {
      setMessages((ms) => [...ms, { id: newId(), role: "assistant", content: `Fehler: ${(e as Error).message}` }]);
    } finally {
      setIsGenerating(false); setIsSpeaking(false);
      const lastUser = nextMessages.filter((m) => m.role === "user").at(-1);
      if (lastUser && mightContainPersonalInfo(lastUser.content)) {
        try {
          const k = getApiKeys();
          const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${k.groqApiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ model: "llama-3.1-8b-instant", messages: [
              { role: "system", content: "Extract ONE short factual statement about the user (max 12 words). Reply ONLY with the fact or NONE." },
              { role: "user", content: lastUser.content },
            ], max_tokens: 30, temperature: 0 }),
          });
          const data = await r.json() as { choices?: { message?: { content?: string } }[] };
          const fact = data.choices?.[0]?.message?.content?.trim() ?? "";
          if (fact && !fact.toUpperCase().includes("NONE")) setMemory((m) => addFact(m, fact));
        } catch { /**/ }
      }
    }
  }, [memory, language]);

  // ── Recording ──────────────────────────────────────────────────────────────

  const startRecording = useCallback(async () => {
    if (isRecordingRef.current) return;
    setIsWaking(true); setTimeout(() => setIsWaking(false), 800);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const meter = createInlineMicMeter(stream);
    micMeterRef.current = meter;
    const micTick = () => { const lvl = meter.getLevel(); setMicLevel(lvl); if (lvl > .04) lastSpeechRef.current = Date.now(); micRafRef.current = requestAnimationFrame(micTick); };
    micRafRef.current = requestAnimationFrame(micTick);
    silenceTimerRef.current = window.setInterval(() => { if (Date.now() - lastSpeechRef.current > 2500 && isRecordingRef.current) void stopRecordingAndTranscribe(); }, 300);
    const rec = new MediaRecorder(stream);
    chunksRef.current = [];
    rec.ondataavailable = (e) => { if (e.data?.size > 0) chunksRef.current.push(e.data); };
    rec.onstop = () => stream.getTracks().forEach((t) => t.stop());
    rec.start();
    mediaRecorderRef.current = rec;
    setIsRecording(true); setRecordingSeconds(0);
    lastSpeechRef.current = Date.now();
    timerRef.current = window.setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
  }, []);

  const stopRecordingAndTranscribe = useCallback(async () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    const stopped = new Promise<void>((resolve) => { const prev = rec.onstop as ((ev: Event) => void) | null; rec.onstop = (ev) => { prev?.call(rec, ev); resolve(); }; });
    rec.stop(); await stopped;
    mediaRecorderRef.current = null; setIsRecording(false);
    if (timerRef.current)        { window.clearInterval(timerRef.current); timerRef.current = null; }
    if (silenceTimerRef.current) { window.clearInterval(silenceTimerRef.current); silenceTimerRef.current = null; }
    if (micRafRef.current)       { cancelAnimationFrame(micRafRef.current); micRafRef.current = null; }
    micMeterRef.current?.dispose(); micMeterRef.current = null; setMicLevel(0);
    const blob = new Blob(chunksRef.current, { type: "audio/webm" }); chunksRef.current = [];
    if (!blob.size) return;
    const wav = await audioBlobToWav(blob);
    const keys = getApiKeys();
    if (!keys.groqApiKey) { setMessages((ms) => [...ms, { id: newId(), role: "assistant", content: "Bitte trage zuerst deinen Groq API Key in den Einstellungen ein." }]); return; }
    setIsTranscribing(true);
    try {
      const tr = await groqTranscribeWhisper({ apiKey: keys.groqApiKey, wav, model: "whisper-large-v3-turbo" });
      const text = tr.text?.trim() ?? "";
      if (!text) { setMessages((ms) => [...ms, { id: newId(), role: "assistant", content: "Ich habe nichts verstanden." }]); }
      else { setMessages((ms) => { const next = [...ms, { id: newId(), role: "user" as const, content: text }]; void runLLMFromMessages(next); return next; }); }
    } catch (e) { setMessages((ms) => [...ms, { id: newId(), role: "assistant", content: `STT Fehler: ${(e as Error).message}` }]); }
    finally { setIsTranscribing(false); }
  }, [runLLMFromMessages]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.code !== "Space" || e.repeat) return; if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return; e.preventDefault(); if (!isRecordingRef.current) void startRecording(); };
    const up   = (e: KeyboardEvent) => { if (e.code !== "Space") return; if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return; if (isRecordingRef.current) void stopRecordingAndTranscribe(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [startRecording, stopRecordingAndTranscribe]);

  const orbMode: AriaOrbMode = isWaking ? "waking" : isRecording ? "listening" : isTranscribing || isGenerating ? "thinking" : isSpeaking ? "speaking" : "idle";

  return (
    <div className="fullscreen">
      <div className="centerStage">
        <AriaOrb mode={orbMode} listenLevel={micLevel} speakLevel={0} />
      </div>
      <div className="bottomBar">
        <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 4 }}>
          {(["auto", "Deutsch", "English", "Français", "Español"] as const).map((l) => (
            <button key={l} className="btn" style={{ fontSize: 11, padding: "4px 9px", opacity: language === l ? 1 : 0.4, borderColor: language === l ? "rgba(255,255,255,0.5)" : undefined }} onClick={() => setLanguage(l)}>
              {l === "auto" ? "Auto" : l}
            </button>
          ))}
        </div>
        <div className="muted" style={{ textAlign: "center", fontSize: 12 }}>
          {isRecording ? `Listening… ${recordingSeconds}s` : isTranscribing ? "Transkribiere…" : isGenerating ? "Denke nach…" : isSpeaking ? "Spreche…" : "Halten oder Leertaste zum Sprechen"}
        </div>
        <div className="inputRow">
          {isSpeaking ? (
            <button className="iconBtn" data-danger="true" onClick={stopSpeaking} title="Stop">⏹</button>
          ) : <div style={{ width: 44, height: 44 }} />}
          <button className="holdBtn" data-active={isRecording} style={{ opacity: canRecord ? 1 : 0.5 }} disabled={!canRecord}
            onMouseDown={() => void startRecording()} onMouseUp={() => void stopRecordingAndTranscribe()}
            onMouseLeave={() => { if (isRecordingRef.current) void stopRecordingAndTranscribe(); }}
            onTouchStart={(e) => { e.preventDefault(); void startRecording(); }} onTouchEnd={(e) => { e.preventDefault(); void stopRecordingAndTranscribe(); }}>
            {isRecording ? `${recordingSeconds}s` : "Hold to talk"}
          </button>
          <button className="iconBtn" title={`${memory.facts.length} Erinnerungen`} style={{ fontSize: 18, opacity: memory.facts.length > 0 ? 1 : 0.3 }}
            onClick={() => { if (memory.facts.length > 0) alert("Erinnerungen:\n\n" + memory.facts.join("\n")); }}>🧠</button>
        </div>
      </div>
    </div>
  );
}
