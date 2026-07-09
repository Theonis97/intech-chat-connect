import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from "axios";

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  "https://intechgabon.com";

export interface WhatsAppAccount {
  canal?: string;
  _id: string;
  name: string;
  phone: string;
  phone_id?: string;
  token?: string;
  active: boolean;
  shops?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface MediaResponse {
  mediaId: string;
  mime_type?: string;
  file_size?: number;
}
export interface Product {
  min_price: string;
  _id: string;
  name: string;
  price: number;
  description?: string;
  image?: string;
  shop: string;
  code?: string;
  createdAt?: string;
  updatedAt?: string;
  responses?: ResponseItem[];
}

export interface Zone {
  _id: string;
  name: string;
}

export interface OrderItem {
  product: string | Product;
  quantity: number;
  price: number;
}

export interface ResponseItem {
  price?: number;
  image: string;
  value: string;
  code?: string;
}
export interface MotifItem {
  _id?: number;
  name: string;
}
export interface DriverItem {
  _id?: number;
  name: string;
}

export interface ZonesResponse {
  data: Zone[];
}

export interface Order {
  orderType?: string;
  motif?: MotifItem;
  driver?: DriverItem;
  zone?: string;
  deliveryDay?: string;
  secondPhone?: string;
  orderNote?: string;
  productsInfo: string;
  _id: string;
  conversation: string;
  message: string;
  items: OrderItem[];
  total: number;
  deliveryAddress?: string;
  deliveryFee?: number;
  deliveryDate?: string;
  clientPhone?: string;
  clientName?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  account?: string;
}

export interface CreateOrderRequest {
  driver?: string;
  secondPhone?: string;
  conversation?: string;
  message?: string;
  account: string;
  items: Array<{
    product: string;
    quantity: number;
    price: number;
  }>;
  productsInfo?: string; // Tableau stringifié des informations des produits
  total: number;
  deliveryAddress?: string;
  deliveryFee?: number;
  deliveryDate?: string;
  clientPhone?: string;
  clientName?: string;
  orderNote?: string;
  zone: string;
  orderType?: string;
  canal?: string;
}

export interface UpdateOrderRequest {
  orderType?: string;
  driver?: string;
  zone: string;
  items?: Array<{
    product: string;
    quantity: number;
    price: number;
  }>;
  productsInfo?: string; // Tableau stringifié des informations des produits
  total?: number;
  deliveryAddress?: string;
  deliveryFee?: number;
  deliveryDate?: string;
  clientPhone?: string;
  secondPhone?: string;
  clientName?: string;
  status?: string;
  orderNote?: string;
  account?: string;
  conversation?: string;
  canal?: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  image?: string;
  phone?: string;
  role?: string;
  active?: boolean;
  close?: boolean;
  stop?: boolean;
  createdAt?: string;
  accounts: WhatsAppAccount[];
  [key: string]: unknown;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface UpdateUserRequest {
  name?: string;
  email?: string;
  phone?: string;
  image?: File;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface Contact {
  _id: string;
  name: string;
  phone: string;
  account: string;
  image?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ContactsResponse {
  data: Contact[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateContactRequest {
  name: string;
  phone: string;
  account: string;
}

export interface CreateConversationRequest {
  contact: string;
  account: string;
  [key: string]: unknown;
}

export interface Tag {
  _id: string;
  name: string;
  color: string;
  count?: number;
}

export interface ConversationContact {
  _id: string;
  name: string;
  phone: string;
}

export interface Conversation {
  lastProduct?: string;
  isOrder?: boolean;
  deliveryAdressText?: string;
  deliveryZone?: string;
  _id: string;
  contact: ConversationContact;
  account: string;
  lastMessage?: unknown;
  unreadCount?: number;
  status?: string;
  tags?: Tag[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ConversationsResponse {
  totalOpen: number;
  totalUnread?: number;
  totalOrders?: number;
  data: Conversation[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ConversationResponse {
  data: Conversation;
}

// Interfaces pour les messages
export interface FacebookGraphMessageResponse {
  messaging_product: string;
  contacts: Array<{
    input: string;
    wa_id: string;
  }>;
  messages: Array<{
    id: string;
  }>;
}

export interface CreateMessageRequest {
  conversation: string;
  messageId: string; // ID du message depuis graphResponse.messages[0].id
  content: string;
  type: "text" | "image" | "video" | "document" | "audio";
  code?: string;
  mediaId?: string; // ID du média depuis uploadMedia (seulement pour les médias)
  mediaUrl?: string; // URL du média récupérée depuis l'API Graph
  caption?: string;
  user: string; // ID de l'utilisateur connecté
  sender: "user" | "contact"; // Expéditeur du message
  token?: string; // Token du compte WhatsApp pour accéder au média
  mimeType?: string; // Type MIME du média
  replyTo?: unknown;
  orderId?: string;
  isAssistant?: boolean; // Message généré par l'agent IA
}

export interface Message {
  orderId?: string;
  replyTo: {
    id: string;
    text: string;
    sender: "user" | "contact";
    messageId: string;
    type?: string;
    mediaUrl?: string;
  };
  messageId: string;
  referal?: unknown;
  _id: string;
  conversation: string;
  content: string;
  code?: string;
  type: "text" | "image" | "video" | "document" | "audio";
  sender: "user" | "contact";
  user?: User | string; // Peut être un objet User (avec _id, name, phone, email) ou juste l'ID
  isAssistant?: boolean;
  mediaId?: string;
  mediaUrl?: string; // URL du média sauvegardée lors de la création
  caption?: string;
  fileName?: string;
  mimeType?: string;
  duration?: number;
  status?: "sending" | "sent" | "delivered" | "read";
  createdAt?: string;
  updatedAt?: string;
}

export interface MessagesResponse {
  data: Message[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Instance axios configurée avec l'URL de base
 */
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Intercepteur pour ajouter automatiquement le token à chaque requête
 */
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("intechChatToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Ne pas définir Content-Type pour FormData, laisser axios le gérer automatiquement
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * Intercepteur pour gérer les erreurs globalement
 */
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError) => {
    if (error.response) {
      // Erreur avec réponse du serveur
      const errorData = error.response.data as { message?: string } | string;
      const errorMessage =
        typeof errorData === "object" && errorData?.message
          ? errorData.message
          : error.message || `Erreur ${error.response.status}`;
      throw new Error(errorMessage);
    } else if (error.request) {
      // Requête envoyée mais pas de réponse
      throw new Error("Aucune réponse du serveur. Vérifiez votre connexion.");
    } else {
      // Erreur lors de la configuration de la requête
      throw new Error(error.message || "Une erreur est survenue");
    }
  }
);

/**
 * Effectue un appel API avec gestion automatique du token
 */
async function apiCall<T>(
  endpoint: string,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await apiClient.get<T>(endpoint, config);
  return response.data;
}

/**
 * Service d'authentification
 */
export const authService = {
  /**
   * Connexion de l'utilisateur
   */
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<LoginResponse>(
      "/api/auth/login/",
      credentials
    );

    const data = response.data;

    // Stocker le token et les informations utilisateur
    if (data.token) {
      localStorage.setItem("intechChatToken", data.token);
      localStorage.setItem("intechChatUser", JSON.stringify(data.user));
      localStorage.setItem(
        "activeWhatsAppAccount",
        data.user?.accounts?.[0]?._id || ""
      );
    }

    return data;
  },

  /**
   * Déconnexion de l'utilisateur
   */
  logout() {
    localStorage.removeItem("intechChatToken");
    localStorage.removeItem("intechChatUser");
  },

  /**
   * Vérifie si l'utilisateur est connecté
   */
  isAuthenticated(): boolean {
    return !!localStorage.getItem("intechChatToken");
  },

  /**
   * Récupère le token actuel
   */
  getToken(): string | null {
    return localStorage.getItem("intechChatToken");
  },

  /**
   * Récupère les informations de l'utilisateur connecté
   */
  getUser(): User | null {
    const userStr = localStorage.getItem("intechChatUser");
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },
};

/**
 * Service pour la gestion du profil utilisateur
 */
export const userService = {
  /**
   * Met à jour le profil utilisateur
   */
  async updateProfile(userId: string, data: UpdateUserRequest): Promise<User> {
    const formData = new FormData();

    if (data.name) {
      formData.append("name", data.name);
    }
    if (data.email) {
      formData.append("email", data.email);
    }
    if (data.phone) {
      formData.append("phone", data.phone);
    }
    if (data.image) {
      formData.append("image", data.image);
    }

    // Axios gère automatiquement le Content-Type pour FormData via l'intercepteur
    const response = await apiClient.put<User>(
      `/api/user/${userId}/`,
      formData
    );
    const updatedUser = response.data?.data;

    // Mettre à jour les informations utilisateur dans localStorage
    localStorage.setItem("intechChatUser", JSON.stringify(updatedUser));

    return updatedUser as User;
  },

    /**
   * Met à jour le profil utilisateur
   */
    async getProfile(userId: string): Promise<User> {
     
      // Axios gère automatiquement le Content-Type pour FormData via l'intercepteur
      const response = await apiClient.get<User>(
        `/api/user/${userId}/`,
      );
      const updatedUser = response.data?.data;
  
      // Mettre à jour les informations utilisateur dans localStorage
      localStorage.setItem("intechChatUser", JSON.stringify(updatedUser));
  
      return updatedUser as User;
    },
};

/**
 * Service pour la gestion des contacts
 */
export const contactService = {
  /**
   * Récupère la liste des contacts avec pagination
   */
  async getContacts(
    accountId: string,
    page: number = 1,
    limit: number = 300,
    searchQuery?: string
  ): Promise<ContactsResponse> {
    const params: Record<string, string | number> = {
      account: accountId,
      page,
      limit,
    };

    if (searchQuery && searchQuery.trim()) {
      params.q = searchQuery.trim();
    }

    const response = await apiClient.get<ContactsResponse>("/api/contact/", {
      params,
    });

    return response.data;
  },

  /**
   * Crée un nouveau contact
   */
  async createContact(data: CreateContactRequest): Promise<Contact> {
    const formData = new FormData();
    formData.append("name", data.name);
    formData.append("phone", data.phone);
    formData.append("account", data.account);

    const response = await apiClient.post<{ data: Contact }>(
      "/api/contact/",
      formData
    );

    return response.data.data;
  },
};

/**
 * Service pour la gestion des conversations
 */
export const conversationService = {
  /**
   * Récupère la liste des conversations avec pagination
   */
  async getConversations(
accountId: string, page: number = 1, limit: number = 300, searchQuery?: string, tag?: string, unread?: boolean, isOrder?: boolean, status?: string  ): Promise<ConversationsResponse> {
    const params: Record<string, string | number> = {
      account: accountId,
      page,
      limit,
    };

    if (searchQuery && searchQuery.trim()) {
      params.q = searchQuery.trim();
    }

    if (tag) {
      params.tag = tag;
    }
    if (unread) {
      params.unread = 1;
    }
    if (isOrder) {
      params.isOrder = 1;
    }
    if (status) {
      params.status = status;
    }
    const response = await apiClient.get<ConversationsResponse>(
      "/api/conversation/",
      {
        params,
      }
    );

    return response.data;
  },

  /**
   * Récupère une conversation
   */
  async getConversation(conversationId: string): Promise<ConversationResponse> {
    const response = await apiClient.get<ConversationResponse>(
      "/api/conversation/" + conversationId + "/"
    );

    return response.data;
  },

  /**
   * Crée une nouvelle conversation
   */
  async createConversation(
    data: CreateConversationRequest
  ): Promise<Conversation> {
    const formData = new FormData();
    formData.append("contact", data.contact);
    formData.append("account", data.account);
    formData.append("status", "open");

    // Ajouter les autres champs optionnels
    Object.keys(data).forEach((key) => {
      if (key !== "contact" && key !== "account" && data[key] !== undefined) {
        formData.append(key, String(data[key]));
      }
    });

    const response = await apiClient.post<{ data: Conversation }>(
      "/api/conversation/",
      formData
    );

    return response.data.data;
  },

  /**
   * Met à jour une conversation
   */
  async updateConversation(
    conversationId: string,
    data: {
      unreadCount?: number;
      status?: string;
      tags?: string;
      [key: string]: string | number | undefined;
    }
  ): Promise<Conversation> {
    const formData = new FormData();

    // Ajouter tous les champs à mettre à jour
    Object.keys(data).forEach((key) => {
      const value = data[key];
      if (value !== undefined) {
        formData.append(key, String(value));
      }
    });

    const response = await apiClient.put<{ data: Conversation }>(
      `/api/conversation/${conversationId}/`,
      formData
    );

    return response.data.data;
  },

  /**
   * Supprime une conversation
   */
  async deleteConversation(conversationId: string): Promise<void> {
    await apiClient.delete(`/api/conversation/${conversationId}/`);
  },

  /**
   * Active/désactive le mode agent IA d'une conversation.
   * Le backend émet l'event socket `ai_enabled_updated` pour synchroniser
   * les autres postes.
   */
  async setAiEnabled(
    conversationId: string,
    aiEnabled: boolean
  ): Promise<Conversation> {
    const formData = new FormData();
    formData.append("id", conversationId);
    formData.append("aiEnabled", String(aiEnabled));
    const response = await apiClient.put<{ data: Conversation }>(
      "/api/conversation/toggle-ai/",
      formData
    );
    return response.data.data;
  },
};

/**
 * Service pour l'API Graph de Facebook
 */
export const facebookGraphService = {
  /**
   * Envoie un message texte via l'API Graph de Facebook
   */
  async sendTextMessage(
    phoneId: string,
    token: string,
    to: string,
    text: string,
    replyId?: string
  ): Promise<FacebookGraphMessageResponse> {
    const payload: Record<string, unknown> = {
      messaging_product: "whatsapp",
      to: to,
      type: "text",
      text: {
        body: text,
      },
    };
    if (replyId) {
      payload.context = {
        message_id: replyId,
      };
    }
    const response = await axios.post<FacebookGraphMessageResponse>(
      `https://graph.facebook.com/v24.0/${phoneId}/messages`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    return response.data;
  },

  /**
   * Upload un média vers l'API Graph de Facebook
   */
  async uploadMedia(
    phoneId: string,
    token: string,
    file: File
  ): Promise<{ id: string }> {
    const formData = new FormData();
    formData.append("messaging_product", "whatsapp");

    // Déterminer le type de média pour l'API Graph
    let mediaType = "document";
    if (file.type.startsWith("image/")) {
      mediaType = "image";
    } else if (file.type.startsWith("video/")) {
      mediaType = "video";
    } else if (file.type.startsWith("audio/")) {
      mediaType = "audio";
    }

    // Pour l'audio, s'assurer que le type MIME est accepté par WhatsApp Business API
    // Formats acceptés: audio/aac, audio/mp4, audio/mpeg, audio/amr, audio/ogg, audio/opus
    // Si le fichier est en webm, on doit le convertir côté backend
    // Pour l'instant, on envoie le fichier tel quel et le backend devra gérer la conversion
    formData.append("file", file);
    formData.append("type", mediaType);

    const response = await axios.post<{ id: string }>(
      `https://graph.facebook.com/v24.0/${phoneId}/media`,
      formData,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  },

  /**
   * Envoie un message avec média via l'API Graph de Facebook
   */
  async sendMediaMessage(
    phoneId: string,
    token: string,
    to: string,
    mediaId: string,
    type: "image" | "video" | "document" | "audio",
    caption?: string,
    replyId?: string
  ): Promise<FacebookGraphMessageResponse> {
    const payload: Record<string, unknown> = {
      messaging_product: "whatsapp",
      to: to,
      type: type,
    };

    if (type === "image") {
      payload.image = { id: mediaId, caption: caption };
    } else if (type === "video") {
      payload.video = { id: mediaId, caption: caption };
    } else if (type === "document") {
      payload.document = { id: mediaId, caption: caption };
    } else if (type === "audio") {
      payload.audio = { id: mediaId, voice: true };
    }

    if (replyId) {
      payload.context = {
        message_id: replyId,
      };
    }

    const response = await axios.post<FacebookGraphMessageResponse>(
      `https://graph.facebook.com/v24.0/${phoneId}/messages`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    return response.data;
  },

  /**
   * Récupère les informations d'un média depuis son ID via l'API Graph de Facebook
   * Retourne l'URL sécurisée, le type MIME, la taille, etc.
   */
  async getMediaInfo(
    mediaId: string,
    token: string
  ): Promise<{
    url: string;
    mime_type: string;
    file_size?: number;
    id: string;
  }> {
    const response = await axios.get<{
      url: string;
      mime_type: string;
      file_size?: number;
      id: string;
    }>(`https://graph.facebook.com/v24.0/${mediaId}`, {
      params: {
        access_token: token,
      },
    });

    return response.data;
  },

  /**
   * Télécharge un média via le backend pour éviter les erreurs CORS
   * Le backend télécharge le média depuis l'URL sécurisée et le renvoie
   *
   * Note: Le backend doit implémenter l'endpoint GET /api/message/media/:mediaId
   * qui :
   * 1. Récupère le token du compte WhatsApp actif de l'utilisateur
   * 2. Appelle l'API Graph pour obtenir l'URL sécurisée
   * 3. Télécharge le média avec le token
   * 4. Renvoie le média au frontend
   */
  async downloadMediaAsBlobUrl(
    mediaId: string,
    token: string
  ): Promise<string> {
    try {
      // Utiliser notre API backend qui télécharge le média et le renvoie
      // Cela évite les problèmes CORS car le backend peut faire la requête
      const response = await apiClient.get(
        `/api/message/media/?mediaId=${mediaId}&token=${token}`
      );

      // Le backend renvoie le buffer du fichier
      // Convertir le buffer (ArrayBuffer) en Blob
      const buffer = response.data?.data;
      const blob = new Blob([buffer]);

      // Créer un blob URL pour l'affichage
      return URL.createObjectURL(blob);
    } catch (error) {
      console.error("Erreur lors du téléchargement du média:", error);
      // En cas d'erreur (endpoint non implémenté), essayer directement depuis le frontend
      // même si cela peut échouer à cause de CORS
      try {
        const mediaInfo = await this.getMediaInfo(mediaId, token);
        const fetchResponse = await fetch(mediaInfo.url, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!fetchResponse.ok) {
          throw new Error(
            `Erreur lors du téléchargement du média: ${fetchResponse.statusText}`
          );
        }

        const blob = await fetchResponse.blob();
        return URL.createObjectURL(blob);
      } catch (fallbackError) {
        console.error(
          "Erreur lors du téléchargement direct (fallback):",
          fallbackError
        );
        throw error; // Relancer l'erreur originale
      }
    }
  },
};

/**
 * Service pour la gestion des messages
 */
export const messageService = {
  /**
   * Récupère la liste des messages d'une conversation avec pagination
   */
  async getMessages(
    conversationId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<MessagesResponse> {
    const params: Record<string, string | number> = {
      conversation: conversationId,
      page,
      limit,
    };

    const response = await apiClient.get<MessagesResponse>("/api/message/", {
      params,
    });

    return response.data;
  },

  /**
   * Sauvegarde un message dans la base de données
   */
  async createMessage(data: CreateMessageRequest): Promise<Message> {
    const formData = new FormData();
    formData.append("conversation", data.conversation);
    formData.append("messageId", data.messageId);
    formData.append("content", data.content);
    formData.append("type", data.type);
    formData.append("user", data.user);
    formData.append("sender", data.sender);

    if (data.mediaId) {
      formData.append("mediaId", data.mediaId);
    }
    if (data.mediaUrl) {
      formData.append("mediaUrl", data.mediaUrl);
    }
    if (data.caption) {
      formData.append("caption", data.caption);
    }
    if (data.code) {
      formData.append("code", data.code);
    }
    if (data.token) {
      formData.append("token", data.token);
    }
    if (data.mimeType) {
      formData.append("mimeType", data.mimeType);
    }
    if (data.replyTo) {
      formData.append("replyTo", JSON.stringify(data.replyTo));
    }

    if (data.orderId) {
      formData.append("orderId", data.orderId);
    }
    if (data.isAssistant) {
      formData.append("isAssistant", "true");
    }

    const response = await apiClient.post<{ data: Message }>(
      "/api/message/",
      formData
    );

    return response.data.data;
  },

  /**
   * Récupère un média via l'URL sécurisée
   */
  async getMedia(
    imageUrl: string,
    phoneId: string,
    token: string
  ): Promise<MediaResponse> {
    const params: Record<string, string | number> = {
      imageUrl,
      phoneId,
      token,
    };

    const response = await apiClient.get<MediaResponse>(
      "/api/whatsapp/media/",
      {
        params,
      }
    );

    return response.data;
  },
};

/**
 * Service pour la gestion des produits
 */
export const productService = {
  /**
   * Récupère la liste des produits par IDs de boutiques
   */
  async getProducts(
    shopIds: string[],
    isCatalog?: boolean
  ): Promise<{ data: Product[] }> {
    const shopIdsParam = shopIds.join(",");
    const params: Record<string, string> = {
      shops: shopIdsParam,
    };
    if (isCatalog) {
      params.isCatalog = "1";
    }
    const response = await apiClient.get<{ data: Product[] }>("/api/product/", {
      params,
    });
    return response.data;
  },
};

/**
 * Service pour la gestion des commandes
 */
export const orderService = {
  /**
   * Crée une nouvelle commande
   */
  async createOrder(data: CreateOrderRequest): Promise<{ data: Order }> {
    const formData = new FormData();
    if (data.conversation) formData.append("conversation", data.conversation);
    if (data.message) formData.append("message", data.message);
    formData.append("account", data.account);
    formData.append("total", String(data.total));
    if (data.canal) formData.append("canal", data.canal);

    if (data.deliveryAddress) {
      formData.append("deliveryAddress", data.deliveryAddress);
    }
    if (data.deliveryFee !== undefined) {
      formData.append("deliveryFee", String(data.deliveryFee));
    }
    if (data.deliveryDate) {
      formData.append("deliveryDate", data.deliveryDate);
    }
    if (data.clientPhone) {
      formData.append("clientPhone", data.clientPhone);
    }
    if (data.secondPhone) {
      formData.append("secondPhone", data.secondPhone);
    }
    if (data.orderNote) {
      formData.append("orderNote", data.orderNote);
    }
    if (data.clientName) {
      formData.append("clientName", data.clientName);
    }

    if (data.zone) {
      formData.append("zone", data.zone);
    }
    if (data.driver) {
      formData.append("driver", data.driver);
    }

    if (data.orderType) {
      formData.append("orderType", data.orderType);
    }

    // Ajouter les items
    data.items.forEach((item, index) => {
      formData.append(`items[${index}][product]`, item.product);
      formData.append(`items[${index}][quantity]`, String(item.quantity));
      formData.append(`items[${index}][price]`, String(item.price));
    });

    // Ajouter les informations des produits formatées en tableau stringifié
    if (data.productsInfo) {
      formData.append("productsInfo", data.productsInfo);
    }

    const response = await apiClient.post<{ data: Order }>(
      "/api/order/",
      formData
    );
    return response.data;
  },

  /**
   * Met à jour une commande
   */
  async updateOrder(
    orderId: string,
    data: UpdateOrderRequest
  ): Promise<{ data: Order }> {
    const formData = new FormData();

    if (data.items) {
      data.items.forEach((item, index) => {
        formData.append(`items[${index}][product]`, item.product);
        formData.append(`items[${index}][quantity]`, String(item.quantity));
        formData.append(`items[${index}][price]`, String(item.price));
      });
    }
    if (data.productsInfo) {
      formData.append("productsInfo", data.productsInfo);
    }
    if (data.total !== undefined) {
      formData.append("total", String(data.total));
    }
    if (data.deliveryAddress !== undefined) {
      formData.append("deliveryAddress", data.deliveryAddress);
    }
    if (data.deliveryFee !== undefined) {
      formData.append("deliveryFee", String(data.deliveryFee));
    }
    if (data.deliveryDate !== undefined) {
      formData.append("deliveryDate", data.deliveryDate);
    }
    if (data.clientPhone !== undefined) {
      formData.append("clientPhone", data.clientPhone);
    }
    if (data.secondPhone !== undefined) {
      formData.append("secondPhone", data.secondPhone);
    }
    if (data.clientName !== undefined) {
      formData.append("clientName", data.clientName);
    }
    if (data.status !== undefined) {
      formData.append("status", data.status);
    }
    if (data.orderNote !== undefined) {
      formData.append("orderNote", data.orderNote);
    }
    if (data.zone) {
      formData.append("zone", data.zone);
    }

    if (data.orderType) {
      formData.append("orderType", data.orderType);
    }

    const response = await apiClient.put<{ data: Order }>(
      `/api/order/${orderId}/`,
      formData
    );
    return response.data;
  },

  /**
   * Récupère une commande par ID
   */
  async getOrder(orderId: string): Promise<{ data: Order }> {
    const response = await apiClient.get<{ data: Order }>(
      `/api/order/${orderId}/`
    );
    return response.data;
  },

  /**
   * Récupère la liste des commandes avec pagination et filtres
   */
  async getOrders(params: {
    account: string;
    deliveryDate?: string;
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    data: Order[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    const queryParams = new URLSearchParams();
    queryParams.append("account", params.account);
    if (params.deliveryDate) {
      queryParams.append("deliveryDate", params.deliveryDate);
    }
    if (params.q) {
      queryParams.append("q", params.q);
    }
    if (params.page !== undefined) {
      queryParams.append("page", String(params.page));
    }
    if (params.limit !== undefined) {
      queryParams.append("limit", String(params.limit));
    }

    const response = await apiClient.get<{
      data: Order[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/api/order/?${queryParams.toString()}`);
    return response.data;
  },
  /**
   * Récupère la liste des zones
   */
  async getZones(): Promise<ZonesResponse> {
    const response = await apiClient.get<ZonesResponse>("/api/zone/all/");

    return response.data;
  },
};

/**
 * Service pour la gestion des étiquettes
 */
export const tagService = {
  /**
   * Récupère la liste des étiquettes pour un compte
   */
  async getTags(accountId: string): Promise<{ data: Tag[] }> {
    const response = await apiClient.get<{ data: Tag[] }>(`/api/etiquette/`, {
      params: { account: accountId },
    });
    return response.data;
  },

  /**
   * Crée une nouvelle étiquette
   */
  async createTag(data: {
    account: string;
    name: string;
    color: string;
  }): Promise<{ data: Tag }> {
    const response = await apiClient.post<{ data: Tag }>(
      `/api/etiquette/`,
      data
    );
    return response.data;
  },
};

/**
 * Service pour la gestion des sockets
 */
export const socketService = {
  /**
   * Initialise la connexion socket
   */
  async initSocket(): Promise<unknown> {
    const response = await apiClient.get<unknown>("/api/socket/");

    return response.data;
  },
};

/**
 * Service pour la gestion des logs de session
 */
export const logService = {
  /**
   * Enregistre un log de connexion ou de déconnexion
   */
  async logSession(userId: string, type: "connexion" | "deconnexion"): Promise<void> {
    const formData = new FormData();

    if (type) {
      formData.append("action", type);
    }
    await apiClient.put(`/api/log/${userId}/`, formData);
  },

  /**
   * Enregistre un log de déconnexion avec fetch et keepalive (pour la fermeture de l'application)
   */
  logDisconnectionSync(userId: string, token: string): void {
    const formData = new FormData();
    formData.append("action", "deconnexion");

    // Utiliser fetch avec keepalive pour garantir l'envoi même si la page se ferme
    // Utiliser apiClient.defaults.baseURL pour obtenir l'URL de base
    const baseURL = apiClient.defaults.baseURL || "https://intechgabon.com";
    fetch(`${baseURL}/api/log/${userId}/`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
      keepalive: true,
    }).catch((error) => {
      console.error("Erreur lors de l'enregistrement du log de déconnexion:", error);
    });
  },
};

/**
 * Fonctions utilitaires pour les appels API
 */
export const api = {
  /**
   * GET request
   */
  get: <T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> => {
    return apiClient.get<T>(endpoint, config).then((response) => response.data);
  },

  /**
   * POST request
   */
  post: <T>(
    endpoint: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    return apiClient
      .post<T>(endpoint, data, config)
      .then((response) => response.data);
  },

  /**
   * PUT request
   */
  put: <T>(
    endpoint: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    return apiClient
      .put<T>(endpoint, data, config)
      .then((response) => response.data);
  },

  /**
   * PATCH request
   */
  patch: <T>(
    endpoint: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    return apiClient
      .patch<T>(endpoint, data, config)
      .then((response) => response.data);
  },

  /**
   * DELETE request
   */
  delete: <T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> => {
    return apiClient
      .delete<T>(endpoint, config)
      .then((response) => response.data);
  },
};

/**
 * Brouillon de commande IA tel que renvoyé par le backend (collection orderdrafts).
 * Remplace le stockage localStorage : la source de vérité est désormais la base.
 */
export interface ApiOrderDraft {
  _id: string;
  conversation: string | { _id: string; contact?: { name?: string; phone?: string } };
  account?: string;
  clientName?: string;
  clientPhone?: string;
  deliveryAddress?: string;
  zone?: string;
  zoneName?: string;
  deliveryFee?: number;
  deliveryDate?: string;
  orderType?: string;
  note?: string;
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    price: number;
  }>;
  subtotal: number;
  total: number;
  status: "collecting" | "ready";
  updatedAt: string;
  createdAt: string;
}

/** Extrait l'id de conversation d'un brouillon (le champ peut être peuplé). */
export const draftConversationId = (d: ApiOrderDraft): string =>
  typeof d.conversation === "string" ? d.conversation : d.conversation?._id;

/**
 * Service des brouillons de commande IA (backend, remplace draftStore localStorage).
 */
export const orderDraftService = {
  /** Liste tous les brouillons d'un compte (pour OrderListSheet). */
  async getDrafts(accountId: string): Promise<ApiOrderDraft[]> {
    const response = await apiClient.get<{ success: boolean; data: ApiOrderDraft[] }>(
      "/api/order-draft/",
      { params: { account: accountId } }
    );
    return response.data.data || [];
  },

  /** Brouillon d'une conversation (ou null). */
  async getDraft(conversationId: string): Promise<ApiOrderDraft | null> {
    const response = await apiClient.get<{ success: boolean; data: ApiOrderDraft | null }>(
      `/api/order-draft/${conversationId}/`
    );
    return response.data.data || null;
  },

  /** Supprime le brouillon d'une conversation (backend émet ai_draft_updated). */
  async deleteDraft(conversationId: string): Promise<void> {
    await apiClient.delete(`/api/order-draft/${conversationId}/`);
  },
};

/**
 * Export de la fonction apiCall pour la rétrocompatibilité
 * @deprecated Utilisez api.get() à la place
 */
export { apiCall };

/**
 * Export de l'instance axios pour les cas avancés
 */
export { apiClient };
