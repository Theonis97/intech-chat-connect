/**
 * Service de cache pour les conversations et messages
 */

interface CachedConversation {
  id: string;
  name: string;
  phone: string;
  lastMessage: string;
  lastProduct?: string;
  timestamp: string;
  unread: number;
  status: "open" | "closed";
  avatar?: string;
  tags?: string[];
  cachedAt: number; // Timestamp de la mise en cache
}

interface CachedMessages {
  conversationId: string;
  messages: Array<{
    id: string;
    text: string;
    referal?: unknown;
    sender: "user" | "contact";
    timestamp: string;
    status?: "sending" | "sent" | "delivered" | "read" | "failed";
    attachments?: Array<{
      id: string;
      type: "image" | "video" | "document" | "audio";
      url?: string;
      duration?: number;
    }>;
    replyTo?: {
      id: string;
      text: string;
      sender: "user" | "contact";
      messageId: string;
      type?: string;
      mediaUrl?: string;
    }
  }>;
  page: number;
  totalPages: number;
  cachedAt: number; // Timestamp de la mise en cache
}

class CacheService {
  private conversationsCache: Map<string, CachedConversation> = new Map();
  private messagesCache: Map<string, CachedMessages> = new Map();
  private conversationsListCache: CachedConversation[] | null = null;
  private conversationsListCacheTime: number = 0;
  
  // Durée de validité du cache (en millisecondes)
  private readonly CONVERSATION_CACHE_TTL = 15 * 60 * 1000; // 15 minutes
  private readonly MESSAGES_CACHE_TTL = 10 * 60 * 1000; // 10 minutes
  private readonly CONVERSATIONS_LIST_CACHE_TTL = 20 * 60 * 1000; // 20 minutes

  /**
   * Met en cache une conversation
   */
  cacheConversation(conversation: Omit<CachedConversation, 'cachedAt'>): void {
    this.conversationsCache.set(conversation.id, {
      ...conversation,
      cachedAt: Date.now(),
    });
  }

  /**
   * Récupère une conversation depuis le cache
   */
  getCachedConversation(conversationId: string): CachedConversation | null {
    const cached = this.conversationsCache.get(conversationId);
    if (!cached) return null;

    // Vérifier si le cache est encore valide
    const age = Date.now() - cached.cachedAt;
    if (age > this.CONVERSATION_CACHE_TTL) {
      this.conversationsCache.delete(conversationId);
      return null;
    }

    return cached;
  }

  /**
   * Met en cache la liste des conversations
   */
  cacheConversationsList(conversations: Omit<CachedConversation, 'cachedAt'>[]): void {
    const conversationsWithCache = conversations.map((conv) => ({
      ...conv,
      cachedAt: Date.now(),
    }));
    this.conversationsListCache = conversationsWithCache;
    this.conversationsListCacheTime = Date.now();
    
    // Mettre à jour aussi le cache individuel
    conversations.forEach((conv) => {
      this.cacheConversation(conv);
    });
  }

  /**
   * Récupère la liste des conversations depuis le cache
   */
  getCachedConversationsList(): CachedConversation[] | null {
    if (!this.conversationsListCache) return null;

    // Vérifier si le cache est encore valide
    const age = Date.now() - this.conversationsListCacheTime;
    if (age > this.CONVERSATIONS_LIST_CACHE_TTL) {
      this.conversationsListCache = null;
      this.conversationsListCacheTime = 0;
      return null;
    }

    return this.conversationsListCache;
  }

  /**
   * Met à jour une conversation dans le cache
   */
  updateCachedConversation(
    conversationId: string,
    updates: Partial<Omit<CachedConversation, 'cachedAt'>>
  ): void {
    const cached = this.conversationsCache.get(conversationId);
    if (cached) {
      this.conversationsCache.set(conversationId, {
        ...cached,
        ...updates,
        cachedAt: Date.now(), // Mettre à jour le timestamp
      });
    }

    // Mettre à jour aussi dans la liste
    if (this.conversationsListCache) {
      const index = this.conversationsListCache.findIndex(
        (c) => c.id === conversationId
      );
      if (index !== -1) {
        this.conversationsListCache[index] = {
          ...this.conversationsListCache[index],
          ...updates,
          cachedAt: Date.now(),
        };
      }
    }
  }

