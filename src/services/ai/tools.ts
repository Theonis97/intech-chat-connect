/**
 * Définition des outils (function calling, JSON Schema) et leur exécution locale.
 */
import Fuse from "fuse.js";
import type { Product, Zone } from "@/services/api";
import type { ToolDef } from "./aiClient";
import { parseAndMatchProducts, searchProducts } from "./productMatch";
import { upsertDraft, clearDraft, getDraft } from "./draftStore";
import { sendProductToClient, sendCatalogToClient } from "./catalogSender";
import type { DraftItem, OrderDraft } from "./types";

const JOURS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

/** Convertit "aujourd'hui"/"demain"/un nom de jour en nom de jour FR. */
function resolveDeliveryDay(when?: string): string | undefined {
  if (!when) return undefined;
  const w = when.toLowerCase().trim();
  const todayIdx = (new Date().getDay() + 6) % 7; // 0 = Lundi
  if (w.includes("aujour") || w.includes("today")) return JOURS[todayIdx];
  if (w.includes("demain") || w.includes("tomorrow"))
    return JOURS[(todayIdx + 1) % 7];
  const direct = JOURS.find((j) => j.toLowerCase() === w);
  return direct;
}

/** Retrouve l'_id de zone à partir d'un nom/mot-clé libre. */
function matchZoneId(query: string | undefined, zones: Zone[]): string | undefined {
  if (!query || !zones?.length) return undefined;
  const q = query.toLowerCase().trim();
  const exact = zones.find((z) => z.name.toLowerCase() === q);
  if (exact) return exact._id;
  const partial = zones.find(
    (z) =>
      z.name.toLowerCase().includes(q) ||
      q.includes(z.name.toLowerCase().split(",")[0].trim())
  );
  if (partial) return partial._id;
  const fuse = new Fuse(zones, { keys: ["name"], threshold: 0.4 });
  return fuse.search(query)[0]?.item._id;
}

/** Normalise le type de commande vers une valeur acceptée par le formulaire. */
function normalizeOrderType(value?: string): string | undefined {
  if (!value) return undefined;
  const x = value.toLowerCase();
  if (x.includes("urgent") || x.includes("urgence")) return "urgent";
  if (x.includes("echange") || x.includes("échange") || x.includes("rechange"))
    return "rechange";
  return "order";
}

