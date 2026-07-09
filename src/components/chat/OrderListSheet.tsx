import { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  Search,
  Calendar,
  Loader2,
  ShoppingCart,
  MapPin,
  User,
  Phone,
  DollarSign,
  Package,
  Clipboard,
  Copy,
  Calendar1,
  Truck,
  Ban,
  Sparkles,
  MessageSquare,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { orderService, Order } from "@/services/api";
import { authService } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { checkDay } from "./ChatWindow";
import moment from "moment";
import {
  orderDraftService,
  draftConversationId,
  type ApiOrderDraft,
} from "@/services/api";
import { socketService, type AiDraftUpdate } from "@/services/socket";

interface OrderListSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectOrder?: (order: Order) => void;
  /** Ouvre la conversation liée (depuis un brouillon IA). */
  onOpenConversation?: (conversationId: string) => void;
}

/** Statuts disponibles pour le filtre de la liste des commandes. */
const STATUS_FILTERS = [
  { value: "all", label: "Tous" },
  { value: "pending", label: "En attente" },
  { value: "accepted", label: "Accepté" },
  { value: "delivered", label: "Livré" },
  { value: "canceled", label: "Annulé" },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]["value"];

const OrderListSheet = ({
  open,
  onOpenChange,
  onSelectOrder,
  onOpenConversation,
}: OrderListSheetProps) => {
  const { toast } = useToast();
  const jours = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
    "Dimanche",
  ];

  const [orders, setOrders] = useState<Order[]>([]);
  const [drafts, setDrafts] = useState<ApiOrderDraft[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(() => {
    // Date du jour par défaut au format YYYY-MM-DD
    const today = checkDay(jours[new Date().getDay() - 1]);
    return today.activeDay;
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalOrders, setTotalOrders] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentPageRef = useRef(1);
  const hasMoreRef = useRef(true);
  const isFetchingRef = useRef(false);
  const currentRefDelivery = useRef(deliveryDate);

  // Récupérer le compte actif
  const getActiveAccount = () => {
    const user = authService.getUser();
    if (!user || !user.accounts || user.accounts.length === 0) return null;

    const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
    if (activeAccountId) {
      const account = user.accounts.find((acc) => acc._id === activeAccountId);
      if (account) return account;
    }

    return user.accounts[0];
  };

  // Charger les commandes
  const loadOrders = useCallback(
    async (page: number = 1, append: boolean = false) => {
      if (!hasMoreRef.current) return;
      if (isFetchingRef.current) return;

      isFetchingRef.current = true;

      const account = getActiveAccount();
      if (!account || !account._id) return;

      if (page === 1) setIsLoading(true);
      else setIsLoadingMore(true);

      try {
        const response = await orderService.getOrders({
          account: account._id,
          deliveryDate: currentRefDelivery.current || deliveryDate,
          q: searchQuery || undefined,
          page,
          limit: 20,
        });

        if (append) {
          setOrders((prev) => [...prev, ...response.data]);
        } else {
          setOrders(response.data);
        }

        setCurrentPage(response.page);

        const more = response.page < response.totalPages;
        setTotalOrders(response.total);
        setHasMore(more);
        hasMoreRef.current = more;
        currentPageRef.current = response.page;
      } finally {
        isFetchingRef.current = false;
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [deliveryDate, searchQuery]
  );

  const handleScroll = () => {
    if (!hasMoreRef.current) return;
    if (isFetchingRef.current) return;

    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollTop, clientHeight, scrollHeight } = container;

    if (scrollHeight - scrollTop - clientHeight < 200) {
      loadOrders(currentPageRef.current + 1, true);
    }
  };

  useEffect(() => {
    currentPageRef.current = currentPage;
    hasMoreRef.current = hasMore;
  }, [currentPage, hasMore]);

  // Charger les commandes au montage et quand les filtres changent
  useEffect(() => {
    if (open) {
      setCurrentPage(1);
      currentPageRef.current = 1;
      currentRefDelivery.current = deliveryDate;
      hasMoreRef.current = true;
      setHasMore(true);
      loadOrders(1, false);
    }
  }, [open, deliveryDate]);

  // Charger les brouillons IA (backend) à l'ouverture, puis suivre en temps réel.
  useEffect(() => {
    if (!open) return;
    const account = getActiveAccount();
    if (!account?._id) return;

    let cancelled = false;
    orderDraftService
      .getDrafts(account._id)
      .then((list) => {
        if (!cancelled) setDrafts(list);
      })
      .catch(() => {
        if (!cancelled) setDrafts([]);
      });

    // Mise à jour temps réel : création/màj/suppression d'un brouillon.
    const handler = (...args: unknown[]) => {
      const payload = args[0] as AiDraftUpdate;
      const d = payload?.draft;
      if (!d) return;
      const convId = draftConversationId(d as ApiOrderDraft);
      if ((d as { deleted?: boolean }).deleted) {
        setDrafts((prev) =>
          prev.filter((x) => draftConversationId(x) !== convId)
        );
      } else {
        setDrafts((prev) => {
          const others = prev.filter(
            (x) => draftConversationId(x) !== convId
          );
          return [d as ApiOrderDraft, ...others];
        });
      }
    };
    socketService.on("ai_draft_updated", handler);
    return () => {
      cancelled = true;
      socketService.off("ai_draft_updated", handler);
    };
  }, [open]);

  // Recherche avec debounce
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      setCurrentPage(1);
      setHasMore(true);
      loadOrders(1, false);
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, loadOrders]);

  // Gérer le scroll infini
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  // Formater le montant
  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "XAF",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Formater la date
  const formatDate = (dateString?: string) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Obtenir le badge de statut
  const getStatusBadge = (status?: string) => {
    const statusMap: Record<
      string,
      {
        label: string;
        variant: "default" | "secondary" | "destructive" | "outline";
      }
    > = {
      pending: { label: "En attente", variant: "outline" },
      accepted: { label: "Accepter", variant: "secondary" },
      progress: { label: "En cours", variant: "secondary" },
      delivered: { label: "Livrée", variant: "default" },
      canceled: { label: "Annulée", variant: "destructive" },
    };

    const statusInfo = statusMap[status || "pending"] || statusMap.pending;
    return (
      <Badge variant={statusInfo.variant} className="text-xs">
        {statusInfo.label}
      </Badge>
    );
  };

  // Fonction pour copier une commande dans le format demandé
  const copyOrderToClipboard = async (order: Order, e: React.MouseEvent) => {
    e.stopPropagation(); // Empêcher le clic sur la commande

    const lines: string[] = [];

    // Ligne 1: Adresse
    if (order.deliveryAddress) {
      lines.push(order.deliveryAddress);
    }

    // Ligne 2: Produits et quantité (format: 2 Duo + 3 Autre)
    if (order.productsInfo) {
      try {
        const products = JSON.parse(order.productsInfo) as Array<{
          productId: string;
          productName: string;
          quantity: number;
          price: number;
          total: number;
          code?: string;
        }>;

        if (products && products.length > 0) {
          const productsLine = products
            .map(
              (p) =>
                `${p.quantity} ${p.productName} ${p.code ? `- ${p.code}` : ""}`
            )
            .join(" + ");
          lines.push(productsLine);
        }
      } catch (error) {
        console.error("Erreur lors du parsing des produits:", error);
      }
    }

    // Ligne 3: Montant total
    lines.push(formatAmount(order.total));

    // Ligne 4: Numéros de téléphone
    const phones: string[] = [];
    if (order.clientPhone) {
      phones.push(order.clientPhone);
    }
    if (order.secondPhone) {
      phones.push(order.secondPhone);
    }
    if (phones.length > 0) {
      lines.push(phones.join(" / "));
    }

    // Ligne 5: Note (si elle existe)
    if (order.orderNote) {
      lines.push(order.orderNote);
    }

    const textToCopy = lines.join("\n");

    try {
      await navigator.clipboard.writeText(textToCopy);
      toast({
        title: "Copié !",
        description: "La commande a été copiée dans le presse-papiers",
      });
    } catch (error) {
      console.error("Erreur lors de la copie:", error);
      toast({
        title: "Erreur",
        description: "Impossible de copier la commande",
        variant: "destructive",
      });
    }
  };

  // Commandes serveur filtrées par statut (le backend filtre déjà par jour).
  const filteredOrders =
    statusFilter === "all"
      ? orders
      : orders.filter((o) => (o.status || "pending") === statusFilter);

  // Jour effectivement sélectionné (le Select renvoie un nom de jour FR).
  const activeDayName = checkDay(deliveryDate).activeDay || deliveryDate;
  // Brouillons IA : assimilés à « En attente », filtrés par jour de livraison.
  // Un brouillon sans date reste visible (livraison non encore fixée).
  const visibleDrafts =
    statusFilter === "all" || statusFilter === "pending"
      ? drafts.filter(
          (d) =>
            !d.deliveryDate ||
            d.deliveryDate.toLowerCase() === activeDayName?.toLowerCase()
        )
      : [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-full sm:w-[400px] p-0 flex flex-col"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <SheetHeader className="px-4 py-3 border-b">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-lg font-semibold">Commandes</SheetTitle>
          </div>
        </SheetHeader>

        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Filtres */}
          <div className="p-4 space-y-3 border-b">
            {/* Recherche et Date sur la même ligne */}
            <div className="flex items-center gap-2">
              {/* Recherche */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder=" commande..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  autoFocus={false}
                />
              </div>

              {/* Date de livraison */}
              <div className="relative flex-1">
                <Select
                  onValueChange={(value) => {
                    setDeliveryDate(value);
                    setCurrentPage(1);
                    currentPageRef.current = 1;
                  }}
                  value={deliveryDate}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un jour" />
                  </SelectTrigger>
                  <SelectContent className="w-full">
                    {jours.map((jour) => (
                      <SelectItem value={jour} key={jour}>
                        {(checkDay(jour).hour > 17 ||
                          checkDay(jour).hour < 6) &&
                        checkDay(jour).activeDay?.toLowerCase() ===
                          jour.toLowerCase()
                          ? "Demain"
                          : jour}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Filtre par statut */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {STATUS_FILTERS.map((s) => (
                <Button
                  key={s.value}
                  size="sm"
                  variant={statusFilter === s.value ? "default" : "outline"}
                  className="h-7 rounded-full px-3 text-xs whitespace-nowrap"
                  onClick={() => setStatusFilter(s.value)}
                >
                  {s.label}
                </Button>
              ))}
            </div>

            {/* Compteur */}
            <div className="text-sm text-muted-foreground">
              {filteredOrders.length + visibleDrafts.length} commande
              {filteredOrders.length + visibleDrafts.length > 1 ? "s" : ""}{" "}
              trouvée
              {filteredOrders.length + visibleDrafts.length > 1 ? "s" : ""}
              {visibleDrafts.length > 0 &&
                ` · ${visibleDrafts.length} brouillon${
                  visibleDrafts.length > 1 ? "s" : ""
                } IA`}
            </div>
          </div>

          {/* Liste des commandes */}
          <div className="p-4 flex-1 overflow-y-auto" ref={scrollContainerRef}>
            <div className=" space-y-3">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredOrders.length === 0 && visibleDrafts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <ShoppingCart className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-sm text-muted-foreground">
                    Aucune commande trouvée
                  </p>
                </div>
              ) : (
                <>
                  {/* Brouillons de commande de l'agent IA (non validés). */}
                  {visibleDrafts.map((draft) => (
                    <div
                      key={`draft-${draftConversationId(draft)}`}
                      className="p-4 border border-primary/40 bg-primary/5 rounded-lg"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-primary" />
                          <span className="font-semibold text-sm">
                            Brouillon IA
                          </span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          En attente
                        </Badge>
                      </div>

                      <div className="space-y-1 text-sm">
                        {draft.clientName && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <User className="h-3 w-3" />
                            <span>{draft.clientName}</span>
                          </div>
                        )}
                        {draft.clientPhone && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            <span>{draft.clientPhone}</span>
                          </div>
                        )}
                        {draft.deliveryAddress && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <MapPin className="h-3 w-3" />
                            <span className="truncate">
                              {draft.deliveryAddress}
                            </span>
                          </div>
                        )}
                        {draft.deliveryDate && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            <span>Livraison : {draft.deliveryDate}</span>
                          </div>
                        )}

                        {draft.items.length > 0 && (
                          <div className="mt-2 pt-2 border-t">
                            <div className="flex items-center gap-2 mb-2">
                              <Package className="h-3 w-3 text-muted-foreground" />
                              <span className="text-xs font-medium text-muted-foreground">
                                Produits:
                              </span>
                            </div>
                            <div className="space-y-1">
                              {draft.items.map((item, index) => (
                                <div
                                  key={index}
                                  className="flex items-center justify-between text-xs"
                                >
                                  <div className="flex-1">
                                    <span className="text-muted-foreground">
                                      {item.name}
                                    </span>
                                    <span className="text-muted-foreground ml-2">
                                      x{item.quantity}
                                    </span>
                                  </div>
                                  <span className="font-medium">
                                    {formatAmount(item.price * item.quantity)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-2 font-semibold pt-1 border-t mt-2">
                          <DollarSign className="h-3 w-3" />
                          <span>{formatAmount(draft.total)}</span>
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full mt-3 gap-2"
                          onClick={() => {
                            onOpenConversation?.(draftConversationId(draft));
                            onOpenChange(false);
                          }}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Ouvrir la conversation
                        </Button>
                      </div>
                    </div>
                  ))}

                  {filteredOrders.map((order) => (
                    <div
                      key={order._id}
                      className="p-4 border rounded-lg hover:bg-primary/10 cursor-pointer transition-colors"
                      onClick={() => {
                        if (onSelectOrder) {
                          onSelectOrder(order);
                        }
                      }}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                            <span className="font-semibold text-sm">
                              Commande #{order._id.slice(-6)}
                            </span>
                          </div>
                          {order.deliveryDate && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                              <Calendar className="h-3 w-3" />
                              {formatDate(order.deliveryDate)}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {getStatusBadge(order.status)}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 hover:bg-primary/20"
                            onClick={(e) => copyOrderToClipboard(order, e)}
                            title="Copier la commande"
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1 text-sm">
                        {order.clientName && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <User className="h-3 w-3" />
                            <span>{order.clientName}</span>
                          </div>
                        )}
                        {order.clientPhone && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            <span>
                              {order.clientPhone}{" "}
                              {order.secondPhone && "/" + order.secondPhone}
                            </span>
                          </div>
                        )}
                        {order.deliveryAddress && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <MapPin className="h-3 w-3" />
                            <span className="truncate">
                              {order.deliveryAddress}
                            </span>
                          </div>
                        )}
                        {order.orderNote && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Clipboard className="h-3 w-3" />
                            <span className="truncate">{order.orderNote}</span>
                          </div>
                        )}

                        {/* Produits commandés */}
                        {order.productsInfo &&
                          (() => {
                            try {
                              const products = JSON.parse(
                                order.productsInfo
                              ) as Array<{
                                code?: string;
                                productId: string;
                                productName: string;
                                quantity: number;
                                price: number;
                                total: number;
                              }>;

                              if (products && products.length > 0) {
                                return (
                                  <div className="mt-2 pt-2 border-t">
                                    <div className="flex items-center gap-2 mb-2">
                                      <Package className="h-3 w-3 text-muted-foreground" />
                                      <span className="text-xs font-medium text-muted-foreground">
                                        Produits:
                                      </span>
                                    </div>
                                    <div className="space-y-1">
                                      {products.map((product, index) => (
                                        <div
                                          key={index}
                                          className="flex items-center justify-between text-xs"
                                        >
                                          <div className="flex-1">
                                            <span className="text-muted-foreground">
                                              {product.productName}{" "}
                                              {product.code
                                                ? `-${product.code}`
                                                : ""}
                                            </span>
                                            <span className="text-muted-foreground ml-2">
                                              x{product.quantity}
                                            </span>
                                          </div>
                                          <span className="font-medium">
                                            {formatAmount(product.total)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              }
                            } catch (error) {
                              console.error(
                                "Erreur lors du parsing des produits:",
                                error
                              );
                            }
                            return null;
                          })()}

                        {order.driver && (
                          <div className="flex items-center  border-t justify-between">
                            <div className="flex items-center gap-2 font-medium text-muted-foreground pt-1 mt-2">
                              <Truck className="h-3 w-3" />

                              <span>{order.driver?.name}</span>
                            </div>
                          </div>
                        )}
                        {order.motif && (
                          <div className="flex items-center  border-t justify-between">
                            <div className="flex items-center gap-2 font-semibold pt-1 text-red-500 mt-2">
                              <Ban className="h-3 w-3" />

                              <span>
                                {order.motif?.name?.includes("Reporté") &&
                                moment(order.deliveryDate).format(
                                  "YYYY-MM-DD"
                                ) == moment().format("YYYY-MM-DD")
                                  ? "Reporté à ce jour"
                                  : order.motif?.name}
                              </span>
                            </div>
                            {order.motif?.name?.includes("Reporté") && (
                              <div className="flex items-center gap-2  pt-1 mt-2">
                                <Calendar1 className="h-3 w-3" />
                                <span>
                                  {moment(order.deliveryDate).format("L")}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-2 font-semibold pt-1 border-t mt-2">
                          <DollarSign className="h-3 w-3" />
                          <span>{formatAmount(order.total)}</span>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Indicateur de chargement en bas */}
                  {isLoadingMore && (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                  )}

                  {/* Message de fin */}
                  {!hasMore && orders.length > 0 && (
                    <div className="text-center text-xs text-muted-foreground py-4">
                      Toutes les commandes ont été chargées
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default OrderListSheet;