  /**
   * Met en cache les messages d'une conversation
   */
  cacheMessages(
    conversationId: string,
    messages: CachedMessages['messages'],
    page: number,
    totalPages: number
  ): void {
    this.messagesCache.set(conversationId, {
      conversationId,
      messages,
      page,
      totalPages,
      cachedAt: Date.now(),
    });
  }

  /**
   * Récupère les messages d'une conversation depuis le cache
   */
  getCachedMessages(conversationId: string): CachedMessages | null {
    const cached = this.messagesCache.get(conversationId);
    if (!cached) return null;

    // Vérifier si le cache est encore valide
    const age = Date.now() - cached.cachedAt;
    if (age > this.MESSAGES_CACHE_TTL) {
      this.messagesCache.delete(conversationId);
      return null;
    }

    return cached;
  }

  /**
   * Ajoute un message au cache
   */
  addMessageToCache(conversationId: string, message: CachedMessages['messages'][0]): void {
    let cached = this.messagesCache.get(conversationId);
    if (!cached) {
      // Créer un nouveau cache si il n'existe pas
      cached = {
        conversationId,
        messages: [],
        page: 1,
        totalPages: 1,
        cachedAt: Date.now(),
      };
      this.messagesCache.set(conversationId, cached);
    }
    
    // Vérifier si le message n'existe pas déjà
    const exists = cached.messages.some((m) => m.id === message.id);
    if (!exists) {
      cached.messages.push(message);
      cached.cachedAt = Date.now();
    }
  }

  /**
   * Met à jour un message dans le cache
   */
  updateMessageInCache(
    conversationId: string,
    messageId: string,
    updates: Partial<CachedMessages['messages'][0]>
  ): void {
    const cached = this.messagesCache.get(conversationId);
    if (cached) {
      const messageIndex = cached.messages.findIndex((m) => m.id === messageId);
      if (messageIndex !== -1) {
        cached.messages[messageIndex] = {
          ...cached.messages[messageIndex],
          ...updates,
        };
        cached.cachedAt = Date.now();
      }
    }
  }

  /**
   * Retire un message du cache
   */
  removeMessageFromCache(conversationId: string, messageId: string): void {
    const cached = this.messagesCache.get(conversationId);
    if (cached) {
      cached.messages = cached.messages.filter((m) => m.id !== messageId);
      cached.cachedAt = Date.now();
    }
  }

  /**
   * Ajoute des messages plus anciens au cache (pour le scroll infini)
   */
  prependMessagesToCache(
    conversationId: string,
    messages: CachedMessages['messages'],
    newPage: number,
    totalPages: number
  ): void {
    const cached = this.messagesCache.get(conversationId);
    if (cached) {
      // Éviter les doublons
      const existingIds = new Set(cached.messages.map((m) => m.id));
      const newMessages = messages.filter((m) => !existingIds.has(m.id));
      
      cached.messages = [...newMessages, ...cached.messages];
      cached.page = newPage;
      cached.totalPages = totalPages;
      cached.cachedAt = Date.now();
    } else {
      // Si pas de cache, créer un nouveau cache
      this.cacheMessages(conversationId, messages, newPage, totalPages);
    }
  }

  /**
   * Supprime le cache d'une conversation
   */
  clearConversationCache(conversationId: string): void {
    this.conversationsCache.delete(conversationId);
    this.messagesCache.delete(conversationId);
    
    if (this.conversationsListCache) {
      this.conversationsListCache = this.conversationsListCache.filter(
        (c) => c.id !== conversationId
      );
    }
  }

  /**
   * Vide tout le cache
   */
  clearAllCache(): void {
    this.conversationsCache.clear();
    this.messagesCache.clear();
    this.conversationsListCache = null;
    this.conversationsListCacheTime = 0;
  }

  /**
   * Vérifie si une conversation est en cache
   */
  hasConversationCache(conversationId: string): boolean {
    return this.conversationsCache.has(conversationId);
  }

  /**
   * Vérifie si des messages sont en cache pour une conversation
   */
  hasMessagesCache(conversationId: string): boolean {
    return this.messagesCache.has(conversationId);
  }
}

export const cacheService = new CacheService();

