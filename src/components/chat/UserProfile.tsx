import { useState, useEffect } from "react";
import { User, Mail, Phone, Edit2, Check, X, LogOut, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

export interface WhatsAppAccount {
  id: string;
  name: string;
  phone: string;
  avatar?: string;
  unreadCount: number;
  isActive: boolean;
}

export interface UserProfileData {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  whatsappAccounts: WhatsAppAccount[];
}

interface UserProfileProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLogout: () => void;
  onSwitchAccount: (accountId: string) => void;
}

const UserProfile = ({ open, onOpenChange, onLogout, onSwitchAccount }: UserProfileProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState<UserProfileData>({
    id: "1",
    name: "Mr ASSEL",
    email: "intechgabon@gmail.com",
    phone: "+241 12 34 56 78",
    avatar: undefined,
    whatsappAccounts: [
      {
        id: "wa1",
        name: "Madame Solde",
        phone: "+241 12 34 56 78",
        unreadCount: 5,
        isActive: true,
      },
      {
        id: "wa2",
        name: "Intech Gabon",
        phone: "+241 98 76 54 32",
        unreadCount: 12,
        isActive: false,
      },
      {
        id: "wa3",
        name: "Compte Personnel",
        phone: "+241 55 44 33 22",
        unreadCount: 0,
        isActive: false,
      },
    ],
  });

  const [editedProfile, setEditedProfile] = useState<UserProfileData>(profile);

  // Sauvegarder le profil dans localStorage
  const saveProfile = (newProfile: UserProfileData) => {
    localStorage.setItem("userProfile", JSON.stringify(newProfile));
    setProfile(newProfile);
  };

  // Charger le profil depuis localStorage au montage
  useEffect(() => {
    const savedProfile = localStorage.getItem("userProfile");
    if (savedProfile) {
      try {
        const parsed = JSON.parse(savedProfile);
        setProfile(parsed);
        setEditedProfile(parsed);
      } catch (error) {
        console.error("Erreur lors du chargement du profil:", error);
        // Sauvegarder le profil par défaut en cas d'erreur
        saveProfile(profile);
      }
    } else {
      // Sauvegarder le profil par défaut si aucun n'existe
      saveProfile(profile);
    }
  }, []);

  // Charger le compte actif depuis localStorage
  useEffect(() => {
    const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
    if (activeAccountId && profile.whatsappAccounts.length > 0) {
      const updatedAccounts = profile.whatsappAccounts.map((account) => ({
        ...account,
        isActive: account.id === activeAccountId,
      }));
      const updatedProfile = {
        ...profile,
        whatsappAccounts: updatedAccounts,
      };
      setProfile(updatedProfile);
      setEditedProfile(updatedProfile);
    }
  }, []);

  const handleEdit = () => {
    setIsEditing(true);
    setEditedProfile(profile);
  };

  const handleSave = () => {
    saveProfile(editedProfile);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedProfile(profile);
    setIsEditing(false);
  };

  const handleSwitchAccount = (accountId: string) => {
    const updatedAccounts = profile.whatsappAccounts.map((account) => ({
      ...account,
      isActive: account.id === accountId,
    }));

    const updatedProfile = {
      ...profile,
      whatsappAccounts: updatedAccounts,
    };

    saveProfile(updatedProfile);
    onSwitchAccount(accountId);
  };

  const activeAccount = profile.whatsappAccounts.find((acc) => acc.isActive);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="p-6 border-b border-border">
          <DialogTitle className="text-2xl font-semibold">Profil</DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 px-6">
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
                <Avatar className="h-20 w-20">
                  <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                    {(isEditing ? editedProfile.name : profile.name)
                      .substring(0, 2)
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-2">
                  {isEditing ? (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="name">Nom</Label>
                        <Input
                          id="name"
                          value={editedProfile.name}
                          onChange={(e) =>
                            setEditedProfile({ ...editedProfile, name: e.target.value })
                          }
                        />
                      </div>
                    </>
                  ) : (
                    <div>
                      <h4 className="text-xl font-semibold">{profile.name}</h4>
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
                        value={editedProfile.email}
                        onChange={(e) =>
                          setEditedProfile({ ...editedProfile, email: e.target.value })
                        }
                      />
                    </div>
                  ) : (
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="font-medium">{profile.email}</p>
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
                        value={editedProfile.phone}
                        onChange={(e) =>
                          setEditedProfile({ ...editedProfile, phone: e.target.value })
                        }
                      />
                    </div>
                  ) : (
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground">Numéro de téléphone</p>
                      <p className="font-medium">{profile.phone}</p>
                    </div>
                  )}
                </div>
              </div>

              {isEditing && (
                <div className="flex gap-2 justify-end pt-2">
                  <Button variant="outline" onClick={handleCancel}>
                    <X className="h-4 w-4 mr-2" />
                    Annuler
                  </Button>
                  <Button onClick={handleSave}>
                    <Check className="h-4 w-4 mr-2" />
                    Enregistrer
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
                {profile.whatsappAccounts.map((account) => (
                  <div
                    key={account.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors cursor-pointer ${
                      account.isActive
                        ? "bg-primary/10 border-primary"
                        : "hover:bg-accent border-border"
                    }`}
                    onClick={() => !account.isActive && handleSwitchAccount(account.id)}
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
                ))}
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
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default UserProfile;

