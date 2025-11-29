import { useState, useMemo } from "react";
import { Search, Clock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

interface EmojiPickerProps {
  onEmojiSelect: (emoji: string) => void;
}

// Catégories d'emojis
const emojiCategories = {
  recent: {
    name: "Récent",
    icon: Clock,
    emojis: ["🙏", "😊", "💪", "👌", "🤩", "😔", "😟", "✅", "🔥", "🙂", "😂", "😄"],
  },
  smileys: {
    name: "Emojis et personnes",
    icon: "😀",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "🙂", "🙃", "😉", "😊",
      "😇", "🥰", "😍", "😋", "😌", "😘", "😗", "😙", "😚", "🤪", "😜",
      "😝", "😛", "🤑", "🤗", "🤫", "🤔", "🤐", "🤨", "😐", "😑", "😶", "😏",
      "😒", "🙄", "😬", "🤥", "😌", "😔", "😪", "🤤", "😴", "😷", "🤒", "🤕",
      "🤩", "🥳", "🥴", "😵", "🤯", "🤠", "😎", "🤓", "🧐", "🥸", "🤡", "😈",
    ],
  },
  animals: {
    name: "Animaux et nature",
    icon: "🐶",
    emojis: [
      "🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮",
      "🐷", "🐽", "🐸", "🐵", "🙈", "🙉", "🙊", "🐒", "🐔", "🐧", "🐦", "🐤",
      "🐣", "🐥", "🦆", "🦅", "🦉", "🦇", "🐺", "🐗", "🐴", "🦄", "🐝", "🐛",
      "🦋", "🐌", "🐞", "🐜", "🦟", "🦗", "🕷️", "🦂", "🐢", "🐍", "🦎", "🦖",
      "🦕", "🐙", "🦑", "🦐", "🦞", "🦀", "🐡", "🐠", "🐟", "🐬", "🐳", "🐋",
    ],
  },
  food: {
    name: "Nourriture et boissons",
    icon: "🍕",
    emojis: [
      "🍕", "🍔", "🍟", "🌭", "🍿", "🧂", "🥓", "🥚", "🍳", "🥞", "🥐", "🥨",
      "🧀", "🥖", "🥨", "🥯", "🥞", "🧇", "🥓", "🥩", "🍗", "🍖", "🦴", "🌭",
      "🍔", "🍟", "🍕", "🌮", "🌯", "🥙", "🥗", "🥘", "🥫", "🍝", "🍜", "🍲",
      "🍛", "🍣", "🍱", "🥟", "🦪", "🍤", "🍙", "🍚", "🍘", "🍥", "🥠", "🥮",
      "🍢", "🍡", "🍧", "🍨", "🍦", "🥧", "🧁", "🍰", "🎂", "🍮", "🍭", "🍬",
    ],
  },
  activities: {
    name: "Activités",
    icon: "⚽",
    emojis: [
      "⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏉", "🎱", "🏓", "🏸", "🥅", "🏒",
      "🏑", "🏏", "🥊", "🥋", "🎽", "⛳", "🏌️", "🏌️‍♂️", "🏌️‍♀️", "🏄", "🏄‍♂️", "🏄‍♀️",
      "🏊", "🏊‍♂️", "🏊‍♀️", "⛷️", "🏂", "🤽", "🤽‍♂️", "🤽‍♀️", "🤾", "🤾‍♂️", "🤾‍♀️", "🏋️",
      "🏋️‍♂️", "🏋️‍♀️", "🚴", "🚴‍♂️", "🚴‍♀️", "🚵", "🚵‍♂️", "🚵‍♀️", "🤸", "🤸‍♂️", "🤸‍♀️", "🤹",
    ],
  },
  travel: {
    name: "Voyages et lieux",
    icon: "🚗",
    emojis: [
      "🚗", "🚕", "🚙", "🚌", "🚎", "🏎️", "🚓", "🚑", "🚒", "🚐", "🛻", "🚚",
      "🚛", "🚜", "🏍️", "🛵", "🚲", "🛴", "🛹", "🛼", "🚁", "✈️", "🛩️", "🛫",
      "🛬", "🪂", "💺", "🚀", "🛸", "🚂", "🚃", "🚄", "🚅", "🚆", "🚇", "🚈",
      "🚉", "🚊", "🚝", "🚞", "🚟", "🚠", "🚡", "⛰️", "🏔️", "🌋", "🗻", "🏕️",
    ],
  },
  objects: {
    name: "Objets",
    icon: "💡",
    emojis: [
      "💡", "🔦", "🕯️", "🧯", "🛢️", "💸", "💵", "💴", "💶", "💷", "💰", "💳",
      "💎", "⚖️", "🔧", "🔨", "⚒️", "🛠️", "⛏️", "🔩", "⚙️", "🧰", "🧲", "🔫",
      "💣", "🧨", "🔪", "🗡️", "⚔️", "🛡️", "🚬", "⚰️", "⚱️", "🏺", "🔮", "📿",
      "🧿", "💈", "⚗️", "🔭", "🔬", "🕳️", "🩹", "🩺", "💊", "💉", "🩸", "🧬",
    ],
  },
  symbols: {
    name: "Symboles",
    icon: "❤️",
    emojis: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕",
      "💞", "💓", "💗", "💖", "💘", "💝", "💟", "☮️", "✝️", "☪️", "🕉️", "☸️",
      "✡️", "🔯", "🕎", "☯️", "☦️", "🛐", "⛎", "♈", "♉", "♊", "♋", "♌",
      "♍", "♎", "♏", "♐", "♑", "♒", "♓", "🆔", "⚛️", "🉑", "☢️", "☣️",
    ],
  },
  flags: {
    name: "Drapeaux",
    icon: "🏳️",
    emojis: [
      "🏳️", "🏴", "🏁", "🚩", "🏳️‍🌈", "🏳️‍⚧️", "🇦🇫", "🇦🇽", "🇦🇱", "🇩🇿", "🇦🇸", "🇦🇩",
      "🇦🇴", "🇦🇮", "🇦🇶", "🇦🇬", "🇦🇷", "🇦🇲", "🇦🇼", "🇦🇺", "🇦🇹", "🇦🇿", "🇧🇸", "🇧🇭",
      "🇧🇩", "🇧🇧", "🇧🇾", "🇧🇪", "🇧🇿", "🇧🇯", "🇧🇲", "🇧🇹", "🇧🇴", "🇧🇦", "🇧🇼", "🇧🇷",
    ],
  },
};

