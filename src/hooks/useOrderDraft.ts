import { useEffect, useState } from "react";
import {
  orderDraftService,
  draftConversationId,
  type ApiOrderDraft,
} from "@/services/api";
import { socketService, type AiDraftUpdate } from "@/services/socket";

/**
 * S'abonne au brouillon IA d'une conversation pour le rendu UI.
 * Source de vérité : backend (collection orderdrafts). Récupère le brouillon au
 * montage puis se met à jour en temps réel via l'event socket `ai_draft_updated`
 * (remplace l'ancien pub/sub localStorage).
 */
export function useOrderDraft(conversationId?: string): ApiOrderDraft | null {
  const [draft, setDraft] = useState<ApiOrderDraft | null>(null);

  useEffect(() => {
    if (!conversationId) {
      setDraft(null);
      return;
    }

    let cancelled = false;
    orderDraftService
      .getDraft(conversationId)
      .then((d) => {
        if (!cancelled) setDraft(d);
      })
      .catch(() => {
        if (!cancelled) setDraft(null);
      });

    const handler = (...args: unknown[]) => {
      const payload = args[0] as AiDraftUpdate;
      const d = payload?.draft;
      if (!d || draftConversationId(d as ApiOrderDraft) !== conversationId) {
        return;
      }
      if ((d as { deleted?: boolean }).deleted) {
        setDraft(null);
      } else {
        setDraft(d as ApiOrderDraft);
      }
    };

    socketService.on("ai_draft_updated", handler);
    return () => {
      cancelled = true;
      socketService.off("ai_draft_updated", handler);
    };
  }, [conversationId]);

  return draft;
}
