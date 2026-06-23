/**
 * Types partagés de l'agent IA conversationnel.
 */

export interface DraftItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

/**
 * Brouillon de commande produit par l'IA, en attente de validation humaine.
 * Stocké côté frontend (mémoire + localStorage), pas en base.
 */
export interface OrderDraft {
  conversationId: string;
  clientName?: string;
  clientPhone?: string;
  deliveryAddress?: string;
  zone?: string;
  deliveryFee?: number;
  deliveryDate?: string;
  orderType?: string; // "order" | "rechange" | "urgent"
  note?: string;
  items: DraftItem[];
  subtotal: number;
  total: number;
  status: "collecting" | "ready";
  updatedAt: number;
}

export interface AgentRunInput {
  conversationId: string;
  contactName?: string;
  contactPhone: string;
  latestText: string;
}
