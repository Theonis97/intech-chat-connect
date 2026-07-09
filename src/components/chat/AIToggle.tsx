import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Switch } from "../ui/switch";
import { conversationService } from "@/services/api";
import { socketService, type AiEnabledUpdate } from "@/services/socket";
import { useToast } from "@/hooks/use-toast";

interface AIToggleProps {
  conversationId?: string;
  /** État initial, fourni par la conversation (source de vérité : backend). */
  aiEnabled?: boolean;
}

/**
 * Interrupteur opt-in de l'assistant IA pour une conversation.
 * L'état est persisté côté backend (Conversation.aiEnabled) et synchronisé
 * entre postes via l'event socket `ai_enabled_updated`.
 */
export function AIToggle({ conversationId, aiEnabled }: AIToggleProps) {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(!!aiEnabled);
  const [saving, setSaving] = useState(false);

  // Refléter la valeur venant de la conversation (changement de conversation).
  useEffect(() => {
    setEnabled(!!aiEnabled);
  }, [aiEnabled, conversationId]);

  // Synchronisation multi-poste : écouter les bascules émises par le backend.
  useEffect(() => {
    if (!conversationId) return;
    const handler = (...args: unknown[]) => {
      const payload = args[0] as AiEnabledUpdate;
      if (payload?.conversationId === conversationId) {
        setEnabled(!!payload.aiEnabled);
      }
    };
    socketService.on("ai_enabled_updated", handler);
    return () => socketService.off("ai_enabled_updated", handler);
  }, [conversationId]);

  if (!conversationId) return null;

  const onToggle = async (value: boolean) => {
    setEnabled(value); // optimiste
    setSaving(true);
    try {
      await conversationService.setAiEnabled(conversationId, value);
    } catch (error) {
      console.error("setAiEnabled", error);
      setEnabled(!value); // rollback
      toast({
        title: "Erreur",
        description: "Impossible de changer le mode assistant IA.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="flex items-center gap-1.5"
      title="Réponses automatiques par l'assistant IA"
    >
      <Sparkles
        className={`h-4 w-4 ${enabled ? "text-primary" : "text-muted-foreground"}`}
      />
      <Switch
        checked={enabled}
        disabled={saving}
        onCheckedChange={onToggle}
        aria-label="Activer l'assistant IA pour cette conversation"
      />
    </div>
  );
}

export default AIToggle;
