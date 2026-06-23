/**
 * Stockage des brouillons de commande produits par l'IA.
 * Source de vérité frontend : Map mémoire + miroir localStorage, avec pub/sub
 * pour rafraîchir l'UI (le brouillon peut être créé pour une conversation non
 * ouverte, hors du cycle de rendu d'un composant monté).
 */
import type { OrderDraft } from "./types";

const PREFIX = "aiOrderDraft:";

const store = new Map<string, OrderDraft>();

type Listener = (draft: OrderDraft | null) => void;
const listeners = new Map<string, Set<Listener>>();

function persist(conversationId: string, draft: OrderDraft | null): void {
  try {
    if (draft) {
      localStorage.setItem(PREFIX + conversationId, JSON.stringify(draft));
    } else {
      localStorage.removeItem(PREFIX + conversationId);
    }
  } catch {
    /* ignore quota / mode privé */
  }
}

function notify(conversationId: string): void {
  const draft = getDraft(conversationId);
  listeners.get(conversationId)?.forEach((l) => l(draft));
}

export function getDraft(conversationId: string): OrderDraft | null {
  if (!conversationId) return null;
  if (store.has(conversationId)) return store.get(conversationId) ?? null;
  try {
    const raw = localStorage.getItem(PREFIX + conversationId);
    if (raw) {
      const draft = JSON.parse(raw) as OrderDraft;
      store.set(conversationId, draft);
      return draft;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function upsertDraft(
  conversationId: string,
  patch: Partial<OrderDraft>
): OrderDraft {
  const prev = getDraft(conversationId);
  const next: OrderDraft = {
    conversationId,
    items: [],
    subtotal: 0,
    total: 0,
    status: "collecting",
    ...(prev ?? {}),
    ...patch,
    updatedAt: Date.now(),
  };
  store.set(conversationId, next);
  persist(conversationId, next);
  notify(conversationId);
  return next;
}

export function clearDraft(conversationId: string): void {
  if (!conversationId) return;
  store.delete(conversationId);
  persist(conversationId, null);
  notify(conversationId);
}

export function subscribeDraft(
  conversationId: string,
  listener: Listener
): () => void {
  if (!listeners.has(conversationId)) {
    listeners.set(conversationId, new Set());
  }
  listeners.get(conversationId)!.add(listener);
  return () => {
    listeners.get(conversationId)?.delete(listener);
  };
}
