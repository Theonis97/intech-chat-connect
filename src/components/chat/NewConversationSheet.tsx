import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Search, User, ShoppingCart, Grid, ArrowLeft, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { useToast } from "@/hooks/use-toast";
import { authService, contactService, conversationService, Contact as APIContact } from "@/services/api";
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
  onSelectContact: (contact: Contact & { conversationId?: string }) => void;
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
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isNewContactDialogOpen, setIsNewContactDialogOpen] = useState(false);
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isCreatingContact, setIsCreatingContact] = useState(false);
  const [isCreatingConversation, setIsCreatingConversation] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Récupérer l'ID du compte WhatsApp actif
  const getActiveAccountId = useCallback(() => {
    const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
    if (activeAccountId) {
      return activeAccountId;
    }
    // Si pas de compte actif dans localStorage, prendre le premier compte actif de l'utilisateur
    const user = authService.getUser();
    if (user && user.accounts && user.accounts.length > 0) {
      const activeAccount = user.accounts.find((acc) => acc.active);
      if (activeAccount) {
        return activeAccount._id;
      }
      return user.accounts[0]._id;
    }
    return null;
  }, []);

  // Charger les contacts depuis l'API
  const loadContacts = useCallback(
    async (page: number = 1, reset: boolean = false, search?: string) => {
      const accountId = getActiveAccountId();
      if (!accountId) {
        toast({
          title: "Erreur",
          description: "Aucun compte WhatsApp actif trouvé.",
          variant: "destructive",
        });
        return;
      }

      try {
        if (reset) {
          setIsLoading(true);
        } else {
          setIsLoadingMore(true);
        }

        const response = await contactService.getContacts(
          accountId,
          page,
          300,
          search
        );
        console.log(response)

        const newContacts: Contact[] = response.data?.map((contact: APIContact) => ({
          id: contact._id,
          name: contact.name,
          phone: contact.phone,
          avatar: contact.image,
        }));

        if (reset) {
          setContacts(newContacts);
        } else {
          setContacts((prev) => [...prev, ...newContacts]);
        }

        setCurrentPage(page);
        setHasMore(page < response.totalPages);
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors du chargement des contacts";
        toast({
          title: "Erreur",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [getActiveAccountId, toast]
  );

  // Charger les contacts au montage ou quand la modal s'ouvre
  useEffect(() => {
    if (open) {
      loadContacts(1, true);
    }
  }, [open, loadContacts]);

  // Recherche avec debounce
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (!open) return;

    searchTimeoutRef.current = setTimeout(() => {
      if (searchQuery.trim()) {
        loadContacts(1, true, searchQuery);
      } else {
        loadContacts(1, true);
      }
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, open, loadContacts]);

  // Gérer le scroll infini
  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container || isLoadingMore || !hasMore) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;

    if (isNearBottom) {
      loadContacts(currentPage + 1, false, searchQuery.trim() || undefined);
    }
  }, [currentPage, hasMore, isLoadingMore, loadContacts, searchQuery]);

  // Filtrer les contacts (pour l'affichage local si nécessaire)
  const filteredContacts = useMemo(() => {
    return contacts;
  }, [contacts]);

  // Séparer les contacts fréquents et tous les contacts
  const frequentContacts = filteredContacts.filter((c) => c.isFrequent && c.id !== "self");
  const otherContacts = filteredContacts.filter((c) => !c.isFrequent && c.id !== "self");
  const selfContact = filteredContacts.find((c) => c.id === "self");

  const handleContactClick = async (contact: Contact) => {
    const accountId = getActiveAccountId();
    if (!accountId) {
      toast({
        title: "Erreur",
        description: "Aucun compte WhatsApp actif trouvé.",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingConversation(true);

    try {
      // Créer ou récupérer la conversation
      const conversation = await conversationService.createConversation({
        contact: contact.id,
        account: accountId,
      });

      // Notifier le parent avec l'ID de la conversation créée
      onSelectContact({ ...contact, conversationId: conversation._id });
      onOpenChange(false);
      setSearchQuery("");
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de la création de la conversation";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsCreatingConversation(false);
    }
  };

  const handleAddNewContact = async () => {
    if (!newContactName.trim() || !newContactPhone.trim()) return;

    const accountId = getActiveAccountId();
    if (!accountId) {
      toast({
        title: "Erreur",
        description: "Aucun compte WhatsApp actif trouvé.",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingContact(true);

    try {
      // Vérifier si le contact existe déjà dans la liste locale
      const existingContact = contacts.find(
        (c) => c.phone === newContactPhone.trim()
      );

      if (existingContact) {
        // Si le contact existe, créer la conversation directement
        await handleContactClick(existingContact);
        setNewContactName("");
        setNewContactPhone("");
        setIsNewContactDialogOpen(false);
        return;
      }

      // Créer le nouveau contact via l'API
      const newContactAPI = await contactService.createContact({
        name: newContactName.trim(),
        phone: newContactPhone.trim(),
        account: accountId,
      });

      const newContact: Contact = {
        id: newContactAPI._id,
        name: newContactAPI.name,
        phone: newContactAPI.phone,
        avatar: newContactAPI.image,
      };

      // Ajouter le contact à la liste
      setContacts((prev) => [newContact, ...prev]);

      // Notifier le parent si nécessaire
      if (onAddContact) {
        onAddContact(newContact);
      }

      // Créer la conversation et sélectionner le contact
      await handleContactClick(newContact);

      // Réinitialiser le formulaire
      setNewContactName("");
      setNewContactPhone("");
      setIsNewContactDialogOpen(false);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de la création du contact";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsCreatingContact(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-full sm:w-[400px] p-0 flex flex-col [&>button]:hidden">
        <SheetHeader className="p-4 border-b border-border bg-chat-sidebar-bg flex-shrink-0">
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
        <div className="p-3 border-b border-border flex-shrink-0">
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

        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto min-h-0"
          onScroll={handleScroll}
        >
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

          {/* Loading initial */}
          {isLoading && contacts.length === 0 && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Contacts fréquents */}
          {!isLoading && frequentContacts.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">
                Contacts fréquents
              </div>
              <div className="space-y-1">
                {frequentContacts.map((contact) => (
                  <button
                    key={contact.id}
                    onClick={() => handleContactClick(contact)}
                    disabled={isCreatingConversation}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Avatar className="h-10 w-10 flex-shrink-0">
                      {contact.avatar && (
                        <AvatarImage src={contact.avatar} alt={contact.name} />
                      )}
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {(contact.name||contact.phone).substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-foreground truncate">{contact.name ||contact.phone}</div>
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
          {!isLoading && otherContacts.length > 0 && (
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
                      disabled={isCreatingConversation}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Avatar className="h-10 w-10 flex-shrink-0">
                        {contact.avatar && (
                          <AvatarImage src={contact.avatar} alt={contact.name} />
                        )}
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          {(contact.name||contact.phone).substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-foreground truncate">{contact.name||contact.phone}</div>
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

          {/* Loading more */}
          {isLoadingMore && (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Aucun contact trouvé */}
          {!isLoading && filteredContacts.length === 0 && (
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
                disabled={isCreatingContact}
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
                disabled={isCreatingContact}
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
              disabled={isCreatingContact}
            >
              Annuler
            </Button>
            <Button
              onClick={handleAddNewContact}
              disabled={!newContactName.trim() || !newContactPhone.trim() || isCreatingContact}
            >
              {isCreatingContact ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Création...
                </>
              ) : (
                "Créer"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
};

export default NewConversationSheet;
