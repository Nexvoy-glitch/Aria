// Simple persistent memory: stores key facts Aria learns about the user.
// Saved to localStorage (and vault if available).

export interface Memory {
  facts: string[];        // short extracted facts, e.g. "User's name is Max"
  lastUpdated: number;    // timestamp
}

const LS_KEY = "aria.memory";

export function loadMemory(): Memory {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as Memory;
  } catch { /* ignore */ }
  return { facts: [], lastUpdated: Date.now() };
}

export function saveMemory(m: Memory) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(m));
  } catch { /* ignore */ }
}

export function addFact(m: Memory, fact: string): Memory {
  const trimmed = fact.trim();
  if (!trimmed || m.facts.includes(trimmed)) return m;
  const next: Memory = { facts: [...m.facts.slice(-39), trimmed], lastUpdated: Date.now() };
  saveMemory(next);
  return next;
}

export function clearMemory(): Memory {
  const empty: Memory = { facts: [], lastUpdated: Date.now() };
  saveMemory(empty);
  return empty;
}

export function memoryToSystemSnippet(m: Memory): string {
  if (!m.facts.length) return "";
  return `Memory about this user (learned from past conversations):\n${m.facts.map((f) => `- ${f}`).join("\n")}`;
}
