/**
 * Récupération du compte WhatsApp actif (même logique que les composants,
 * centralisée ici pour la couche IA).
 */
import { authService, type WhatsAppAccount } from "@/services/api";

export function getActiveAccount(): WhatsAppAccount | null {
  const user = authService.getUser();
  if (!user || !user.accounts || user.accounts.length === 0) {
    return null;
  }
  const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
  return (
    user.accounts.find((acc) => acc._id === activeAccountId) ||
    user.accounts.find((acc) => acc.active) ||
    user.accounts[0]
  );
}
