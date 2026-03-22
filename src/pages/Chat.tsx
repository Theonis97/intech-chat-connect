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
  lastProduct?: string;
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

const Chat = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [selectedConversation, setSelectedConversation] = useState<
    string | null
  >(null);
  const [currentConversation, setCurrentConversation] =
    useState<Conversation>(null);
  const [activeFilter, setActiveFilter] = useState<
    "all" | "unread" | "open" | "tags"
  >("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [allConversations, setAllConversations] = useState<Conversation[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);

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
          150,
          search
        );
        setTotalUnread(response.totalUnread || 0);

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
          setConversations((prev) => [...prev, ...newConversations]);
          setAllConversations((prev) => [...prev, ...newConversations]);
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
          150,
          undefined,
          tag.name
        );

        const newTagConversations: Conversation[] = response.data.map(
          mapAPIConversationToUI
        );

        if (reset) {
          setTagConversations(newTagConversations);
        } else {
          setTagConversations((prev) => [...prev, ...newTagConversations]);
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
          100,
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
          setUnreadConversations((prev) => [...prev, ...newUnreadConversations]);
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

      // Se connecter au socket
      const socket = socketService.connect();
      if (socket) {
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
          setConversations((prev) => {
            const conversationIndex = prev.findIndex(
              (conv) => conv.id === msg.conversation
            );

            if (conversationIndex === -1) {
              // Si la conversation n'existe pas dans la liste, créer une nouvelle conversation à partir de conversationData
              if (msg.conversationData) {
                const isFromContact = msg.sender === "contact";
                const isNotSelected = selectedConversation !== msg.conversation;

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

                // Marquer cette conversation comme nouvelle pour forcer son affichage
                // Utiliser setTimeout pour éviter les problèmes de closure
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
            // Incrémenter le compteur seulement si le message vient du contact ET que la conversation n'est pas active
            const shouldIncrementUnread =
              isFromContact && selectedConversation !== msg.conversation;
            const newUnreadCount =
              !isFromContact && msg.user
                ? 0
                : shouldIncrementUnread
                ? conversation.unread + 1
                : conversation.unread;

            // Si le compteur est incrémenté, mettre le statut à "closed"
            const newStatus =
              !isFromContact && msg.user
                ? "open"
                : shouldIncrementUnread
                ? "closed"
                : conversation.status;

            if (shouldIncrementUnread) setTotalUnread(totalUnread + 1);

            const updatedConversation = {
              ...conversation,
              lastMessage: lastMessage,
              timestamp: formatRelativeTime(msg.createdAt),
              unread: newUnreadCount,
              status: newStatus as "open" | "closed",
            };

            // Mettre à jour le cache
            cacheService.updateCachedConversation(msg.conversation, {
              lastMessage,
              timestamp: formatRelativeTime(msg.createdAt),
              unread: newUnreadCount,
              status: newStatus,
            });

            // Si le compteur a été incrémenté, mettre à jour le statut via l'API
            if (shouldIncrementUnread) {
              conversationService
                .updateConversation(msg.conversation, {
                  unreadCount: newUnreadCount,
                  status: "closed",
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
            if (isFromContact && selectedConversation !== msg.conversation) {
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

        socketService.on("new_message", handleNewMessage);
        socketService.on("message_status_update", handleMessageStatusUpdate);

        // Nettoyer les listeners au démontage
        return () => {
          socketService.off("new_message", handleNewMessage);
          socketService.off("message_status_update", handleMessageStatusUpdate);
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

  const handleOrderCreated = useCallback(() => {
    // Incrémenter le trigger pour notifier ConversationList
    setOrderCreatedTrigger((prev) => prev + 1);
  }, []);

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
          selectedConversation !== socketMessage.conversation;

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
            newConversation.unread =
              (isFromContact && isNotSelected) || !socketMessage.user ? 1 : 0;
            newConversation.status =
              (isFromContact && isNotSelected) || !socketMessage.user
                ? "closed"
                : "open";
            newConversation.tags = convData.tags?.map((tag) => tag.name) || [];
            newConversation.lastProduct =
              socketMessage.conversationData.lastProduct;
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
          unread: isFromContact && isNotSelected ? 1 : 0,
          status: isFromContact && isNotSelected ? "closed" : "open",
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

        // // Marquer cette conversation comme nouvelle pour forcer son affichage
        setTimeout(() => {
          if (!selectedConversation) setNewConversationId(newConversation.id);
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
    isLoadingMoreUnread,
    loadConversations,
    loadUnreadConversations,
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

  const filteredConversations = useMemo(() => {
    // Si on est dans le filtre tags et qu'un tag est sélectionné, utiliser les conversations chargées par tag
    if (activeFilter === "tags" && selectedTag) {
      return tagConversations;
    }
    if (activeFilter === "unread") {
      return unreadConversations;
    }
    // Sinon, utiliser le filtrage normal
    return normalizedConversations.filter((conv) => {
      if (activeFilter === "all" && !selectedTag) return true;
      if (activeFilter === "unread") return conv.unread > 0;
      if (activeFilter === "open") return conv.status === "open";
      return true;
    });
  }, [
    normalizedConversations,
    activeFilter,
    selectedTag,
    tagConversations,
    unreadConversations,
  ]);

  useEffect(() => {
    if (activeFilter === "unread") {
      setUnreadConversations([]);
      setUnreadCurrentPage(1);
      setUnreadHasMore(true);
      loadUnreadConversations(1, true, searchQuery.trim() || undefined);
    }
  }, [activeFilter, loadUnreadConversations, searchQuery]);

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
      setTotalUnread(totalUnread > 0 ? totalUnread - 1 : totalUnread);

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
          conversations={filteredConversations}
          showConversationList={showConversationList}
          allConversations={conversations}
          selectedId={selectedConversation}
          count={ordersCount}
          onSelect={getOneConversation}
          activeFilter={activeFilter}
          onFilterChange={(filter) => {
            setActiveFilter(filter);
            if (filter !== "tags") {
              setSelectedTag(null);
              setTagConversations([]);
              setTagCurrentPage(1);
              setTagHasMore(true);
            }
            if (filter !== "unread") {
              setUnreadConversations([]);
              setUnreadCurrentPage(1);
              setUnreadHasMore(true);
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
              } else {
                loadConversations(1, true, val);
              }
            } else {
              if (activeFilter === "unread") {
                loadUnreadConversations(1, true);
              } else {
                loadConversations(1, true);
              }
            }
          }}
          isLoading={activeFilter === "unread" ? isLoadingUnread : isLoading}
          isLoadingMore={
            activeFilter === "unread" ? isLoadingMoreUnread : isLoadingMore
          }
          hasMore={activeFilter === "unread" ? unreadHasMore : hasMore}
          onLoadMore={handleLoadMore}
          isLoadingTagConversations={isLoadingTagConversations}
          isLoadingMoreTagConversations={isLoadingMoreTagConversations}
          tagHasMore={tagHasMore}
          onLoadMoreTagConversations={handleLoadMoreTagConversations}
          tagCounts={tagCounts}
          orderCreatedTrigger={orderCreatedTrigger}
          totalUnread={totalUnread}
          setTotalUnread={(val: number) => setTotalUnread(val)}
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