export function buildToolDefs(): ToolDef[] {
  const draftOrderProps = {
    items: {
      type: "array",
      description: "Produits commandés",
      items: {
        type: "object",
        properties: {
          product: {
            type: "string",
            description: "Nom du produit tel qu'il apparaît au catalogue",
          },
          quantity: { type: "number", description: "Quantité" },
        },
        required: ["product", "quantity"],
      },
    },
    clientName: { type: "string", description: "Nom du client" },
    clientPhone: { type: "string", description: "Téléphone du client" },
    deliveryAddress: { type: "string", description: "Adresse de livraison" },
    zone: {
      type: "string",
      description:
        "Zone de livraison (nom d'un secteur parmi la liste des zones fournies)",
    },
    deliveryWhen: {
      type: "string",
      description:
        "Quand livrer : 'aujourd'hui', 'demain', ou un jour de la semaine",
    },
    orderType: {
      type: "string",
      enum: ["order", "rechange", "urgent"],
      description:
        "Type : 'order' (livraison normale), 'rechange' (échange), 'urgent' (urgence)",
    },
    note: { type: "string", description: "Note complémentaire éventuelle" },
  } as const;

  return [
    {
      type: "function",
      function: {
        name: "search_products",
        description:
          "Recherche des produits du catalogue par nom ou mot-clé. À utiliser pour vérifier l'existence et le prix d'un produit avant d'en parler.",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Nom ou mot-clé du produit recherché",
            },
          },
          required: ["query"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "send_product",
        description:
          "Envoie au client la fiche d'un produit précis (image + description) via WhatsApp. À utiliser quand le client s'intéresse à un produit plutôt que de décrire le produit en texte.",
        parameters: {
          type: "object",
          properties: {
            product: {
              type: "string",
              description: "Nom du produit à envoyer (tel qu'au catalogue)",
            },
          },
          required: ["product"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "send_catalog",
        description:
          "Envoie tout le catalogue au client (une fiche produit par article). À utiliser uniquement si le client demande à voir le catalogue / les produits disponibles.",
        parameters: { type: "object", properties: {} },
      },
    },
    {
      type: "function",
      function: {
        name: "prepare_draft_order",
        description:
          "Crée/complète un brouillon de commande quand assez d'infos sont réunies : produits + quantités, nom, téléphone, adresse/zone, jour de livraison. Demande d'abord au client s'il souhaite être livré aujourd'hui ou demain.",
        parameters: {
          type: "object",
          properties: draftOrderProps,
          required: ["items"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "update_draft_order",
        description:
          "Modifie le brouillon de commande existant de la conversation (ne renseigner que les champs à changer).",
        parameters: { type: "object", properties: draftOrderProps },
      },
    },
    {
      type: "function",
      function: {
        name: "cancel_draft_order",
        description:
          "Annule / supprime le brouillon de commande en cours de la conversation.",
        parameters: { type: "object", properties: {} },
      },
    },
  ];
}

interface DraftArgs {
  items?: Array<{ product: string; quantity: number }>;
  clientName?: string;
  clientPhone?: string;
  deliveryAddress?: string;
  zone?: string;
  deliveryWhen?: string;
  orderType?: string;
  note?: string;
}

interface ToolContext {
  conversationId: string;
  products: Product[];
  zones: Zone[];
  contactPhone: string;
}

/** Construit un patch de brouillon à partir des arguments fournis. */
function buildDraftPatch(a: DraftArgs, ctx: ToolContext): Partial<OrderDraft> {
  const patch: Partial<OrderDraft> = {};

  if (a.items && a.items.length) {
    const matched = parseAndMatchProducts(a.items, ctx.products);
    const items: DraftItem[] = matched.map((m) => ({
      productId: m.product,
      name: ctx.products.find((p) => p._id === m.product)?.name || m.product,
      quantity: m.quantity,
      price: m.price,
    }));
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    patch.items = items;
    patch.subtotal = subtotal;
    patch.total = subtotal;
  }

  if (a.clientName !== undefined) patch.clientName = a.clientName;
  if (a.clientPhone !== undefined) patch.clientPhone = a.clientPhone;
  if (a.deliveryAddress !== undefined) patch.deliveryAddress = a.deliveryAddress;
  if (a.note !== undefined) patch.note = a.note;
  if (a.zone !== undefined) patch.zone = matchZoneId(a.zone, ctx.zones) || a.zone;
  if (a.orderType !== undefined)
    patch.orderType = normalizeOrderType(a.orderType);
  if (a.deliveryWhen !== undefined) {
    const day = resolveDeliveryDay(a.deliveryWhen);
    if (day) patch.deliveryDate = day;
  }

  return patch;
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolContext
): Promise<unknown> {
  if (name === "search_products") {
    return { results: searchProducts(String(args?.query ?? ""), ctx.products) };
  }

  if (name === "send_product") {
    const query = String(args?.product ?? args?.query ?? "");
    const match = searchProducts(query, ctx.products, 1)[0];
    const found = match && ctx.products.find((p) => p._id === match.productId);
    if (!found) return { ok: false, error: `Produit introuvable: ${query}` };
    const sent = await sendProductToClient(
      found,
      ctx.contactPhone,
      ctx.conversationId
    );
    return { ok: sent > 0, product: found.name, sentMessages: sent };
  }

  if (name === "send_catalog") {
    const count = await sendCatalogToClient(
      ctx.products,
      ctx.contactPhone,
      ctx.conversationId
    );
    return { ok: count > 0, productsSent: count };
  }

  if (name === "prepare_draft_order") {
    const patch = buildDraftPatch((args ?? {}) as DraftArgs, ctx);
    const draft = upsertDraft(ctx.conversationId, { ...patch, status: "ready" });
    return {
      ok: true,
      subtotal: draft.subtotal,
      itemCount: draft.items.length,
    };
  }

  if (name === "update_draft_order") {
    if (!getDraft(ctx.conversationId)) {
      return { ok: false, error: "Aucun brouillon à modifier" };
    }
    const patch = buildDraftPatch((args ?? {}) as DraftArgs, ctx);
    const draft = upsertDraft(ctx.conversationId, { ...patch, status: "ready" });
    return {
      ok: true,
      subtotal: draft.subtotal,
      itemCount: draft.items.length,
    };
  }

  if (name === "cancel_draft_order") {
    const existed = !!getDraft(ctx.conversationId);
    clearDraft(ctx.conversationId);
    return { ok: existed, cancelled: existed };
  }

  return { error: `Outil inconnu: ${name}` };
}
