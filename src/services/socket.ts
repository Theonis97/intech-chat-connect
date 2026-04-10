import { io, Socket } from "socket.io-client";
import { authService, socketService as apiSocketService } from "./api";

const SOCKET_URL = "https://intechgabon.com";

class SocketService {
  private socket: Socket | null = null;
  private isConnecting = false;

  /**
   * Initialise la connexion socket
   */
  async connect(): Promise<Socket | null> {
    if (this.socket?.connected) {
      return this.socket;
    }

    if (this.isConnecting) {
      return this.socket;
    }

    this.isConnecting = true;

    const token = authService.getToken();
    if (!token) {
      console.warn("Pas de token disponible pour la connexion socket");
      this.isConnecting = false;
      return null;
    }

    try {
       await apiSocketService.initSocket();
      this.socket = io(SOCKET_URL, {
        auth: {
          token: token,
        },
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5,
      });

      this.socket.on("connect", () => {
        console.log("Socket connecté:", this.socket?.id);
        this.isConnecting = false;
      });

      this.socket.on("disconnect", (reason) => {
        console.log("Socket déconnecté:", reason);
        this.isConnecting = false;
      });

      this.socket.on("connect_error", (error) => {
        console.error("Erreur de connexion socket:", error);
        this.isConnecting = false;
      });

      return this.socket;
    } catch (error) {
      console.error("Erreur lors de l'initialisation du socket:", error);
      this.isConnecting = false;
      return null;
    }
  }

  /**
   * Déconnecte le socket
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.isConnecting = false;
  }

  /**
   * Vérifie si le socket est connecté
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  /**
   * Obtient l'instance du socket
   */
  getSocket(): Socket | null {
    return this.socket;
  }

  /**
   * Écoute un événement
   */
  on(event: string, callback: (...args: unknown[]) => void): void {
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  /**
   * Arrête d'écouter un événement
   */
  off(event: string, callback?: (...args: unknown[]) => void): void {
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }

  /**
   * Émet un événement
   */
  emit(event: string, ...args: unknown[]): void {
    if (this.socket?.connected) {
      this.socket.emit(event, ...args);
    }
  }

  /**
   * Reconnecte le socket avec un nouveau token
   */
  reconnectWithToken(token: string): void {
    this.disconnect();
    // Le token sera récupéré automatiquement via authService.getToken() lors de la reconnexion
    this.connect();
  }
}

export const socketService = new SocketService();

// Interfaces pour les événements socket
export interface SocketMessage {
  _id: string;
  conversation: string;
  content?: string;
  caption?: string;
  code?: string;
  type: "text" | "image" | "video" | "audio" | "document";
  sender: "user" | "contact";
  status?: "sent" | "delivered" | "read" | "failed";
  mediaId?: string;
  mediaUrl?: string;
  token?: string;
  mimeType?: string;
  duration?: number;
  createdAt: string;
  updatedAt: string;
  user?: string;
  conversationData?: {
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
    status?: string;
    unreadCount?: number;
    tags?: Array<{
      _id: string;
      name: string;
      color?: string;
    }>;
    createdAt?: string;
    updatedAt?: string;
    isOrder?: boolean;

  };
  isAssistant?: boolean,
  isUser?:boolean,
}

export interface MessageStatusUpdate {
  messageId: string;
  status: "sent" | "delivered" | "read" | "failed";
  conversationId: string;
}

