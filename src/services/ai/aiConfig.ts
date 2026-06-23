/**
 * Configuration de l'agent IA (variables d'env Vite) et état d'activation
 * opt-in par conversation (persisté en localStorage), avec pub/sub léger.
 */

export const aiEnv = {
  apiKey: import.meta.env.VITE_OPENROUTER_API_KEY as string | undefined,
  model:
    (import.meta.env.VITE_OPENROUTER_MODEL as string | undefined) ||
    "z-ai/glm-5.2",
  maxSteps: Number(import.meta.env.VITE_AI_MAX_STEPS ?? 4) || 4,
  maxTokens: Number(import.meta.env.VITE_AI_MAX_TOKENS ?? 400) || 400,
  baseUrl: "https://openrouter.ai/api/v1",
};

/** L'IA n'est utilisable que si une clé OpenRouter est fournie. */
export function isAIConfigured(): boolean {
  return !!aiEnv.apiKey;
}

const ENABLED_CONVS_KEY = "aiAgentEnabledConvs";

type Listener = () => void;
const listeners = new Set<Listener>();

function emit(): void {
  listeners.forEach((l) => l());
}

export function subscribeAIConfig(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readEnabledSet(): Set<string> {
  try {
    const raw = localStorage.getItem(ENABLED_CONVS_KEY);
    return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set<string>();
  }
}

function writeEnabledSet(set: Set<string>): void {
  try {
    localStorage.setItem(ENABLED_CONVS_KEY, JSON.stringify([...set]));
  } catch {
    /* ignore quota / mode privé */
  }
  emit();
}

/** Opt-in : l'IA est OFF par défaut, activée explicitement par conversation. */
export function isAIEnabledForConversation(conversationId: string): boolean {
  if (!isAIConfigured() || !conversationId) return false;
  return readEnabledSet().has(conversationId);
}

export function setAIEnabledForConversation(
  conversationId: string,
  enabled: boolean
): void {
  if (!conversationId) return;
  const set = readEnabledSet();
  if (enabled) set.add(conversationId);
  else set.delete(conversationId);
  writeEnabledSet(set);
}
