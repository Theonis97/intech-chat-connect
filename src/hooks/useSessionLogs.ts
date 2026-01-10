import { useEffect, useRef } from "react";
import { logService, authService } from "@/services/api";

/**
 * Hook pour gérer les logs de session (connexion/déconnexion)
 * Ne compte pas les rafraîchissements de page comme de nouvelles sessions
 */
export const useSessionLogs = () => {
  const hasLoggedConnection = useRef(false);
  const sessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    const logConnection = () => {
      // Vérifier d'abord si l'utilisateur est authentifié
      if (!authService.isAuthenticated()) {
        return;
      }

      // Vérifier si c'est un rafraîchissement ou une nouvelle session
      const isRefresh = sessionStorage.getItem("sessionActive") === "true";
      
      // Si c'est un rafraîchissement, ne pas logger la connexion
      if (isRefresh) {
        return;
      }

      // Si on a déjà loggé la connexion, ne pas le refaire
      if (hasLoggedConnection.current) {
        return;
      }

      // Marquer la session comme active dans sessionStorage
      sessionStorage.setItem("sessionActive", "true");
      
      // Générer un ID de session unique pour cette session
      const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      sessionIdRef.current = sessionId;
      sessionStorage.setItem("sessionId", sessionId);

      // Récupérer l'utilisateur connecté
      const user = authService.getUser();
      if (!user || !user._id) {
        return;
      }

      // Stocker l'ID utilisateur dans sessionStorage pour pouvoir logger la déconnexion même après suppression du token
      sessionStorage.setItem("userId", user._id);

      // Logger la connexion
      logService.logSession(user._id, "connexion").catch((error) => {
        console.error("Erreur lors de l'enregistrement du log de connexion:", error);
      });

      hasLoggedConnection.current = true;
    };

    // Logger la déconnexion quand l'utilisateur ferme l'application
    const handleBeforeUnload = () => {
      if (!hasLoggedConnection.current) {
        return;
      }

      // Récupérer l'ID utilisateur depuis sessionStorage ou authService
      const user = authService.getUser();
      const userId = user?._id || sessionStorage.getItem("userId");
      
      if (!userId) {
        return;
      }

      const token = authService.getToken();
      
      if (token) {
        // Utiliser fetch avec keepalive pour garantir l'envoi même si la page se ferme
        logService.logDisconnectionSync(user._id, token)
      }
    };

    // Essayer de logger immédiatement
    logConnection();

    // Vérifier périodiquement si l'utilisateur s'est connecté (pour gérer le cas où l'utilisateur se connecte après le montage)
    const checkInterval = setInterval(() => {
      if (authService.isAuthenticated() && !hasLoggedConnection.current) {
        logConnection();
      }
    }, 500);

    // Écouter l'événement beforeunload
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        handleBeforeUnload();
      }
      if (document.visibilityState === "visible") {
        logConnection();
      }
    });
    window.addEventListener("pagehide", (event) => {
      if (!event.persisted) {
        handleBeforeUnload();
      }
    });

    // Nettoyer lors du démontage du composant
    return () => {
      clearInterval(checkInterval);
      window.removeEventListener("pagehide", handleBeforeUnload);
      
      // Si le composant se démonte (par exemple lors d'une navigation), logger la déconnexion
      const user = authService.getUser();
      if (user && user._id && hasLoggedConnection.current) {
        logService.logSession(user._id, "deconnexion").catch((error) => {
          console.error("Erreur lors de l'enregistrement du log de déconnexion:", error);
        });
      }
    };
  }, []);

  // Nettoyer sessionStorage si l'utilisateur se déconnecte explicitement
  useEffect(() => {
    let wasAuthenticated = authService.isAuthenticated();
    
    const handleStorageChange = () => {
      const token = authService.getToken();
      const isAuthenticated = authService.isAuthenticated();
      
      // Si l'utilisateur était connecté et ne l'est plus, logger la déconnexion
      if (wasAuthenticated && !isAuthenticated && hasLoggedConnection.current) {
        // Récupérer l'ID utilisateur depuis sessionStorage avant de le nettoyer
        const userId = sessionStorage.getItem("userId");
        if (userId) {
          logService.logSession(userId, "deconnexion").catch((error) => {
            console.error("Erreur lors de l'enregistrement du log de déconnexion:", error);
          });
        }
        hasLoggedConnection.current = false;
      }
      
      if (!token) {
        // L'utilisateur s'est déconnecté, nettoyer sessionStorage
        sessionStorage.removeItem("sessionActive");
        sessionStorage.removeItem("sessionId");
        sessionStorage.removeItem("userId");
      }
      
      wasAuthenticated = isAuthenticated;
    };

    // Vérifier périodiquement si l'utilisateur est toujours connecté
    const interval = setInterval(handleStorageChange, 1000);

    return () => clearInterval(interval);
  }, []);
};

