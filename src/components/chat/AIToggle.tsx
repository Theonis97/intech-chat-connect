import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Switch } from "../ui/switch";
import {
  isAIConfigured,
  isAIEnabledForConversation,
  setAIEnabledForConversation,
  subscribeAIConfig,
} from "@/services/ai/aiConfig";

interface AIToggleProps {
  conversationId?: string;
}

/** Interrupteur opt-in de l'assistant IA pour une conversation. */
export function AIToggle({ conversationId }: AIToggleProps) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!conversationId) return;
    setEnabled(isAIEnabledForConversation(conversationId));
    return subscribeAIConfig(() =>
      setEnabled(isAIEnabledForConversation(conversationId))
    );
  }, [conversationId]);

  if (!isAIConfigured() || !conversationId) return null;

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
        onCheckedChange={(value) =>
          setAIEnabledForConversation(conversationId, value)
        }
        aria-label="Activer l'assistant IA pour cette conversation"
      />
    </div>
  );
}

export default AIToggle;
