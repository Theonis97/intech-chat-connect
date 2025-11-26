import { useState, useEffect } from 'react';
import { Download, X, Smartphone, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usePWA } from '@/hooks/usePWA';

// Composant bannière d'installation
export function InstallBanner() {
  const { canInstall, installApp, isOnline } = usePWA();
  const [dismissed, setDismissed] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  // Vérifier si l'utilisateur a déjà refusé
  useEffect(() => {
    const wasDismissed = localStorage.getItem('pwa-install-dismissed');
    if (wasDismissed) {
      const dismissedTime = parseInt(wasDismissed, 10);
      // Réafficher après 7 jours
      if (Date.now() - dismissedTime < 7 * 24 * 60 * 60 * 1000) {
        setDismissed(true);
      }
    }
  }, []);

  const handleInstall = async () => {
    setIsInstalling(true);
    await installApp();
    setIsInstalling(false);
  };

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem('pwa-install-dismissed', Date.now().toString());
  };

  if (!canInstall || dismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-96">
      <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-xl p-4 shadow-2xl border border-green-400/20">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 p-2 bg-white/20 rounded-lg">
            <Smartphone className="h-6 w-6 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-white font-semibold text-sm">
              Installer Intech Chat
            </h3>
            <p className="text-green-100 text-xs mt-1">
              Accédez rapidement à vos conversations depuis votre écran d'accueil
            </p>
            <div className="flex items-center gap-2 mt-3">
              <Button
                size="sm"
                onClick={handleInstall}
                disabled={isInstalling || !isOnline}
                className="bg-white text-green-600 hover:bg-green-50 font-medium"
              >
                {isInstalling ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                    Installation...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-1" />
                    Installer
                  </>
                )}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDismiss}
                className="text-white/80 hover:text-white hover:bg-white/10"
              >
                Plus tard
              </Button>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="text-white/60 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// Composant indicateur hors-ligne
export function OfflineIndicator() {
  const { isOnline } = usePWA();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setShow(true);
    } else {
      // Afficher brièvement "Connexion rétablie" puis masquer
      const timer = setTimeout(() => setShow(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline]);

  if (!show && isOnline) {
    return null;
  }

  return (
    <div 
      className={`fixed top-0 left-0 right-0 z-50 py-2 px-4 text-center text-sm font-medium transition-all duration-300 ${
        isOnline 
          ? 'bg-green-500 text-white' 
          : 'bg-amber-500 text-white'
      }`}
    >
      <div className="flex items-center justify-center gap-2">
        {isOnline ? (
          <>
            <Wifi className="h-4 w-4" />
            Connexion rétablie
          </>
        ) : (
          <>
            <WifiOff className="h-4 w-4" />
            Vous êtes hors ligne - Certaines fonctionnalités peuvent être limitées
          </>
        )}
      </div>
    </div>
  );
}

// Composant dialogue d'installation (pour iOS)
export function IOSInstallDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const { isInstalled } = usePWA();

  useEffect(() => {
    // Détecter iOS
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
    
    setIsIOS(iOS && !isStandalone);
    
    // Afficher le dialogue après un délai si sur iOS et pas installé
    if (iOS && !isStandalone && !isInstalled) {
      const hasSeenDialog = localStorage.getItem('ios-install-dialog-seen');
      if (!hasSeenDialog) {
        const timer = setTimeout(() => setIsOpen(true), 5000);
        return () => clearTimeout(timer);
      }
    }
  }, [isInstalled]);

  const handleClose = () => {
    setIsOpen(false);
    localStorage.setItem('ios-install-dialog-seen', 'true');
  };

  if (!isIOS) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-green-500" />
            Installer Intech Chat
          </DialogTitle>
          <DialogDescription>
            Ajoutez l'application à votre écran d'accueil pour un accès rapide.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="flex items-start gap-3 p-3 bg-muted rounded-lg">
            <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold">
              1
            </div>
            <div>
              <p className="font-medium">Appuyez sur le bouton Partager</p>
              <p className="text-sm text-muted-foreground">
                En bas de l'écran Safari (icône carré avec flèche vers le haut)
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3 p-3 bg-muted rounded-lg">
            <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold">
              2
            </div>
            <div>
              <p className="font-medium">Sélectionnez "Sur l'écran d'accueil"</p>
              <p className="text-sm text-muted-foreground">
                Faites défiler vers le bas si nécessaire
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3 p-3 bg-muted rounded-lg">
            <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold">
              3
            </div>
            <div>
              <p className="font-medium">Appuyez sur "Ajouter"</p>
              <p className="text-sm text-muted-foreground">
                L'application sera ajoutée à votre écran d'accueil
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={handleClose}>
            J'ai compris
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Composant bouton d'installation compact (pour la barre de navigation)
export function InstallButton() {
  const { canInstall, installApp, isInstalled } = usePWA();
  const [isInstalling, setIsInstalling] = useState(false);

  const handleInstall = async () => {
    setIsInstalling(true);
    await installApp();
    setIsInstalling(false);
  };

  if (!canInstall || isInstalled) {
    return null;
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleInstall}
      disabled={isInstalling}
      className="gap-2"
    >
      {isInstalling ? (
        <RefreshCw className="h-4 w-4 animate-spin" />
      ) : (
        <Download className="h-4 w-4" />
      )}
      <span className="hidden sm:inline">Installer</span>
    </Button>
  );
}

// Export par défaut de tous les composants
export default {
  InstallBanner,
  OfflineIndicator,
  IOSInstallDialog,
  InstallButton,
};

