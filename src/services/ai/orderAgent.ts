/**
 * Orchestration de l'agent IA : construit le contexte, exécute la boucle
 * d'appel d'outils, puis renvoie la réponse au client via le pipeline WhatsApp.
 */
import {
  authService,
  facebookGraphService,
  messageService,
  productService,
  orderService,
  type Product,
  type Zone,
  type WhatsAppAccount,
} from "@/services/api";
import { aiEnv } from "./aiConfig";
import { getActiveAccount } from "./account";
import { chatCompletion, type ChatMessage } from "./aiClient";
import { buildSystemPrompt, buildCatalogResume } from "./prompt";
import { buildToolDefs, executeTool } from "./tools";
import type { AgentRunInput } from "./types";

const CATALOG_TTL = 5 * 60 * 1000;
const catalogCache = new Map<string, { products: Product[]; ts: number }>();
let zonesCache: { zones: Zone[]; ts: number } | null = null;

async function loadProducts(account: WhatsAppAccount): Promise<Product[]> {
  if (!account?.shops?.length) return [];
  const cached = catalogCache.get(account._id);
  if (cached && Date.now() - cached.ts < CATALOG_TTL) return cached.products;
  try {
    const res = await productService.getProducts(account.shops, false);
    const products = res.data || [];
    catalogCache.set(account._id, { products, ts: Date.now() });
    return products;
  } catch {
    return cached?.products || [];
  }
}

async function loadZones(): Promise<Zone[]> {
  if (zonesCache && Date.now() - zonesCache.ts < CATALOG_TTL) {
    return zonesCache.zones;
  }
  try {
    const res = await orderService.getZones();
    const zones = res.data || [];
    zonesCache = { zones, ts: Date.now() };
    return zones;
  } catch {
    return zonesCache?.zones || [];
  }
}

async function loadHistory(conversationId: string): Promise<ChatMessage[]> {
  try {
    const res = await messageService.getMessages(conversationId, 1, 15);
    return (res.data || [])
      .filter((m) => m.type === "text" && m.content)
      .map<ChatMessage>((m) => ({
        role: m.sender === "contact" ? "user" : "assistant",
        content: m.content,
      }));
  } catch {
    return [];
  }
}

export async function runOrderAgent(input: AgentRunInput): Promise<void> {
  const account = getActiveAccount();
  if (!account) return;

  const [products, zones] = await Promise.all([
    loadProducts(account),
    loadZones(),
  ]);
  const system = buildSystemPrompt({
    businessName: account.name,
    contactName: input.contactName,
    catalogResume: products.length ? buildCatalogResume(products) : undefined,
    zonesResume: zones.length
      ? zones.map((z) => z.name).join(" | ")
      : undefined,
  });

  const history = await loadHistory(input.conversationId);
  // L'historique API peut être en retard sur le socket : garantir le dernier msg.
  const last = history[history.length - 1];
  if (!last || last.role !== "user" || last.content !== input.latestText) {
    history.push({ role: "user", content: input.latestText });
  }

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    ...history,
  ];
  const tools = buildToolDefs();

  let finalText = "";
  for (let step = 0; step < aiEnv.maxSteps; step++) {
    const reply = await chatCompletion(messages, tools);
    if (!reply) break;
    messages.push(reply);

    if (reply.tool_calls?.length) {
      for (const call of reply.tool_calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {
          /* arguments invalides → objet vide */
        }
        const result = await executeTool(call.function.name, args, {
          conversationId: input.conversationId,
          products,
          zones,
          contactPhone: input.contactPhone,
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          name: call.function.name,
          content: JSON.stringify(result),
        });
      }
      continue; // laisser le modèle produire une réponse texte après les outils
    }

    finalText = typeof reply.content === "string" ? reply.content : "";
    break;
  }

  if (finalText.trim()) {
    await sendAssistantReply(
      input.conversationId,
      input.contactPhone,
      finalText.trim()
    );
  }
}

/** Envoie un message au client (WhatsApp) marqué comme provenant de l'IA. */
export async function sendAssistantReply(
  conversationId: string,
  contactPhone: string,
  text: string
): Promise<void> {
  const account = getActiveAccount();
  const user = authService.getUser();
  if (!account?.phone_id || !account?.token || !user?._id) return;

  const to = (contactPhone || "").replace(/\s+/g, "").replace(/^\+/, "");
  try {
    const graph = await facebookGraphService.sendTextMessage(
      account.phone_id,
      account.token,
      to,
      text
    );
    const messageId = graph.messages?.[0]?.id;
    if (!messageId) return;

    await messageService.createMessage({
      conversation: conversationId,
      messageId,
      content: text,
      type: "text",
      user: user._id,
      sender: "user",
      token: account.token,
      isAssistant: true,
    });
  } catch (error) {
    console.error("Echec de l'envoi de la réponse IA:", error);
  }
}
