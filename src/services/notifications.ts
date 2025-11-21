/**
 * Service de gestion des notifications (son et push)
 */

class NotificationService {
  private audioContext: AudioContext | null = null;
  private notificationPermission: NotificationPermission = 'default';
  private isEnabled: boolean = true; // Par défaut activé

  constructor() {
    // Initialiser la permission des notifications
    if ('Notification' in window) {
      this.notificationPermission = Notification.permission;
      // Charger la préférence depuis localStorage
      const saved = localStorage.getItem('notificationsEnabled');
      if (saved !== null) {
        this.isEnabled = saved === 'true';
      }
    }
  }

  /**
   * Initialise le contexte audio
   */
  private initAudioContext(): AudioContext | null {
    if (!this.audioContext) {
      try {
        this.audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      } catch (error) {
        console.error('Erreur lors de l\'initialisation du contexte audio:', error);
        return null;
      }
    }
    return this.audioContext;
  }

  /**
   * Joue un son de notification
   */
  playNotificationSound(): void {
    if (!this.isEnabled) return;

    // Priorité : utiliser le fichier audio
    this.playNotificationSoundFile().catch((error) => {
      console.warn('Erreur lors de la lecture du fichier audio, fallback vers Web Audio API:', error);
      // Fallback : utiliser Web Audio API si le fichier n'est pas disponible
      this.playNotificationSoundWebAudio();
    });
  }

  /**
   * Joue un fichier audio de notification (priorité)
   */
  private playNotificationSoundFile(): Promise<void> {
    // Créer un élément audio dynamiquement
    const audio = new Audio();
    // Utiliser un fichier audio dans /public/notification.mp3
    // Si le fichier n'existe pas, cela échouera et le fallback sera utilisé
    audio.src = '/notification.mp3';
    audio.volume = 0.5;
    return audio.play().catch((error) => {
      // Si le fichier n'existe pas ou ne peut pas être joué, lancer une erreur pour déclencher le fallback
      throw new Error(`Impossible de jouer le fichier audio: ${error.message}`);
    });
  }

  /**
   * Joue un son de notification avec Web Audio API (fallback)
   */
  private playNotificationSoundWebAudio(): void {
    const audioContext = this.initAudioContext();
    if (!audioContext) {
      return;
    }

    try {
      // Créer un son de notification simple (beep)
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      // Configuration du son
      oscillator.frequency.value = 800; // Fréquence en Hz
      oscillator.type = 'sine';

      // Enveloppe du son (fade in/out)
      gainNode.gain.setValueAtTime(0, audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.2);

      // Si le contexte est suspendu (nécessite une interaction utilisateur), le reprendre
      if (audioContext.state === 'suspended') {
        audioContext.resume();
      }
    } catch (error) {
      console.error('Erreur lors de la lecture du son Web Audio:', error);
    }
  }

  /**
   * Demande la permission pour les notifications push
   */
  async requestPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      console.warn('Les notifications ne sont pas supportées par ce navigateur');
      return false;
    }

    if (this.notificationPermission === 'granted') {
      return true;
    }

    if (this.notificationPermission === 'denied') {
      console.warn('La permission de notification a été refusée');
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      this.notificationPermission = permission;
      return permission === 'granted';
    } catch (error) {
      console.error('Erreur lors de la demande de permission:', error);
      return false;
    }
  }

  /**
   * Affiche une notification push
   */
  async showNotification(
    title: string,
    options?: NotificationOptions
  ): Promise<void> {
    if (!this.isEnabled) {
      console.log('🔕 Notifications désactivées');
      return;
    }

    // Mettre à jour la permission (au cas où elle aurait changé)
    if ('Notification' in window) {
      this.notificationPermission = Notification.permission;
    }

    // Vérifier la permission
    if (this.notificationPermission !== 'granted') {
      console.log('🔔 Demande de permission pour les notifications');
      const hasPermission = await this.requestPermission();
      if (!hasPermission) {
        console.warn('⚠️ Permission de notification refusée');
        return;
      }
      // Mettre à jour la permission après la demande
      if ('Notification' in window) {
        this.notificationPermission = Notification.permission;
      }
    }

    try {
      // Vérifier si le service worker est disponible
      if ('serviceWorker' in navigator) {
        try {
          const registration = await navigator.serviceWorker.ready;
          console.log('📢 Affichage de la notification via Service Worker');
          await registration.showNotification(title, {
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            requireInteraction: false,
            silent: false,
            ...options,
          });
          return;
        } catch (swError) {
          console.warn('⚠️ Erreur avec le Service Worker, fallback vers API navigateur:', swError);
        }
      }
      
      // Fallback : notification du navigateur
      console.log('📢 Affichage de la notification via API navigateur');
      const notification = new Notification(title, {
        icon: '/favicon.ico',
        requireInteraction: false,
        silent: false,
        ...options,
      });
      
      // Gérer le clic sur la notification
      notification.onclick = (event) => {
        event.preventDefault();
        window.focus();
        notification.close();
      };
    } catch (error) {
      console.error('❌ Erreur lors de l\'affichage de la notification:', error);
    }
  }

  /**
   * Active ou désactive les notifications
   */
  setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    // Sauvegarder la préférence dans localStorage
    localStorage.setItem('notificationsEnabled', String(enabled));
  }

  /**
   * Vérifie si les notifications sont activées
   */
  getEnabled(): boolean {
    const saved = localStorage.getItem('notificationsEnabled');
    if (saved !== null) {
      return saved === 'true';
    }
    return this.isEnabled;
  }

  /**
   * Vérifie si les notifications sont supportées
   */
  isSupported(): boolean {
    return 'Notification' in window;
  }

  /**
   * Vérifie si la permission est accordée
   */
  hasPermission(): boolean {
    return this.notificationPermission === 'granted';
  }
}

export const notificationService = new NotificationService();
