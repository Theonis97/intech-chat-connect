import { useState, useEffect, useRef } from "react";
import { User, Mail, Phone, Edit2, Check, X, LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { authService, userService, User as UserType, WhatsAppAccount } from "@/services/api";

export interface WhatsAppAccountDisplay {
  id: string;
  name: string;
  phone: string;
  avatar?: string;
  unreadCount: number;
  isActive: boolean;
}

interface UserProfileProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLogout: () => void;
  onSwitchAccount: (accountId: string) => void;
}

const UserProfile = ({ open, onOpenChange, onLogout, onSwitchAccount }: UserProfileProps) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState<UserType | null>(null);
  const [whatsappAccounts, setWhatsappAccounts] = useState<WhatsAppAccountDisplay[]>([]);
  
  const [editedName, setEditedName] = useState("");
  const [editedEmail, setEditedEmail] = useState("");
  const [editedPhone, setEditedPhone] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Transformer les comptes WhatsApp de l'API vers le format d'affichage
  const transformAccounts = (accounts: WhatsAppAccount[]): WhatsAppAccountDisplay[] => {
    const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
    
    return accounts.map((account, index) => ({
      id: account._id,
      name: account.name,
      phone: account.phone,
      unreadCount: 0, // TODO: Récupérer depuis l'API si disponible
      isActive: activeAccountId === account._id || (index === 0 && !activeAccountId),
    }));
  };

  // Charger les données utilisateur depuis localStorage
  useEffect(() => {
    if (open) {
      const userData = authService.getUser();
      if (userData) {
        setUser(userData);
        setEditedName(userData.name || "");
        setEditedEmail(userData.email || "");
        setEditedPhone(userData.phone || "");
        setImagePreview(userData.image ? `${userData.image}` : null);
        
        const transformedAccounts = transformAccounts(userData.accounts || []);
        setWhatsappAccounts(transformedAccounts);
      }
    }
  }, [open]);

  // Charger le compte actif depuis localStorage
  useEffect(() => {
    if (user) {
      const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
      const updatedAccounts = transformAccounts(user.accounts || []);
      setWhatsappAccounts(updatedAccounts);
    }
  }, [user]);

  const handleEdit = () => {
    if (user) {
      setIsEditing(true);
      setEditedName(user.name || "");
      setEditedEmail(user.email || "");
      setEditedPhone(user.phone || "");
      setSelectedImage(null);
      setImagePreview(user.image ? `${user.image}` : null);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (!user) return;

    setIsLoading(true);

    try {
      const updateData: {
        name?: string;
        email?: string;
        phone?: string;
        image?: File;
      } = {};

      if (editedName !== user.name) {
        updateData.name = editedName;
      }
      if (editedEmail !== user.email) {
        updateData.email = editedEmail;
      }
      if (editedPhone !== (user.phone || "")) {
        updateData.phone = editedPhone;
      }
      if (selectedImage) {
        updateData.image = selectedImage;
      }

      const updatedUser = await userService.updateProfile(user._id, updateData);
      
      setUser(updatedUser);
      setIsEditing(false);
      setSelectedImage(null);
      
      toast({
        title: "Profil mis à jour",
        description: "Vos informations ont été modifiées avec succès.",
      });
    } catch (error) {
      const errorMessage = error instanceof Error 
        ? error.message 
        : "Une erreur est survenue lors de la mise à jour";
      
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    if (user) {
      setEditedName(user.name || "");
      setEditedEmail(user.email || "");
      setEditedPhone(user.phone || "");
      setSelectedImage(null);
      setImagePreview(user.image ? `${user.image}` : null);
    }
    setIsEditing(false);
  };

  const handleSwitchAccount = (accountId: string) => {
    localStorage.setItem("activeWhatsAppAccount", accountId);
    
    const updatedAccounts = whatsappAccounts.map((account) => ({
      ...account,
      isActive: account.id === accountId,
    }));
    
    setWhatsappAccounts(updatedAccounts);
    onSwitchAccount(accountId);
    window.location.reload();
  };

  if (!user) {
    return null;
  }

  const activeAccount = whatsappAccounts.find((acc) => acc.isActive);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="p-6 border-b border-border flex-shrink-0">
          <DialogTitle className="text-2xl font-semibold">Profil</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-0 px-6">
          <div className="space-y-6 py-6">
            {/* Section Profil */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Informations du profil</h3>
                {!isEditing && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleEdit}
                    className="gap-2"
                  >
                    <Edit2 className="h-4 w-4" />
                    Modifier
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="relative">
                  <Avatar className="h-20 w-20">
                    {imagePreview && (
                      <AvatarImage src={imagePreview} alt={user.name} />
                    )}
                    <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                      {user.name.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  {isEditing && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="absolute bottom-0 right-0 h-8 w-8 rounded-full"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageSelect}
                  />
                </div>
                <div className="flex-1 space-y-2">
                  {isEditing ? (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="name">Nom</Label>
                        <Input
                          id="name"
                          value={editedName}
                          onChange={(e) => setEditedName(e.target.value)}
                        />
                      </div>
                    </>
                  ) : (
                    <div>
                      <h4 className="text-xl font-semibold">{user.name}</h4>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-muted-foreground" />
                  {isEditing ? (
                    <div className="flex-1">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={editedEmail}
                        onChange={(e) => setEditedEmail(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="font-medium">{user.email}</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <Phone className="h-5 w-5 text-muted-foreground" />
                  {isEditing ? (
                    <div className="flex-1">
                      <Label htmlFor="phone">Numéro de téléphone</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={editedPhone}
                        onChange={(e) => setEditedPhone(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground">Numéro de téléphone</p>
                      <p className="font-medium">{user.phone || "Non renseigné"}</p>
                    </div>
                  )}
                </div>
              </div>

              {isEditing && (
                <div className="flex gap-2 justify-end pt-2">
                  <Button variant="outline" onClick={handleCancel} disabled={isLoading}>
                    <X className="h-4 w-4 mr-2" />
                    Annuler
                  </Button>
                  <Button onClick={handleSave} disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Enregistrement...
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4 mr-2" />
                        Enregistrer
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            {/* Section Comptes WhatsApp */}
            <div className="space-y-4 border-t border-border pt-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Comptes WhatsApp</h3>
                {/* <Button variant="ghost" size="sm" className="gap-2">
                  <Plus className="h-4 w-4" />
                  Ajouter
                </Button> */}
              </div>

              <div className="space-y-2">
                {whatsappAccounts.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Aucun compte WhatsApp lié
                  </p>
                ) : (
                  whatsappAccounts.map((account) => (
                  <div
                    key={account.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors cursor-pointer ${
                      account.isActive
                        ? "bg-primary/10 border-primary"
                        : "hover:bg-accent border-border"
                    }`}
                    onClick={() => !account.isActive && account.phone !== activeAccount?.phone && handleSwitchAccount(account.id)}
                  >
                    <Avatar className="h-12 w-12">
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {account.name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">{account.name}</p>
                        {account.isActive && (
                          <Badge variant="default" className="text-xs">
                            Actif
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{account.phone}</p>
                    </div>
                    {account.unreadCount > 0 && (
                      <Badge
                        variant="destructive"
                        className="flex items-center justify-center min-w-[24px] h-6 px-2"
                      >
                        {account.unreadCount}
                      </Badge>
                    )}
                  </div>
                  ))
                )}
              </div>
            </div>

            {/* Bouton Déconnexion */}
            <div className="border-t border-border pt-6">
              <Button
                variant="destructive"
                className="w-full gap-2"
                onClick={onLogout}
              >
                <LogOut className="h-4 w-4" />
                Déconnexion
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UserProfile;

