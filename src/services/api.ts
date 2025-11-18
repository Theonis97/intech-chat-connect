import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from "axios";

const API_BASE_URL = "https://d89541ae55d1.ngrok-free.app";

export interface WhatsAppAccount {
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
    return apiClient.post<T>(endpoint, data, config).then((response) => response.data);
  },

  /**
   * PUT request
   */
  put: <T>(
    endpoint: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    return apiClient.put<T>(endpoint, data, config).then((response) => response.data);
  },

  /**
   * PATCH request
   */
  patch: <T>(
    endpoint: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    return apiClient.patch<T>(endpoint, data, config).then((response) => response.data);
  },

  /**
   * DELETE request
   */
  delete: <T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> => {
    return apiClient.delete<T>(endpoint, config).then((response) => response.data);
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

