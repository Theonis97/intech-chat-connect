import { Search, MoreVertical } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Conversation } from "@/pages/Chat";

interface ConversationListProps {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  activeFilter: "all" | "unread" | "open" | "tags";
  onFilterChange: (filter: "all" | "unread" | "open" | "tags") => void;
}

const ConversationList = ({ 
  conversations, 
  selectedId, 
  onSelect, 
  activeFilter, 
  onFilterChange 
}: ConversationListProps) => {
  const filters = [
    { id: "all" as const, label: "Toutes" },
    { id: "unread" as const, label: "Non lus" },
    { id: "open" as const, label: "Ouvert" },
    { id: "tags" as const, label: "Étiquettes" },
  ];
  return (
    <div className="w-full md:w-96 bg-chat-sidebar-bg border-r border-border flex flex-col">
      {/* Header */}
      <div className="bg-chat-header p-4 flex items-center justify-between">
        <h2 className="text-white font-semibold text-lg">Discussions</h2>
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/10">
          <MoreVertical className="h-5 w-5" />
        </Button>
      </div>

      {/* Search Bar */}
      <div className="p-3 bg-chat-sidebar-bg border-b border-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher ou démarrer une discussion"
            className="pl-10 bg-background"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 px-3 py-2 bg-chat-sidebar-bg border-b border-border overflow-x-auto">
        {filters.map((filter) => (
          <Button
            key={filter.id}
            variant={activeFilter === filter.id ? "default" : "ghost"}
            size="sm"
            onClick={() => onFilterChange(filter.id)}
            className={`flex-shrink-0 ${
              activeFilter === filter.id 
                ? "bg-primary text-primary-foreground" 
                : "text-foreground hover:bg-accent"
            }`}
          >
            {filter.label}
          </Button>
        ))}
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto">
        {conversations.map((conversation) => (
          <div
            key={conversation.id}
            onClick={() => onSelect(conversation.id)}
            className={`p-3 flex items-start gap-3 cursor-pointer hover:bg-chat-sidebar-hover transition-colors ${
              selectedId === conversation.id ? "bg-chat-sidebar-hover" : ""
            }`}
          >
            <Avatar className="h-12 w-12 flex-shrink-0">
              <AvatarFallback className="bg-primary text-primary-foreground">
                {conversation.name.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-foreground truncate">{conversation.name}</h3>
                <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                  {conversation.timestamp}
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground truncate">
                  {conversation.lastMessage || "Aucun message"}
                </p>
                {conversation.status === "open" && (
                  <Badge className="ml-2 bg-chat-status-badge text-white text-xs flex-shrink-0">
                    Ouvert
                  </Badge>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ConversationList;
