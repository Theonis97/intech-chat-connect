import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import ConversationList from "@/components/chat/ConversationList";
import ChatWindow, { checkDay } from "@/components/chat/ChatWindow";
import {
  InstallBanner,
  OfflineIndicator,
  IOSInstallDialog,
} from "@/components/pwa/InstallPWA";
import {
  authService,
  conversationService,
  tagService,
  Conversation as APIConversation,
  Tag as APITag,
  orderService,
} from "@/services/api";
import {
  socketService,
  SocketMessage,
  MessageStatusUpdate,
} from "@/services/socket";
import { notificationService } from "@/services/notifications";
import { cacheService } from "@/services/cache";
import { useToast } from "@/hooks/use-toast";
import moment from "moment";
import "moment/locale/fr";
moment.locale("fr");

export interface Conversation {
  updatedAt?: string;
  createdAt?: string;
  lastProduct?: string;
  isOrder?: boolean;
  deliveryAdressText?: string;
  deliveryZone?: string;
  // Mode agent IA activé pour cette conversation (source de vérité : backend).
  aiEnabled?: boolean;
  id: string;
  name: string;
  phone: string;
  lastMessage: string;
  timestamp: string;
  unread: number;
  status: "open" | "closed";
  avatar?: string;
  tags?: string[];
}

export interface Tag {
  count?: number;
  id: string;
  name: string;
  color?: string;
}

// Fonction pour formater la date relative
const formatRelativeTime = (dateString?: string): string => {
  if (!dateString) return "Maintenant";

  const date = moment(dateString);
  const now = moment();

  const diffInSeconds = now.diff(date, "seconds");

  if (diffInSeconds < 60) return "À l'instant";
  if (diffInSeconds < 3600) return `Il y a ${now.diff(date, "minutes")} min`;
  if (diffInSeconds < 86400) return `Il y a ${now.diff(date, "hours")} h`;
  if (diffInSeconds < 604800) return `Il y a ${now.diff(date, "days")} j`;

  // Exemple : 12 janv.
  return date.format("D MMM");
};

// Fonction pour mapper les données API vers le format UI
const mapAPIConversationToUI = (apiConv: APIConversation): Conversation => {
  const lastMessageContent =
    apiConv.lastMessage &&
    typeof apiConv.lastMessage === "object" &&
    "content" in apiConv.lastMessage
      ? (apiConv.lastMessage as { content?: string }).content ||
        (apiConv.lastMessage as { type?: string }).type ||
        ""
      : "";

  return {
    id: apiConv._id,
    name: apiConv.contact.name,
    phone: apiConv.contact.phone,
    lastMessage: lastMessageContent,
    lastProduct: apiConv.lastProduct,
    isOrder: (apiConv as unknown as { isOrder?: boolean })?.isOrder || false,
    deliveryAdressText:
      (apiConv as unknown as { deliveryAdressText?: string })
        ?.deliveryAdressText || "",
    deliveryZone:
      (apiConv as unknown as { deliveryZone?: string })?.deliveryZone || "",
    aiEnabled:
      (apiConv as unknown as { aiEnabled?: boolean })?.aiEnabled || false,
    updatedAt: apiConv.updatedAt,
    createdAt: apiConv.createdAt,
    timestamp: formatRelativeTime(apiConv.updatedAt || apiConv.createdAt),
    unread: apiConv.unreadCount || 0,
    status: (apiConv.status === "open" ? "open" : "closed") as
      | "open"
      | "closed",
    tags: apiConv.tags?.map((tag) => tag.toString()) || [],
  };
};

// Fonction pour mapper les tags API vers le format UI
const mapAPITagToUI = (apiTag: APITag): Tag => {
  return {
    id: apiTag._id,
    name: apiTag.name,
    color: apiTag.color,
    count: apiTag.count || 0,
  };
};

const mergeUniqueConversations = (
  previous: Conversation[],
  next: Conversation[]
) => {
  const conversationMap = new Map<string, Conversation>();

  [...previous, ...next].forEach((conversation) => {
    const existingConversation = conversationMap.get(conversation.id);
    if (!existingConversation) {
      conversationMap.set(conversation.id, conversation);
      return;
    }

    const existingTime =
      new Date(
        existingConversation.updatedAt || existingConversation.createdAt || 0
      ).getTime() || 0;
    const nextTime =
      new Date(conversation.updatedAt || conversation.createdAt || 0).getTime() ||
      0;

    conversationMap.set(
      conversation.id,
      nextTime >= existingTime
        ? { ...existingConversation, ...conversation }
        : { ...conversation, ...existingConversation }
    );
  });

  return Array.from(conversationMap.values()).sort((a, b) => {
    const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime() || 0;
    const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime() || 0;
    return bTime - aTime;
  });
};

