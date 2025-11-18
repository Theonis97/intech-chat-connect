import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import ConversationList from "@/components/chat/ConversationList";
import ChatWindow from "@/components/chat/ChatWindow";
import { authService } from "@/services/api";

export interface Conversation {
  id: string;
  name: string;
  phone: string;
  lastMessage: string;
  timestamp: string;
  unread: number;
  status: "open" | "closed";
  avatar?: string;
  tags?: string[];
}

export interface Tag {
  id: string;
  name: string;
  color?: string;
}

const Chat = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<"all" | "unread" | "open" | "tags">("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([
    {
      id: "1",
      name: "Teddy Natoma",
      phone: "237694788868",
      lastMessage: "Pour recevoir votre...",
      timestamp: "Il y a 6 min",
      unread: 0,
      status: "open",
      tags: ["Important"],
    },
    {
      id: "2",
      name: "Grace Amours💕💕",
      phone: "237695789012",
      lastMessage: "Merci à la prochaine...",
      timestamp: "Il y a 7 min",
      unread: 0,
      status: "open",
      tags: ["Client"],
    },
    {
      id: "3",
      name: "Mr Marine",
      phone: "237694561234",
      lastMessage: "",
      timestamp: "Il y a 8 min",
      unread: 0,
      status: "open",
    },
  ]);
  const [tags, setTags] = useState<Tag[]>([
    { id: "1", name: "Important", color: "#FF6B6B" },
    { id: "2", name: "Client", color: "#4ECDC4" },
    { id: "3", name: "Urgent", color: "#FFE66D" },
  ]);

  useEffect(() => {
    // Vérifier si l'utilisateur est authentifié
    if (!authService.isAuthenticated()) {
      navigate("/");
    }
  }, [navigate]);

  const handleAddTag = (name: string, color?: string) => {
    const newTag: Tag = {
      id: Date.now().toString(),
      name,
      color: color || "#4ECDC4",
    };
    setTags([...tags, newTag]);
  };

  const handleTagConversation = (conversationId: string, tagId: string) => {
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id === conversationId) {
          const tag = tags.find((t) => t.id === tagId);
          if (!tag) return conv;
          const currentTags = conv.tags || [];
          if (currentTags.includes(tag.name)) {
            return { ...conv, tags: currentTags.filter((t) => t !== tag.name) };
          }
          return { ...conv, tags: [...currentTags, tag.name] };
        }
        return conv;
      })
    );
  };

  const handleSelectTag = (tagId: string | null) => {
    setSelectedTag(tagId);
    if (tagId) {
      setActiveFilter("tags");
    }
  };

  const handleDeleteConversation = (conversationId: string) => {
    setConversations((prev) => prev.filter((conv) => conv.id !== conversationId));
    if (selectedConversation === conversationId) {
      setSelectedConversation(null);
    }
  };

  const handleNewConversation = (contact: { id: string; name: string; phone: string }) => {
    // Vérifier si une conversation existe déjà avec ce contact
    const existingConv = conversations.find((conv) => conv.phone === contact.phone);
    
    if (existingConv) {
      // Si la conversation existe, la sélectionner
      setSelectedConversation(existingConv.id);
    } else {
      // Créer une nouvelle conversation
      const newConversation: Conversation = {
        id: Date.now().toString(),
        name: contact.name,
        phone: contact.phone,
        lastMessage: "",
        timestamp: "Maintenant",
        unread: 0,
        status: "open",
      };
      setConversations((prev) => [newConversation, ...prev]);
      setSelectedConversation(newConversation.id);
    }
  };

  const handleLogout = () => {
    authService.logout();
    navigate("/");
  };

  const handleSwitchAccount = (accountId: string) => {
    // Sauvegarder le compte actif dans localStorage
    localStorage.setItem("activeWhatsAppAccount", accountId);
    // Ici, on pourrait recharger les conversations pour le nouveau compte
    // Pour l'instant, on simule juste le changement
    console.log("Changement de compte vers:", accountId);
  };

  const filteredConversations = conversations.filter((conv) => {
    if (activeFilter === "all" && !selectedTag) return true;
    if (activeFilter === "unread") return conv.unread > 0;
    if (activeFilter === "open") return conv.status === "open";
    if (activeFilter === "tags") {
      if (selectedTag) {
        const tag = tags.find((t) => t.id === selectedTag);
        return tag ? conv.tags?.includes(tag.name) || false : false;
      }
      return false;
    }
    return true;
  });

  // Sur mobile, afficher soit la liste soit la conversation, pas les deux
  // Sur desktop, afficher les deux côte à côte
  const showConversationList = !isMobile || !selectedConversation;
  const showChatWindow = !isMobile || selectedConversation !== null;

  return (
    <div className="h-screen flex overflow-hidden">
      {showConversationList && (
        <ConversationList
          conversations={filteredConversations}
          allConversations={conversations}
          selectedId={selectedConversation}
          onSelect={setSelectedConversation}
          activeFilter={activeFilter}
          onFilterChange={(filter) => {
            setActiveFilter(filter);
            if (filter !== "tags") {
              setSelectedTag(null);
            }
          }}
          tags={tags}
          selectedTag={selectedTag}
          onSelectTag={handleSelectTag}
          onAddTag={handleAddTag}
          onNewConversation={handleNewConversation}
          isMobile={isMobile}
          onLogout={handleLogout}
          onSwitchAccount={handleSwitchAccount}
        />
      )}
      {showChatWindow && (
        <ChatWindow
          conversation={conversations.find((c) => c.id === selectedConversation)}
          tags={tags}
          onTagConversation={handleTagConversation}
          onDeleteConversation={handleDeleteConversation}
          onBack={() => setSelectedConversation(null)}
          isMobile={isMobile}
        />
      )}
    </div>
  );
};

export default Chat;
