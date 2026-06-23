/**
 * Verrou « leader » léger par compte WhatsApp, pour éviter que plusieurs onglets
 * /postes ayant l'app ouverte répondent en double au même client.
 * Basé sur un enregistrement localStorage rafraîchi par heartbeat. Imparfait
 * (la robustesse réelle nécessiterait le backend), mais suffisant en garde-fou.
 */
const KEY_PREFIX = "aiLeader:";
const HEARTBEAT_MS = 3000;
const STALE_MS = 8000;

const tabId =
  Math.random().toString(36).slice(2) + Date.now().toString(36);

interface LeaderRecord {
  id: string;
  ts: number;
}

function read(account: string): LeaderRecord | null {
  try {
    const raw = localStorage.getItem(KEY_PREFIX + account);
    return raw ? (JSON.parse(raw) as LeaderRecord) : null;
  } catch {
    return null;
  }
}

function write(account: string, rec: LeaderRecord): void {
  try {
    localStorage.setItem(KEY_PREFIX + account, JSON.stringify(rec));
  } catch {
    /* ignore */
  }
}

/**
 * Tente de prendre/conserver le leadership. Renvoie true si cet onglet est
 * leader (record absent, périmé, ou déjà détenu par cet onglet).
 */
export function isLeader(account: string): boolean {
  if (!account) return true;
  const rec = read(account);
  const now = Date.now();
  if (!rec || now - rec.ts > STALE_MS || rec.id === tabId) {
    write(account, { id: tabId, ts: now });
    return true;
  }
  return false;
}

let heartbeat: ReturnType<typeof setInterval> | null = null;

export function startLeaderHeartbeat(account: string): void {
  if (heartbeat || !account) return;
  isLeader(account);
  heartbeat = setInterval(() => {
    const rec = read(account);
    if (!rec || rec.id === tabId || Date.now() - rec.ts > STALE_MS) {
      write(account, { id: tabId, ts: Date.now() });
    }
  }, HEARTBEAT_MS);
}

export function stopLeaderHeartbeat(): void {
  if (heartbeat) {
    clearInterval(heartbeat);
    heartbeat = null;
  }
}