const Chat = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { toast } = useToast();

  // NB : l'agent IA tourne désormais côté BACKEND (déclenché sur le webhook
  // WhatsApp entrant). Le frontend ne fait plus que consommer les brouillons et
  // le toggle via API + socket ; plus aucun déclenchement d'IA côté navigateur.
  const [selectedConversation, setSelectedConversation] = useState<
    string | null
  >(null);
  const selectedConversationRef = useRef<string | null>(null);
  const [currentConversation, setCurrentConversation] =
    useState<Conversation>(null);
  const [activeFilter, setActiveFilter] = useState<
    "all" | "unread" | "open" | "tags" | "orders"
  >(() => {
    const stored = localStorage.getItem("chatActiveFilter");
    if (
      stored === "all" ||
      stored === "unread" ||
      stored === "open" ||
      stored === "tags" ||
      stored === "orders"
    ) {
      return stored;
    }
    return "unread";
  });
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [allConversations, setAllConversations] = useState<Conversation[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [totalConvOrders, setTotalConvOrders] = useState(0);
  const [totalOpen, setTotalOpen] = useState(0);

  const [newConversationId, setNewConversationId] = useState<string | null>(
    null
  );
  const [tags, setTags] = useState<Tag[]>([]);

  // Refs pour éviter les problèmes de dépendances dans handleNewMessage
  const activeFilterRef = useRef(activeFilter);
  const selectedTagRef = useRef(selectedTag);
  const tagsRef = useRef(tags);

  useEffect(() => {
    activeFilterRef.current = activeFilter;
    selectedTagRef.current = selectedTag;
    tagsRef.current = tags;
  }, [activeFilter, selectedTag, tags]);

  useEffect(() => {
    selectedConversationRef.current = selectedConversation;
  }, [selectedConversation]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoading1, setIsLoading1] = useState(true);

  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [unreadConversations, setUnreadConversations] = useState<Conversation[]>(
    []
  );
  const [unreadCurrentPage, setUnreadCurrentPage] = useState(1);
  const [unreadHasMore, setUnreadHasMore] = useState(true);
  const [isLoadingUnread, setIsLoadingUnread] = useState(false);
  const [isLoadingMoreUnread, setIsLoadingMoreUnread] = useState(false);
  const unreadFetchKeyRef = useRef<string>("");
  const [openConversations, setOpenConversations] = useState<Conversation[]>([]);
  const [openCurrentPage, setOpenCurrentPage] = useState(1);
  const [openHasMore, setOpenHasMore] = useState(true);
  const [isLoadingOpen, setIsLoadingOpen] = useState(false);
  const [isLoadingMoreOpen, setIsLoadingMoreOpen] = useState(false);
  const openFetchKeyRef = useRef<string>("");
  const [orderConversations, setOrderConversations] = useState<Conversation[]>(
    []
  );
  const [orderCurrentPage, setOrderCurrentPage] = useState(1);
  const [orderHasMore, setOrderHasMore] = useState(true);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [isLoadingMoreOrders, setIsLoadingMoreOrders] = useState(false);
  const orderFetchKeyRef = useRef<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [ordersCount, setOrdersCount] = useState(0);

  // États pour les conversations par tag
  const [tagConversations, setTagConversations] = useState<Conversation[]>([]);
  const [tagCurrentPage, setTagCurrentPage] = useState(1);
  const [tagHasMore, setTagHasMore] = useState(true);
  const [isLoadingTagConversations, setIsLoadingTagConversations] =
    useState(false);
  const [isLoadingMoreTagConversations, setIsLoadingMoreTagConversations] =
    useState(false);
  const [tagCounts, setTagCounts] = useState<Map<string, number>>(new Map());
  const previousOrderFlagsRef = useRef<Map<string, boolean>>(new Map());

  const jours = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
    "Dimanche",
  ];
  // Récupérer l'ID du compte WhatsApp actif
  const getActiveAccountId = useCallback(() => {
    const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
    if (activeAccountId) {
      return activeAccountId;
    }
    // Si pas de compte actif dans localStorage, prendre le premier compte actif de l'utilisateur
    const user = authService.getUser();
    if (user && user.accounts && user.accounts.length > 0) {
      const activeAccount = user.accounts.find((acc) => acc.active);
      if (activeAccount) {
        return activeAccount._id;
      }
      return user.accounts[0]._id;
    }
    return null;
  }, []);

  // Charger les conversations depuis l'API ou le cache
  const loadConversations = useCallback(
    async (page: number = 1, reset: boolean = false, search?: string) => {
      const accountId = getActiveAccountId();
      if (!accountId) {
        toast({
          title: "Erreur",
          description: "Aucun compte WhatsApp actif trouvé.",
          variant: "destructive",
        });
        return;
      }

      // Si reset et pas de recherche, vérifier le cache
      if (reset && !search) {
        const cached = cacheService.getCachedConversationsList();

        if (cached) {
          setConversations(cached);
          setAllConversations(cached);
          setCurrentPage(1);
          setHasMore(true);
          setIsLoading(false);
          return;
        }
      }

      try {
        if (reset) {
          setIsLoading(true);
        } else {
          setIsLoadingMore(true);
        }

        const response = await conversationService.getConversations(
          accountId,
          page,
          50,
          search,
          undefined,
          true
        );
        setTotalUnread(response.totalUnread || 0);
        setTotalConvOrders(response.totalOrders || 0);
        setTotalOpen(response.totalOpen || 0);

        const newConversations: Conversation[] = response.data.map(
          mapAPIConversationToUI
        );

        if (reset && !search) {
          // Vérifier s'il y a des conversations dans l'état actuel qui ne sont pas dans la nouvelle liste
          // (pour éviter d'écraser les nouvelles conversations créées via socket)
          setConversations((prev) => {
            const existingIds = new Set(newConversations.map((c) => c.id));
            const newOnes = prev.filter((c) => !existingIds.has(c.id));
            // Fusionner : nouvelles conversations en premier, puis celles de l'API
            return [...newOnes, ...newConversations];
          });

          // Mettre en cache seulement si pas de recherche
          if (!search) {
            // Fusionner avec les conversations existantes dans le cache
            const cachedList = cacheService.getCachedConversationsList();
            if (cachedList) {
              const existingIds = new Set(newConversations.map((c) => c.id));
              const newOnes = cachedList.filter((c) => !existingIds.has(c.id));
              cacheService.cacheConversationsList([
                ...newOnes,
                ...newConversations,
              ]);
            } else {
              cacheService.cacheConversationsList(newConversations);
            }
          }
        } else if (search) {
          setConversations(newConversations);
        } else {
          setConversations((prev) =>
            mergeUniqueConversations(prev, newConversations)
          );
          setAllConversations((prev) =>
            mergeUniqueConversations(prev, newConversations)
          );
        }

        setCurrentPage(page);
        setHasMore(page < response.totalPages);
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors du chargement des conversations";
        toast({
          title: "Erreur",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [getActiveAccountId, toast]
  );

  // Charger les étiquettes depuis l'API
  const loadTags = useCallback(async () => {
    const accountId = getActiveAccountId();
    if (!accountId) return;

    try {
      const response = await tagService.getTags(accountId);
      const tagsList = response.data.map(mapAPITagToUI);
      setTags(tagsList);
    } catch (error) {
      console.error("Erreur lors du chargement des étiquettes:", error);
    }
  }, [getActiveAccountId]);

  // Charger les conversations par tag avec pagination
  const loadConversationsByTag = useCallback(
    async (tagId: string, page: number = 1, reset: boolean = false) => {
      const accountId = getActiveAccountId();
      if (!accountId) {
        toast({
          title: "Erreur",
          description: "Aucun compte WhatsApp actif trouvé.",
          variant: "destructive",
        });
        return;
      }

      const tag = tags.find((t) => t.id === tagId);
      if (!tag) return;

      try {
        if (reset) {
          setIsLoadingTagConversations(true);
        } else {
          setIsLoadingMoreTagConversations(true);
        }

        const response = await conversationService.getConversations(
          accountId,
          page,
          100,
          undefined,
          tag.name
        );

        const newTagConversations: Conversation[] = response.data.map(
          mapAPIConversationToUI
        );

        if (reset) {
          setTagConversations(newTagConversations);
        } else {
          setTagConversations((prev) =>
            mergeUniqueConversations(prev, newTagConversations)
          );
        }

        setTagCurrentPage(page);
        setTagHasMore(page < response.totalPages);
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors du chargement des conversations";
        toast({
          title: "Erreur",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsLoadingTagConversations(false);
        setIsLoadingMoreTagConversations(false);
      }
    },
    [getActiveAccountId, tags, toast]
  );

  // Charger les conversations non lues avec pagination dédiée
  const loadUnreadConversations = useCallback(
    async (page: number = 1, reset: boolean = false, search?: string) => {
      const accountId = getActiveAccountId();
      if (!accountId) {
        toast({
          title: "Erreur",
          description: "Aucun compte WhatsApp actif trouvé.",
          variant: "destructive",
        });
        return;
      }

      try {
        if (reset) {
          setIsLoadingUnread(true);
        } else {
          setIsLoadingMoreUnread(true);
        }

        const response = await conversationService.getConversations(
          accountId,
          page,
          50,
          search,
          undefined,
          true
        );
        
        const newUnreadConversations: Conversation[] = response.data.map(
          mapAPIConversationToUI
        );

        if (reset) {
          setUnreadConversations(newUnreadConversations);
        } else {
          setUnreadConversations((prev) =>
            mergeUniqueConversations(prev, newUnreadConversations)
          );
        }

        setUnreadCurrentPage(page);
        setUnreadHasMore(page < response.totalPages);
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors du chargement des conversations non lues";
        toast({
          title: "Erreur",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsLoadingUnread(false);
        setIsLoadingMoreUnread(false);
      }
    },
    [getActiveAccountId, toast]
  );

  const loadOpenConversations = useCallback(
    async (page: number = 1, reset: boolean = false, search?: string) => {
      const accountId = getActiveAccountId();
      if (!accountId) {
        toast({
          title: "Erreur",
          description: "Aucun compte WhatsApp actif trouvÃ©.",
          variant: "destructive",
        });
        return;
      }

      try {
        if (reset) {
          setIsLoadingOpen(true);
        } else {
          setIsLoadingMoreOpen(true);
        }

        const response = await conversationService.getConversations(
          accountId,
          page,
          50,
          search,
          undefined,
          false,
          false,
          "open"
        );

        const newOpenConversations: Conversation[] = response.data.map(
          mapAPIConversationToUI
        );

        if (reset) {
          setOpenConversations(newOpenConversations);
        } else {
          setOpenConversations((prev) =>
            mergeUniqueConversations(prev, newOpenConversations)
          );
        }

        setOpenCurrentPage(page);
        setOpenHasMore(page < response.totalPages);
        setTotalOpen(response.totalOpen || response.total || 0);
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors du chargement des conversations ouvertes";
        toast({
          title: "Erreur",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsLoadingOpen(false);
        setIsLoadingMoreOpen(false);
      }
    },
    [getActiveAccountId, toast]
  );

  const loadOrderConversations = useCallback(
    async (page: number = 1, reset: boolean = false, search?: string) => {
      const accountId = getActiveAccountId();
      if (!accountId) {
        toast({
          title: "Erreur",
          description: "Aucun compte WhatsApp actif trouvÃ©.",
          variant: "destructive",
        });
        return;
      }

      try {
        if (reset) {
          setIsLoadingOrders(true);
        } else {
          setIsLoadingMoreOrders(true);
        }

        const response = await conversationService.getConversations(
          accountId,
          page,
          50,
          search,
          undefined,
          true,
          true
        );

        const newOrderConversations: Conversation[] = response.data.map(
          mapAPIConversationToUI
        );

        if (reset) {
          setOrderConversations(newOrderConversations);
        } else {
          setOrderConversations((prev) =>
            mergeUniqueConversations(prev, newOrderConversations)
          );
        }

        setOrderCurrentPage(page);
        setOrderHasMore(page < response.totalPages);
        setTotalConvOrders(response.totalOrders);
        setTotalOpen(response.totalOpen || 0);
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors du chargement des conversations commandes";
        toast({
          title: "Erreur",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsLoadingOrders(false);
        setIsLoadingMoreOrders(false);
      }
    },
    [getActiveAccountId, toast]
  );

  useEffect(() => {
    // Vérifier si l'utilisateur est authentifié
    if (!authService.isAuthenticated()) {
      navigate("/");
    } else {
      // Charger les conversations au montage
      loadConversations(1, true);  
      // Charger les étiquettes au montage
      loadTags();

      // Initialiser le service worker pour les notifications push
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker
          .register("/sw.js")
          .then((registration) => {
            console.log("Service Worker enregistré:", registration);
          })
          .catch((error) => {
            console.error(
              "Erreur lors de l'enregistrement du Service Worker:",
              error
            );
          });
      }

      // Demander la permission pour les notifications
      notificationService.requestPermission();

      // Se connecter au socket (connect() est asynchrone : les handlers sont
      // attachés plus bas, une fois l'instance socket disponible).
      {
        // Écouter les nouveaux messages pour mettre à jour les conversations
        const handleNewMessage = (socketMessage: unknown) => {
          // Vérifier que c'est bien un SocketMessage
          if (!socketMessage || typeof socketMessage !== "object") return;
          const msg = socketMessage as SocketMessage;

          const accountId = getActiveAccountId();
          console.log("📨 Nouveau message reçu:", msg, "accountId", accountId);

          if (
            !accountId ||
            (accountId && msg.conversationData?.account?._id != accountId)
          )
            return;

          // (L'agent IA est déclenché côté backend sur le webhook entrant.)

          setConversations((prev) => {
            const conversationIndex = prev.findIndex(
              (conv) => conv.id === msg.conversation
            );

            if (conversationIndex === -1) {
              // Si la conversation n'existe pas dans la liste, créer une nouvelle conversation à partir de conversationData
              if (msg.conversationData) {
                const isFromContact = msg.sender === "contact";
                const isNotSelected =
                  selectedConversationRef.current !== msg.conversation;

                const newConversation: Conversation = {
                  id: msg.conversationData._id,
                  name: msg.conversationData.contact.name,
                  phone: msg.conversationData.contact.phone,
                  lastMessage: msg.content || msg.caption || msg.type || "",
                  timestamp: formatRelativeTime(msg.createdAt),
                  unread: isFromContact && isNotSelected ? 1 : 0,
                  status: isFromContact && isNotSelected ? "closed" : "open",
                  tags: msg.conversationData.tags?.map((tag) => tag.name) || [],
                  lastProduct: msg.conversationData.lastProduct,
                  isOrder: msg.conversationData.isOrder
                };

                // Vérifier qu'elle n'existe pas déjà (double vérification)
                const exists = prev.some(
                  (conv) => conv.id === newConversation.id
                );
                if (exists) {
                  // Si elle existe déjà, ne rien faire et laisser le code continuer pour la mettre à jour
                  return prev;
                }

                // Mettre à jour le cache de la conversation individuelle
                cacheService.updateCachedConversation(
                  newConversation.id,
                  newConversation
                );

                // Mettre à jour le cache de la liste des conversations
                const cachedList = cacheService.getCachedConversationsList();
                if (cachedList) {
                  // Vérifier qu'elle n'est pas déjà dans le cache
                  const existsInCache = cachedList.some(
                    (conv) => conv.id === newConversation.id
                  );
                  if (!existsInCache) {
                    cacheService.cacheConversationsList([
                      newConversation,
                      ...cachedList,
                    ]);
                  }
                } else {
                  // Si pas de cache, créer un nouveau cache avec la nouvelle conversation
                  cacheService.cacheConversationsList([newConversation]);
                }

                // Si le message vient du contact et que la conversation n'est pas sélectionnée, mettre à jour via l'API
                if (isFromContact && isNotSelected) {
                  conversationService
                    .updateConversation(msg.conversation, {
                      unreadCount: 1,
                      status: "closed",
                    })
                    .catch((error) => {
                      console.error(
                        "Erreur lors de la mise à jour du statut de la conversation:",
                        error
                      );
                    });

                  // Jouer le son de notification
                  notificationService.playNotificationSound();

                  // Afficher une notification push
                  notificationService.showNotification(newConversation.name, {
                    body: newConversation.lastMessage,
                    tag: `conversation-${msg.conversation}`,
                    data: {
                      conversationId: msg.conversation,
                      messageId: msg._id,
                    },
                  });
                }

                // Ajouter la nouvelle conversation en haut de la liste
                console.log(
                  "✅ Nouvelle conversation ajoutée:",
                  newConversation
                );
                const updatedList = [newConversation, ...prev];
                console.log(
                  "📋 Nouvelle liste des conversations, nombre total:",
                  updatedList.length
                );

                // Sync immédiate avec l'onglet "Non lus" quand une nouvelle conversation non lue arrive.
                if (newConversation.status === "closed") {
                  setTotalUnread((prev) => (prev > 0 ? prev + 1 : 1));
                  setUnreadConversations((prev) => {
                    const exists = prev.some((c) => c.id === newConversation.id);
                    if (exists) return prev;
                    // Invalider le cache pour forcer une synchro à l'ouverture de l'onglet.
                    unreadFetchKeyRef.current = "";
                    return [newConversation, ...prev];
                  });
                }

                if (newConversation.status === "open") {
                  setOpenConversations((prev) => {
                    const exists = prev.some((c) => c.id === newConversation.id);
                    if (exists) return prev;
                    // Invalider le cache pour forcer une synchro à l'ouverture de l'onglet.
                    unreadFetchKeyRef.current = "";
                    return [newConversation, ...prev];
                  });
                }

                if (newConversation.isOrder) {
                  setOrderConversations((prev) => {
                    const exists = prev.some((c) => c.id === newConversation.id);
                    if (exists) return prev;
                    // Invalider le cache pour forcer une synchro à l'ouverture de l'onglet.
                    setTotalConvOrders((prev) => (prev > 0 ? prev + 1 : 1));

                    unreadFetchKeyRef.current = "";
                    return [newConversation, ...prev];
                  });
                }
                

                // Marquer cette conversation comme nouvelle (petit délai pour forcer le rendu)
                setTimeout(() => {
                  setNewConversationId(newConversation.id);
                }, 0);

                // Retourner le nouveau tableau pour forcer la mise à jour
                return updatedList;
              } else {
                // Si pas de conversationData, recharger toutes les conversations
                console.log(
                  "⚠️ Pas de conversationData, rechargement des conversations"
                );
                loadConversations(1, true);
                return prev;
              }
            }

            const updated = [...prev];
            const conversation = updated[conversationIndex];

            // Mettre à jour le dernier message
            const lastMessage = msg.content || msg.caption || msg.type || "";
            const isFromContact = msg.sender === "contact";
            const wasUnreadConversation = (conversation.unread || 0) > 0 || conversation.status === "closed";

            // On met à jour unreadCount (badge + liste Non lus) seulement si:
            // - le message vient du contact
            // - la conversation n'est pas en cours d'affichage
            const shouldUpdateUnreadCount =
              isFromContact &&
              selectedConversationRef.current !== msg.conversation;

            const newUnreadCount = !isFromContact && msg.user
              ? 0
              : shouldUpdateUnreadCount
              ? conversation.unread + 1
              : conversation.unread;

            // Statut "closed" = conversation non traitée (non lue côté opérateur)
            const newStatus = !isFromContact && msg.user
              ? "open"
              : shouldUpdateUnreadCount
              ? "closed"
              : conversation.status;

            const willBeUnreadConversation = newUnreadCount > 0;

            // totalUnread = nombre de conversations non lues (pas nombre de messages)
            if (!wasUnreadConversation && willBeUnreadConversation) {
              setTotalUnread((prev) => (prev > 0 ? prev + 1 : 1));
            } else if (
              wasUnreadConversation &&
              !willBeUnreadConversation
            ) {
              setTotalUnread((prev) => (prev > 0 ? prev - 1 : prev));
            }

            const updatedConversation = {
              ...conversation,
              lastMessage: lastMessage,
              timestamp: formatRelativeTime(msg.createdAt),
              unread: newUnreadCount,
              status: newStatus as "open" | "closed",
            };

            // Sync immédiate avec l'onglet "Non lus"
            setUnreadConversations((prev) => {
              const existsIndex = prev.findIndex((c) => c.id === msg.conversation);
              const shouldBeInUnread = newUnreadCount > 0 || updatedConversation.status === "closed";

              if (!shouldBeInUnread) {
                if (existsIndex !== -1) {
                  openFetchKeyRef.current = "";
                }
                return existsIndex === -1
                  ? prev
                  : prev.filter((c) => c.id !== msg.conversation);
              }

              // Mettre en haut si on reçoit un nouveau non lu
              const without = existsIndex === -1
                ? prev
                : prev.filter((c) => c.id !== msg.conversation);

              if (existsIndex === -1) {
                openFetchKeyRef.current = "";
              }
              return [updatedConversation, ...without];
            });


             setOpenConversations((prev) => {
              const existsIndex = prev.findIndex((c) => c.id === msg.conversation);
              const shouldBeOpen =  updatedConversation.status === "open";

              if (!shouldBeOpen) {
                if (existsIndex !== -1) {
                  unreadFetchKeyRef.current = "";
                }
                return existsIndex === -1
                  ? prev
                  : prev.filter((c) => c.id !== msg.conversation);
              }

              // Mettre en haut si on reçoit un nouveau non lu
              const without = existsIndex === -1
                ? prev
                : prev.filter((c) => c.id !== msg.conversation);

              if (existsIndex === -1) {
                unreadFetchKeyRef.current = "";
              }
              return [updatedConversation, ...without];
            });

            // Mettre à jour le cache
            cacheService.updateCachedConversation(msg.conversation, {
              lastMessage,
              timestamp: formatRelativeTime(msg.createdAt),
              unread: newUnreadCount,
              status: newStatus,
            });

            // Sync côté serveur si le compteur ou le statut a changé.
            if (
              newUnreadCount !== conversation.unread ||
              newStatus !== (conversation.status as string)
            ) {
              conversationService
                .updateConversation(msg.conversation, {
                  unreadCount: newUnreadCount,
                  status: newStatus as string,
                })
                .catch((error) => {
                  console.error(
                    "Erreur lors de la mise à jour du statut de la conversation:",
                    error
                  );
                });
            }

            // Déplacer la conversation en haut de la liste
            updated.splice(conversationIndex, 1);
            updated.unshift(updatedConversation);

            // Si le message vient du contact et que la conversation n'est pas sélectionnée, afficher une notification
            if (
              isFromContact &&
              selectedConversationRef.current !== msg.conversation
            ) {
              // Jouer le son de notification
              notificationService.playNotificationSound();

              // Afficher une notification push
              notificationService.showNotification(updatedConversation.name, {
                body: lastMessage,
                tag: `conversation-${msg.conversation}`,
                data: {
                  conversationId: msg.conversation,
                  messageId: msg._id,
                },
              });
            }

            return updated;
          });
        };

        // Écouter les mises à jour de statut (pour mettre à jour les conversations si nécessaire)
        const handleMessageStatusUpdate = (update: MessageStatusUpdate) => {
          // Optionnel : mettre à jour les conversations si le statut change
          // Pour l'instant, on ne fait rien car le statut est géré dans ChatWindow
        };

        const handleConversationUnreadUpdate = (update: unknown) => {

          if (!update || typeof update !== "object") return;
          const payload = update as {
            conversationId?: string;
            accountId?: string | null;
            unreadCount?: number;
            becameRead?: boolean;
            status?: string;
          };

          const accountId = getActiveAccountId();
          if (!accountId) return;
          if (!payload.conversationId || payload.accountId !== accountId) return;
          if (!payload.becameRead) return;
          // Sync côté "toutes conversations" + décrément seulement si on était bien comptés comme non lus.
          setConversations((prev) => {
            const conv = prev.find((c) => c.id === payload.conversationId);
            const wasUnread = (conv?.unread || 0) > 0;
            if (wasUnread) {
              setTotalUnread((t) => (t > 0 ? t - 1 : t));
            }

            if (!wasUnread) return prev;
            return prev.map((c) =>
              c.id === payload.conversationId
                ? { ...c, unread: 0, status: "open" as const }
                : c
            );
          });

          // Sync côté liste "Non lus"
          setUnreadConversations((prev) =>
            prev.filter((c) => c.id !== payload.conversationId)
          );

          if (payload.status === "open") {
            cacheService.updateCachedConversation(payload.conversationId, {
              unread: 0,
              status: "open",
            });
          }
        };

        const handleUpdateConversation = (conv: unknown) => {
           const payload = conv as {
           lastProduct?: string;
            account: {
              _id: string
            };
            _id: string;
            contact: {
              _id: string;
              name: string;
              phone: string;
            };
            status?: "open" | "closed";
            unreadCount?: number;
            tags?: Array<{
              _id: string;
              name: string;
              color?: string;
            }>;
            createdAt?: string;
            updatedAt?: string;
            isOrder?: boolean;
            lastMessage?:{
              _id: string;
              content: string;
            };
            unread?:number
          };
          
                const newConversation: Conversation = {
                  id: payload._id,
                  name: payload.contact.name,
                  phone: payload.contact.phone,
                  lastMessage: payload.lastMessage?.content,
                  timestamp: formatRelativeTime(payload.createdAt),
                  unread: payload.unread,
                  status: payload.status,
                  tags: payload.tags?.map((tag) => tag.name) || [],
                  lastProduct: payload.lastProduct,
                  isOrder: payload.isOrder
                };
                if (payload && payload.isOrder) {
                  
                  setOrderConversations((prev) => {
                    const exists = prev.some((c) => c.id === payload._id);
                    if (exists) return prev;
                    // Invalider le cache pour forcer une synchro à l'ouverture de l'onglet.
                    setTotalConvOrders((prev) => (prev > 0 ? prev + 1 : 1));
                    unreadFetchKeyRef.current = "";
                    return [newConversation, ...prev];
                  });
                }
        }

        let socketCancelled = false;
        let attachRetry: ReturnType<typeof setTimeout> | null = null;

        const attachSocketHandlers = () => {
          socketService.on("new_message", handleNewMessage);
          socketService.on("message_status_update", handleMessageStatusUpdate);
          socketService.on(
            "conversation_unread_update",
            handleConversationUnreadUpdate
          );
          socketService.on("update_conversation", handleUpdateConversation);
        };

        // connect() est asynchrone : on attend que l'instance socket existe
        // (les handlers socket.io se mettent en file même avant l'event connect).
        const ensureAttached = () => {
          if (socketCancelled) return;
          if (socketService.getSocket()) {
            attachSocketHandlers();
          } else {
            attachRetry = setTimeout(ensureAttached, 200);
          }
        };
        socketService.connect();
        ensureAttached();

        // Nettoyer les listeners au démontage
        return () => {
          socketCancelled = true;
          if (attachRetry) clearTimeout(attachRetry);
          socketService.off("new_message", handleNewMessage);
          socketService.off("message_status_update", handleMessageStatusUpdate);
          socketService.off(
            "conversation_unread_update",
            handleConversationUnreadUpdate
          );
          socketService.off("update_conversation", handleUpdateConversation);
        };
      }
    }
  }, [navigate, loadConversations, loadTags]);

  useEffect(() => {
    if (
      !selectedConversation &&
      (!isMobile || (isMobile && localStorage.getItem("convId"))) &&
      conversations.length
    ) {
      const id = localStorage.getItem("convId") || conversations[0].id;
      if(id)
      getOneConversation(id);
      localStorage.removeItem("isLogin");
    }
    setIsLoading1(false);
  }, [isMobile, conversations]);

  useEffect(() => {
    const navEntries = performance.getEntriesByType(
      "navigation"
    ) as PerformanceNavigationTiming[];

    const navEntry = navEntries[0];

    if (navEntry?.type === "reload") {
      if (selectedConversation)
        localStorage.setItem("convId", selectedConversation);
    } else if(!localStorage.getItem("isLogin")) {
      localStorage.removeItem("convId");
      
    }
  }, [selectedConversation]);

  const handleAddTag = async (name: string, color?: string) => {
    const accountId = getActiveAccountId();
    if (!accountId) {
      toast({
        title: "Erreur",
        description: "Aucun compte WhatsApp actif trouvé",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await tagService.createTag({
        account: accountId,
        name: name.trim(),
        color: color || "#4ECDC4",
      });

      const newTag = mapAPITagToUI(response.data);
      setTags((prev) => [...prev, newTag]);

      toast({
        title: "Succès",
        description: "Étiquette créée avec succès",
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description:
          error instanceof Error
            ? error.message
            : "Impossible de créer l'étiquette",
        variant: "destructive",
      });
    }
  };

  const handleTagConversation = async (
    conversationId: string,
    tagId: string,
    isSent?: boolean
  ) => {
    const tag = tags.find((t) => t.id === tagId);
    if (!tag) return;

    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id === conversationId) {
          const currentTags = conv.tags || [];
          const tagName = tag.name;
          const isTagged = currentTags.includes(tagName);

          const updatedTags = isTagged
            ? isSent
              ? currentTags
              : currentTags.filter((t) => t !== tagName)
            : [...currentTags, tagName];

          const updatedConv = {
            ...conv,
            tags: updatedTags,
          };

          setTags((prev) =>
            prev.map((tag) =>
              tag.id === tagId
                ? { ...tag, count: isTagged ? tag.count - 1 : tag.count + 1 }
                : tag
            )
          );

          // Mettre à jour le cache
          cacheService.updateCachedConversation(conversationId, updatedConv);

          // Mettre à jour via l'API avec les tags séparés par des virgules
          const tagsString = updatedTags
            ?.filter((tag) => tag && tag.trim() !== "")
            ?.join(",");
          conversationService.updateConversation(conversationId, {
            tags: tagsString,
          });

          return updatedConv;
        }
        return conv;
      })
    );
  };

  const handleSelectTag = (tagId: string | null) => {
    setSelectedTag(tagId);
    if (tagId) {
      setActiveFilter("tags");
      // Charger les conversations pour ce tag
      setTagConversations([]);
      setTagCurrentPage(1);
      setTagHasMore(true);
      loadConversationsByTag(tagId, 1, true);
    } else {
      // Réinitialiser les conversations par tag
      setTagConversations([]);
      setTagCurrentPage(1);
      setTagHasMore(true);
    }
  };

  // Gérer la création d'une commande pour incrémenter le compteur
  // On utilise un state pour déclencher l'incrémentation dans ConversationList
  const [orderCreatedTrigger, setOrderCreatedTrigger] = useState(0);

  const handleOrderCreated = useCallback((conversationId?: string) => {
    // Incrémenter le trigger pour notifier ConversationList
    setOrderCreatedTrigger((prev) => prev + 1);
    setOrdersCount(ordersCount+1);

    if (!conversationId) return;
    
   let updatedConversation = orderConversations.find((v)=>v.id==conversationId);

    if(updatedConversation?.isOrder) {
      setTotalConvOrders(totalConvOrders-1)
      setOrderConversations((prev) =>
        prev.filter((conv) => conv.id !== conversationId)
      );
  }

    setCurrentConversation((prev) =>
      prev && prev.id === conversationId ? { ...prev, isOrder: false } : prev
    );
  }, []);

  const handleConversationOrderToggle = useCallback(
    (conversationId: string, isOrder: boolean) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === conversationId ? { ...conv, isOrder } : conv
        )
      );

      setCurrentConversation((prev) =>
        prev && prev.id === conversationId ? { ...prev, isOrder } : prev
      );

      if (!isOrder) {
        setOrderConversations((prev) =>
          prev.filter((conv) => conv.id !== conversationId)
        );
        setTotalConvOrders((prev) => (prev > 0 ? prev - 1 : 0));
      }
    },
    []
  );

  // Gérer la création d'une nouvelle conversation depuis ChatWindow (socket)
  const handleNewConversationFromSocket = useCallback(
    (socketMessage: SocketMessage) => {
      console.log(
        "🆕 Création d'une nouvelle conversation depuis ChatWindow:",
        socketMessage
      );

      if (!socketMessage.conversationData) {
        console.warn("⚠️ Pas de conversationData dans le message socket");
        return;
      }

      setConversations((prev) => {
        // Vérifier si la conversation existe déjà
        const exists = prev.some(
          (conv) => conv.id === socketMessage.conversation
        );

        const convData = socketMessage.conversationData!;
        const isFromContact = socketMessage.sender === "contact";
        const isNotSelected =
          selectedConversationRef.current !== socketMessage.conversation;
        const serverUnreadCount =
          typeof convData.unreadCount === "number" ? convData.unreadCount : undefined;
        const serverStatus =
          convData.status === "open" || convData.status === "closed"
            ? convData.status
            : undefined;

        const computedUnread =
          typeof serverUnreadCount === "number"
            ? serverUnreadCount
            : isFromContact && isNotSelected
              ? 1
              : 0;

        const computedStatus =
          serverStatus ||
          (isFromContact && isNotSelected ? "closed" : "open");

        if (exists) {
          console.log("✅ La conversation existe déjà, pas besoin de la créer");
          const newConversation = prev.find(
            (conv) => conv.id === socketMessage.conversation
          );
          if (newConversation) {
            newConversation.lastMessage =
              socketMessage.content ||
              socketMessage.caption ||
              socketMessage.type ||
              "";
            newConversation.timestamp = formatRelativeTime(
              socketMessage.createdAt
            );
            newConversation.unread = computedUnread;
            newConversation.status = computedStatus;
            newConversation.tags = convData.tags?.map((tag) => tag.name) || [];
            newConversation.lastProduct =
              socketMessage.conversationData.lastProduct;

            // Sync immédiate avec l'onglet "Non lus"
            setUnreadConversations((prev) => {
              const exists = prev.some((c) => c.id === newConversation.id);
              const shouldBeInUnread = newConversation.unread > 0;

              if (!shouldBeInUnread) {
                if (!exists) return prev;
                setTotalUnread((t) => (t > 0 ? t - 1 : t));
                return prev.filter((c) => c.id !== newConversation.id);
              }

              // shouldBeInUnread = true
              if (exists) {
                // mettre à jour et remonter en haut
                return [newConversation, ...prev.filter((c) => c.id !== newConversation.id)];
              }

              setTotalUnread((t) => (t > 0 ? t + 1 : 1));
              return [newConversation, ...prev];
            });


            //Synch des commandes
            setOrderConversations((prev) => {
         
              // shouldBeInUnread = true
              if (newConversation.isOrder && newConversation.status=="closed") {
                setTotalConvOrders((t) => (t > 0 ? t + 1 : 1));
                // mettre à jour et remonter en haut
                return [newConversation, ...prev.filter((c) => c.id !== newConversation.id)];
              }

             
              return prev
            });
          }

          return [newConversation, ...prev];
        }

        const newConversation: Conversation = {
          id: convData._id,
          name: convData.contact.name,
          phone: convData.contact.phone,
          lastMessage:
            socketMessage.content ||
            socketMessage.caption ||
            socketMessage.type ||
            "",
          timestamp: formatRelativeTime(socketMessage.createdAt),
          unread: computedUnread,
          status: computedStatus as "open" | "closed",
          tags: convData.tags?.map((tag) => tag.name) || [],
          lastProduct: socketMessage.conversationData.lastProduct,
        };

        console.log(
          "✅ Nouvelle conversation créée depuis ChatWindow:",
          newConversation
        );

        // Mettre à jour le cache
        cacheService.updateCachedConversation(
          newConversation.id,
          newConversation
        );

        // Mettre à jour le cache de la liste des conversations
        const cachedList = cacheService.getCachedConversationsList();
        if (cachedList) {
          const existsInCache = cachedList.some(
            (conv) => conv.id === newConversation.id
          );
          if (!existsInCache) {
            cacheService.cacheConversationsList([
              newConversation,
              ...cachedList,
            ]);
          }
        } else {
          cacheService.cacheConversationsList([newConversation]);
        }

        // Si le message vient du contact et que la conversation n'est pas sélectionnée, mettre à jour via l'API
        if (isFromContact && isNotSelected) {
          conversationService
            .updateConversation(socketMessage.conversation, {
              unreadCount: 1,
              status: "closed",
            })
            .catch((error) => {
              console.error(
                "Erreur lors de la mise à jour du statut de la conversation:",
                error
              );
            });

          // Jouer le son de notification
          notificationService.playNotificationSound();

          // Afficher une notification push
          notificationService.showNotification(newConversation.name, {
            body: newConversation.lastMessage,
            tag: `conversation-${socketMessage.conversation}`,
            data: {
              conversationId: socketMessage.conversation,
              messageId: socketMessage._id,
            },
          });
        }

        // Sync immédiate avec l'onglet "Non lus"
        if (newConversation.unread > 0) {
          setUnreadConversations((prev) => {
            const exists = prev.some((c) => c.id === newConversation.id);
            if (exists) return prev;
            setTotalUnread((t) => (t > 0 ? t + 1 : 1));
            return [newConversation, ...prev];
          });
        }

        // Marquer cette conversation comme nouvelle pour forcer son affichage
        setTimeout(() => {
          if (!selectedConversationRef.current) setNewConversationId(newConversation.id);
        }, 0);

        // Ajouter la nouvelle conversation en haut de la liste
        return [newConversation, ...prev];
      });
    },
    [selectedConversation, activeFilter, selectedTag, tags]
  );

  const handleDeleteConversation = (conversationId: string) => {
    if (!conversationId) return;

    localStorage.setItem("convId", "");
    conversationService
      .deleteConversation(conversationId)
      .then(() => {
        cacheService.clearConversationCache(conversationId);
        setConversations((prev) =>
          prev.filter((conv) => conv.id !== conversationId)
        );
        setSelectedConversation((prev) =>
          prev === conversationId ? null : prev
        );
        toast({
          title: "Conversation supprimée",
          description: "La conversation a été supprimée avec succès.",
        });
      })
      .catch((error) => {
        toast({
          title: "Erreur",
          description:
            error instanceof Error
              ? error.message
              : "Impossible de supprimer la conversation",
          variant: "destructive",
        });
      });
  };

  const handleNewConversation = async (contact: {
    id: string;
    name: string;
    phone: string;
    conversationId?: string;
  }) => {
    // Si une conversationId est fournie, la sélectionner directement
    if (contact.conversationId) {
      setSelectedConversation(contact.conversationId);
      // Recharger les conversations pour s'assurer qu'elle est dans la liste
      loadConversations(1, true);
      return;
    }

    // Sinon, vérifier si une conversation existe déjà avec ce contact
    const existingConv = conversations.find(
      (conv) => conv.phone === contact.phone
    );

    if (existingConv) {
      // Si la conversation existe, la sélectionner
      setSelectedConversation(existingConv.id);
    } else {
      // Recharger les conversations pour inclure la nouvelle conversation créée
      // La sélection se fera via conversationId dans le prochain appel
      loadConversations(1, true);
    }
  };

  // Gérer le scroll infini pour charger plus de conversations
  const handleLoadMore = useCallback(() => {
    if (activeFilter === "unread") {
      if (!isLoadingMoreUnread && unreadHasMore) {
        loadUnreadConversations(
          unreadCurrentPage + 1,
          false,
          searchQuery.trim() || undefined
        );
      }
      return;
    }

    if (activeFilter === "open") {
      if (!isLoadingMoreOpen && openHasMore) {
        loadOpenConversations(
          openCurrentPage + 1,
          false,
          searchQuery.trim() || undefined
        );
      }
      return;
    }

    if (activeFilter === "orders") {
      if (!isLoadingMoreOrders && orderHasMore) {
        loadOrderConversations(
          orderCurrentPage + 1,
          false,
          searchQuery.trim() || undefined
        );
      }
      return;
    }

    if (!isLoadingMore && hasMore) {
      loadConversations(
        currentPage + 1,
        false,
        searchQuery.trim() || undefined
      );
    }
  }, [
    activeFilter,
    currentPage,
    hasMore,
    isLoadingMore,
    isLoadingMoreOpen,
    isLoadingMoreOrders,
    isLoadingMoreUnread,
    loadConversations,
    loadOpenConversations,
    loadOrderConversations,
    openCurrentPage,
    openHasMore,
    loadUnreadConversations,
    orderCurrentPage,
    orderHasMore,
    searchQuery,
    unreadCurrentPage,
    unreadHasMore,
  ]);

  // Gérer le scroll infini pour charger plus de conversations par tag
  const handleLoadMoreTagConversations = useCallback(() => {
    if (!isLoadingMoreTagConversations && tagHasMore && selectedTag) {
      loadConversationsByTag(selectedTag, tagCurrentPage + 1, false);
    }
  }, [
    tagCurrentPage,
    tagHasMore,
    isLoadingMoreTagConversations,
    loadConversationsByTag,
    selectedTag,
  ]);

  const handleLogout = () => {
    localStorage.setItem("convId", "");

    // Déconnecter le socket avant de se déconnecter
    socketService.disconnect();
    authService.logout();
    navigate("/");
  };

  const handleSwitchAccount = (accountId: string) => {
    // Sauvegarder le compte actif dans localStorage
    localStorage.setItem("activeWhatsAppAccount", accountId);
    // Recharger les conversations pour le nouveau compte
    setCurrentPage(1);
    setHasMore(true);
    loadConversations(1, true);
    // Réinitialiser le cache "Non lus" pour le nouveau compte
    unreadFetchKeyRef.current = "";
    setUnreadConversations([]);
    setUnreadCurrentPage(1);
    setUnreadHasMore(true);
    openFetchKeyRef.current = "";
    setOpenConversations([]);
    setOpenCurrentPage(1);
    setOpenHasMore(true);
    orderFetchKeyRef.current = "";
    setOrderConversations([]);
    setOrderCurrentPage(1);
    setOrderHasMore(true);
    // Le socket se reconnectera automatiquement si nécessaire
  };

  // Dédoublonner et stabiliser la liste avant filtrage pour éviter les mélanges
  const normalizedConversations = useMemo(() => {
    const map = new Map<string, Conversation>();
    conversations.forEach((conv) => {
      const existing = map.get(conv.id);
      if (!existing) {
        map.set(conv.id, conv);
      } else {
        // Garder la version la plus récente (timestamp ou updatedAt)
        const currentTs = new Date(existing.timestamp ?? "").getTime() || 0;
        const nextTs = new Date(conv.timestamp ?? "").getTime() || 0;
        map.set(conv.id, nextTs >= currentTs ? conv : existing);
      }
    });
    return Array.from(map.values());
  }, [conversations]);

  useEffect(() => {
    if (orderConversations.length === 0) return;

    setOrderConversations((prev) => {
      const conversationMap = new Map(
        conversations.map((conversation) => [conversation.id, conversation])
      );
      let hasChanged = false;

      const next = prev
        .filter((conversation) => {
          const updatedConversation = conversationMap.get(conversation.id);
          if (!updatedConversation) return true;
          if (updatedConversation.isOrder && updatedConversation.status=="closed") return true;
          hasChanged = true;
          return false;
        })
        .map((conversation) => {
        const updatedConversation = conversationMap.get(conversation.id);
        if (!updatedConversation) {
          return conversation;
        }

        const hasConversationChanged =
          conversation.lastMessage !== updatedConversation.lastMessage ||
          conversation.timestamp !== updatedConversation.timestamp ||
          conversation.unread !== updatedConversation.unread ||
          conversation.status !== updatedConversation.status ||
          conversation.lastProduct !== updatedConversation.lastProduct ||
          conversation.updatedAt !== updatedConversation.updatedAt ||
          conversation.createdAt !== updatedConversation.createdAt ||
          conversation.isOrder !== updatedConversation.isOrder ||
          conversation.deliveryAdressText !==
            updatedConversation.deliveryAdressText ||
          conversation.deliveryZone !== updatedConversation.deliveryZone;

        if (!hasConversationChanged) {
          return conversation;
        }

        hasChanged = true;
        return { ...conversation, ...updatedConversation };
      });

      return hasChanged ? next : prev;
    });
  }, [conversations, orderConversations.length]);

  useEffect(() => {
    const previousOrderFlags = previousOrderFlagsRef.current;
    const nextOrderFlags = new Map<string, boolean>();
    const newlyOrderedConversations: Conversation[] = [];
    const removedConversationIds: string[] = [];
    let ordersDelta = 0;

    conversations.forEach((conversation) => {
      const isOrder = !!conversation.isOrder;
      const previousIsOrder = previousOrderFlags.get(conversation.id);

      nextOrderFlags.set(conversation.id, isOrder);

      if (previousIsOrder === undefined || previousIsOrder === isOrder) {
        return;
      }

      if (isOrder) {
        ordersDelta += 1;
        newlyOrderedConversations.push(conversation);
      } else {
        ordersDelta -= 1;
        removedConversationIds.push(conversation.id);
      }
    });

    previousOrderFlagsRef.current = nextOrderFlags;

    // if (ordersDelta !== 0) {
    //   setOrdersCount((prev) => Math.max(0, prev + ordersDelta));
    // }

    if (newlyOrderedConversations.length === 0 && removedConversationIds.length === 0) {
      return;
    }

    setOrderConversations((prev) => {
      const conversationMap = new Map(
        conversations.map((conversation) => [conversation.id, conversation])
      );

      const filteredConversations = prev.filter(
        (conversation) => !removedConversationIds.includes(conversation.id)
      );
      const existingIds = new Set(
        filteredConversations.map((conversation) => conversation.id)
      );
      const conversationsToAdd = newlyOrderedConversations.filter(
        (conversation) => !existingIds.has(conversation.id)
      );

      return [...conversationsToAdd, ...filteredConversations].map(
        (conversation) =>
          conversationMap.get(conversation.id)
            ? {
                ...conversation,
                ...conversationMap.get(conversation.id),
              }
            : conversation
      );
    });
  }, [conversations]);

  const filteredConversations = useMemo(() => {
    // Si on est dans le filtre tags et qu'un tag est sélectionné, utiliser les conversations chargées par tag
    if (activeFilter === "tags" && selectedTag) {
      return tagConversations;
    }
    if (activeFilter === "unread") {
      return unreadConversations;
    }
    if (activeFilter === "open") {
      return openConversations;
    }
    if (activeFilter === "orders") {
      return orderConversations;
    }
    // Sinon, utiliser le filtrage normal
    return normalizedConversations.filter((conv) => {
      if (activeFilter === "all" && !selectedTag) return true;
      if (activeFilter === "open") return conv.status === "open";
      return true;
    });
  }, [
    normalizedConversations,
    activeFilter,
    selectedTag,
    tagConversations,
    unreadConversations,
    openConversations,
    orderConversations,
  ]);

  useEffect(() => {
    if (activeFilter === "unread") {
      const accountId = getActiveAccountId();
      const key = `${accountId || ""}:${searchQuery.trim() || ""}`;

      // Si on a déjà chargé pour cette combinaison (compte + recherche),
      // ne pas recharger quand l'utilisateur clique encore sur "Non lus".
      if (unreadConversations.length > 0) {
        return;
      }

      unreadFetchKeyRef.current = key;
      setUnreadConversations([]);
      setUnreadCurrentPage(1);
      setUnreadHasMore(true);
      loadUnreadConversations(1, true, searchQuery.trim() || undefined);
    }
  }, [
    activeFilter,
    loadUnreadConversations,
    searchQuery,
    getActiveAccountId,
  ]);

  useEffect(() => {
    if (activeFilter === "orders") {
      const accountId = getActiveAccountId();
      const key = `${accountId || ""}:${searchQuery.trim() || ""}`;

      if (orderConversations.length > 0) {
        return;
      }

      orderFetchKeyRef.current = key;
      setOrderConversations([]);
      setOrderCurrentPage(1);
      setOrderHasMore(true);
      loadOrderConversations(1, true, searchQuery.trim() || undefined);
    }
  }, [
    activeFilter,
    loadOrderConversations,
    searchQuery,
    getActiveAccountId,
    orderConversations.length,
  ]);

  useEffect(() => {
    if (activeFilter === "open") {
      const accountId = getActiveAccountId();
      const key = `${accountId || ""}:${searchQuery.trim() || ""}`;

      if (openConversations.length > 0) {
        return;
      }

      openFetchKeyRef.current = key;
      setOpenConversations([]);
      setOpenCurrentPage(1);
      setOpenHasMore(true);
      loadOpenConversations(1, true, searchQuery.trim() || undefined);
    }
  }, [
    activeFilter,
    loadOpenConversations,
    searchQuery,
    getActiveAccountId,
    openConversations.length,
  ]);

  // // Réinitialiser le flag de nouvelle conversation après un court délai
  useEffect(() => {
    if (newConversationId) {
      const timer = setTimeout(() => {
        setNewConversationId(null);
      }, 5000); // 5 secondes
      return () => clearTimeout(timer);
    }
  }, [newConversationId]);

  useEffect(() => {
    loadOrdersCount();
  }, []);

  const loadOrdersCount = async () => {
    const account = getActiveAccountId();
    if (!account) return;

    try {
      const today = checkDay(jours[new Date().getDay() - 1]);
      const response = await orderService.getOrders({
        account: account,
        deliveryDate: today.activeDay,
        page: 1,
        limit: 1,
      });
      setOrdersCount(response.total);
    } catch (error) {
      console.error("Erreur lors du chargement du nombre de commandes:", error);
    }
  };

  const uppdateConversationLastProduct = async (id, lastProduct: string) => {
    // Trouver la conversation sélectionnée
    const selectedConv = conversations.find((conv) => conv.id === id);

    // Si la conversation a des messages non lus ou si le statut est "closed", appeler l'API
    if (selectedConv) {
      try {
        await conversationService.updateConversation(id, {
          lastProduct: lastProduct,
        });
      } catch (error) {
        console.error(
          "Erreur lors de la mise à jour de la conversation:",
          error
        );
        // Continuer quand même avec la mise à jour locale
      }
    }

    // Remettre le compteur de non lus à 0 et le statut à "open" dans l'état local
    setConversations((prev) =>
      prev.map((conv) => (conv.id === id ? { ...conv, lastProduct } : conv))
    );

    // Mettre à jour le cache
    if (id) {
      cacheService.updateCachedConversation(id, {
        lastProduct,
      });
    }
  };

  const getOneConversation = async (id) => {
    localStorage.setItem("convId", id);
    setSelectedConversation(id);
    // Trouver la conversation sélectionnée
    let selectedConv = (selectedTag ? tagConversations : conversations).find(
      (conv) => conv.id === id
    );

    if(!selectedConv) {
      const conv = await conversationService.getConversation(id) 
      selectedConv = mapAPIConversationToUI(conv.data)
    }


    setCurrentConversation(selectedConv);
    // Si la conversation a des messages non lus ou si le statut est "closed", appeler l'API
    if (
      selectedConv &&
      (selectedConv.unread > 0 || selectedConv.status === "closed")
    ) {
      setTotalUnread((prev) => (prev > 0 ? prev - 1 : prev));
      if(selectedConv.isOrder)
      setTotalConvOrders((prev) => (prev > 0 ? prev - 1 : prev));

      try {
        await conversationService.updateConversation(id, {
          unreadCount: 0,
          status: "open",
          updatedAt: selectedConv.updatedAt,
        });
      } catch (error) {
        console.error(
          "Erreur lors de la mise à jour de la conversation:",
          error
        );
        // Continuer quand même avec la mise à jour locale
      }
    }
    // Remettre le compteur de non lus à 0 et le statut à "open" dans l'état local
    (selectedTag ? setTagConversations : setConversations)((prev) =>
      prev.map((conv) =>
        conv.id === id ? { ...conv, unread: 0, status: "open" as const } : conv
      )
    );

    // Sync immédiate avec l'onglet Non lus
    setUnreadConversations((prev) => prev.filter((conv) => conv.id !== id));
    if(selectedConv.isOrder)
      setOrderConversations((prev) => prev.filter((conv) => conv.id !== id));
    setOpenConversations((prev) => {
      const without =  prev.filter((c) => c.id !== selectedConv.id);
      // Invalider le cache pour forcer une synchro à l'ouverture de l'onglet.
      openFetchKeyRef.current = "";
      return [{ ...selectedConv, unread: 0, status: "open" as const }, ...without];
    });
    // Mettre à jour le cache
    if (id && !selectedTag) {
      cacheService.updateCachedConversation(id, {
        unread: 0,
        status: "open",
      });
    }
  };
  // Sur mobile, afficher soit la liste soit la conversation, pas les deux
  // Sur desktop, afficher les deux côte à côte
  const showConversationList = !isMobile || !currentConversation;
  const showChatWindow = !isMobile || selectedConversation !== null;
  return (
    <div className="h-screen flex overflow-hidden">
      {!isLoading1 && (
        <ConversationList
          key={`list:${activeFilter}:${selectedTag || ""}`}
          conversations={filteredConversations}
          showConversationList={showConversationList}
          allConversations={conversations}
          selectedId={selectedConversation}
          count={ordersCount}
          onSelect={getOneConversation}
          activeFilter={activeFilter}
          onFilterChange={(filter) => {
            localStorage.setItem("chatActiveFilter", filter);
            setActiveFilter(filter);
            if (filter !== "tags") {
              setSelectedTag(null);
              setTagConversations([]);
              setTagCurrentPage(1);
              setTagHasMore(true);
            }
          }}
          tags={tags}
          selectedTag={selectedTag}
          onSelectTag={handleSelectTag}
          onAddTag={handleAddTag}
          onNewConversation={handleNewConversation}
          isMobile={isMobile}
          onLogout={handleLogout}
          onSwitchAccount={handleSwitchAccount}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={(query) => {
            const val = searchQuery || (query ?? "");
            // setSearchQuery(val);
            if (val.trim()) {
              if (activeFilter === "unread") {
                loadUnreadConversations(1, true, val);
              } else if (activeFilter === "open") {
                loadOpenConversations(1, true, val);
              } else if (activeFilter === "orders") {
                loadOrderConversations(1, true, val);
              } else {
                loadConversations(1, true, val);
              }
            } else {
              if (activeFilter === "unread") {
                loadUnreadConversations(1, true);
              } else if (activeFilter === "open") {
                loadOpenConversations(1, true);
              } else if (activeFilter === "orders") {
                loadOrderConversations(1, true);
              } else {
                loadConversations(1, true);
              }
            }
          }}
          isLoading={
            activeFilter === "unread"
              ? isLoadingUnread
              : activeFilter === "open"
              ? isLoadingOpen
              : activeFilter === "orders"
              ? isLoadingOrders
              : isLoading
          }
          isLoadingMore={
            activeFilter === "unread"
              ? isLoadingMoreUnread
              : activeFilter === "open"
              ? isLoadingMoreOpen
              : activeFilter === "orders"
              ? isLoadingMoreOrders
              : isLoadingMore
          }
          hasMore={
            activeFilter === "unread"
              ? unreadHasMore
              : activeFilter === "open"
              ? openHasMore
              : activeFilter === "orders"
              ? orderHasMore
              : hasMore
          }
          onLoadMore={handleLoadMore}
          isLoadingTagConversations={isLoadingTagConversations}
          isLoadingMoreTagConversations={isLoadingMoreTagConversations}
          tagHasMore={tagHasMore}
          onLoadMoreTagConversations={handleLoadMoreTagConversations}
          tagCounts={tagCounts}
          orderCreatedTrigger={orderCreatedTrigger}
          totalUnread={totalUnread}
          totalConvOrders={totalConvOrders}
          setTotalUnread={(val: number) => setTotalUnread(val)}
          setTotalConvOrders={(val: number) => setTotalConvOrders(val)}
          onOrderCreated={handleOrderCreated}
        />
      )}
      {showChatWindow && (!isMobile || currentConversation) && (
        <ChatWindow
          conversation={currentConversation}
          tags={tags}
          onTagConversation={handleTagConversation}
          onDeleteConversation={handleDeleteConversation}
          onBack={() => {
            localStorage.setItem("convId", "");
            setSelectedConversation(null);
            setCurrentConversation(null);
          }}
          isMobile={isMobile}
          onOrderCreated={handleOrderCreated}
          onConversationOrderToggle={handleConversationOrderToggle}
          onNewConversationFromSocket={handleNewConversationFromSocket}
          uppdateConversationLastProduct={uppdateConversationLastProduct}
        />
      )}

      {/* Composants PWA */}
      <OfflineIndicator />
      <InstallBanner />
      <IOSInstallDialog />
    </div>
  );
};

export default Chat;
