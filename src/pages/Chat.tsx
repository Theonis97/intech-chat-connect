import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ConversationList from "@/components/chat/ConversationList";
import ChatWindow from "@/components/chat/ChatWindow";

export interface Conversation {
  id: string;
  name: string;
  phone: string;
  lastMessage: string;
  timestamp: string;
  unread: number;
  status: "open" | "closed";
  avatar?: string;
}

const Chat = () => {
  const navigate = useNavigate();
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<"all" | "unread" | "open" | "tags">("all");
  const [conversations, setConversations] = useState<Conversation[]>([
    {
      id: "1",
      name: "Teddy Natoma",
      phone: "237694788868",
      lastMessage: "Pour recevoir votre...",
      timestamp: "Il y a 6 min",
      unread: 0,
      status: "open",
    },
    {
      id: "2",
      name: "Grace Amours💕💕",
      phone: "237695789012",
      lastMessage: "Merci à la prochaine...",
      timestamp: "Il y a 7 min",
      unread: 0,
      status: "open",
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

  useEffect(() => {
    const user = localStorage.getItem("intechChatUser");
    if (!user) {
      navigate("/");
    }
  }, [navigate]);

  const filteredConversations = conversations.filter((conv) => {
    if (activeFilter === "all") return true;
    if (activeFilter === "unread") return conv.unread > 0;
    if (activeFilter === "open") return conv.status === "open";
    if (activeFilter === "tags") return false; // No tags implemented yet
    return true;
  });

  return (
    <div className="h-screen flex overflow-hidden">
      <ConversationList
        conversations={filteredConversations}
        selectedId={selectedConversation}
        onSelect={setSelectedConversation}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
      />
      <ChatWindow
        conversation={conversations.find((c) => c.id === selectedConversation)}
      />
    </div>
  );
};

export default Chat;
