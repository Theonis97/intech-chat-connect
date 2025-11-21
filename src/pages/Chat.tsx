import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import ConversationList from "@/components/chat/ConversationList";
import ChatWindow from "@/components/chat/ChatWindow";
import { authService, conversationService, Conversation as APIConversation, Tag as APITag } from "@/services/api";
import { socketService, SocketMessage, MessageStatusUpdate } from "@/services/socket";
import { notificationService } from "@/services/notifications";
import { cacheService } from "@/services/cache";
import { useToast } from "@/hooks/use-toast";

export interface Conversation {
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
  id: string;
  name: string;
  color?: string;
}

// Fonction pour formater la date relative
const formatRelativeTime = (dateString?: string): string => {
  if (!dateString) return "Maintenant";
  
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (diffInSeconds < 60) return "À l'instant";
  if (diffInSeconds < 3600) return `Il y a ${Math.floor(diffInSeconds / 60)} min`;
  if (diffInSeconds < 86400) return `Il y a ${Math.floor(diffInSeconds / 3600)} h`;
  if (diffInSeconds < 604800) return `Il y a ${Math.floor(diffInSeconds / 86400)} j`;
  
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

// Fonction pour mapper les données API vers le format UI
const mapAPIConversationToUI = (apiConv: APIConversation): Conversation => {
  const lastMessageContent = apiConv.lastMessage && typeof apiConv.lastMessage === 'object' && 'content' in apiConv.lastMessage
    ? (apiConv.lastMessage as { content?: string }).content || ""
    : "";
  
  return {
    id: apiConv._id,
    name: apiConv.contact.name,
    phone: apiConv.contact.phone,
    lastMessage: lastMessageContent,
    timestamp: formatRelativeTime(apiConv.updatedAt || apiConv.createdAt),
    unread: apiConv.unreadCount || 0,
    status: (apiConv.status === "open" ? "open" : "closed") as "open" | "closed",
    tags: apiConv.tags?.map((tag) => tag.name) || [],
  };
};

// Fonction pour mapper les tags API vers le format UI
const mapAPITagToUI = (apiTag: APITag): Tag => {
  return {
    id: apiTag._id,
    name: apiTag.name,
    color: apiTag.color,
  };
};

const Chat = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<"all" | "unread" | "open" | "tags">("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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
          300,
          search
        );

        const newConversations: Conversation[] = response.data.map(mapAPIConversationToUI);

        // Extraire les tags uniques de toutes les conversations
        const allTags = new Map<string, Tag>();
        response.data.forEach((conv) => {
          if (conv.tags) {
            conv.tags.forEach((apiTag) => {
              if (!allTags.has(apiTag._id)) {
                allTags.set(apiTag._id, mapAPITagToUI(apiTag));
              }
            });
          }
        });

        if (reset) {
          setConversations(newConversations);
          setTags(Array.from(allTags.values()));
          // Mettre en cache seulement si pas de recherche
          if (!search) {
            cacheService.cacheConversationsList(newConversations);
          }
        } else {
          setConversations((prev) => [...prev, ...newConversations]);
          // Fusionner les tags sans doublons
          setTags((prev) => {
            const tagsMap = new Map(prev.map((tag) => [tag.id, tag]));
            allTags.forEach((tag) => {
              tagsMap.set(tag.id, tag);
            });
            return Array.from(tagsMap.values());
          });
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

  useEffect(() => {
    // Vérifier si l'utilisateur est authentifié
    if (!authService.isAuthenticated()) {
      navigate("/");
    } else {
      // Charger les conversations au montage
      loadConversations(1, true);
      
      // Initialiser le service worker pour les notifications push
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .register('/sw.js')
          .then((registration) => {
            console.log('Service Worker enregistré:', registration);
          })
          .catch((error) => {
            console.error('Erreur lors de l\'enregistrement du Service Worker:', error);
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
          if (!socketMessage || typeof socketMessage !== 'object') return;
          const msg = socketMessage as SocketMessage;
          
          setConversations((prev) => {
            const conversationIndex = prev.findIndex(
              (conv) => conv.id === msg.conversation
            );
            
            if (conversationIndex === -1) {
              // Si la conversation n'existe pas dans la liste, recharger
              loadConversations(1, true);
              return prev;
            }
            
            const updated = [...prev];
            const conversation = updated[conversationIndex];
            
            // Mettre à jour le dernier message
            const lastMessage = msg.content || msg.caption || "";
            const isFromContact = msg.sender === "contact";
            // Incrémenter le compteur seulement si le message vient du contact ET que la conversation n'est pas active
            const shouldIncrementUnread = isFromContact && selectedConversation !== msg.conversation;
            const newUnreadCount = shouldIncrementUnread 
              ? conversation.unread + 1 
              : conversation.unread;
            
            // Si le compteur est incrémenté, mettre le statut à "closed"
            const newStatus = shouldIncrementUnread ? "closed" : conversation.status;
            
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
              conversationService.updateConversation(msg.conversation, {
                unreadCount: newUnreadCount,
                status: "closed",
              }).catch((error) => {
                console.error("Erreur lors de la mise à jour du statut de la conversation:", error);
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
  }, [navigate, loadConversations, selectedConversation]);

  // Recherche avec debounce
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      if (searchQuery.trim()) {
        loadConversations(1, true, searchQuery);
      } else {
        loadConversations(1, true);
      }
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, loadConversations]);

  const handleAddTag = (name: string, color?: string) => {
    const newTag: Tag = {
      id: Date.now().toString(),
      name,
      color: color || "#4ECDC4",
    };
    setTags([...tags, newTag]);
  };

  const handleTagConversation = (conversationId: string, tagId: string) => {
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id === conversationId) {
          const tag = tags.find((t) => t.id === tagId);
          if (!tag) return conv;
          const currentTags = conv.tags || [];
          if (currentTags.includes(tag.name)) {
            return { ...conv, tags: currentTags.filter((t) => t !== tag.name) };
          }
          return { ...conv, tags: [...currentTags, tag.name] };
        }
        return conv;
      })
    );
  };

  const handleSelectTag = (tagId: string | null) => {
    setSelectedTag(tagId);
    if (tagId) {
      setActiveFilter("tags");
    }
  };

  const handleDeleteConversation = (conversationId: string) => {
    setConversations((prev) => prev.filter((conv) => conv.id !== conversationId));
    if (selectedConversation === conversationId) {
      setSelectedConversation(null);
    }
  };

  const handleNewConversation = async (contact: { id: string; name: string; phone: string; conversationId?: string }) => {
    // Si une conversationId est fournie, la sélectionner directement
    if (contact.conversationId) {
      setSelectedConversation(contact.conversationId);
      // Recharger les conversations pour s'assurer qu'elle est dans la liste
      loadConversations(1, true);
      return;
    }

    // Sinon, vérifier si une conversation existe déjà avec ce contact
    const existingConv = conversations.find((conv) => conv.phone === contact.phone);
    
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
    if (!isLoadingMore && hasMore) {
      loadConversations(currentPage + 1, false, searchQuery.trim() || undefined);
    }
  }, [currentPage, hasMore, isLoadingMore, loadConversations, searchQuery]);

  const handleLogout = () => {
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

  const filteredConversations = conversations.filter((conv) => {
    if (activeFilter === "all" && !selectedTag) return true;
    if (activeFilter === "unread") return conv.unread > 0;
    if (activeFilter === "open") return conv.status === "open";
    if (activeFilter === "tags") {
      if (selectedTag) {
        const tag = tags.find((t) => t.id === selectedTag);
        return tag ? conv.tags?.includes(tag.name) || false : false;
      }
      return false;
    }
    return true;
  });

  // Sur mobile, afficher soit la liste soit la conversation, pas les deux
  // Sur desktop, afficher les deux côte à côte
  const showConversationList = !isMobile || !selectedConversation;
  const showChatWindow = !isMobile || selectedConversation !== null;

  return (
    <div className="h-screen flex overflow-hidden">
      {showConversationList && (
        <ConversationList
          conversations={filteredConversations}
          allConversations={conversations}
          selectedId={selectedConversation}
          onSelect={async (id) => {
            setSelectedConversation(id);
            
            // Trouver la conversation sélectionnée
            const selectedConv = conversations.find((conv) => conv.id === id);
            
            // Si la conversation a des messages non lus ou si le statut est "closed", appeler l'API
            if (selectedConv && (selectedConv.unread > 0 || selectedConv.status === "closed")) {
              try {
                await conversationService.updateConversation(id, {
                  unreadCount: 0,
                  status: "open",
                });
              } catch (error) {
                console.error("Erreur lors de la mise à jour de la conversation:", error);
                // Continuer quand même avec la mise à jour locale
              }
            }
            
            // Remettre le compteur de non lus à 0 et le statut à "open" dans l'état local
            setConversations((prev) =>
              prev.map((conv) =>
                conv.id === id
                  ? { ...conv, unread: 0, status: "open" as const }
                  : conv
              )
            );
            
            // Mettre à jour le cache
            if (id) {
              cacheService.updateCachedConversation(id, { unread: 0, status: "open" });
            }
          }}
          activeFilter={activeFilter}
          onFilterChange={(filter) => {
            setActiveFilter(filter);
            if (filter !== "tags") {
              setSelectedTag(null);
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
          isLoading={isLoading}
          isLoadingMore={isLoadingMore}
          hasMore={hasMore}
          onLoadMore={handleLoadMore}
        />
      )}
      {showChatWindow && (
        <ChatWindow
          conversation={conversations.find((c) => c.id === selectedConversation)}
          tags={tags}
          onTagConversation={handleTagConversation}
          onDeleteConversation={handleDeleteConversation}
          onBack={() => setSelectedConversation(null)}
          isMobile={isMobile}
        />
      )}
    </div>
  );
};

export default Chat;
