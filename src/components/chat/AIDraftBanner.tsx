import { ChevronRight, Sparkles } from "lucide-react";
import { Button } from "../ui/button";
import type { ApiOrderDraft } from "@/services/api";

interface AIDraftBannerProps {
  draft: ApiOrderDraft;
  onOpen: () => void;
}

/** Bannière annonçant un brouillon de commande IA prêt à valider. */
export function AIDraftBanner({ draft, onOpen }: AIDraftBannerProps) {
  const itemCount = draft.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="mx-2 mb-2 flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <Sparkles className="h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 text-sm">
          <p className="font-medium text-foreground">
            Brouillon de commande prêt à valider
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {itemCount} article{itemCount > 1 ? "s" : ""} · {draft.total} FCFA
          </p>
        </div>
      </div>
      <Button size="sm" onClick={onOpen} className="shrink-0">
        Ouvrir
        <ChevronRight className="ml-1 h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

export default AIDraftBanner;
