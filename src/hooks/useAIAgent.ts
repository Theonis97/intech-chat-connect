import { useCallback, useRef } from "react";
import type { SocketMessage } from "@/services/socket";
import {
  isAIConfigured,
  isAIEnabledForConversation,
} from "@/services/ai/aiConfig";
import { isLeader } from "@/services/ai/leaderLock";
import { getActiveAccount } from "@/services/ai/account";
import { runOrderAgent } from "@/services/ai/orderAgent";

const DEBOUNCE_MS = 1500;

/**
 * Point d'entrée de l'agent IA : appelé à chaque message socket entrant.
 * Applique tous les garde-fous (texte client uniquement, opt-in, leader,
 * dédup, debounce, anti-concurrence) avant de déclencher l'agent.
 */
export function useAIAgent() {
  const processed = useRef<Set<string>>(new Set());
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const inFlight = useRef<Set<string>>(new Set());
  const pendingText = useRef<Map<string, string>>(new Map());

  const onIncoming = useCallback((msg: SocketMessage) => {
    if (!isAIConfigured()) return;
    if (!msg || msg.type !== "text") return;
    if (msg.sender !== "contact") return; // jamais réagir à nos propres envois

    const text = (msg.content || "").trim();
    if (!text) return;

    const conversationId = msg.conversation || msg.conversationData?._id;
    if (!conversationId) return;
    if (!isAIEnabledForConversation(conversationId)) return;

    // Déduplication par identifiant de message.
    if (msg._id) {
      if (processed.current.has(msg._id)) return;
      processed.current.add(msg._id);
    }

    // Verrou leader : un seul onglet/poste répond.
    const account = getActiveAccount();
    if (!account || !isLeader(account._id)) return;

    pendingText.current.set(conversationId, text);

    // Debounce par conversation (le client envoie souvent plusieurs bulles).
    const existing = timers.current.get(conversationId);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      timers.current.delete(conversationId);
      if (inFlight.current.has(conversationId)) return;
      inFlight.current.add(conversationId);

      const latestText = pendingText.current.get(conversationId) || text;
      void runOrderAgent({
        conversationId,
        contactName: msg.conversationData?.contact?.name,
        contactPhone: msg.conversationData?.contact?.phone || "",
        latestText,
      })
        .catch((error) => console.error("Agent IA:", error))
        .finally(() => {
          inFlight.current.delete(conversationId);
        });
    }, DEBOUNCE_MS);

    timers.current.set(conversationId, timer);
  }, []);

  return { onIncoming };
}
