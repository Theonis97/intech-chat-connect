import { useState, useMemo } from "react";
import { Search, User, ShoppingCart, Grid, ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { Conversation } from "@/pages/Chat";

interface Contact {
  id: string;
  name: string;
  phone: string;
  avatar?: string;
  isFrequent?: boolean;
  status?: string;
  lastMessage?: string;
}

interface NewConversationSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectContact: (contact: Contact) => void;
  existingConversations: Conversation[];
  onAddContact?: (contact: Contact) => void;
}

const NewConversationSheet = ({
  open,
  onOpenChange,
  onSelectContact,
  existingConversations,
  onAddContact,
}: NewConversationSheetProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isNewContactDialogOpen, setIsNewContactDialogOpen] = useState(false);
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([
    { id: "freq1", name: "+241 41 75 70 71", phone: "+241 41 75 70 71", isFrequent: true },
    { id: "freq2", name: "Mbz Zack", phone: "+241 12 34 56 78", isFrequent: true },
    { id: "freq3", name: "+241 56 75 71 80", phone: "+241 56 75 71 80", status: "Disponible", isFrequent: true },
    { id: "freq4", name: "Daymond ", phone: "+241 98 76 54 32", lastMessage: "Salut ! J'utilise WhatsApp.", isFrequent: true },
    { id: "contact1", name: "+14508480553", phone: "+14508480553", lastMessage: "Rendez-vous monde nouveau" },
    { id: "contact2", name: "John Doe", phone: "+241 11 22 33 44" },
    { id: "contact3", name: "Jane Smith", phone: "+241 55 66 77 88" },
    { id: "contact4", name: "+241 99 88 77 66", phone: "+241 99 88 77 66" },
  ]);

  // Utiliser les contacts depuis le state
  const allContacts = contacts;

  // Filtrer les contacts selon la recherche
  const filteredContacts = useMemo(() => {
    if (!searchQuery.trim()) {
      return allContacts;
    }
    const query = searchQuery.toLowerCase();
    return allContacts.filter(
      (contact) =>
        contact.name.toLowerCase().includes(query) ||
        contact.phone.includes(query)
    );
  }, [searchQuery, allContacts]);

  // Séparer les contacts fréquents et tous les contacts
  const frequentContacts = filteredContacts.filter((c) => c.isFrequent && c.id !== "self");
  const otherContacts = filteredContacts.filter((c) => !c.isFrequent && c.id !== "self");
  const selfContact = filteredContacts.find((c) => c.id === "self");

  const handleContactClick = (contact: Contact) => {
    onSelectContact(contact);
    onOpenChange(false);
    setSearchQuery("");
  };

  const handleAddNewContact = () => {
    if (newContactName.trim() && newContactPhone.trim()) {
      // Vérifier si le contact existe déjà
      const existingContact = contacts.find(
        (c) => c.phone === newContactPhone.trim()
      );

      if (existingContact) {
        // Si le contact existe, le sélectionner
        handleContactClick(existingContact);
      } else {
        // Créer un nouveau contact
        const newContact: Contact = {
          id: Date.now().toString(),
          name: newContactName.trim(),
          phone: newContactPhone.trim(),
        };

        // Ajouter le contact à la liste
        setContacts((prev) => [newContact, ...prev]);

        // Notifier le parent si nécessaire
        if (onAddContact) {
          onAddContact(newContact);
        }

        // Sélectionner le nouveau contact et démarrer une conversation
        handleContactClick(newContact);
      }

      // Réinitialiser le formulaire
      setNewContactName("");
      setNewContactPhone("");
      setIsNewContactDialogOpen(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-full sm:w-[400px] p-0 overflow-y-auto [&>button]:hidden">
        <SheetHeader className="p-4 border-b border-border bg-chat-sidebar-bg">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="h-8 w-8 flex-shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <SheetTitle className="text-lg font-semibold text-foreground">Nouvelle discussion</SheetTitle>
          </div>
        </SheetHeader>

        {/* Barre de recherche */}
        <div className="p-3 border-b border-border">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un nom ou un numéro"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-10 bg-background"
            />
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 transform -translate-y-1/2 h-8 w-8"
            >
              <Grid className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Nouveau contact */}
          <div className="p-2">
            <button
              onClick={() => setIsNewContactDialogOpen(true)}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-accent transition-colors text-left"
            >
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <User className="h-5 w-5 text-primary" />
              </div>
              <span className="font-medium text-foreground">Nouveau contact</span>
            </button>
          </div>

          {/* Win Store (vous) */}
          {selfContact && (
            <div className="p-2 border-b border-border">
              <button
                onClick={() => handleContactClick(selfContact)}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-accent transition-colors text-left"
              >
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <ShoppingCart className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground">Win Store (vous)</div>
                  <div className="text-sm text-muted-foreground">Envoyez-vous un message</div>
                </div>
              </button>
            </div>
          )}

          {/* Contacts fréquents */}
          {frequentContacts.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">
                Contacts fréquents
              </div>
              <div className="space-y-1">
                {frequentContacts.map((contact) => (
                  <button
                    key={contact.id}
                    onClick={() => handleContactClick(contact)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors text-left"
                  >
                    <Avatar className="h-10 w-10 flex-shrink-0">
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {contact.name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-foreground truncate">{contact.name}</div>
                      {contact.status && (
                        <div className="text-sm text-muted-foreground">{contact.status}</div>
                      )}
                      {contact.lastMessage && (
                        <div className="text-sm text-muted-foreground truncate">{contact.lastMessage}</div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tous les contacts */}
          {otherContacts.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">
                Tous les contacts
              </div>
              <div className="space-y-1">
                {otherContacts.map((contact) => {
                  // Vérifier si une conversation existe déjà
                  const existingConv = existingConversations.find(
                    (conv) => conv.phone === contact.phone
                  );
                  
                  return (
                    <button
                      key={contact.id}
                      onClick={() => handleContactClick(contact)}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors text-left"
                    >
                      <Avatar className="h-10 w-10 flex-shrink-0">
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          {contact.name.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-foreground truncate">{contact.name}</div>
                        {contact.lastMessage && (
                          <div className="text-sm text-muted-foreground truncate">{contact.lastMessage}</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredContacts.length === 0 && (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <p>Aucun contact trouvé</p>
            </div>
          )}
        </div>
      </SheetContent>

      {/* Dialog pour ajouter un nouveau contact */}
      <Dialog open={isNewContactDialogOpen} onOpenChange={setIsNewContactDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouveau contact</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="contact-name">Nom</Label>
              <Input
                id="contact-name"
                placeholder="Nom du contact"
                value={newContactName}
                onChange={(e) => setNewContactName(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === "Enter" && newContactName.trim() && newContactPhone.trim()) {
                    handleAddNewContact();
                  }
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-phone">Numéro de téléphone</Label>
              <Input
                id="contact-phone"
                type="tel"
                placeholder="+241 12 34 56 78"
                value={newContactPhone}
                onChange={(e) => setNewContactPhone(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === "Enter" && newContactName.trim() && newContactPhone.trim()) {
                    handleAddNewContact();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsNewContactDialogOpen(false);
                setNewContactName("");
                setNewContactPhone("");
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={handleAddNewContact}
              disabled={!newContactName.trim() || !newContactPhone.trim()}
            >
              Créer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
};

export default NewConversationSheet;

