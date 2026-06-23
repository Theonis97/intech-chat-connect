import { Sparkles } from "lucide-react";

/** Petit badge « IA » affiché sur les messages envoyés par l'assistant. */
export function AIMessageBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
      <Sparkles className="h-2.5 w-2.5" />
      IA
    </span>
  );
}

export default AIMessageBadge;
