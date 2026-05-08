export type GroqChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type GroqTranscription = {
  text: string;
};

export async function groqTranscribeWhisper(params: {
  apiKey: string;
  wav: Blob;
  model?: string;
}): Promise<GroqTranscription> {
  const { apiKey, wav } = params;
  const model = params.model ?? "whisper-large-v3";

  const form = new FormData();
  form.append("model", model);
  form.append("file", wav, "audio.wav");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Groq STT failed (${res.status}): ${text || res.statusText}`);
  }

  return (await res.json()) as GroqTranscription;
}

