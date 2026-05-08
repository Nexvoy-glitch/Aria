// Narakeet TTS - realistic German voices via REST API
// Docs: https://www.narakeet.com/docs/automating/text-to-speech-api/

export async function elevenLabsTTS(params: {
  apiKey: string;   // Narakeet API key
  voiceId: string;  // voice name e.g. "ilse"
  text: string;
}): Promise<Blob> {
  const { apiKey, voiceId, text } = params;

  const voice = voiceId || "ilse";

  const res = await fetch(
    `https://api.narakeet.com/text-to-speech/mp3?voice=${encodeURIComponent(voice)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
        "x-api-key": apiKey,
        "accept": "application/octet-stream",
      },
      body: text,
    }
  );

  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Narakeet TTS failed (${res.status}): ${t || res.statusText}`);
  }

  const data = await res.arrayBuffer();
  return new Blob([data], { type: "audio/mpeg" });
}
