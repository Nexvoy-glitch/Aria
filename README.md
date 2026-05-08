# Aria (Tauri) – Voice LLM Assistant

Windows Desktop app (Tauri v2) with React UI, Groq (LLM + Whisper STT), ElevenLabs (TTS) and futuristic 2D animations.

## Prereqs
- Node.js (LTS)
- Rust toolchain (stable) + MSVC build tools (for Tauri on Windows)

## Dev
```bash
npm install
npm run tauri dev
```

## Build
```bash
npm run tauri build
```

## Notes
- API keys are handled via Tauri commands (see `src-tauri/src/commands.rs`).