const EmojiPicker = ({ onEmojiSelect }: EmojiPickerProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("emoji");
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => {
    const saved = localStorage.getItem("recentEmojis");
    return saved ? JSON.parse(saved) : emojiCategories.recent.emojis;
  });

  // Filtrer les emojis selon la recherche
  const filteredEmojis = useMemo(() => {
    if (!searchQuery.trim()) return null;

    const query = searchQuery?.toLowerCase();
    const allEmojis: Array<{ emoji: string; category: string }> = [];

    Object.entries(emojiCategories).forEach(([key, category]) => {
      if (key !== "recent") {
        category.emojis.forEach((emoji) => {
          allEmojis.push({ emoji, category: category.name });
        });
      }
    });

    // Pour l'instant, on retourne tous les emojis car la recherche par nom nécessiterait une base de données
    // Dans une vraie application, on utiliserait une bibliothèque comme emoji-mart avec des noms d'emojis
    return allEmojis;
  }, [searchQuery]);

  const handleEmojiClick = (emoji: string) => {
    onEmojiSelect(emoji);
    
    // Ajouter à la liste des emojis récents
    const updated = [emoji, ...recentEmojis.filter((e) => e !== emoji)].slice(0, 12);
    setRecentEmojis(updated);
    localStorage.setItem("recentEmojis", JSON.stringify(updated));
  };

  return (
    <div className="w-full bg-background">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="px-3 pt-2 border-b border-border">
          <TabsList className="grid w-full grid-cols-3 bg-transparent">
            <TabsTrigger 
              value="emoji" 
              className="text-sm data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none"
            >
              Emoji
            </TabsTrigger>
            <TabsTrigger 
              value="gif" 
              disabled 
              className="text-sm opacity-50 rounded-none"
            >
              GIF
            </TabsTrigger>
            <TabsTrigger 
              value="stickers" 
              disabled 
              className="text-sm opacity-50 rounded-none"
            >
              Stickers
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="emoji" className="mt-0">
          {/* Barre de recherche */}
          <div className="px-3 py-2 border-b border-border">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher des emojis"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-muted"
              />
            </div>
          </div>

          {/* Liste des emojis */}
          <div className="h-[300px] overflow-y-auto">
            {searchQuery.trim() ? (
              // Résultats de recherche
              <div className="p-3">
                {filteredEmojis && filteredEmojis.length > 0 ? (
                  <div className="grid grid-cols-8 gap-1">
                    {filteredEmojis.map(({ emoji }, index) => (
                      <button
                        key={`${emoji}-${index}`}
                        onClick={() => handleEmojiClick(emoji)}
                        className="text-2xl hover:bg-accent rounded-lg p-2 transition-colors aspect-square flex items-center justify-center"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    <p className="text-sm">Aucun emoji trouvé</p>
                  </div>
                )}
              </div>
            ) : (
              // Catégories d'emojis
              <div className="p-3 space-y-4">
                {/* Emojis récents */}
                {recentEmojis.length > 0 && (
                  <div data-category="recent">
                    <h3 className="text-xs font-semibold text-muted-foreground mb-2 px-1">
                      Récent
                    </h3>
                    <div className="grid grid-cols-8 gap-1">
                      {recentEmojis.map((emoji, index) => (
                        <button
                          key={`recent-${emoji}-${index}`}
                          onClick={() => handleEmojiClick(emoji)}
                          className="text-2xl hover:bg-accent rounded-lg p-2 transition-colors aspect-square flex items-center justify-center"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Autres catégories */}
                {Object.entries(emojiCategories).map(([key, category]) => {
                  if (key === "recent") return null;
                  return (
                    <div key={key} data-category={key}>
                      <h3 className="text-xs font-semibold text-muted-foreground mb-2 px-1">
                        {category.name}
                      </h3>
                      <div className="grid grid-cols-8 gap-1">
                        {category.emojis.map((emoji, index) => (
                          <button
                            key={`${key}-${emoji}-${index}`}
                            onClick={() => handleEmojiClick(emoji)}
                            className="text-2xl hover:bg-accent rounded-lg p-2 transition-colors aspect-square flex items-center justify-center"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Barre de navigation des catégories */}
          <div className="flex items-center justify-between px-3 py-2 border-t border-border bg-background overflow-x-auto">
            <button
              onClick={() => {
                const emojiList = document.querySelector('[data-category="recent"]');
                emojiList?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="p-2 hover:bg-accent rounded-lg transition-colors flex-shrink-0"
              title="Récent"
            >
              <Clock className="h-5 w-5 text-muted-foreground" />
            </button>
            {Object.entries(emojiCategories).map(([key, category]) => {
              if (key === "recent") return null;
              return (
                <button
                  key={key}
                  onClick={() => {
                    const emojiList = document.querySelector(`[data-category="${key}"]`);
                    emojiList?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="p-2 hover:bg-accent rounded-lg transition-colors flex-shrink-0"
                  title={category.name}
                >
                  <span className="text-xl">{typeof category.icon === "string" ? category.icon : "😀"}</span>
                </button>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default EmojiPicker;

