import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { MessageCircle, Loader2, Download } from "lucide-react";
import { authService, userService } from "@/services/api";
import { usePWA } from "@/hooks/usePWA";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoading1, setIsLoading1] = useState(true);
  const [query] = useSearchParams();

  const [isInstalling, setIsInstalling] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { canInstall, installApp } = usePWA();

  const handleInstall = async () => {
    setIsInstalling(true);
    const success = await installApp();
    setIsInstalling(false);
    if (success) {
      toast({
        title: "Installation réussie",
        description: "L'application a été installée sur votre appareil",
      });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password) {
      toast({
        title: "Erreur",
        description: "Veuillez remplir tous les champs",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const response = await authService.login({ email, password });

      toast({
        title: "Connexion réussie",
        description: `Bienvenue ${response.user.name || response.user.email} !`,
      });

      navigate("/chat");
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de la connexion";

      toast({
        title: "Erreur de connexion",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };
  const checkLogin = async () => {
    if (query.get("account") && query.get("conversation") && query.get("token")) {
      localStorage.setItem("activeWhatsAppAccount", query.get("account") || "");
      localStorage.setItem("convId", query.get("conversation") || "");
      localStorage.setItem("intechChatToken", query.get("token") || "");
      localStorage.setItem("isLogin", "true");
      if(query.get("user")) {
      const user = await userService.getProfile(query.get("user") || "");
     
      }
    }
    setTimeout(async () => {
    const isLogin = await authService.isAuthenticated();

    if (isLogin) navigate("/chat");
    setIsLoading1(false);},1000)
  };

  useEffect(() => {
    checkLogin();
  }, []);

  if (isLoading1) return <Loader2 className="mr-2 h-4 w-4 animate-spin" />;

  return (
    <div className="min-h-screen flex items-center justify-center bg-chat-bg">
      <div className="w-full max-w-md p-8 bg-background rounded-lg shadow-lg">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center mb-4">
            <MessageCircle className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">Intech Chat</h1>
          <p className="text-muted-foreground mt-2">
            Connectez-vous pour continuer
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="votre@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button
            type="submit"
            className="w-full bg-primary hover:bg-primary/90"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Connexion en cours...
              </>
            ) : (
              "Se connecter"
            )}
          </Button>
        </form>

        {/* Bouton d'installation PWA */}
        {canInstall && (
          <div className="mt-6 pt-6 border-t border-border">
            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              onClick={handleInstall}
              disabled={isInstalling}
            >
              {isInstalling ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Installation...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Installer l'application
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground text-center mt-2">
              Installez l'app pour un accès rapide depuis votre écran d'accueil
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;
