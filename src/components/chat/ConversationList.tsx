import { useState, useRef, useEffect } from "react";
import {
  Search,
  MoreVertical,
  Plus,
  Tag as TagIcon,
  ArrowLeft,
  Pencil,
  UserPlus,
  User,
  LogOut,
  Loader2,
  ShoppingBag,
  ShoppingBasket,
  ShoppingCart,
  Layers2,
  PackagePlus,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import NewConversationSheet from "@/components/chat/NewConversationSheet";
import OrderListSheet from "@/components/chat/OrderListSheet";
import UserProfile from "@/components/chat/UserProfile";
import type { Conversation, Tag } from "@/pages/Chat";
import { orderService } from "@/services/api";
import { authService } from "@/services/api";
import { checkDay } from "./ChatWindow";
import CreateOrder from "./CreateOrder";

interface ConversationListProps {
  conversations: Conversation[];
  allConversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  activeFilter: "all" | "unread" | "open" | "tags";
  onFilterChange: (filter: "all" | "unread" | "open" | "tags") => void;
  tags: Tag[];
  selectedTag: string | null;
  onSelectTag: (tagId: string | null) => void;
  onAddTag: (name: string, color?: string) => void;
  onNewConversation?: (contact: {
    id: string;
    name: string;
    phone: string;
  }) => void;
  isMobile?: boolean;
  onLogout?: () => void;
  onSwitchAccount?: (accountId: string) => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onSearchSubmit?: (query: string) => void;
  isLoading?: boolean;
  isLoadingMore?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  // Props pour les conversations par tag
  isLoadingTagConversations?: boolean;
  isLoadingMoreTagConversations?: boolean;
  tagHasMore?: boolean;
  onLoadMoreTagConversations?: () => void;
  tagCounts?: Map<string, number>;
  orderCreatedTrigger?: number;
  count?: number;
  showConversationList: boolean;
  totalUnread: number;
  setTotalUnread: (val: number) => void;
  onOrderCreated: (val: number) => void;
}

const ConversationList = ({
  conversations,
  allConversations,
  selectedId,
  onSelect,
  activeFilter,
  onFilterChange,
  tags,
  selectedTag,
  onSelectTag,
  onAddTag,
  onNewConversation,
  isMobile = false,
  onLogout,
  onSwitchAccount,
  searchQuery = "",
  onSearchChange,
  onSearchSubmit,
  isLoading = false,
  isLoadingMore = false,
  hasMore = false,
  onLoadMore,
  isLoadingTagConversations = false,
  isLoadingMoreTagConversations = false,
  tagHasMore = false,
  onLoadMoreTagConversations,
  orderCreatedTrigger,
  count,
  showConversationList,
  totalUnread,
  setTotalUnread,
  onOrderCreated,
}: ConversationListProps) => {
  const [newTagName, setNewTagName] = useState("");
  const [selectedColor, setSelectedColor] = useState("#4ECDC4");
  const [isAddTagDialogOpen, setIsAddTagDialogOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [isNewConversationOpen, setIsNewConversationOpen] = useState(false);
  const [isOrderListOpen, setIsOrderListOpen] = useState(false);
  const [ordersCount, setOrdersCount] = useState(count || 0);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const hasAutoLoadedOnceRef = useRef(false);

  useEffect(() => {
    hasAutoLoadedOnceRef.current = false;
  }, [activeFilter, selectedTag, searchQuery]);

  // Gérer le scroll infini
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !onLoadMore || isLoadingMore || !hasMore) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;

      if (isNearBottom) {
        // Si on est dans le filtre tags et qu'un tag est sélectionné, charger plus de conversations par tag
        if (activeFilter === "tags" && selectedTag) {
          if (
            onLoadMoreTagConversations &&
            !isLoadingMoreTagConversations &&
            tagHasMore
          ) {
            onLoadMoreTagConversations();
          }
        } else {
          // Sinon, charger plus de conversations normales
          if (onLoadMore && !isLoadingMore && hasMore) {
            onLoadMore();
          }
        }
      }
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [
    isLoadingMore,
    hasMore,
    onLoadMore,
    activeFilter,
    selectedTag,
    isLoadingMoreTagConversations,
    tagHasMore,
    onLoadMoreTagConversations,
  ]);

  // Auto-chargement: si la liste est trop courte pour scroller, charger la page suivante.
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (
      !container ||
      !onLoadMore ||
      isLoading || // éviter de déclencher pendant le chargement initial
      isLoadingMore ||
      !hasMore ||
      hasAutoLoadedOnceRef.current
    )
      return;
    if (activeFilter === "tags" && selectedTag) return;

    // Éviter d'appeler onLoadMore si la liste est vide (rafraîchissement / changement d'onglet)
    if (conversations.length === 0) return;

    const needMoreToEnableScroll =
      container.scrollHeight <= container.clientHeight;
    if (needMoreToEnableScroll) {
      hasAutoLoadedOnceRef.current = true;
      onLoadMore();
    }
  }, [
    conversations.length,
    hasMore,
    isLoading,
    isLoadingMore,
    onLoadMore,
    activeFilter,
    selectedTag,
    searchQuery,
  ]);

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

  useEffect(() => {
    setOrdersCount(count);
  }, [count]);

  useEffect(() => {
    // setOrdersCount(count);
  }, []);

  // Écouter les changements du trigger pour incrémenter le compteur
  const prevTriggerRef = useRef<number>(0);

  useEffect(() => {
    if (
      orderCreatedTrigger !== undefined &&
      orderCreatedTrigger !== prevTriggerRef.current
    ) {
      prevTriggerRef.current = orderCreatedTrigger;
      // Incrémenter le compteur quand le trigger change
      setOrdersCount((prev) => prev + 1);
    }
  }, [orderCreatedTrigger]);

  // Palette de couleurs WhatsApp-like
  const colorPalette = [
    "#FF6B6B", // Rouge
    "#4ECDC4", // Turquoise
    "#FFE66D", // Jaune
    "#95E1D3", // Vert menthe
    "#F38181", // Rose
    "#AA96DA", // Violet
    "#FCBAD3", // Rose clair
    "#FFD93D", // Jaune vif
    "#6BCB77", // Vert
    "#4D96FF", // Bleu
    "#9B59B6", // Violet foncé
    "#E67E22", // Orange
  ];

  // Calculer les compteurs
  const unreadCount = allConversations.filter((conv) => conv.unread > 0).length;
  const openCount = allConversations.filter(
    (conv) => conv.status === "open"
  ).length;

  const filters = [
    {
      id: "unread" as const,
      label: `Non lus (${
        unreadCount > totalUnread ? unreadCount : totalUnread
      })`,
    },
    { id: "open" as const, label: `Ouvert` },
    { id: "all" as const, label: "Toutes" },
    { id: "tags" as const, label: "Étiquettes" },
  ];
  //(${openCount})

  // Utiliser tagCounts depuis l'API au lieu de calculer depuis allConversations
  // const getTagCount = (tagId: string) => {
  //   return tagCounts?.get(tagId) || 0;
  // };

  const handleAddTag = () => {
    if (newTagName.trim()) {
      onAddTag(newTagName.trim(), selectedColor);
      setNewTagName("");
      setSelectedColor("#4ECDC4");
      setIsAddTagDialogOpen(false);
    }
  };
  return (
    <div
      className={`w-full ${isMobile ? "" : "md:w-96"} bg-chat-sidebar-bg ${
        isMobile ? "" : "border-r"
      } border-border flex flex-col`}
      style={{ display: !showConversationList ? "none" : "" }}
    >
      {/* Header */}
      <div className="bg-chat-header p-4 flex items-center justify-between">
        <h2 className="text-white font-semibold text-lg">Discussions</h2>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10"
            onClick={() => setOpen(true)}
          >
            <PackagePlus className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10 relative"
            onClick={() => setIsOrderListOpen(true)}
          >
            <ShoppingBag className="h-5 w-5" />
            {ordersCount > 0 && (
              <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 bg-red-500 text-white text-xs">
                {ordersCount > 99 ? "99+" : ordersCount}
              </Badge>
            )}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/10"
              >
                <MoreVertical className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={() => setIsProfileOpen(true)}>
                <User className="mr-2 h-4 w-4" />
                Profil
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  if (onLogout) {
                    onLogout();
                  }
                }}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Déconnexion
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Search Bar */}
      <div className="p-3 bg-chat-sidebar-bg border-b border-border">
        <div className="relative">
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => onSearchSubmit?.(searchQuery || "")}
            aria-label="Rechercher"
          >
            <Search className="h-4 w-4" />
          </button>
          <Input
            placeholder="Rechercher ou démarrer une discussion"
            className="pl-3 pr-9 bg-background"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onSearchSubmit?.(e.currentTarget.value);
              }
            }}
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 px-2 py-2 bg-chat-sidebar-bg border-b border-border overflow-x-auto ">
        {filters.map((filter) => (
          <Button
            key={filter.id}
            variant={activeFilter === filter.id ? "default" : "ghost"}
            size="sm"
            onClick={() => onFilterChange(filter.id)}
            className={`flex-shrink-0 ${
              activeFilter === filter.id
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-accent"
            }`}
          >
            {filter.label}
          </Button>
        ))}
      </div>

      {/* Content: Tags List or Conversations List */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto ">
        {activeFilter === "tags" && !selectedTag ? (
          // Tags List View
          <div className="p-3">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-foreground">Étiquettes</h3>
              <Dialog
                open={isAddTagDialogOpen}
                onOpenChange={setIsAddTagDialogOpen}
              >
                <DialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <Plus className="h-4 w-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Nouvelle étiquette</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <Input
                      placeholder="Nom de l'étiquette"
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && handleAddTag()}
                    />

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-foreground">
                          Couleur
                        </label>
                        <div className="flex items-center gap-2">
                          <div
                            className="h-5 w-5 rounded-full border border-border"
                            style={{ backgroundColor: selectedColor }}
                          />
                          <span className="text-xs text-muted-foreground">
                            {selectedColor}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-6 gap-2">
                        {colorPalette.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setSelectedColor(color)}
                            className={`h-10 w-10 rounded-full border-2 transition-all hover:scale-110 ${
                              selectedColor === color
                                ? "border-foreground scale-110 ring-2 ring-offset-2 ring-offset-background ring-foreground"
                                : "border-border"
                            }`}
                            style={{ backgroundColor: color }}
                            aria-label={`Sélectionner la couleur ${color}`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setIsAddTagDialogOpen(false);
                          setNewTagName("");
                          setSelectedColor("#4ECDC4");
                        }}
                      >
                        Annuler
                      </Button>
                      <Button
                        onClick={handleAddTag}
                        disabled={!newTagName.trim()}
                      >
                        Créer
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            {tags.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <TagIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Aucune étiquette</p>
                <p className="text-sm">
                  Créez une étiquette pour organiser vos conversations
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {tags.map((tag) => {
                  console.log(tag);
                  return (
                    <div
                      key={tag.id}
                      onClick={() => onSelectTag(tag.id)}
                      className={`p-3  flex items-center justify-between cursor-pointer rounded-lg hover:bg-chat-sidebar-hover transition-colors ${
                        selectedTag === tag.id ? "bg-chat-sidebar-hover" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div
                          className="h-4 w-4 rounded-full flex-shrink-0"
                          style={{ backgroundColor: tag.color || "#4ECDC4" }}
                        />
                        <span className="font-medium text-foreground truncate">
                          {tag.name}
                        </span>
                      </div>
                      <span className="text-sm text-muted-foreground ml-2 flex-shrink-0">
                        {tag.count}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          // Conversations List View
          <>
            {selectedTag && (
              <div className="p-3 border-b border-border flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onSelectTag(null)}
                  className="h-8 w-8 p-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div className="flex items-center gap-2 flex-1">
                  {(() => {
                    const tag = tags.find((t) => t.id === selectedTag);
                    return (
                      <>
                        <div
                          className="h-4 w-4 rounded-full"
                          style={{ backgroundColor: tag?.color || "#4ECDC4" }}
                        />
                        <span className="font-semibold text-foreground">
                          {tag?.name || "Étiquette"}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          ({tag.count})
                        </span>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
            {(isLoading || (selectedTag && isLoadingTagConversations)) &&
            conversations.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                <p>Aucune conversation</p>
              </div>
            ) : (
              <div className="space-y-1 flex flex-col">
                {conversations.map((conversation) => (
                  <div
                    key={conversation.id}
                    onClick={() => onSelect(conversation.id)}
                    className={`p-3 flex items-start gap-3 cursor-pointer hover:bg-chat-sidebar-hover transition-colors ${
                      selectedId === conversation.id
                        ? "bg-chat-sidebar-hover"
                        : ""
                    }`}
                  >
                    <Avatar className="h-12 w-12 flex-shrink-0">
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {(conversation.name || conversation.phone)
                          .substring(0, 2)
                          .toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-semibold text-foreground truncate">
                          {conversation.name || conversation.phone}
                        </h3>
                        <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                          {conversation.timestamp}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground truncate">
                          {conversation.lastMessage || "Aucun message"}
                        </p>
                        <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                          {conversation.unread > 0 && (
                            <Badge className="bg-primary text-primary-foreground text-xs h-5 min-w-5 flex items-center justify-center px-1.5 rounded-full">
                              {conversation.unread > 99
                                ? "99+"
                                : conversation.unread}
                            </Badge>
                          )}
                          {conversation.status === "open" && conversation.unread === 0 && (
                            <Badge className="bg-chat-status-badge text-white text-xs">
                              Ouvert
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* Tags display */}
                      {conversation.tags && conversation.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {conversation.tags.map((tagName) => {
                            const tag = tags.find((t) => t.name === tagName);
                            if (tag)
                              return (
                                <Badge
                                  key={tagName}
                                  className="text-xs"
                                  style={{
                                    backgroundColor: tag?.color || "#4ECDC4",
                                    color: "white",
                                  }}
                                >
                                  {tagName}
                                </Badge>
                              );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {(isLoadingMore ||
                  (selectedTag && isLoadingMoreTagConversations)) && (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                )}
                {((!hasMore && !selectedTag) || (selectedTag && !tagHasMore)) &&
                  conversations.length > 0 && (
                    <div className="flex items-center justify-center py-4 text-muted-foreground text-sm">
                      <p></p>
                    </div>
                  )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Sheet pour nouvelle discussion */}
      <NewConversationSheet
        open={isNewConversationOpen}
        onOpenChange={setIsNewConversationOpen}
        onSelectContact={(contact) => {
          if (onNewConversation) {
            onNewConversation(contact);
          }
        }}
        existingConversations={allConversations}
      />

      {/* Sheet pour la liste des commandes */}
      {isOrderListOpen && (
        <OrderListSheet
          open={isOrderListOpen}
          onOpenChange={setIsOrderListOpen}
          onSelectOrder={(order) => {
            // Optionnel : gérer la sélection d'une commande
            if(order.conversation) {
              onSelect(order.conversation);
              setIsOrderListOpen(false)
            }
            console.log("Commande sélectionnée:", order);
          }}
        />
      )}

      {open && (
        <CreateOrder
          orderDialogOpen={open}
          onOpenChange={setOpen}
          isMobile={isMobile}
          onSelectOrder={(order) => {
            // Optionnel : gérer la sélection d'une commande
            console.log("Commande sélectionnée:", order);
          }}
          onOrderCreated={onOrderCreated}
        />
      )}

      {/* Dialog Profil Utilisateur */}
      <UserProfile
        open={isProfileOpen}
        onOpenChange={setIsProfileOpen}
        onLogout={() => {
          setIsProfileOpen(false);
          if (onLogout) {
            onLogout();
          }
        }}
        onSwitchAccount={(accountId) => {
          if (onSwitchAccount) {
            onSwitchAccount(accountId);
          }
        }}
      />
    </div>
  );
};

export default ConversationList;
