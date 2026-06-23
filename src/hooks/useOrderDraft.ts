import { useEffect, useState } from "react";
import { getDraft, subscribeDraft } from "@/services/ai/draftStore";
import type { OrderDraft } from "@/services/ai/types";

/** S'abonne au brouillon IA d'une conversation pour le rendu UI. */
export function useOrderDraft(conversationId?: string): OrderDraft | null {
  const [draft, setDraft] = useState<OrderDraft | null>(() =>
    conversationId ? getDraft(conversationId) : null
  );

  useEffect(() => {
    if (!conversationId) {
      setDraft(null);
      return;
    }
    setDraft(getDraft(conversationId));
    return subscribeDraft(conversationId, setDraft);
  }, [conversationId]);

  return draft;
}
