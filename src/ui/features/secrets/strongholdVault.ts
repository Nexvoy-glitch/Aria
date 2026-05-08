import { appDataDir } from "@tauri-apps/api/path";
import { Client, Stronghold } from "@tauri-apps/plugin-stronghold";

const CLIENT_NAME = "aria";

let vaultPromise: Promise<{ stronghold: Stronghold; client: Client }> | null = null;

function getVault(): Promise<{ stronghold: Stronghold; client: Client }> {
  if (!vaultPromise) {
    vaultPromise = (async () => {
      const vaultPath = `${await appDataDir()}/aria.vault.hold`;
      const vaultPassword = "aria-local-vault";
      const stronghold = await Stronghold.load(vaultPath, vaultPassword);
      let client: Client;
      try {
        client = await stronghold.loadClient(CLIENT_NAME);
      } catch {
        client = await stronghold.createClient(CLIENT_NAME);
      }
      return { stronghold, client };
    })().catch((err) => {
      vaultPromise = null;
      throw err;
    });
  }
  return vaultPromise;
}

export async function vaultSetString(key: string, value: string): Promise<void> {
  const { stronghold, client } = await getVault();
  const store = client.getStore();
  const data = Array.from(new TextEncoder().encode(value));
  // Remove first – insert() throws if key already exists
  try { await store.remove(key); } catch { /* didn't exist yet */ }
  await store.insert(key, data);
  await stronghold.save();
}

export async function vaultGetString(key: string): Promise<string | null> {
  try {
    const { client } = await getVault();
    const store = client.getStore();
    const data = await store.get(key);
    if (!data || data.length === 0) return null;
    return new TextDecoder().decode(new Uint8Array(data));
  } catch {
    return null;
  }
}

export async function vaultTrySetString(key: string, value: string): Promise<boolean> {
  try {
    await vaultSetString(key, value);
    return true;
  } catch {
    return false;
  }
}
