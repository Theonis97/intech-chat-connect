/**
 * Envoi d'un produit ou de tout le catalogue au client, réutilisé par les
 * outils de l'agent IA. Reprend la logique réseau de ChatWindow.handleProductSelect
 * / handleSendAllCatalog, sans dépendance à l'état React (les messages sont
 * marqués isAssistant pour le badge « IA »).
 */
import {
  authService,
  facebookGraphService,
  messageService,
  type Product,
} from "@/services/api";
import { getActiveAccount } from "./account";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Envoie un produit (chacune de ses "responses" : image + texte) au client.
 * Retourne le nombre de messages effectivement envoyés.
 */
export async function sendProductToClient(
  product: Product,
  contactPhone: string,
  conversationId: string
): Promise<number> {
  const account = getActiveAccount();
  const user = authService.getUser();
  if (!account?.phone_id || !account?.token || !user?._id) return 0;

  const to = (contactPhone || "").replace(/\s+/g, "").replace(/^\+/, "");
  const responses = product.responses || [];
  let sent = 0;

  for (const [index, response] of responses.entries()) {
    const productMessage = response.value;
    try {
      let graphResponse;
      if (response.image) {
        const media = await messageService.getMedia(
          response.image,
          account.phone_id,
          account.token
        );
        graphResponse = await facebookGraphService.sendMediaMessage(
          account.phone_id,
          account.token,
          to,
          media.mediaId,
          "image",
          productMessage
        );
      } else {
        graphResponse = await facebookGraphService.sendTextMessage(
          account.phone_id,
          account.token,
          to,
          productMessage
        );
      }

      const messageId = graphResponse.messages?.[0]?.id;
      if (!messageId) continue;

      const code =
        response.code ||
        (index === responses.length - 1 && product.code ? product.code : "") ||
        "";

      await messageService.createMessage({
        conversation: conversationId,
        messageId,
        content: productMessage,
        mediaUrl: response.image || "",
        code,
        type: response.image ? "image" : "text",
        user: user._id,
        sender: "user",
        token: account.token,
        isAssistant: true,
      });
      sent++;
    } catch (error) {
      console.error("Echec de l'envoi d'un produit (IA):", error);
    }
    await wait(700);
  }

  return sent;
}

/**
 * Envoie tout le catalogue (un message par produit disposant d'une image).
 * Retourne le nombre de produits envoyés.
 */
export async function sendCatalogToClient(
  products: Product[],
  contactPhone: string,
  conversationId: string
): Promise<number> {
  let count = 0;
  for (const product of products) {
    if (product.responses?.find((v) => v.image)) {
      const sent = await sendProductToClient(
        { ...product, responses: product.responses.filter((v) => v.image) },
        contactPhone,
        conversationId
      );
      if (sent > 0) count++;
    }
  }
  return count;
}
