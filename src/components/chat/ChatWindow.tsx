/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef, useCallback } from "react";
import lamejs from "lamejs";
import {
  Search,
  MoreVertical,
  Smile,
  Paperclip,
  Mic,
  Send,
  Tag as TagIcon,
  Trash2,
  Check,
  CheckCheck,
  Image,
  Camera,
  FileText,
  User,
  BarChart3,
  Pencil,
  X,
  Pause,
  Play,
  ArrowLeft,
  ShoppingCart,
  Eye,
  Loader2,
  UserCircle,
  ExternalLink,
  Loader2 as Loader2Icon,
  ShoppingCartIcon,
  Reply,
  CornerDownRight,
  Copy,
  Package,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  authService,
  facebookGraphService,
  messageService,
  Message as APIMessage,
  productService,
  orderService,
  Product,
  Order,
  CreateOrderRequest,
  UpdateOrderRequest,
  conversationService,
  Zone,
} from "@/services/api";
import {
  socketService,
  SocketMessage,
  MessageStatusUpdate,
} from "@/services/socket";
import { notificationService } from "@/services/notifications";
import { cacheService } from "@/services/cache";
import { useToast } from "@/hooks/use-toast";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import EmojiPicker from "@/components/chat/EmojiPicker";
import CatalogPicker from "@/components/chat/CatalogPicker";
import type { Conversation, Tag } from "@/pages/Chat";
import Fuse from "fuse.js";
import { useOrderDraft } from "@/hooks/useOrderDraft";
import { orderDraftService, type ApiOrderDraft } from "@/services/api";
import AIDraftBanner from "@/components/chat/AIDraftBanner";
import AIToggle from "@/components/chat/AIToggle";
import AIMessageBadge from "@/components/chat/AIMessageBadge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ChatWindowProps {
  conversation?: Conversation;
  tags: Tag[];
  onTagConversation: (
    conversationId: string,
    tagId: string,
    isSent?: boolean
  ) => void;
  onDeleteConversation: (conversationId: string) => void;
  onBack?: () => void;
  isMobile?: boolean;
  onOrderCreated?: (conversationId?: string) => void;
  onNewConversationFromSocket?: (socketMessage: SocketMessage) => void;
  uppdateConversationLastProduct?: (
    conversationId: string,
    lastProductId: string
  ) => void;
  onConversationOrderToggle?: (
    conversationId: string,
    isOrder: boolean
  ) => void;
}

interface Message {
  messageId?: string;
  type?: string;
  mediaUrl?: string;
  referal?: unknown;
  id: string;
  text: string;
  code?: string;
  sender: "user" | "contact";
  timestamp: string;
  status?: "sending" | "sent" | "delivered" | "read" | "failed";
  attachments?: Attachment[];
  userName?: string;
  isAssistant?: boolean;
  orderId?: string; // ID de la commande associée si elle existe
  replyTo?: {
    id: string;
    text: string;
    sender: "user" | "contact";
    messageId: string;
    type?: string;
    mediaUrl?: string;
  };
}

interface Attachment {
  id: string;
  file?: File;
  type: "image" | "video" | "document" | "audio";
  preview?: string;
  url?: string; // URL du média depuis l'API Graph
  duration?: number; // Durée en secondes pour les messages vocaux
  waveform?: number[];
}

const hasRenderableMessageContent = (msg: Message): boolean => {
  const hasText = typeof msg.text === "string" && msg.text.trim().length > 0;
  const hasCode = typeof msg.code === "string" && msg.code.trim().length > 0;
  const hasAttachments =
    Array.isArray(msg.attachments) &&
    msg.attachments.some(
      (attachment) =>
        Boolean(attachment?.url) ||
        Boolean(attachment?.preview) ||
        Boolean(attachment?.file) ||
        attachment?.type === "audio"
    );

  return hasText || hasCode || hasAttachments;
};

// Interface pour les métadonnées de lien
interface LinkPreviewData {
  source_url?: string;
  headline?: string;
  body?: string;
  image_url?: string;
  siteName?: string;
}

// Composant pour afficher l'aperçu de lien (comme WhatsApp)
const LinkPreview = ({
  isSent,
  data,
}: {
  data: LinkPreviewData;
  isSent: boolean;
}) => {
  const [previewData, setPreviewData] = useState<LinkPreviewData | null>(data);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    setPreviewData(data);
  }, [data]);

  return (
    <a
      href={previewData?.source_url}
      target="_blank"
      rel="noopener noreferrer"
      className={`block mt-2 rounded-lg overflow-hidden border ${
        isSent ? "bg-white/10 border-white/20" : "bg-muted border-border"
      } hover:opacity-90 transition-opacity`}
      onClick={(e) => e.stopPropagation()}
      key={previewData?.source_url}
    >
      {isLoading ? (
        <div
          className={`p-3 flex items-center justify-center ${
            isSent ? "text-white/70" : "text-muted-foreground"
          }`}
        >
          <Loader2Icon className="h-4 w-4 animate-spin mr-2" />
          <span className="text-xs">Chargement...</span>
        </div>
      ) : previewData ? (
        <div className="flex w-full gap-2">
          {previewData.image_url && (
            <div className="w-4/12 sm:w-3/12 overflow-hidden bg-muted">
              <img
                src={previewData.image_url}
                alt={previewData.headline}
                className="w-full h-full object-cover"
                onError={(e) => {
                  // Cacher l'image en cas d'erreur
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
          )}

          <div
            className={`w-8/12 sm:w-9/12 p-1 ${
              isSent ? "text-white" : "text-foreground"
            }`}
          >
            {previewData.headline && (
              <div
                className={`text-sm font-medium line-clamp-1 ${
                  isSent ? "text-white" : "text-muted-foreground"
                }`}
              >
                {previewData.headline}
              </div>
            )}
            {previewData.body && (
              <div
                className={`text-xs line-clamp-3 ${
                  isSent ? "text-white/80" : "text-muted-foreground"
                }`}
              >
                {previewData.body}
              </div>
            )}
            <div
              className={`flex items-center gap-1 mt-2 text-xs ${
                isSent ? "text-white/60" : "text-muted-foreground"
              }`}
            >
              <ExternalLink className="h-3 w-3" />
              <span className="truncate">{previewData?.source_url}</span>
            </div>
          </div>
        </div>
      ) : null}
    </a>
  );
};

const getAudioContextCtor = (): typeof AudioContext | null => {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (
      window as unknown as {
        webkitAudioContext?: typeof AudioContext;
      }
    ).webkitAudioContext ||
    null
  );
};

const float32ToInt16 = (buffer: Float32Array): Int16Array => {
  const int16Buffer = new Int16Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    const clamped = Math.max(-1, Math.min(1, buffer[i]));
    int16Buffer[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return int16Buffer;
};

const waveformCache = new Map<string, number[]>();
const PLACEHOLDER_WAVEFORM = [
  0.25, 0.45, 0.7, 0.85, 0.95, 0.8, 0.55, 0.3, 0.35, 0.6, 0.9, 0.75, 0.5, 0.32,
  0.28, 0.4, 0.65, 0.88, 0.92, 0.65,
];

const generateWaveformFromAudioSource = async (
  src: string,
  desiredBars = 30
): Promise<{ waveform: number[]; duration: number }> => {
  const AudioContextCtor = getAudioContextCtor();
  if (!AudioContextCtor) {
    throw new Error("AudioContext API non supportée par ce navigateur");
  }

  const audioContext = new AudioContextCtor();
  try {
    const response = await fetch(src);
    if (!response.ok) {
      throw new Error(
        `Impossible de charger le média audio (${response.status})`
      );
    }
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(
      arrayBuffer.slice(0)
    );

    const channelData = audioBuffer.getChannelData(0);
    const sampleWindow = Math.floor(channelData.length / desiredBars) || 1;
    const waveform: number[] = [];

    for (let i = 0; i < desiredBars; i++) {
      const start = i * sampleWindow;
      let sum = 0;
      for (let j = 0; j < sampleWindow; j++) {
        sum += Math.abs(channelData[start + j] || 0);
      }
      waveform.push(sum / sampleWindow);
    }

    const max = Math.max(...waveform, 1);
    const normalized = waveform.map((value) =>
      Number(Math.min(1, value / max).toFixed(3))
    );

    return {
      waveform: normalized,
      duration: audioBuffer.duration,
    };
  } finally {
    audioContext.close().catch(() => undefined);
  }
};

const convertBlobToMp3 = async (blob: Blob): Promise<File> => {
  const AudioContextCtor = getAudioContextCtor();
  if (!AudioContextCtor) {
    throw new Error("AudioContext non disponible");
  }

  const audioContext = new AudioContextCtor();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(
      arrayBuffer.slice(0)
    );

    const numChannels = audioBuffer.numberOfChannels > 1 ? 2 : 1;
    const sampleRate = audioBuffer.sampleRate;
    const mp3Encoder = new lamejs.Mp3Encoder(numChannels, sampleRate, 128);
    const blockSize = 1152;
    const mp3Chunks: ArrayBuffer[] = [];

    const leftChannel = audioBuffer.getChannelData(0);
    const rightChannel =
      numChannels === 2 ? audioBuffer.getChannelData(1) : null;

    for (let i = 0; i < leftChannel.length; i += blockSize) {
      const leftChunk = leftChannel.subarray(i, i + blockSize);
      let mp3buf: Int8Array;

      if (numChannels === 2 && rightChannel) {
        const rightChunk = rightChannel.subarray(i, i + blockSize);
        mp3buf = mp3Encoder.encodeBuffer(
          float32ToInt16(leftChunk),
          float32ToInt16(rightChunk)
        );
      } else {
        mp3buf = mp3Encoder.encodeBuffer(float32ToInt16(leftChunk));
      }

      if (mp3buf.length > 0) {
        mp3Chunks.push(
          mp3buf.buffer.slice(
            mp3buf.byteOffset,
            mp3buf.byteOffset + mp3buf.byteLength
          ) as ArrayBuffer
        );
      }
    }

    const mp3Flush = mp3Encoder.flush();
    if (mp3Flush.length > 0) {
      mp3Chunks.push(
        mp3Flush.buffer.slice(
          mp3Flush.byteOffset,
          mp3Flush.byteOffset + mp3Flush.byteLength
        ) as ArrayBuffer
      );
    }

    const mp3Blob = new Blob(mp3Chunks, { type: "audio/mpeg" });
    return new File([mp3Blob], `voice-message-${Date.now()}.mp3`, {
      type: "audio/mpeg",
    });
  } finally {
    audioContext.close().catch(() => undefined);
  }
};

// Composant pour lire les messages vocaux
const VoiceMessagePlayer = ({
  attachment,
  isSent,
}: {
  attachment: Attachment;
  isSent: boolean;
}) => {
  const audioSrc = attachment.preview || attachment.url || "";
  const cacheKey = attachment.id || audioSrc;
  const cachedWaveform = attachment.waveform?.length
    ? attachment.waveform
    : cacheKey && waveformCache.has(cacheKey)
    ? waveformCache.get(cacheKey)
    : undefined;

  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(cachedWaveform || []);
  const [duration, setDuration] = useState(attachment.duration || 0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressAnimationRef = useRef<number | null>(null);

  const stopTrackingProgress = () => {
    if (progressAnimationRef.current !== null) {
      cancelAnimationFrame(progressAnimationRef.current);
      progressAnimationRef.current = null;
    }
  };

  const trackProgress = () => {
    if (audioRef.current && audioRef.current.duration) {
      setProgress(
        audioRef.current.currentTime / (audioRef.current.duration || 1)
      );
      progressAnimationRef.current = requestAnimationFrame(trackProgress);
    }
  };

  useEffect(() => {
    return () => {
      stopTrackingProgress();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (cachedWaveform && cachedWaveform.length) {
      setWaveform(cachedWaveform);
    }
  }, [cachedWaveform]);

  useEffect(() => {
    if (attachment.duration) {
      setDuration(attachment.duration);
    }
  }, [attachment.duration]);

  const hasWaveform = waveform.length > 0;

  useEffect(() => {
    let isMounted = true;

    if (!hasWaveform && audioSrc) {
      generateWaveformFromAudioSource(audioSrc)
        .then(({ waveform: generatedWaveform, duration: computedDuration }) => {
          if (!isMounted) return;
          if (generatedWaveform.length) {
            setWaveform(generatedWaveform);
            if (cacheKey) {
              waveformCache.set(cacheKey, generatedWaveform);
            }
          }
          if (!attachment.duration && computedDuration) {
            setDuration(Math.round(computedDuration));
          }
        })
        .catch((error) => {
          console.warn("Impossible de générer la forme d'onde:", error);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [audioSrc, cacheKey, attachment.duration, hasWaveform]);

  const handlePlay = () => {
    if (!audioSrc) return;

    if (!audioRef.current) {
      audioRef.current = new Audio(audioSrc);
      audioRef.current.onended = () => {
        setIsPlaying(false);
        setProgress(0);
        stopTrackingProgress();
      };
      audioRef.current.onpause = () => {
        setIsPlaying(false);
        stopTrackingProgress();
      };
      audioRef.current.onplay = () => {
        setIsPlaying(true);
        setDuration(
          attachment.duration || audioRef.current?.duration || duration
        );
        trackProgress();
      };
    }

    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  };

  const formatDuration = (value?: number) => {
    const durationInSeconds = value ?? duration ?? 0;
    const safeValue = Number.isFinite(durationInSeconds)
      ? durationInSeconds
      : 0;
    const minutes = Math.floor(safeValue / 60);
    const seconds = Math.max(0, Math.round(safeValue % 60));
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  };

  const waveformToDisplay = hasWaveform ? waveform : PLACEHOLDER_WAVEFORM;

  return (
    <div className="flex items-center gap-3 p-2 min-w-[220px]">
      <Button
        variant="ghost"
        size="icon"
        className={`h-10 w-10 rounded-full ${
          isSent
            ? "bg-white/20 hover:bg-white/30"
            : "bg-primary/10 hover:bg-primary/20"
        }`}
        onClick={handlePlay}
      >
        {isPlaying ? (
          <Pause
            className={`h-5 w-5 ${isSent ? "text-white" : "text-primary"}`}
            fill="currentColor"
          />
        ) : (
          <Play
            className={`h-5 w-5 ${isSent ? "text-white" : "text-primary"}`}
            fill="currentColor"
          />
        )}
      </Button>
      <div className="flex-1">
        <div className="flex flex-col gap-1">
          <div className="flex items-end gap-0.5 h-10">
            {waveformToDisplay.map((value, index) => {
              const active =
                index / waveformToDisplay.length <= progress + 0.01;
              const height = Math.max(8, value * 36);
              return (
                <span
                  key={index}
                  className={`flex-1 rounded-full transition-all ${
                    active
                      ? isSent
                        ? "bg-white"
                        : "bg-primary"
                      : isSent
                      ? "bg-white/40"
                      : "bg-primary/30"
                  }`}
                  style={{
                    height: `${height}px`,
                  }}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wide">
            <span
              className={`font-medium ${
                isSent ? "text-white/60" : "text-muted-foreground"
              }`}
            >
              Voice
            </span>
            <span
              className={`font-semibold ${
                isSent ? "text-white" : "text-primary"
              }`}
            >
              {formatDuration(attachment.duration || duration)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Composant pour le message avec swipe pour répondre (comme WhatsApp)
const SwipeableMessage = ({
  children,
  onSwipeReply,
  isUserMessage,
  isMobile,
}: {
  children: React.ReactNode;
  onSwipeReply: () => void;
  isUserMessage: boolean;
  isMobile: boolean;
}) => {
  const [translateX, setTranslateX] = useState(0);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isTouchActiveRef = useRef(false);
  const hasTriggeredRef = useRef(false);
  const isHorizontalSwipeRef = useRef<boolean | null>(null);

  // Seuils plus bas pour être plus réactif
  const SWIPE_THRESHOLD = 50; // Distance minimale pour déclencher la réponse
  const MAX_SWIPE = 80; // Distance maximale de swipe

  const handleTouchStart = (e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
    startYRef.current = e.touches[0].clientY;
    isTouchActiveRef.current = true;
    hasTriggeredRef.current = false;
    isHorizontalSwipeRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isTouchActiveRef.current) return;

    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const diffX = currentX - startXRef.current;
    const diffY = currentY - startYRef.current;

    // Déterminer si c'est un swipe horizontal ou vertical (une seule fois)
    if (isHorizontalSwipeRef.current === null) {
      if (Math.abs(diffX) > 10 || Math.abs(diffY) > 10) {
        isHorizontalSwipeRef.current = Math.abs(diffX) > Math.abs(diffY);
      }
    }

    // Si c'est un scroll vertical, ne rien faire
    if (isHorizontalSwipeRef.current === false) return;

    // Messages utilisateur: swipe vers la gauche (diff négatif)
    // Messages contact: swipe vers la droite (diff positif)
    const isValidSwipe = isUserMessage ? diffX < 0 : diffX > 0;
    const absDiff = Math.abs(diffX);

    if (isValidSwipe && isHorizontalSwipeRef.current) {
      // Empêcher le scroll pendant le swipe horizontal
      e.preventDefault();

      // Effet élastique pour une sensation plus naturelle
      const progress = Math.min(absDiff / MAX_SWIPE, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3); // Ease out cubic
      const newTranslate = easedProgress * MAX_SWIPE * (isUserMessage ? -1 : 1);

      setTranslateX(newTranslate);

      // Vibration haptique quand on atteint le seuil
      if (absDiff >= SWIPE_THRESHOLD && !hasTriggeredRef.current) {
        hasTriggeredRef.current = true;
        if (navigator.vibrate) {
          navigator.vibrate(30);
        }
      }
    }
  };

  const handleTouchEnd = () => {
    const absDiff = Math.abs(translateX);
    if (absDiff >= SWIPE_THRESHOLD) {
      onSwipeReply();
      // Petite vibration de confirmation
      if (navigator.vibrate) {
        navigator.vibrate(15);
      }
    }
    setTranslateX(0);
    isTouchActiveRef.current = false;
    isHorizontalSwipeRef.current = null;
  };

  const handleTouchCancel = () => {
    setTranslateX(0);
    isTouchActiveRef.current = false;
    isHorizontalSwipeRef.current = null;
  };

  // Si on est sur desktop, pas de swipe : bouton seulement au hover
  if (!isMobile) {
    return (
      <div className="relative group">
        <div
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-10 transition-all duration-150 opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100 ${
            isUserMessage
              ? "left-0 -translate-x-full pr-2"
              : "right-0 translate-x-full pl-2"
          }`}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSwipeReply();
            }}
            className="pointer-events-auto rounded-full p-2 bg-muted/80 hover:bg-primary hover:text-white text-muted-foreground transition-colors duration-150 shadow-md backdrop-blur-sm"
            title="Répondre"
          >
            <Reply className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    );
  }

  // Calculer l'opacité et la position de l'icône pour mobile
  const absTranslate = Math.abs(translateX);
  const iconOpacity = Math.min(absTranslate / 30, 1);
  const isThresholdReached = absTranslate >= SWIPE_THRESHOLD;

  return (
    <div
      className="relative"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      style={{ touchAction: "pan-y" }}
    >
      {/* Icône de réponse lors du swipe (mobile) */}
      <div
        className={`absolute top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none transition-transform duration-100 ${
          isUserMessage ? "right-2" : "left-2"
        }`}
        style={{
          opacity: iconOpacity,
          transform: `translateY(-50%) scale(${0.8 + iconOpacity * 0.2})`,
        }}
      >
        <div
          className={`rounded-full p-2 shadow-lg transition-all duration-100 ${
            isThresholdReached
              ? "bg-primary text-white scale-110"
              : "bg-muted/90 text-muted-foreground"
          }`}
        >
          <Reply className={`h-5 w-5 ${isUserMessage ? "scale-x-[-1]" : ""}`} />
        </div>
      </div>

      {/* Contenu du message */}
      <div
        className="transition-transform duration-200 ease-out"
        style={{
          transform: `translateX(${translateX}px)`,
          transitionDuration: isTouchActiveRef.current ? "0ms" : "200ms",
        }}
      >
        {children}
      </div>
    </div>
  );
};

const ChatWindow = ({
  conversation,
  tags,
  onTagConversation,
  onDeleteConversation,
  onBack,
  isMobile,
  onOrderCreated,
  onNewConversationFromSocket,
  uppdateConversationLastProduct,
  onConversationOrderToggle,
}: ChatWindowProps) => {
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [sentRefresh, setSentRefresh] = useState(false);
  const [newOrder, setNewOrder] = useState<
    CreateOrderRequest | UpdateOrderRequest
  >();

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [isCatalogPickerOpen, setIsCatalogPickerOpen] = useState(false);
  const [orderType, setOrderType] = useState("order");

  const [selectedImage, setSelectedImage] = useState<{
    src: string;
    index: number;
    allMedia: Array<{ src: string; type: "image" | "video" }>;
  } | null>(null);

  const jours = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
    "Dimanche",
  ];

  // États pour l'enregistrement vocal
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [audioWaveform, setAudioWaveform] = useState<number[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const pausedTimeRef = useRef<number>(0);
  const totalPausedTimeRef = useRef<number>(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [messagePage, setMessagePage] = useState(1);
  const [conversationTags, setConversationTags] = useState(
    conversation?.tags || []
  );

  // État pour la réponse à un message (swipe reply)
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null);

  // États pour la gestion des commandes
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [selectedMessageForOrder, setSelectedMessageForOrder] =
    useState<Message | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [zone, setZone] = useState("");

  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [orderItems, setOrderItems] = useState<
    Array<{ product: string; quantity: number; price: number; code?: string, name?: string  }>
  >([]);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [deliveryDate, setDeliveryDate] = useState<string>(() => {
    // Date du jour par défaut au format YYYY-MM-DD
    const today = checkDay(jours[new Date().getDay() - 1]);
    return today.activeDay;
  });
  const [orderTotal, setOrderTotal] = useState(0); // Total éditable (hors frais de livraison)
  const [productSearchQuery, setProductSearchQuery] = useState(""); // Recherche de produits
  const [clientPhone, setClientPhone] = useState("");
  const [secondPhone, setSecondPhone] = useState("");
  const [orderNote, setOrderNote] = useState("");

  const [clientName, setClientName] = useState("");
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);
  const [isCancellingOrder, setIsCancellingOrder] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [currentOrderId, setCurrentOrderId] = useState("");

  const [messageOrders, setMessageOrders] = useState<Map<string, string>>(
    new Map()
  ); // Map messageId -> orderId

  const [show, setShow] = useState(false);

  // Brouillon de commande produit par l'agent IA pour cette conversation.
  const aiDraft = useOrderDraft(conversation?.id);

  // Scroll automatique vers le bas (seulement pour les nouveaux messages, pas au chargement initial)
  const scrollToBottom = useCallback(
    (force: boolean = false) => {
      if (force || !isLoadingMore) {
        messagesEndRef.current?.scrollIntoView({});
      }
    },
    [isLoadingMore]
  );

  // Scroll vers un message précis (utilisé pour les réponses / messages cités)
  const scrollToMessage = useCallback((messageId: string) => {
    if (!messageId) return;
    const target = messageRefs.current.get(messageId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  // Fonction pour détecter si un message est un récapitulatif de commande
  const isOrderSummary = (messageText: string): boolean => {
    if (!messageText || messageText.trim().length === 0) return false;

    const lines = messageText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    // Besoin d'un minimum de structure
    if (lines.length < 3) return false;

    // -----------------------------
    // 1. Téléphone
    // -----------------------------
    const phonePattern =
      /(\+241|\+?\d{1,3})?[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}/;
    const hasPhone = lines.some((line) => phonePattern.test(line));

    // -----------------------------
    // 2. Prix (nombre seul ou avec F/FCFA)
    // -----------------------------
    const pricePattern = /\b\d{3,}(\s*(f|fcfa))?\b/i;
    const hasPrice = lines.some((line) => pricePattern.test(line));

    // -----------------------------
    // 4. Ligne produit (ni prix, ni téléphone)
    // Exemple: "Tazer 801", "Duo Totebag"
    // -----------------------------
    const productCandidates = lines.filter((line) => {
      const lower = line?.toLowerCase();
      return !phonePattern.test(lower) && !pricePattern.test(lower);
    });

    const hasProduct = productCandidates.length >= 2;
    // Pourquoi >= 2 ?
    // Ligne 1 = adresse / lieu
    // Ligne 2 = produit

    // -----------------------------
    // 5. Structure globale validée ?
    // -----------------------------
    return (
      (hasPhone && hasPrice) ||
      (hasPhone && hasProduct) ||
      (hasPhone && hasPrice && hasProduct)
    );
  };

  const parseProducts = (line: string) => {
    return line.split("+").map((item) => {
      item = item.trim();
      const match = item.match(/^(\d+)?\s*(.+)$/); // nombre optionnel suivi du nom du produit
      if (match) {
        const quantity = match[1] ? parseInt(match[1], 10) : 1;
        const product = match[2].trim();
        return { quantity, product };
      } else {
        return { quantity: 1, product: item };
      }
    });
  };

  // Fonction pour extraire les informations de commande depuis le message
  const extractOrderInfo = useCallback((messageText: string) => {
    if (!messageText || messageText.trim().length === 0) return null;

    // Diviser et nettoyer les lignes
    const lines = messageText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 3) return null;

    // Regex téléphone (Gabon, Cameroun, CI)
    const phonePattern = /(\+?(241|237|225)|0)([ .-]?[0-9]{2}){4}/;

    let phone = "";
    for (const line of lines) {
      const m = line.match(phonePattern);
      if (m) {
        phone = m[0].replace(/[^0-9+]/g, "");
        break;
      }
    }

    // Adresse = première ligne (presque toujours vrai)
    const address = lines[0];

    // PRODUITS = 2ᵉ ligne (séparés par +)
    const productLine = lines[1];
    const products = parseProducts(productLine);

    // PRIX = chercher une ligne contenant chiffres et éventuellement "+"
    const priceLine = lines.find((l) => /[0-9]/.test(l));
    let rawPrices = [];

    if (priceLine) {
      rawPrices = priceLine
        .split("+")
        .map((p) => p.trim())
        .map((p) => parseInt(p.replace(/[^0-9]/g, "")))
        .filter((n) => !isNaN(n));
    }

    let prices = [...rawPrices];
    let levelAmount = 0;

    // CAS 1 : produits === prix
    if (prices.length === products.length) {
      // ok direct
    }

    // CAS 2 : 1 produit + plusieurs prix → dernier = niveau
    else if (products.length === 1 && prices.length > 1) {
      levelAmount = prices[prices.length - 1];
      prices = [prices[0]]; // prix du produit
    }

    // CAS 3 : plusieurs produits + 1 prix → un prix pour tout
    else if (products.length > 1 && prices.length === 1) {
      const unique = prices[0];
      prices = products.map(() => unique);
    }

    // TOTAL
    const total = prices.reduce((a, b) => a + b, 0) + levelAmount;

    return {
      address,
      products,
      prices,
      deliveryFee: levelAmount,
      total,
      phone,
    };
  }, []);

  // Fonction pour formater la date relative
  const formatMessageTime = (dateString?: string): string => {
    if (!dateString)
      return new Date().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      });

    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) {
      return new Date().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    const now = new Date();

    const isSameCalendarDay = (a: Date, b: Date) =>
      a.getDate() === b.getDate() &&
      a.getMonth() === b.getMonth() &&
      a.getFullYear() === b.getFullYear();

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);

    const formattedHour = date.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    // Si c'est aujourd'hui, afficher l'heure
    if (isSameCalendarDay(date, now)) {
      return formattedHour;
    }

    // Si c'est hier, afficher "Hier à HH:mm"
    if (isSameCalendarDay(date, yesterday)) {
      return `Hier à ${formattedHour}`;
    }

    // Sinon, afficher la date
    return `${date.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
    })} à ${formattedHour}`;
  };

  // Fonction pour mapper les messages API vers le format UI
  const mapAPIMessageToUI = useCallback((apiMsg: APIMessage): Message => {
    const attachments: Attachment[] = [];

    // Si c'est un média, créer un attachment
    // L'URL du média est déjà gérée par le backend et disponible dans mediaUrl
    if (apiMsg.type !== "text" && apiMsg.mediaUrl) {
      attachments.push({
        id: apiMsg.mediaId || apiMsg.mediaUrl,
        type:
          apiMsg.type === "image"
            ? "image"
            : apiMsg.type === "video"
            ? "video"
            : apiMsg.type === "audio"
            ? "audio"
            : "document",
        url: apiMsg.mediaUrl, // Utiliser directement l'URL du média depuis le backend
        duration: apiMsg.duration,
      });
    }

    // Extraire le nom de l'utilisateur
    let userName: string | undefined;
    if (apiMsg.user) {
      if (typeof apiMsg.user === "object" && apiMsg.user.name) {
        userName = apiMsg.user.name;
      }
    }

    return {
      id: apiMsg._id,
      text: apiMsg.content || apiMsg.caption || "",
      referal: apiMsg.referal || null,
      sender: apiMsg.sender,
      timestamp: formatMessageTime(apiMsg.createdAt || apiMsg.updatedAt),
      status: apiMsg.status,
      attachments: attachments.length > 0 ? attachments : undefined,
      userName: userName,
      isAssistant: apiMsg.isAssistant || false,
      type: apiMsg.type,
      mediaUrl: apiMsg.mediaUrl,
      messageId: apiMsg.messageId,
      code: apiMsg.code,
      replyTo:
        typeof apiMsg.replyTo === "string"
          ? JSON.parse(apiMsg.replyTo)
          : apiMsg.replyTo,
      orderId: apiMsg.orderId,
    };
  }, []);

  const handleCopyCode = useCallback(
    async (value: string) => {
      try {
        if (
          typeof navigator !== "undefined" &&
          navigator?.clipboard?.writeText
        ) {
          await navigator.clipboard.writeText(value);
        } else if (typeof document !== "undefined") {
          const textarea = document.createElement("textarea");
          textarea.value = value;
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand("copy");
          document.body.removeChild(textarea);
        }

        toast({
          title: "Code copié",
          description: `“${value}” a été copié dans le presse-papiers`,
        });
      } catch (error) {
        console.error("Erreur lors de la copie du code:", error);
        toast({
          title: "Erreur",
          description: "Impossible de copier le code",
          variant: "destructive",
        });
      }
    },
    [toast]
  );

  const visibleMessages = messages.filter(hasRenderableMessageContent);

  // Charger les messages initiaux
  const loadInitialMessages = useCallback(async () => {
    if (!conversation) {
      setMessages([]);
      return;
    }

    // Vérifier le cache avant de faire un appel API
    const cached = cacheService.getCachedMessages(conversation.id);
    if (cached && cached.messages.length > 0) {
      setMessages(cached.messages);
      setMessagePage(cached.page);
      setHasMoreMessages(cached.page < cached.totalPages);
      setIsLoadingInitial(false);

      // Scroll vers le bas après le chargement depuis le cache
      if (cached.page === 1) {
        setTimeout(() => {
          scrollToBottom(true);
        }, 100);
      }
      return;
    }

    setIsLoadingInitial(true);
    try {
      const response = await messageService.getMessages(
        conversation.id,
        1,
        100
      );
      const uiMessages = response.data.map(mapAPIMessageToUI);
      setMessages(uiMessages);
      setMessagePage(1);
      setHasMoreMessages(response.page < response.totalPages);

      // Mettre en cache les messages
      cacheService.cacheMessages(
        conversation.id,
        uiMessages,
        1,
        response.totalPages
      );

      // Scroll vers le bas après le chargement initial
      setTimeout(() => {
        scrollToBottom(true);
      }, 100);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors du chargement des messages";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoadingInitial(false);
    }
  }, [conversation, toast, mapAPIMessageToUI, scrollToBottom]);

  // Charger plus de messages anciens
  const loadMoreMessages = async () => {
    if (!conversation || isLoadingMore || !hasMoreMessages || isLoadingInitial)
      return;
    setTimeout(async () => {
      setIsLoadingMore(true);

      try {
        const response = await messageService.getMessages(
          conversation.id,
          messagePage + 1,
          100
        );

        const olderMessages = response.data.map(mapAPIMessageToUI);

        // Préserver la position de scroll
        const container = messagesContainerRef.current;
        const previousScrollHeight = container?.scrollHeight || 0;

        setMessages((prev) => [...olderMessages, ...prev]);
        setMessagePage(response.page);
        setHasMoreMessages(response.page < response.totalPages);

        // Mettre à jour le cache avec les nouveaux messages
        cacheService.prependMessagesToCache(
          conversation.id,
          olderMessages,
          response.page,
          response.totalPages
        );

        // Restaurer la position de scroll après le chargement
        requestAnimationFrame(() => {
          if (container) {
            const newScrollHeight = container.scrollHeight;
            const scrollDifference = newScrollHeight - previousScrollHeight;
            container.scrollTop = scrollDifference;
          }
        });
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors du chargement des messages";
        toast({
          title: "Erreur",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsLoadingMore(false);
      }
    }, 2000);
  };

  // Charger les messages quand la conversation change
  useEffect(() => {
    loadInitialMessages();
  }, [loadInitialMessages]);

  useEffect(() => {
    if (sentRefresh) {
      handleSend().then(() => {
        // Mettre à jour le tags
        const tag = tags.find(
          (t) => t.name.toLowerCase() == newOrder?.deliveryDate.toLowerCase()
        );
        if (tag) onTagConversation(conversation.id, tag.id, true);
      });

      setSentRefresh(false);
    }
  }, [sentRefresh]);

  useEffect(() => {
    if (!products.length) {
      getProducts();
    }
    if (!zones.length) {
      getZones();
    }
  }, []);

  useEffect(() => {
    const handleBack = (event) => {
      event.preventDefault();
      console.log("Bouton retour détecté");
      if (onBack) onBack(); // ta fonction ici
      setOrderDialogOpen(false);
    };
    // Ajoute une entrée factice dans l'historique
    history.pushState(null, "", location.href);

    // Intercepte le retour
    window.addEventListener("popstate", handleBack);

    return () => {
      window.removeEventListener("popstate", handleBack);
    };
  }, []);

  const getProducts = async () => {
    // Charger les produits
    const account = getActiveAccount();
    if (account && account.shops && account.shops.length > 0) {
      setIsLoadingProducts(true);
      try {
        const productResponse = await productService.getProducts(
          account.shops,
          true
        );
        const allProducts = productResponse.data?.map((p) => ({
          ...p,
          price: parseInt(p.min_price || "0"),
        }));
        setProducts(allProducts || []);
      } catch (error) {
        console.error("Erreur lors du chargement des produits:", error);
      } finally {
        setIsLoadingProducts(false);
      }
    }
  };

  const getZones = async () => {
    try {
      const zos = await orderService.getZones();
      setZones(zos.data || []);
    } catch (error) {
      console.error("Erreur lors du chargement des produits:", error);
    }
  };

  useEffect(() => {
    if (conversation) setConversationTags(conversation.tags);
  }, [conversation]);

  // Intégration Socket.io pour les nouveaux messages et mises à jour de statut
  useEffect(() => {
    // if (!conversation?.id) {
    //   return;
    // }

    // Écouter les nouveaux messages
    const handleNewMessage = (socketMessage: unknown) => {
      console.log("📨 Nouveau message socket reçu:", socketMessage);
      // Vérifier que c'est bien un SocketMessage
      if (!socketMessage || typeof socketMessage !== "object") {
        console.warn("⚠️ Message socket invalide");
        return;
      }
      const msg = socketMessage as SocketMessage;
      console.log("✅ Message parsé - conversation:", msg);
      const accountId = getActiveAccount()?._id;

      if (
        !accountId ||
        (accountId && msg.conversationData?.account?._id != accountId)
      )
        return;
      // Si le message contient conversationData et que la conversation actuelle n'existe pas,
      // cela signifie qu'une nouvelle conversation doit être créée
      if (
        msg.conversationData &&
        (!conversation || conversation?.id !== msg.conversation)
      ) {
        console.log(
          "🆕 Nouvelle conversation détectée via socket, notification à Chat.tsx"
        );
        // Notifier Chat.tsx pour créer la nouvelle conversation
        if (onNewConversationFromSocket) {
          onNewConversationFromSocket(msg);
        }
      }

      // Mapper le message socket vers le format UI
      const uiMessage = mapAPIMessageToUI(msg as APIMessage);
      console.log("✅ Message mappé vers UI:", uiMessage);

      // Mettre à jour le cache
      if (msg.conversation) {
        const cached = cacheService.getCachedMessages(msg.conversation);
        if (cached && cached.messages.length > 0)
          cacheService.addMessageToCache(msg.conversation, uiMessage);
      }
      const currentUser = getCurrentUser();

      // Vérifier si le message appartient à la conversation actuelle
      if (
        msg.conversation === conversation?.id &&
        msg.user != currentUser._id
      ) {
        console.log(
          "✅ Message pour la conversation actuelle, ajout du message"
        );

        // Vérifier si le message n'existe pas déjà (éviter les doublons)
        setMessages((prev) => {
          const exists = prev.some((message) => message.id === msg._id);
          if (exists) {
            console.log("⚠️ Message déjà présent, ignoré");
            return prev;
          }

          console.log("✅ Ajout du nouveau message à la liste");
          const newMessages = [...prev, uiMessage];

          return newMessages;
        });

        // Si le message vient du contact, jouer le son de notification
        if (msg.conversation && msg.sender === "contact") {
          notificationService.playNotificationSound();

          // Afficher une notification push seulement si la fenêtre n'est pas au premier plan
          // ou si l'utilisateur n'est pas en train de regarder cette conversation
          if (document.hidden || !document.hasFocus()) {
            const messageText = msg.content || msg.caption || "Nouveau message";
            const conversationName =
              conversation?.name || conversation?.phone || "Contact";

            notificationService.showNotification(conversationName, {
              body: messageText,
              tag: `conversation-${msg.conversation}`,
              data: {
                conversationId: msg.conversation,
                messageId: msg._id,
              },
            });
          }
        }

        // Scroll vers le bas pour les nouveaux messages
        setTimeout(() => {
          scrollToBottom(true);
        }, 100);
      } else {
        // Si le message n'est pas pour la conversation actuelle, afficher une notification
        // Seulement si le message vient du contact (pas de l'utilisateur)

        if (msg.sender === "contact") {
          const messageText = msg.content || msg.caption || "Nouveau message";
          const conversationName =
            conversation?.name || conversation?.phone || "Contact";

          // Jouer le son de notification
          notificationService.playNotificationSound();

          // Afficher une notification push
          notificationService.showNotification(conversationName, {
            body: messageText,
            tag: `conversation-${msg.conversation}`,
            data: {
              conversationId: msg.conversation,
              messageId: msg._id,
            },
          });
        }
      }
    };

    // Écouter les mises à jour de statut des messages
    const handleMessageStatusUpdate = (update: unknown) => {
      // Vérifier que c'est bien un MessageStatusUpdate
      if (!update || typeof update !== "object") return;
      const statusUpdate = update as MessageStatusUpdate;

      // Vérifier si la mise à jour concerne la conversation actuelle
      if (statusUpdate.conversationId === conversation?.id) {
        setMessages((prev) =>
          prev.map((message) => {
            if (message.id === statusUpdate.messageId) {
              const updatedMessage = {
                ...message,
                status: statusUpdate.status,
              };
              // Mettre à jour le cache
              cacheService.updateMessageInCache(
                conversation.id,
                statusUpdate.messageId,
                { status: statusUpdate.status }
              );

              return updatedMessage;
            }
            return message;
          })
        );
      }
    };

    // Se connecter au socket et s'abonner aux événements
    const setupSocket = async () => {
      const socket = await socketService.connect();
      if (!socket) {
        console.warn("⚠️ Impossible de se connecter au socket");
        return;
      }

      console.log("✅ Socket connecté pour la conversation:", conversation?.id);

      // S'abonner aux événements en utilisant les méthodes du service
      socketService.on("new_message", handleNewMessage);
      socketService.on("message_status_update", handleMessageStatusUpdate);
      console.log("✅ Écouteurs socket configurés");
    };

    setupSocket();

    // Nettoyer les listeners au démontage ou changement de conversation
    return () => {
      console.log("🧹 Nettoyage des écouteurs socket");
      socketService.off("new_message", handleNewMessage);
      socketService.off("message_status_update", handleMessageStatusUpdate);
    };
  }, [
    conversation?.id,
    conversation?.name,
    conversation,
    mapAPIMessageToUI,
    scrollToBottom,
    onNewConversationFromSocket,
  ]);

  // Détecter le scroll vers le haut
  const handleScroll = () => {
    const container = messagesContainerRef.current;
    if (!container || isLoadingMore || !hasMoreMessages) return;
    // Si on est proche du haut (à moins de 200px), charger plus de messages
    if (container.scrollTop > 50 && container.scrollTop < 200) {
      const previousScrollHeight = container.scrollHeight;
      loadMoreMessages().then(() => {
        // Préserver la position de scroll après le chargement
        requestAnimationFrame(() => {
          if (container) {
            const newScrollHeight = container.scrollHeight;
            const scrollDifference = newScrollHeight - previousScrollHeight;
            container.scrollTop = scrollDifference;
          }
        });
      });
    }
  };

  useEffect(() => {
    // Ne scroll vers le bas que si on n'est pas en train de charger des messages anciens
    // et que ce n'est pas le chargement initial
    if (!isLoadingMore && !isLoadingInitial) {
      scrollToBottom();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, isLoadingMore, isLoadingInitial]);

  // Ajuster la hauteur du textarea automatiquement
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        120
      )}px`;
    }
  }, [message]);

  // Nettoyer les previews et URLs blob lors du démontage
  useEffect(() => {
    return () => {
      // Nettoyer les previews et URLs blob des attachments
      attachments.forEach((attachment) => {
        if (attachment.preview) {
          URL.revokeObjectURL(attachment.preview);
        }
        if (attachment.url && attachment.url.startsWith("blob:")) {
          URL.revokeObjectURL(attachment.url);
        }
      });

      // Nettoyer les URLs blob des messages
      messages.forEach((msg) => {
        if (msg.attachments) {
          msg.attachments.forEach((attachment) => {
            if (attachment.url && attachment.url.startsWith("blob:")) {
              URL.revokeObjectURL(attachment.url);
            }
          });
        }
      });
      // Nettoyer l'enregistrement en cours
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Timer pour l'enregistrement
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRecording && !isPaused) {
      interval = setInterval(() => {
        const elapsed = Math.floor(
          (Date.now() -
            recordingStartTimeRef.current -
            totalPausedTimeRef.current) /
            1000
        );
        setRecordingTime(elapsed);
      }, 100);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRecording, isPaused]);

  // Générer la forme d'onde audio
  useEffect(() => {
    if (isRecording && !isPaused && analyserRef.current) {
      const updateWaveform = () => {
        if (!analyserRef.current) return;

        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyserRef.current.getByteFrequencyData(dataArray);

        // Prendre quelques échantillons pour la forme d'onde
        const samples = 20;
        const step = Math.floor(bufferLength / samples);
        const waveform: number[] = [];

        for (let i = 0; i < samples; i++) {
          waveform.push(dataArray[i * step] / 255);
        }

        setAudioWaveform(waveform);
        animationFrameRef.current = requestAnimationFrame(updateWaveform);
      };

      updateWaveform();
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isRecording, isPaused]);

  const handleFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    inputType: "image" | "document"
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newAttachments: Attachment[] = files.map((file) => {
      let type: "image" | "video" | "document" = inputType;

      // Détecter automatiquement si c'est une image ou une vidéo
      if (inputType === "image") {
        if (file.type.startsWith("image/")) {
          type = "image";
        } else if (file.type.startsWith("video/")) {
          type = "video";
        }
      }

      const attachment: Attachment = {
        id: Date.now().toString() + Math.random(),
        file,
        type,
      };

      // Créer une preview pour les images et vidéos
      if (type === "image" || type === "video") {
        attachment.preview = URL.createObjectURL(file);
      }

      return attachment;
    });

    setAttachments([...attachments, ...newAttachments]);
    setIsAttachmentMenuOpen(false);

    // Réinitialiser l'input
    e.target.value = "";
  };

  const removeAttachment = (id: string) => {
    const attachment = attachments.find((a) => a.id === id);
    if (attachment?.preview) {
      URL.revokeObjectURL(attachment.preview);
    }
    if (attachment?.url && attachment.url.startsWith("blob:")) {
      URL.revokeObjectURL(attachment.url);
    }
    setAttachments(attachments.filter((a) => a.id !== id));
  };

  // Récupérer le compte WhatsApp actif
  const getActiveAccount = () => {
    const user = authService.getUser();
    if (!user || !user.accounts || user.accounts.length === 0) {
      return null;
    }
    const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
    const activeAccount =
      user.accounts.find((acc) => acc._id === activeAccountId) ||
      user.accounts.find((acc) => acc.active) ||
      user.accounts[0];
    return activeAccount;
  };

  // Récupérer l'utilisateur connecté
  const getCurrentUser = () => {
    return authService.getUser();
  };

  const handleSend = async (msg="") => {
    if (!conversation || (!message.trim() && attachments.length === 0 && !msg)) {
      return;
    }

    const account = getActiveAccount();
    if (!account || !account.token || !account.phone_id) {
      toast({
        title: "Erreur",
        description:
          "Aucun compte WhatsApp actif trouvé ou configuration incomplète.",
        variant: "destructive",
      });
      return;
    }

    const messageText = msg||message.trim();
    const messageId = Date.now().toString();
    const timestamp = new Date().toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    // Récupérer l'utilisateur connecté pour afficher son nom
    const currentUser = getCurrentUser();

    // Créer le message localement avec statut "sending"
    const newMessage: Message = {
      id: messageId,
      text: messageText,
      referal: null,
      sender: "user",
      timestamp,
      status: "sending",
      orderId: currentOrderId || "",
      attachments: attachments.length > 0 ? [...attachments] : undefined,
      userName: currentUser?.name,
      isAssistant: false,
      // Inclure le message en réponse si présent
      replyTo: replyToMessage
        ? {
            id: replyToMessage.id,
            text: replyToMessage.text,
            sender: replyToMessage.sender,
            messageId: replyToMessage.messageId,
            type: replyToMessage.type,
            mediaUrl: replyToMessage.mediaUrl,
          }
        : undefined,
    };

    setMessages([...messages, newMessage]);

    const currentMessage = messageText;
    const currentAttachments = [...attachments];
    const currentReplyTo = replyToMessage; // Garder une référence pour l'API
    setMessage("");
    setReplyToMessage(null); // Réinitialiser la réponse
    setAttachments([]);

    try {
      let graphResponse;
      let mediaId: string | undefined;

      // Si on a des attachments, envoyer les médias
      let mediaUrl: string | undefined;
      let mimeType: string | undefined;

      if (currentAttachments.length > 0) {
        // Pour l'instant, on gère un seul attachment à la fois
        const attachment = currentAttachments[0];

        // Upload le média vers Facebook Graph API
        const mediaResponse = await facebookGraphService.uploadMedia(
          account.phone_id,
          account.token,
          attachment.file!
        );
        mediaId = mediaResponse.id;

        // Récupérer l'URL du média et son mimeType depuis l'API Graph
        try {
          const mediaInfo = await facebookGraphService.getMediaInfo(
            mediaId,
            account.token
          );
          mediaUrl = mediaInfo.url;
          mimeType = mediaInfo.mime_type;
        } catch (error) {
          console.error(
            "Erreur lors de la récupération des infos du média:",
            error
          );
        }

        // Déterminer le type de média
        let mediaType: "image" | "video" | "document" | "audio" = "document";
        if (attachment.type === "image") {
          mediaType = "image";
        } else if (attachment.type === "video") {
          mediaType = "video";
        } else if (attachment.type === "audio") {
          mediaType = "audio";
        }

        // Normaliser le numéro de téléphone (enlever les espaces et le +)
        const normalizedPhone = conversation.phone
          .replace(/\s+/g, "")
          .replace(/^\+/, "");

        // Envoyer le message avec le média
        graphResponse = await facebookGraphService.sendMediaMessage(
          account.phone_id,
          account.token,
          normalizedPhone,
          mediaResponse.id,
          mediaType,
          currentMessage || undefined,
          replyToMessage?.messageId || ""
        );
      } else if (currentMessage) {
        // Normaliser le numéro de téléphone (enlever les espaces et le +)
        const normalizedPhone = conversation.phone
          .replace(/\s+/g, "")
          .replace(/^\+/, "");

        // Envoyer un message texte
        graphResponse = await facebookGraphService.sendTextMessage(
          account.phone_id,
          account.token,
          normalizedPhone,
          currentMessage,
          replyToMessage?.messageId || ""
        );
      } else {
        throw new Error("Aucun contenu à envoyer");
      }

      // Extraire l'ID du message depuis la réponse Graph API
      const messageIdFromGraph = graphResponse.messages[0]?.id;
      if (!messageIdFromGraph) {
        throw new Error("Aucun ID de message retourné par l'API Graph");
      }

      // Déterminer le type de message
      const messageType =
        currentAttachments.length > 0
          ? currentAttachments[0].type === "image"
            ? "image"
            : currentAttachments[0].type === "video"
            ? "video"
            : currentAttachments[0].type === "audio"
            ? "audio"
            : "document"
          : "text";

      // Récupérer l'ID de l'utilisateur connecté
      const user = authService.getUser();
      if (!user || !user._id) {
        throw new Error("Utilisateur non connecté");
      }

      // Sauvegarder le message dans la base de données
      const savedMessage = await messageService.createMessage({
        conversation: conversation.id,
        messageId: messageIdFromGraph,
        content: currentMessage || "",
        type: messageType,
        orderId: currentOrderId || "",
        mediaId: mediaId,
        mediaUrl: mediaUrl,
        caption:
          currentAttachments.length > 0 && currentMessage
            ? currentMessage
            : undefined,
        user: user._id,
        sender: "user",
        token: account.token,
        mimeType: mimeType,
        replyTo: replyToMessage
          ? {
              id: replyToMessage.id,
              text: replyToMessage.text,
              sender: replyToMessage.sender,
              messageId: replyToMessage.messageId,
              type: replyToMessage.type,
              mediaUrl: replyToMessage.mediaUrl,
            }
          : undefined,
      });

      // Mettre à jour le message avec le statut "sent"
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === messageId) {
            const updatedMessage = {
              ...msg,
              id: savedMessage._id,
              orderId: savedMessage.orderId,
              status: "sent" as const,
            };
            // Ajouter le message au cache immédiatement
            if (conversation?.id) {
              cacheService.addMessageToCache(conversation.id, updatedMessage);
            }

            return updatedMessage;
          }
          return msg;
        })
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de l'envoi du message";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });

      // Retirer le message en erreur du cache et de la liste
      if (conversation?.id) {
        cacheService.removeMessageFromCache(conversation.id, messageId);
      }
      setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Ctrl+Enter ou Cmd+Enter : aller à la ligne (comportement par défaut)
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      // Laisser le comportement par défaut (aller à la ligne)
      return;
    }
    // Shift+Enter : aller à la ligne (comportement par défaut)
    if (e.key === "Enter" && e.shiftKey) {
      // Laisser le comportement par défaut (aller à la ligne)
      return;
    }
    // Enter seul : envoyer le message
    if (e.key === "Enter") {
      e.preventDefault();
      handleSend();
    }
  };

  const handleEmojiSelect = (emoji: string) => {
    setMessage((prev) => prev + emoji);
    setIsEmojiPickerOpen(false);
    // Focus sur le textarea après l'ajout de l'emoji
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);
  };

  const wait = (ms) => {
    return new Promise((resolve) => setTimeout(resolve, ms));
  };

  // Gérer la sélection d'un produit du catalogue
  const handleProductSelect = async (product: Product, isCatalog = false) => {
    if (!conversation) return;

    const account = getActiveAccount();
    if (!account || !account.token || !account.phone_id) {
      toast({
        title: "Erreur",
        description: "Compte WhatsApp non disponible",
        variant: "destructive",
      });
      return;
    }

    setIsCatalogPickerOpen(false);

    try {
      for (const [index, response] of (product.responses || []).entries()) {
        // Créer un message avec les informations du produit
        const productMessage = response.value;

        // Normaliser le numéro de téléphone
        const normalizedPhone = conversation.phone
          .replace(/\s+/g, "")
          .replace(/^\+/, "");
        let graphResponse = null;
        let mediaId: string | undefined;

        const messageId = `temp-${index}-${Date.now()}`;
        const user = getCurrentUser();
        if (!user) return;

        // Créer le message dans l'interface
        const newMessage: Message = {
          id: messageId,
          text: productMessage,
          sender: "user",
          attachments: response.image
            ? [
                {
                  id: response.image || "",
                  url: response.image || "",
                  type: "image",
                },
              ]
            : [],
          code:
            response.code ||
            (index == product.responses.length - 1 && product.code
              ? product.code
              : "") ||
            "",
          timestamp: new Date().toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          userName: user.name,
          status: "sending",
        };

        setMessages((prev) => [...prev, newMessage]);

        if (response.image) {
          const mediaResponse = await messageService.getMedia(
            response.image,
            account.phone_id,
            account.token
          );
          mediaId = mediaResponse.mediaId;
          graphResponse = await facebookGraphService.sendMediaMessage(
            account.phone_id,
            account.token,
            normalizedPhone,
            mediaId,
            "image",
            productMessage
          );
        } else {
          graphResponse = await facebookGraphService.sendTextMessage(
            account.phone_id,
            account.token,
            normalizedPhone,
            productMessage
          );
        }

        // Sauvegarder le message dans la base de données
        const savedMessage = await messageService.createMessage({
          conversation: conversation.id,
          messageId: graphResponse.messages[0].id,
          content: productMessage,
          mediaUrl: response.image || "",
          code:
            response.code ||
            (index == product.responses.length - 1 && product.code
              ? product.code
              : "") ||
            "",
          type: response.image ? "image" : "text",
          user: user._id,
          sender: "user",
          token: account.token,
        });

        // Mettre à jour le message avec le statut "sent"
        setMessages((prev) =>
          prev.map((msg) => {
            if (msg.id === messageId) {
              const updatedMessage = {
                ...msg,
                id: savedMessage._id,
                status: "sent" as const,
                user: user,
              };
              if (conversation?.id) {
                cacheService.addMessageToCache(conversation.id, updatedMessage);
              }
              return updatedMessage;
            }
            return msg;
          })
        );

        if (!isCatalog && product) {
          uppdateConversationLastProduct(conversation.id, product._id);
        }
        await wait(700);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Erreur lors de l'envoi du produit";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  // Gérer l'envoi de tout le catalogue
  const handleSendAllCatalog = async (catalogProducts: Product[]) => {
    if (!conversation || catalogProducts.length === 0) return;

    const account = getActiveAccount();
    if (!account || !account.token || !account.phone_id) {
      toast({
        title: "Erreur",
        description: "Compte WhatsApp non disponible",
        variant: "destructive",
      });
      return;
    }

    setIsCatalogPickerOpen(false);

    try {
      const user = getCurrentUser();
      if (!user) return;
      // Envoyer chaque produit comme un message séparé
      for (const product of catalogProducts) {
        if (product.responses?.find((v) => v.image))
          await handleProductSelect(
            { ...product, responses: product.responses.filter((v) => v.image) },
            true
          );
      }

      toast({
        title: "Succès",
        description: `Catalogue envoyé (${catalogProducts.length} produits)`,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Erreur lors de l'envoi du catalogue";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  // Fonction pour extraire les URLs d'un texte
  const extractUrls = (text: string): string[] => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const matches = text.match(urlRegex);
    return matches || [];
  };

  // Fonction pour parser le markdown simple (gras avec *texte*) et rendre les liens cliquables
  const parseMarkdown = (text: string) => {
    // Échapper le HTML existant pour éviter les injections
    const escapeHtml = (str: string) => {
      return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    };

    // D'abord, remplacer les URLs par des liens cliquables
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const processedText = text.replace(urlRegex, (url) => {
      return `<a href="${escapeHtml(
        url
      )}" target="_blank" rel="noopener noreferrer" class="text-blue-400 hover:text-blue-300 underline">${escapeHtml(
        url
      )}</a>`;
    });

    // Traiter le markdown sur le texte traité
    let result = "";
    let i = 0;

    while (i < processedText.length) {
      // Chercher *texte* (simple étoile pour le gras)
      if (
        processedText[i] === "*" &&
        (i === 0 || processedText[i - 1] !== "*") &&
        (i === processedText.length - 1 || processedText[i + 1] !== "*")
      ) {
        const endIndex = processedText.indexOf("*", i + 1);
        if (
          endIndex !== -1 &&
          (endIndex === processedText.length - 1 ||
            processedText[endIndex + 1] !== "*")
        ) {
          const content = processedText.substring(i + 1, endIndex);
          if (content.trim().length > 0) {
            // Vérifier si le contenu contient déjà un lien HTML
            if (content.includes("<a ")) {
              // Si oui, ne pas échapper le HTML, juste ajouter le strong
              result += `<strong>${content}</strong>`;
            } else {
              result += `<strong>${escapeHtml(content)}</strong>`;
            }
            i = endIndex + 1;
            continue;
          }
        }
      }

      // Caractère normal
      result += processedText[i];
      i++;
    }

    // Préserver les sauts de ligne
    result = result.replace(/\n/g, "<br />");

    return result;
  };

  // Fonctions pour l'enregistrement vocal
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Créer le contexte audio pour la forme d'onde
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      source.connect(analyser);

      // Créer le MediaRecorder avec un format accepté par WhatsApp Business API
      // Formats acceptés: audio/aac, audio/mp4, audio/mpeg, audio/amr, audio/ogg, audio/opus
      let mimeType = "audio/webm"; // Par défaut
      if (MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")) {
        mimeType = "audio/ogg;codecs=opus";
      } else if (MediaRecorder.isTypeSupported("audio/ogg")) {
        mimeType = "audio/ogg";
      } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
        mimeType = "audio/mp4";
      } else if (MediaRecorder.isTypeSupported("audio/webm")) {
        mimeType = "audio/webm";
      }

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: mimeType,
      });
      mediaRecorderRef.current = mediaRecorder;

      const chunks: Blob[] = [];
      setAudioChunks(chunks);

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
          setAudioChunks([...chunks]);
        }
      };

      mediaRecorder.onstop = () => {
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: mediaRecorder.mimeType });
          setAudioBlob(blob);
        }
      };

      mediaRecorder.start();
      recordingStartTimeRef.current = Date.now();
      totalPausedTimeRef.current = 0;
      pausedTimeRef.current = 0;
      setIsRecording(true);
      setIsPaused(false);
      setRecordingTime(0);
    } catch (error) {
      console.error("Erreur lors de l'accès au microphone:", error);
      alert(
        "Impossible d'accéder au microphone. Veuillez vérifier les permissions."
      );
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && isRecording && !isPaused) {
      mediaRecorderRef.current.pause();
      pausedTimeRef.current = Date.now();
      setIsPaused(true);
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && isRecording && isPaused) {
      mediaRecorderRef.current.resume();
      totalPausedTimeRef.current += Date.now() - pausedTimeRef.current;
      setIsPaused(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && streamRef.current) {
      mediaRecorderRef.current.stop();
      streamRef.current.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
      setIsPaused(false);
    }
  };

  const cancelRecording = () => {
    stopRecording();
    setAudioBlob(null);
    setAudioChunks([]);
    setRecordingTime(0);
    setAudioWaveform([]);
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  };

  const sendVoiceMessage = async () => {
    if (!conversation) {
      return;
    }

    const account = getActiveAccount();
    if (!account || !account.token || !account.phone_id) {
      toast({
        title: "Erreur",
        description:
          "Aucun compte WhatsApp actif trouvé ou configuration incomplète.",
        variant: "destructive",
      });
      return;
    }

    // Attendre que le blob soit disponible
    let blobToSend = audioBlob;
    if (!blobToSend && audioChunks.length > 0) {
      const mimeType = mediaRecorderRef.current?.mimeType || "audio/webm";
      blobToSend = new Blob(audioChunks, { type: mimeType });
    }

    if (!blobToSend) {
      return;
    }

    const duration = recordingTime;

    const recordedMimeType = (
      mediaRecorderRef.current?.mimeType ||
      blobToSend.type ||
      ""
    )?.toLowerCase();

    const createFileFromBlob = (type: string, extension: string) =>
      new File([blobToSend], `voice-message-${Date.now()}.${extension}`, {
        type,
      });

    let fileExtension = "ogg";
    let mimeType = "audio/ogg";
    let fileToUpload: File;
    let previewSource: Blob = blobToSend;

    if (recordedMimeType.includes("ogg") || recordedMimeType.includes("opus")) {
      fileExtension = "ogg";
      mimeType = "audio/ogg";
      fileToUpload = createFileFromBlob(mimeType, fileExtension);
    } else if (recordedMimeType.includes("mp4")) {
      fileExtension = "mp4";
      mimeType = "audio/mp4";
      fileToUpload = createFileFromBlob(mimeType, fileExtension);
    } else if (recordedMimeType.includes("aac")) {
      fileExtension = "aac";
      mimeType = "audio/aac";
      fileToUpload = createFileFromBlob(mimeType, fileExtension);
    } else if (
      recordedMimeType.includes("mpeg") ||
      recordedMimeType.includes("mp3")
    ) {
      fileExtension = "mp3";
      mimeType = "audio/mpeg";
      fileToUpload = createFileFromBlob(mimeType, fileExtension);
    } else if (recordedMimeType.includes("amr")) {
      fileExtension = "amr";
      mimeType = "audio/amr";
      fileToUpload = createFileFromBlob(mimeType, fileExtension);
    } else {
      try {
        fileToUpload = await convertBlobToMp3(blobToSend);
        mimeType = fileToUpload.type;
        fileExtension = "mp3";
        previewSource = fileToUpload;
      } catch (conversionError) {
        console.error(
          "Conversion audio vers MP3 impossible, envoi du format d'origine:",
          conversionError
        );
        mimeType = recordedMimeType || "audio/webm";
        fileExtension = mimeType.split("/")[1] || "webm";
        fileToUpload = createFileFromBlob(mimeType, fileExtension);
      }
    }

    const generatedWaveform =
      audioWaveform && audioWaveform.length > 0
        ? [...audioWaveform]
        : undefined;

    const audioAttachment: Attachment = {
      id: Date.now().toString(),
      file: fileToUpload,
      type: "audio",
      duration: duration,
      preview: URL.createObjectURL(previewSource),
      waveform: generatedWaveform,
    };

    if (audioAttachment.waveform?.length) {
      waveformCache.set(audioAttachment.id, audioAttachment.waveform);
    }

    const messageId = Date.now().toString();
    const timestamp = new Date().toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    // Récupérer l'utilisateur connecté pour afficher son nom
    const currentUser = getCurrentUser();

    const newMessage: Message = {
      id: messageId,
      text: "",
      sender: "user",
      timestamp,
      status: "sending",
      attachments: [audioAttachment],
      userName: currentUser?.name,
      isAssistant: false,
    };

    setMessages([...messages, newMessage]);

    // Ajouter le message au cache immédiatement
    if (conversation?.id) {
      cacheService.addMessageToCache(conversation.id, newMessage);
    }

    const currentBlob = blobToSend;
    setAudioBlob(null);
    setAudioChunks([]);
    setRecordingTime(0);
    setAudioWaveform([]);

    try {
      // Upload le média audio vers Facebook Graph API
      const mediaResponse = await facebookGraphService.uploadMedia(
        account.phone_id,
        account.token,
        fileToUpload
      );

      // Récupérer l'URL du média et son mimeType depuis l'API Graph
      let mediaUrl: string | undefined;
      let mimeType: string | undefined;
      try {
        const mediaInfo = await facebookGraphService.getMediaInfo(
          mediaResponse.id,
          account.token
        );
        mediaUrl = mediaInfo.url;
        mimeType = mediaInfo.mime_type;
      } catch (error) {
        console.error(
          "Erreur lors de la récupération des infos du média:",
          error
        );
      }

      // Normaliser le numéro de téléphone (enlever les espaces et le +)
      const normalizedPhone = conversation.phone
        .replace(/\s+/g, "")
        .replace(/^\+/, "");

      // Envoyer le message audio
      const graphResponse = await facebookGraphService.sendMediaMessage(
        account.phone_id,
        account.token,
        normalizedPhone,
        mediaResponse.id,
        "audio"
      );

      // Extraire l'ID du message depuis la réponse Graph API
      const messageIdFromGraph = graphResponse.messages[0]?.id;
      if (!messageIdFromGraph) {
        throw new Error("Aucun ID de message retourné par l'API Graph");
      }

      // Récupérer l'ID de l'utilisateur connecté
      const user = authService.getUser();
      if (!user || !user._id) {
        throw new Error("Utilisateur non connecté");
      }

      // Sauvegarder le message dans la base de données
      const savedMessage = await messageService.createMessage({
        conversation: conversation.id,
        messageId: messageIdFromGraph,
        content: "",
        type: "audio",
        mediaId: mediaResponse.id,
        mediaUrl: mediaUrl,
        user: user._id,
        sender: "user",
        token: account.token,
        mimeType: mimeType,
      });

      // Mettre à jour le message avec le statut "sent"
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === messageId) {
            const updatedMessage = {
              ...msg,
              id: savedMessage._id,
              status: "sent" as const,
            };

            // Mettre à jour le cache avec le message final
            if (conversation?.id) {
              cacheService.updateMessageInCache(
                conversation.id,
                savedMessage._id,
                { status: "sent" }
              );
            }

            return updatedMessage;
          }
          return msg;
        })
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de l'envoi du message vocal";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });

      // Retirer le message en erreur du cache et de la liste
      if (conversation?.id) {
        cacheService.removeMessageFromCache(conversation.id, messageId);
      }
      setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
    }
  };

  const handleMicClick = () => {
    if (message.trim() || attachments.length > 0) {
      // Si il y a du texte ou des pièces jointes, ne pas démarrer l'enregistrement
      return;
    }

    if (!isRecording) {
      startRecording();
    }
  };

  // Fonction pour gérer le clic sur "Créer une commande"
  const handleCreateOrderClick = async (
    msg: Message,
    isMsg: boolean = false
  ) => {
    if (!conversation) return;
    if (isMsg) setSelectedMessageForOrder(msg);
    setCurrentOrder(null);
    setCurrentOrderId("");

    // Extraire les informations de commande depuis le message
    const orderInfo = extractOrderInfo(msg.text);
    // Utiliser les informations du contact comme valeurs par défaut
    // Nom du client : utiliser celui détecté, sinon le nom du contact
    setClientName(conversation.name || "");

    // Téléphone : utiliser celui détecté, sinon le téléphone du contact
    setClientPhone("+" + conversation.phone || "");
    setSecondPhone(secondPhone || orderInfo?.phone || "");

    // Adresse/zone: privilégier les infos déjà résolues sur la conversation
    setDeliveryAddress(
      conversation.deliveryAdressText || orderInfo?.address || ""
    );
    setZone(conversation.deliveryZone || "");

    setDeliveryDate(checkDay(jours[new Date().getDay() - 1])?.activeDay);
    setOrderType("order");
    // Frais de livraison
    setDeliveryFee(deliveryFee || orderInfo?.deliveryFee || 0);

    // Calculer le total initial depuis les prix extraits

    // Charger les produits depuis les boutiques du compte actif
    let items = [];
    if (orderInfo?.products && isMsg) {
      items = await parseAndMatchProducts(orderInfo?.products, products);

      if (items.length) setOrderItems(items);
      setOrderTotal(orderTotal || orderInfo?.total || 0);
    }

    if (conversation.lastProduct && !items.length) {
      const product = products.find((v) => v._id == conversation.lastProduct);
      if (product)
        setOrderItems(
          orderItems.length
            ? orderItems
            : [
                {
                  product: product._id,
                  price: parseInt(product.min_price || "0"),
                  quantity: 1,
                  code: product.code,
                  name: product.name,
                },
              ]
        );
      setOrderTotal(parseInt(product?.min_price || "0"));
    }

    setOrderDialogOpen(true);
  };

  // Pré-remplit le formulaire de commande inline à partir d'un brouillon IA,
  // puis l'ouvre pour validation/modification par l'agent humain.
  const openDraftFromBanner = (draft: ApiOrderDraft) => {
    if (!conversation) return;
    setCurrentOrder(null);
    setCurrentOrderId("");
    setSelectedMessageForOrder(null);
    setClientName(draft.clientName || conversation.name || "");
    setClientPhone(
      draft.clientPhone || (conversation.phone ? "+" + conversation.phone : "")
    );
    setSecondPhone("");
    setDeliveryAddress(
      draft.deliveryAddress || conversation.deliveryAdressText || ""
    );
    setZone(draft.zone || conversation.deliveryZone || "");
    setDeliveryFee(draft.deliveryFee || 0);
    if (draft.deliveryDate) setDeliveryDate(draft.deliveryDate);
    setOrderNote(draft.note || "");
    setOrderType(draft.orderType || "order");
    setOrderItems(
      draft.items.map((i) => ({
        product: i.productId,
        quantity: i.quantity,
        price: i.price,
        name: i.name,
      }))
    );
    setOrderTotal(draft.subtotal || draft.total || 0);
    setOrderDialogOpen(true);
  };

  async function parseAndMatchProducts(
    orderProducts: any[],
    productList: Product[]
  ): Promise<Array<{ product: string; quantity: number; price: number }>> {
    // 2️⃣ Préparer Fuse.js pour le fuzzy search
    const fuse = new Fuse(
      productList.map((p) => ({
        productId: p._id,
        name: p.name,
        price: parseInt(p.min_price || "0"),
      })),
      {
        keys: ["name"],
        threshold: 0.7,
      }
    );

    // 3️⃣ Faire le matching
    const matchedProducts = orderProducts.map((orderProd) => {
      const result = fuse.search(orderProd?.product);
      if (result.length > 0) {
        const item = result[0].item;
        return {
          product: item.productId,
          quantity: orderProd?.quantity || 1,
          price: item.price,
        };
      } else {
        return {
          product: orderProd?.product, // si non trouvé, on garde le nom
          quantity: orderProd.quantity || 1,
          price: 0,
        };
      }
    });

    return matchedProducts;
  }

  // Fonction pour voir une commande existante
  const handleViewOrder = async (orderId: string) => {
    try {
      const response = await orderService.getOrder(orderId);
      setCurrentOrder(response.data);
      setSelectedMessageForOrder(null);

      // Pré-remplir les champs avec les données de la commande
      setClientPhone(response.data.clientPhone || "");
      setSecondPhone(response.data.secondPhone || "");
      setOrderNote(response.data.orderNote || "");
      setClientName(response.data.clientName || "");
      setDeliveryAddress(response.data.deliveryAddress || "");
      setDeliveryFee(response.data.deliveryFee || 0);
      setZone(response.data.zone || "");
      setOrderType(response.data.orderType || "order");

      // Date de livraison : utiliser celle de la commande ou la date du jour par défaut
      if (response.data.deliveryDay) {
        setDeliveryDate(response.data.deliveryDay); // Extraire seulement la date (YYYY-MM-DD)
      } else {
        const today = new Date();
        setDeliveryDate(today.toISOString());
      }
      // Calculer le sous-total (total - frais de livraison)
      const subtotal = response.data.total - (response.data.deliveryFee || 0);
      setOrderTotal(subtotal);

      // Convertir les items de la commande
      const productsInfo = JSON.parse(
        response.data?.productsInfo || "[]"
      ) as Array<{
        productId: string;
        productName: string;
        quantity: number;
        price: number;
        total: number;
      }>;
      const items = productsInfo.map((item) => ({
        product: item.productId,
        quantity: item.quantity,
        price: item.price,
      }));
      setOrderItems(items);

      setOrderDialogOpen(true);
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de charger la commande",
        variant: "destructive",
      });
    }
  };

  // Fonction pour créer une commande
  const handleCreateOrder = async () => {
    if (!conversation) {
      toast({
        title: "Erreur",
        description: "Informations manquantes",
        variant: "destructive",
      });
      return;
    }

    if (orderTotal < 0) {
      toast({
        title: "Erreur",
        description: "Le montant total doit être supérieur à 0",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingOrder(true);
    try {
      const total = orderTotal + deliveryFee;

      // Récupérer le compte actif
      const account = getActiveAccount();
      if (!account || !account._id) {
        toast({
          title: "Erreur",
          description: "Aucun compte WhatsApp actif trouvé",
          variant: "destructive",
        });
        setIsCreatingOrder(false);
        return;
      }

      // Formater les informations des produits en tableau stringifié
      const productsInfo = orderItems.map((item) => {
        const product = products.find((p) => p._id === item.product);
        return {
          productId: item.product,
          productName: product?.name || item.name || "Produit inconnu",
          quantity: item.quantity,
          price: item.price,
          total: item.price * item.quantity,
          code: item.code || product.code,
        };
      });
      const productsInfoString = JSON.stringify(productsInfo);

      const orderData: CreateOrderRequest = {
        conversation: conversation.id,
        message: selectedMessageForOrder?.id || "",
        account: account._id,
        items: orderItems,
        productsInfo: productsInfoString,
        total,
        deliveryAddress: deliveryAddress || undefined,
        deliveryFee: deliveryFee || undefined,
        clientPhone: clientPhone || undefined,
        secondPhone,
        clientName: clientName || undefined,
        deliveryDate: deliveryDate || undefined,
        orderNote,
        zone,
        orderType: orderType || (total <= 10 ? "rechange" : "order"),
        canal: account.canal
      };

      const response = await orderService.createOrder(orderData);

      setCurrentOrderId(response.data?._id);

      sendOrderToClient(orderData);
      setNewOrder(orderData);

      // Mettre à jour le message avec l'ID de la commande
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === selectedMessageForOrder?.id
            ? { ...msg, orderId: response.data._id }
            : msg
        )
      );

      // Mettre à jour la map des commandes
      setMessageOrders((prev) => {
        const newMap = new Map(prev);
        newMap.set(selectedMessageForOrder?.id, response.data._id);
        return newMap;
      });

      toast({
        title: "Succès",
        description: "Commande créée et envoyée au client avec succès",
      });

      // Notifier la création de la commande pour incrémenter le compteur
      if (onOrderCreated) {
        onOrderCreated(conversation.id);
      }

      // La commande est créée : supprimer le brouillon IA associé (backend).
      orderDraftService.deleteDraft(conversation.id).catch((e) => {
        console.error("deleteDraft", e);
      });

      setOrderDialogOpen(false);
      resetOrderForm();
    } catch (error) {
      toast({
        title: "Erreur",
        description:
          error instanceof Error
            ? error.message
            : "Impossible de créer la commande",
        variant: "destructive",
      });
    } finally {
      setIsCreatingOrder(false);
    }
  };

  // Fonction pour envoyé la commande créer au client
  const sendOrderToClient = async (
    order: CreateOrderRequest | UpdateOrderRequest
  ) => {
    const lines: string[] = [];

    // Ligne 1: Adresse
    if (order.deliveryAddress) {
      lines.push(order.deliveryAddress);
    }

    // Ligne 2: Produits et quantité (format: 2 Duo + 3 Autre)
    if (order.productsInfo) {
      try {
        const products = JSON.parse(order.productsInfo) as Array<{
          productId: string;
          productName: string;
          quantity: number;
          price: number;
          total: number;
        }>;

        if (products && products.length > 0) {
          const productsLine = products
            .map((p) => `${p.quantity} ${p.productName}`)
            .join(" + ");
          lines.push(productsLine);
        }
      } catch (error) {
        console.error("Erreur lors du parsing des produits:", error);
      }
    }

    // Ligne 3: Montant total
    lines.push(order.total + "F");

    // Ligne 4: Numéros de téléphone
    const phones: string[] = [];
    if (order.secondPhone || order.clientPhone) {
      phones.push(order.secondPhone.trim() || order.clientPhone);
    }

    if (phones.length > 0) {
      lines.push(phones.join(" / "));
    }

    // Ligne 5: Note (si elle existe)
    if (order.orderNote) {
      lines.push(order.orderNote);
    }

    const textToCopy = lines.join("\n");
    setMessage(textToCopy);
    setAttachments([]);
    setSentRefresh(true);
    if(order.deliveryAddress?.toLowerCase()=="appeler" ||order.deliveryAddress?.toLowerCase()=="appelez") {
      setTimeout(()=>{
        handleSend("Dans quel quartier souhaitez-vous être livré ?")
      },5000)
    }
  };

  // Fonction pour mettre à jour une commande
  const handleUpdateOrder = async () => {
    if (!currentOrder) {
      toast({
        title: "Erreur",
        description: "Commande introuvable",
        variant: "destructive",
      });
      return;
    }

    if (orderTotal < 0) {
      toast({
        title: "Erreur",
        description: "Le montant total doit être supérieur à 0",
        variant: "destructive",
      });
      return;
    }
    setCurrentOrderId(currentOrder._id);

    setIsUpdatingOrder(true);
    try {
      const total = orderTotal + deliveryFee;

      // Formater les informations des produits en tableau stringifié
      const productsInfo = orderItems.map((item) => {
        const product = products.find((p) => p._id === item.product);
        return {
          productId: item.product,
          productName: product?.name || item.name || "Produit inconnu",
          quantity: item.quantity,
          price: item.price,
          total: item.price * item.quantity,
          code: item.code || product?.code,
        };
      });
      const productsInfoString = JSON.stringify(productsInfo);

      const updateData: UpdateOrderRequest = {
        items: orderItems,
        productsInfo: productsInfoString,
        total,
        deliveryAddress: deliveryAddress || undefined,
        deliveryFee: deliveryFee || undefined,
        deliveryDate: deliveryDate || undefined,
        clientPhone: clientPhone || undefined,
        secondPhone,
        clientName: clientName || undefined,
        orderNote,
        zone,
        orderType,
      };

      if (
        currentOrder.status == "delivered" ||
        ((currentOrder.status == "canceled" ||
          currentOrder.status == "progress") &&
          currentOrder.deliveryDay != deliveryDate)
      ) {
        if (total <= 10) {
          updateData.driver = currentOrder.driver?._id.toString();
          updateData.status = "accepted";
          updateData.orderType = "rechange";
        } else {
          updateData.status = "pending";
        }
        const account = getActiveAccount();

        updateData.account = currentOrder.account;
        updateData.conversation = currentOrder.conversation;
        updateData.canal = account.canal;

        const response = await orderService.createOrder(
          updateData as CreateOrderRequest
        );
        setCurrentOrderId(response.data?._id);
      } else {
        if (currentOrder.status == "canceled") {
          updateData.status = "accepted";
        }
        await orderService.updateOrder(currentOrder._id, updateData);
      }
      sendOrderToClient(updateData);
      setNewOrder(updateData);

      toast({
        title: "Succès",
        description: "Commande mise à jour avec succès",
      });

      setOrderDialogOpen(false);
      resetOrderForm();
    } catch (error) {
      toast({
        title: "Erreur",
        description:
          error instanceof Error
            ? error.message
            : "Impossible de mettre à jour la commande",
        variant: "destructive",
      });
    } finally {
      setIsUpdatingOrder(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!currentOrder) {
      toast({
        title: "Erreur",
        description: "Commande introuvable",
        variant: "destructive",
      });
      return;
    }

    setIsCancellingOrder(true);
    try {
      await orderService.updateOrder(currentOrder._id, {
        status: "canceled",
        zone: zone || currentOrder.zone || "",
        orderType: orderType || currentOrder.orderType,
        deliveryAddress: deliveryAddress || undefined,
        deliveryFee: deliveryFee || undefined,
        deliveryDate: deliveryDate || undefined,
        clientPhone: clientPhone || undefined,
        secondPhone,
        clientName: clientName || undefined,
        orderNote,
      });

      toast({
        title: "Succès",
        description: "Commande annulée avec succès",
      });

      setCurrentOrder((prev) =>
        prev ? { ...prev, status: "canceled" } : prev
      );
      setOrderDialogOpen(false);
      resetOrderForm();
    } catch (error) {
      toast({
        title: "Erreur",
        description:
          error instanceof Error
            ? error.message
            : "Impossible d'annuler la commande",
        variant: "destructive",
      });
    } finally {
      setIsCancellingOrder(false);
    }
  };

  // Fonction pour réinitialiser le formulaire de commande
  const resetOrderForm = () => {
    setOrderItems([]);
    setDeliveryAddress("");
    setZone("");
    setDeliveryFee(0);
    // Réinitialiser à la date du jour
    const today = new Date();
    setDeliveryDate(today.toISOString().split("T")[0]);
    setOrderTotal(0);
    setProductSearchQuery("");
    setClientPhone("");
    setOrderNote("");
    setSecondPhone("");
    setClientName("");
    setCurrentOrder(null);
    setSelectedMessageForOrder(null);
  };

  const handleRemoveFromOrders = async () => {
    if (!conversation?.id) return;

    try {
      await conversationService.updateConversation(conversation.id, {
        isOrder: 0,
      } as unknown as {
        unreadCount?: number;
        status?: string;
        tags?: string;
        [key: string]: string | number | undefined;
      });

      onConversationOrderToggle?.(conversation.id, false);

      toast({
        title: "Succès",
        description: "La conversation a été retirée des commandes",
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description:
          error instanceof Error
            ? error.message
            : "Impossible de retirer la conversation des commandes",
        variant: "destructive",
      });
    }
  };

  if (!conversation) {
    return (
      <div className="flex-1 flex items-center justify-center bg-chat-bg">
        <div className="text-center">
          <MessageCircleIcon className="h-24 w-24 text-muted-foreground mx-auto mb-4" />
          <p className="text-xl text-muted-foreground">
            Sélectionnez une conversation pour commencer
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${
        isMobile ? " position-fixed w-full" : "flex-1"
      } flex flex-col bg-chat-bg `}
    >
      {/* Chat Header */}
      <div
        className={`bg-chat-header p-3 flex items-center gap-3`}
        style={
          isMobile ? { position: "fixed", left: 0, right: 0, zIndex: 1 } : {}
        }
      >
        {/* Bouton retour sur mobile */}
        {isMobile && onBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="text-white hover:bg-white/10 flex-shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
        )}
        <Avatar className="h-10 w-10 flex-shrink-0">
          <AvatarFallback className="bg-primary text-primary-foreground">
            {conversation.name?.substring(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-white truncate">
            {conversation.name}
          </h3>
          <p className="text-sm text-white/70 truncate">
            +{conversation.phone}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <AIToggle
            conversationId={conversation?.id}
            aiEnabled={conversation?.aiEnabled}
          />
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10"
          >
            <Search className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10"
            onClick={() => handleCreateOrderClick(messages?.[0])}
          >
            <ShoppingCartIcon className="h-5 w-5" />
          </Button>
          {conversation && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-white hover:bg-white/10"
                  >
                    <MoreVertical className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                  <DropdownMenuSeparator />

                  {/* Menu Étiquettes */}
                  {tags.length > 0 ? (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        <TagIcon className="mr-2 h-4 w-4" />
                        Étiquettes
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent>
                        {tags.map((tag) => {
                          const isTagged =
                            conversationTags?.includes(tag.name) || false;
                          return (
                            <DropdownMenuCheckboxItem
                              key={tag.id}
                              checked={isTagged}
                              onCheckedChange={() => {
                                setConversationTags(
                                  isTagged
                                    ? conversationTags.filter(
                                        (v) => v != tag.name
                                      )
                                    : conversationTags.concat([tag.name])
                                );
                                onTagConversation(conversation.id, tag.id);
                              }}
                              className="flex items-center gap-2"
                            >
                              <div
                                className="h-3 w-3 rounded-full"
                                style={{
                                  backgroundColor: tag.color || "#4ECDC4",
                                }}
                              />
                              {tag.name}
                            </DropdownMenuCheckboxItem>
                          );
                        })}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  ) : (
                    <DropdownMenuItem disabled>
                      <TagIcon className="mr-2 h-4 w-4" />
                      Aucune étiquette disponible
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator />
                  {conversation.isOrder && (
                    <DropdownMenuItem onClick={handleRemoveFromOrders}>
                      <ShoppingCart className="mr-2 h-4 w-4" />
                      Retirer des commandes
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setShowDeleteDialog(true)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Supprimer
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Dialog de confirmation de suppression */}
              <AlertDialog
                open={showDeleteDialog}
                onOpenChange={setShowDeleteDialog}
              >
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Supprimer la conversation
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Êtes-vous sûr de vouloir supprimer la conversation avec{" "}
                      <strong>{conversation.name}</strong> ? Cette action est
                      irréversible.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        onDeleteConversation(conversation.id);
                        setShowDeleteDialog(false);
                      }}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Supprimer
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div
        ref={messagesContainerRef}
        className={`${
          isMobile ? "pt-20 pb-20" : ""
        } flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-1`}
        onScroll={handleScroll}
      >
        {/* Indicateur de chargement initial */}
        {isLoadingInitial && (
          <div className="flex justify-center items-center h-full">
            <div className="flex items-center gap-2 text-muted-foreground">
              <div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>Chargement des messages...</span>
            </div>
          </div>
        )}

        {/* Indicateur de chargement en haut */}
        {!isLoadingInitial && isLoadingMore && (
          <div className="flex justify-center py-2">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>Chargement des messages...</span>
            </div>
          </div>
        )}

        {/* Message indiquant qu'il n'y a plus de messages */}
        {!isLoadingInitial && !hasMoreMessages && visibleMessages.length > 10 && (
          <div className="flex justify-center py-2">
            <span className="text-xs text-muted-foreground">
              Aucun message plus ancien
            </span>
          </div>
        )}

        {/* Message vide */}
        {!isLoadingInitial && visibleMessages.length === 0 && (
          <div className="flex justify-center items-center h-full">
            <span className="text-muted-foreground">Aucun message</span>
          </div>
        )}

        {!isLoadingInitial &&
          visibleMessages.map((msg, index) => {
            // Pour l'instant, on affiche le séparateur seulement pour le premier message
            const showDateSeparator = index === 0;

            return (
              <div
                key={msg.id}
                ref={(el) => {
                  if (el) {
                    messageRefs.current.set(msg.id, el);
                  } else {
                    messageRefs.current.delete(msg.id);
                  }
                }}
              >
                {showDateSeparator && (
                  <div className="flex justify-center my-4">
                    <span className="text-xs text-muted-foreground bg-chat-bg px-2 py-1 rounded-full">
                      {new Date().toLocaleDateString("fr-FR", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      })}
                    </span>
                  </div>
                )}
                <SwipeableMessage
                  onSwipeReply={() => {
                    setReplyToMessage(msg);
                    textareaRef.current?.focus();
                  }}
                  isUserMessage={msg.sender === "user"}
                  isMobile={isMobile ?? false}
                >
                  <div
                    className={`flex ${
                      msg.sender === "user" ? "justify-end" : "justify-start"
                    } mb-1`}
                  >
                    <div
                      className={`max-w-[80%] sm:max-w-[65%] rounded-lg px-3 py-2 mb-2 ${
                        msg.sender === "user"
                          ? "bg-chat-bubble-sent text-white rounded-tr-none"
                          : "bg-chat-bubble-received text-foreground rounded-tl-none shadow-sm"
                      }`}
                    >
                      {/* Message cité (réponse) */}
                      {msg.replyTo && (
                        <div
                          className="px-3 py-2 border-b border-border bg-muted/50 flex items-center gap-2 cursor-pointer hover:bg-muted"
                          onClick={(e) => {
                            e.stopPropagation();
                            scrollToMessage(msg.replyTo?.id);
                          }}
                        >
                          {/* Barre colorée latérale */}
                          <div
                            className={`w-1 self-stretch rounded-full ${
                              msg.replyTo.sender === "user"
                                ? "bg-primary"
                                : "bg-green-500"
                            }`}
                          />

                          {/* Aperçu du média si présent */}
                          {msg.replyTo.type != "text" && (
                            <div className="flex-shrink-0">
                              {msg.replyTo.type === "image" && (
                                <div className="w-10 h-10 rounded overflow-hidden bg-muted">
                                  <img
                                    src={msg.replyTo.mediaUrl || ""}
                                    alt="Aperçu"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              )}
                              {msg.replyTo.type === "video" && (
                                <div className="w-10 h-10 rounded overflow-hidden bg-muted flex items-center justify-center">
                                  <Play className="h-5 w-5 text-muted-foreground" />
                                </div>
                              )}
                              {msg.replyTo.type === "audio" && (
                                <div className="w-10 h-10 rounded overflow-hidden bg-muted flex items-center justify-center">
                                  <Mic className="h-5 w-5 text-muted-foreground" />
                                </div>
                              )}
                              {msg.replyTo.type === "document" && (
                                <div className="w-10 h-10 rounded overflow-hidden bg-muted flex items-center justify-center">
                                  <FileText className="h-5 w-5 text-muted-foreground" />
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex-1 min-w-0">
                            <div
                              className={`text-xs font-medium ${
                                msg.replyTo.sender === "user"
                                  ? "text-primary"
                                  : "text-green-500"
                              }`}
                            >
                              {msg.replyTo.sender === "user"
                                ? "Vous"
                                : conversation?.name || "Contact"}
                            </div>
                            <div className="text-xs text-muted-foreground truncate flex items-center gap-1">
                              {msg.replyTo.type === "image" && (
                                <Camera className="h-3 w-3" />
                              )}
                              {msg.replyTo.type === "video" && (
                                <Play className="h-3 w-3" />
                              )}
                              {msg.replyTo.type === "audio" && (
                                <Mic className="h-3 w-3" />
                              )}
                              {msg.replyTo.type === "document" && (
                                <FileText className="h-3 w-3" />
                              )}

                              {msg.replyTo.text ||
                                (msg.replyTo?.type === "image"
                                  ? "Photo"
                                  : msg.replyTo?.type === "video"
                                  ? "Vidéo"
                                  : msg.replyTo?.type === "audio"
                                  ? "Message vocal"
                                  : msg.replyTo?.type === "document"
                                  ? "Document"
                                  : "Média")}
                            </div>
                          </div>
                        </div>
                      )}
                      {/* {msg.replyTo && (
                        <div
                          className={`mb-2 p-2 rounded border-l-4 ${
                            msg.sender === "user"
                              ? "bg-white/10 border-white/50"
                              : "bg-muted border-primary"
                          }`}
                        >

                          <div
                            className={`text-xs font-medium mb-1 ${
                              msg.sender === "user"
                                ? "text-white/80"
                                : "text-primary"
                            }`}
                          >
                            {msg.replyTo.sender === "user"
                              ? "Vous"
                              : conversation?.name || "Contact"}
                          </div>
                          <div
                            className={`text-xs line-clamp-2 ${
                              msg.sender === "user"
                                ? "text-white/70"
                                : "text-muted-foreground"
                            }`}
                          >
                            {msg.replyTo.text || "📷 Média"}
                          </div>
                        </div>
                      )} */}
                      {/* Pièces jointes */}
                      {msg.attachments &&
                        msg.attachments.length > 0 &&
                        (() => {
                          const images = msg.attachments.filter(
                            (a) => a.type === "image" && (a.preview || a.url)
                          );
                          const videos = msg.attachments.filter(
                            (a) => a.type === "video" && (a.preview || a.url)
                          );
                          const documents = msg.attachments.filter(
                            (a) => a.type === "document"
                          );

                          // Combiner images et vidéos pour la galerie
                          const media = [
                            ...images.map((a) => ({
                              ...a,
                              mediaType: "image" as const,
                            })),
                            ...videos.map((a) => ({
                              ...a,
                              mediaType: "video" as const,
                            })),
                          ];
                          const mediaUrls = media.map((m) => ({
                            src: m.preview || m.url || "",
                            type: m.mediaType,
                          }));

                          return (
                            <div className="mb-2 space-y-2">
                              {/* Galerie d'images et vidéos */}
                              {media.length > 0 && (
                                <div
                                  className={`grid gap-1 rounded-lg overflow-hidden ${
                                    media.length === 1
                                      ? "grid-cols-1"
                                      : media.length === 2
                                      ? "grid-cols-2"
                                      : media.length === 3
                                      ? "grid-cols-2 grid-rows-2"
                                      : "grid-cols-2 grid-rows-2"
                                  }`}
                                  style={{
                                    maxWidth:
                                      media.length === 1 ? "250px" : "280px",
                                    width: "100%",
                                  }}
                                >
                                  {media.slice(0, 4).map((attachment, idx) => {
                                    const isFirstInThree =
                                      media.length === 3 && idx === 0;
                                    return (
                                      <div
                                        key={attachment.id}
                                        className={`relative cursor-pointer group ${
                                          isFirstInThree ? "row-span-2" : ""
                                        }`}
                                        style={{
                                          aspectRatio: isFirstInThree
                                            ? "1"
                                            : "1",
                                        }}
                                        onClick={() =>
                                          setSelectedImage({
                                            src:
                                              attachment.preview ||
                                              attachment.url ||
                                              "",
                                            index: idx,
                                            allMedia: mediaUrls,
                                          })
                                        }
                                      >
                                        {attachment.mediaType === "image" ? (
                                          <img
                                            src={
                                              attachment.preview ||
                                              attachment.url
                                            }
                                            alt={
                                              attachment.file?.name || "Image"
                                            }
                                            className="w-full h-full object-cover rounded"
                                          />
                                        ) : (
                                          <>
                                            <video
                                              src={
                                                attachment.preview ||
                                                attachment.url
                                              }
                                              className="w-full h-full object-cover rounded"
                                            />
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded">
                                              <div className="bg-black/50 rounded-full p-3">
                                                <svg
                                                  className="w-8 h-8 text-white"
                                                  fill="currentColor"
                                                  viewBox="0 0 24 24"
                                                >
                                                  <path d="M8 5v14l11-7z" />
                                                </svg>
                                              </div>
                                            </div>
                                          </>
                                        )}
                                        {media.length > 4 && idx === 3 && (
                                          <div
                                            className="absolute inset-0 bg-black/60 flex items-center justify-center rounded cursor-pointer"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setSelectedImage({
                                                src: mediaUrls[4].src,
                                                index: 4,
                                                allMedia: mediaUrls,
                                              });
                                            }}
                                          >
                                            <span className="text-white font-semibold text-2xl">
                                              +{media.length - 4}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Documents */}
                              {documents.map((attachment) => (
                                <div
                                  key={attachment.id}
                                  className="flex items-center gap-2 p-2 bg-background/50 rounded"
                                >
                                  <FileText className="h-5 w-5" />
                                  <span className="text-xs truncate">
                                    {attachment.file?.name || "Document"}
                                  </span>
                                </div>
                              ))}

                              {/* Messages vocaux */}
                              {msg.attachments
                                ?.filter((a) => a.type === "audio")
                                .map((attachment) => (
                                  <VoiceMessagePlayer
                                    key={attachment.id}
                                    attachment={attachment}
                                    isSent={msg.sender === "user"}
                                  />
                                ))}
                            </div>
                          );
                        })()}

                      {/* Texte du message avec formatage markdown */}
                      {msg.text && (
                        <>
                          {msg.referal && (
                            <LinkPreview
                              isSent={msg.sender === "user"}
                              data={msg.referal as LinkPreviewData}
                            />
                          )}
                          <p
                            className={`text-sm break-words ${
                              msg.sender === "user"
                                ? "text-white"
                                : "text-foreground"
                            }`}
                            dangerouslySetInnerHTML={{
                              __html: parseMarkdown(msg.text),
                            }}
                          />
                        </>
                      )}

                      <div
                        className={`flex items-center ${
                          msg.sender === "user"
                            ? "justify-between"
                            : "justify-end"
                        } gap-2 mt-1`}
                      >
                        {msg.sender === "user" && (
                          <span
                            className={`text-xs font-medium flex items-center text-white/80
                          }`}
                          >
                            {msg.isAssistant ? (
                              <AIMessageBadge />
                            ) : (
                              <>
                                {msg.userName && (
                                  <UserCircle className="h-3 w-3 mr-1" />
                                )}{" "}
                                {msg.userName ? msg.userName : "🤖 Assistant"}
                              </>
                            )}
                          </span>
                        )}
                        <div className="flex items-center gap-1">
                          <span
                            className={`text-xs ${
                              msg.sender === "user"
                                ? "text-white/70"
                                : "text-muted-foreground"
                            }`}
                          >
                            {msg.timestamp}
                          </span>
                          {msg.sender === "user" && (
                            <span className="text-xs ml-1">
                              {msg.status === "sending" && (
                                <span className="text-white/70 animate-pulse">
                                  ⏱
                                </span>
                              )}
                              {msg.status === "sent" && (
                                <Check className="h-3 w-3 text-white/70" />
                              )}
                              {msg.status === "delivered" && (
                                <CheckCheck className="h-3 w-3 text-white/70" />
                              )}
                              {msg.status === "read" && (
                                <CheckCheck className="h-3 w-3 text-blue-300" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>

                      {msg.code && (
                        <div
                          className={`mt-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm font-semibold ${
                            msg.sender === "user"
                              ? "bg-white/10 border-white/20 text-white"
                              : "bg-emerald-50 border-emerald-100 text-emerald-900"
                          }`}
                        >
                          <span className="uppercase tracking-wide">
                            Code : {msg.code}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyCode(String(msg.code));
                            }}
                            className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium transition-colors ${
                              msg.sender === "user"
                                ? "bg-white/20 text-white hover:bg-white/30"
                                : "bg-white text-emerald-700 hover:bg-emerald-100"
                            }`}
                            title="Copier le code"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copier
                          </button>
                        </div>
                      )}
                      {/* Bouton pour créer/voir la commande si le message est un récapitulatif */}
                      {msg.sender === "user" && isOrderSummary(msg.text) && (
                        <div className="mt-2">
                          {msg.orderId || messageOrders.get(msg.id) ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full bg-primary "
                              onClick={() => {
                                const orderId =
                                  msg.orderId || messageOrders.get(msg.id);
                                if (orderId) {
                                  handleViewOrder(orderId);
                                }
                              }}
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              Voir la commande
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full bg-primary "
                              onClick={() => handleCreateOrderClick(msg, true)}
                            >
                              <ShoppingCart className="h-4 w-4 mr-2" />
                              Créer une commande
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </SwipeableMessage>
              </div>
            );
          })}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div
        className="bg-background border-t border-border"
        style={
          isMobile
            ? { position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 1 }
            : {}
        }
      >
        {/* Brouillon de commande proposé par l'IA */}
        {aiDraft && aiDraft.status === "ready" && (
          <AIDraftBanner
            draft={aiDraft}
            onOpen={() => openDraftFromBanner(aiDraft)}
          />
        )}

        {/* Barre de réponse à un message */}
        {replyToMessage && (
          <div className="px-3 py-2 border-b border-border bg-muted/50 flex items-center gap-2">
            {/* Barre colorée latérale */}
            <div
              className={`w-1 self-stretch rounded-full ${
                replyToMessage.sender === "user" ? "bg-primary" : "bg-green-500"
              }`}
            />

            {/* Aperçu du média si présent */}
            {replyToMessage.attachments &&
              replyToMessage.attachments.length > 0 && (
                <div className="flex-shrink-0">
                  {replyToMessage.attachments[0].type === "image" && (
                    <div className="w-10 h-10 rounded overflow-hidden bg-muted">
                      <img
                        src={
                          replyToMessage.attachments[0].preview ||
                          replyToMessage.attachments[0].url
                        }
                        alt="Aperçu"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  {replyToMessage.attachments[0].type === "video" && (
                    <div className="w-10 h-10 rounded overflow-hidden bg-muted flex items-center justify-center">
                      <Play className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  {replyToMessage.attachments[0].type === "audio" && (
                    <div className="w-10 h-10 rounded overflow-hidden bg-muted flex items-center justify-center">
                      <Mic className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  {replyToMessage.attachments[0].type === "document" && (
                    <div className="w-10 h-10 rounded overflow-hidden bg-muted flex items-center justify-center">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                </div>
              )}

            <div className="flex-1 min-w-0">
              <div
                className={`text-xs font-medium ${
                  replyToMessage.sender === "user"
                    ? "text-primary"
                    : "text-green-500"
                }`}
              >
                {replyToMessage.sender === "user"
                  ? "Vous"
                  : conversation?.name || "Contact"}
              </div>
              <div className="text-xs text-muted-foreground truncate flex items-center gap-1">
                {replyToMessage.attachments &&
                  replyToMessage.attachments.length > 0 && (
                    <>
                      {replyToMessage.attachments[0].type === "image" && (
                        <Camera className="h-3 w-3" />
                      )}
                      {replyToMessage.attachments[0].type === "video" && (
                        <Play className="h-3 w-3" />
                      )}
                      {replyToMessage.attachments[0].type === "audio" && (
                        <Mic className="h-3 w-3" />
                      )}
                      {replyToMessage.attachments[0].type === "document" && (
                        <FileText className="h-3 w-3" />
                      )}
                    </>
                  )}
                {replyToMessage.text ||
                  (replyToMessage.attachments?.[0]?.type === "image"
                    ? "Photo"
                    : replyToMessage.attachments?.[0]?.type === "video"
                    ? "Vidéo"
                    : replyToMessage.attachments?.[0]?.type === "audio"
                    ? "Message vocal"
                    : replyToMessage.attachments?.[0]?.type === "document"
                    ? "Document"
                    : "Média")}
              </div>
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 flex-shrink-0 hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setReplyToMessage(null)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Interface d'enregistrement vocal */}
        {isRecording && (
          <div className="p-2 border-b border-border bg-background">
            <div className="flex items-center gap-3">
              {/* Bouton supprimer */}
              <Button
                variant="ghost"
                size="icon"
                onClick={cancelRecording}
                className="h-10 w-10 rounded-full hover:bg-destructive/10"
              >
                <Trash2 className="h-5 w-5 text-destructive" />
              </Button>

              {/* Indicateur et timer */}
              <div className="flex items-center gap-2 flex-1">
                <div className="h-3 w-3 rounded-full bg-destructive animate-pulse" />
                <span className="text-sm font-medium">
                  {Math.floor(recordingTime / 60)}:
                  {String(recordingTime % 60).padStart(2, "0")}
                </span>
              </div>

              {/* Forme d'onde */}
              <div className="flex items-center gap-1 h-8 flex-1 max-w-[200px]">
                {audioWaveform.length > 0 ? (
                  audioWaveform.map((value, index) => (
                    <div
                      key={index}
                      className="flex-1 bg-primary rounded-full transition-all"
                      style={{
                        height: `${Math.max(4, value * 100)}%`,
                        minHeight: "4px",
                      }}
                    />
                  ))
                ) : (
                  <div className="flex items-center gap-1 w-full">
                    {Array.from({ length: 20 }).map((_, index) => (
                      <div
                        key={index}
                        className="flex-1 bg-muted rounded-full"
                        style={{ height: "4px" }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Bouton pause/reprendre */}
              <Button
                variant="ghost"
                size="icon"
                onClick={isPaused ? resumeRecording : pauseRecording}
                className="h-10 w-10 rounded-full"
              >
                {isPaused ? (
                  <Play className="h-5 w-5" fill="currentColor" />
                ) : (
                  <Pause className="h-5 w-5" />
                )}
              </Button>

              {/* Bouton envoyer */}
              <Button
                onClick={() => {
                  stopRecording();
                  // Attendre un peu pour que le blob soit créé
                  setTimeout(() => {
                    sendVoiceMessage();
                  }, 200);
                }}
                size="icon"
                className="h-10 w-10 rounded-full bg-primary hover:bg-primary/90"
              >
                <Send className="h-5 w-5" />
              </Button>
            </div>
          </div>
        )}

        {/* Aperçu des pièces jointes */}
        {attachments.length > 0 && !isRecording && (
          <div className="p-2 border-b border-border">
            <div className="flex gap-2 overflow-x-auto">
              {attachments.map((attachment) => (
                <div key={attachment.id} className="relative flex-shrink-0">
                  {attachment.type === "image" && attachment.preview && (
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden">
                      <img
                        src={attachment.preview}
                        alt={attachment.file.name}
                        className="w-full h-full object-cover"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute top-0 right-0 h-5 w-5 bg-black/50 hover:bg-black/70 text-white rounded-full"
                        onClick={() => removeAttachment(attachment.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                  {attachment.type === "video" && attachment.preview && (
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden">
                      <video
                        src={attachment.preview}
                        className="w-full h-full object-cover"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute top-0 right-0 h-5 w-5 bg-black/50 hover:bg-black/70 text-white rounded-full"
                        onClick={() => removeAttachment(attachment.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                  {attachment.type === "document" && (
                    <div className="relative w-20 h-20 rounded-lg border border-border bg-muted flex items-center justify-center">
                      <FileText className="h-8 w-8 text-muted-foreground" />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute top-0 right-0 h-5 w-5 bg-black/50 hover:bg-black/70 text-white rounded-full"
                        onClick={() => removeAttachment(attachment.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                      <span className="absolute bottom-0 left-0 right-0 text-[10px] truncate px-1 bg-black/50 text-white">
                        {attachment.file.name}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="p-2 flex items-end gap-2">
          {/* Sélecteur d'emojis */}
          {/* <Popover open={isEmojiPickerOpen} onOpenChange={setIsEmojiPickerOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground flex-shrink-0"
              >
                <Smile className="h-5 w-5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="start"
              sideOffset={8}
              className="w-[380px] p-0 h-[420px] overflow-hidden border shadow-lg rounded-lg"
            >
              <EmojiPicker onEmojiSelect={handleEmojiSelect} />
            </PopoverContent>
          </Popover> */}

          {/* Sélecteur de catalogue */}
          {(() => {
            const account = getActiveAccount();
            const shopIds = account?.shops || [];
            if (shopIds.length === 0) return null;
            return (
              <Popover
                open={isCatalogPickerOpen}
                onOpenChange={setIsCatalogPickerOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground flex-shrink-0"
                  >
                    <Package className="h-5 w-5" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  side="top"
                  align="start"
                  sideOffset={8}
                  className="w-[380px] p-0 h-[420px] overflow-hidden border shadow-lg rounded-lg"
                  onOpenAutoFocus={(e) => e.preventDefault()}
                >
                  <CatalogPicker
                    shopIds={shopIds}
                    onProductSelect={handleProductSelect}
                    onSendAllCatalog={handleSendAllCatalog}
                  />
                </PopoverContent>
              </Popover>
            );
          })()}

          {/* Menu de pièces jointes */}
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground flex-shrink-0"
            onClick={() => {
              fileInputRef.current?.click();
            }}
          >
            <Paperclip className="h-5 w-5" />
          </Button>
          {/* <Popover
            open={isAttachmentMenuOpen}
            onOpenChange={setIsAttachmentMenuOpen}
          >
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground flex-shrink-0"
                onClick={() => {
                  fileInputRef.current?.click();
                }}
              >
                <Paperclip className="h-5 w-5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-64 p-2">
              <div className="space-y-1">
                <button
                  onClick={() => {
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors"
                >
                  <Image className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm">Photos et vidéos</span>
                </button>
                <button
                  disabled
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg opacity-50 cursor-not-allowed"
                >
                  <Camera className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Caméra</span>
                </button>
                <button
                  onClick={() => {
                    documentInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors"
                >
                  <FileText className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm">Document</span>
                </button>
                <button
                  disabled
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg opacity-50 cursor-not-allowed"
                >
                  <User className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Contact</span>
                </button>
                <button
                  disabled
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg opacity-50 cursor-not-allowed"
                >
                  <BarChart3 className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Sondage</span>
                </button>
                <button
                  disabled
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg opacity-50 cursor-not-allowed"
                >
                  <Pencil className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Dessin</span>
                </button>
              </div>
            </PopoverContent>
          </Popover> */}

          {/* Inputs file cachés */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            // multiple
            className="hidden"
            onChange={(e) => handleFileSelect(e, "image")}
          />
          <input
            ref={documentInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx"
            multiple
            className="hidden"
            onChange={(e) => handleFileSelect(e, "document")}
          />

          {!isRecording && (
            <div className="flex-1 flex items-end gap-2 bg-muted rounded-3xl px-4 py-2 min-h-[44px] max-h-[120px] overflow-hidden">
              <Textarea
                ref={textareaRef}
                placeholder="Tapez un message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                // onKeyDown={handleKeyDown}
                className="flex-1 resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 p-0 min-h-[24px] max-h-[120px] overflow-y-auto"
                rows={1}
              />
            </div>
          )}

          {message.trim() || attachments.length > 0 ? (
            <Button
              onClick={() => handleSend()}
              size="icon"
              className="bg-primary hover:bg-primary/90 rounded-full flex-shrink-0 h-11 w-11"
            >
              <Send className="h-5 w-5" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground rounded-full flex-shrink-0 h-11 w-11"
              onClick={handleMicClick}
            >
              <Mic className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Dialog pour afficher l'image/vidéo en grand */}
      <Dialog
        open={selectedImage !== null}
        onOpenChange={(open) => !open && setSelectedImage(null)}
      >
        <DialogContent
          className="max-w-[95vw] w-full p-0 bg-transparent border-none shadow-none [&>button]:hidden"
          onPointerDownOutside={(e) => {
            // Permettre la fermeture en cliquant sur l'overlay
            setSelectedImage(null);
          }}
        >
          {selectedImage && (
            <div className="relative flex items-center justify-center min-h-[50vh] max-h-[90vh] p-4">
              {/* Bouton de fermeture */}
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-4 right-4 bg-black/50 hover:bg-black/70 text-white rounded-full h-10 w-10 z-20"
                onClick={() => setSelectedImage(null)}
              >
                <X className="h-5 w-5" />
              </Button>

              {/* Image ou Vidéo */}
              {selectedImage.allMedia[selectedImage.index].type === "image" ? (
                <img
                  src={selectedImage.src}
                  alt="Image"
                  className="max-w-full max-h-[90vh] object-contain rounded-lg"
                />
              ) : (
                <video
                  src={selectedImage.src}
                  controls
                  className="max-w-full max-h-[90vh] object-contain rounded-lg"
                  autoPlay
                />
              )}

              {selectedImage.allMedia.length > 1 && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full h-12 w-12 z-10"
                    onClick={(e) => {
                      e.stopPropagation();
                      const prevIndex =
                        selectedImage.index > 0
                          ? selectedImage.index - 1
                          : selectedImage.allMedia.length - 1;
                      setSelectedImage({
                        ...selectedImage,
                        src: selectedImage.allMedia[prevIndex].src,
                        index: prevIndex,
                      });
                    }}
                  >
                    <span className="text-3xl">‹</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full h-12 w-12 z-10"
                    onClick={(e) => {
                      e.stopPropagation();
                      const nextIndex =
                        selectedImage.index < selectedImage.allMedia.length - 1
                          ? selectedImage.index + 1
                          : 0;
                      setSelectedImage({
                        ...selectedImage,
                        src: selectedImage.allMedia[nextIndex].src,
                        index: nextIndex,
                      });
                    }}
                  >
                    <span className="text-3xl">›</span>
                  </Button>
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 text-white px-4 py-2 rounded-full text-sm font-medium">
                    {selectedImage.index + 1} / {selectedImage.allMedia.length}
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog pour créer/modifier une commande */}
      <Dialog
        open={orderDialogOpen}
        onOpenChange={() => {
          setOrderDialogOpen(false);
        }}
      >
        <DialogContent
          className={`max-w-2xl ${
            isMobile ? "max-h-[95vh]" : "h-[90vh]"
          } overflow-y-auto`}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>
              {currentOrder ? "Modifier la commande" : "Créer une commande"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Informations client */}
            <div className="flex  items-center gap-2">
              <div className="space-y-2 w-6/12">
                <Label>Adresse de livraison</Label>
                <Input
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Adresse de livraison"
                />
              </div>
              <div className="space-y-2 w-6/12">
                <Label>Zone</Label>

                <Select
                  onValueChange={(value) => {
                    setZone(value);
                  }}
                  value={zone}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner la zone" />
                  </SelectTrigger>
                  <SelectContent className="w-full">
                    {zones.map((res) => (
                      <SelectItem value={res._id} key={res._id}>
                        {res.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Liste des produits */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Produits</Label>
              </div>

              {/* Recherche de produits */}
              <Input
                placeholder="Rechercher un produit..."
                value={productSearchQuery}
                onChange={(e) => setProductSearchQuery(e.target.value)}
                className="mb-2"
              />

              {isLoadingProducts ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {products
                    .filter((product) =>
                      product.name
                        ?.toLowerCase()
                        .includes(productSearchQuery?.toLowerCase())
                    )
                    .sort(
                      (a, b) =>
                        (orderItems.find((v) => v.product == b._id)?.quantity ??
                          0) -
                        (orderItems.find((v) => v.product == a._id)?.quantity ??
                          0)
                    )
                    .slice(0, show ? 1000 : 1)
                    .map((product) => {
                      const existingItem = orderItems.find(
                        (item) => item.product === product._id
                      );
                      const quantity = existingItem?.quantity || 0;

                      return (
                        <div
                          key={product._id}
                          className="flex items-center justify-between p-2 border rounded"
                        >
                          <div className="flex-1">
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {product.price || 0} FCFA
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                if (quantity > 0) {
                                  setOrderItems((prev) =>
                                    prev
                                      .map((item) =>
                                        item.product === product._id
                                          ? { ...item, quantity: quantity - 1 }
                                          : item
                                      )
                                      .filter((item) => item.quantity > 0)
                                  );
                                  // Mettre à jour le total automatiquement
                                  setOrderTotal((prev) =>
                                    Math.max(0, prev - (product.price || 0))
                                  );
                                }
                              }}
                            >
                              -
                            </Button>
                            <span className="w-8 text-center">{quantity}</span>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                if (existingItem) {
                                  setOrderItems((prev) =>
                                    prev.map((item) =>
                                      item.product === product._id
                                        ? { ...item, quantity: quantity + 1 }
                                        : item
                                    )
                                  );
                                  // Mettre à jour le total automatiquement
                                  setOrderTotal(
                                    (prev) => prev + (product.price || 0)
                                  );
                                } else {
                                  setOrderItems((prev) => [
                                    ...prev,
                                    {
                                      product: product._id,
                                      quantity: 1,
                                      price: product.price || 0,
                                      code: product.code,
                                    },
                                  ]);
                                  // Mettre à jour le total automatiquement
                                  setOrderTotal(
                                    (prev) => prev + (product.price || 0)
                                  );
                                }
                              }}
                            >
                              +
                            </Button>
                            <div className="w-[80px]">
                              <Select
                                key={product._id}
                                onValueChange={(value) => {
                                  if (existingItem) {
                                    setOrderItems((prev) =>
                                      prev.map((item) =>
                                        item.product === product._id
                                          ? {
                                              ...item,
                                              price:
                                                product.responses?.find(
                                                  (v) => v.code == value
                                                )?.price ||
                                                product.price ||
                                                0,
                                              code: value,
                                            }
                                          : item
                                      )
                                    );
                                  } else {
                                    setOrderItems((prev) => [
                                      ...prev,
                                      {
                                        product: product._id,
                                        quantity: 0,
                                        code: value,
                                        price:
                                          product.responses?.find(
                                            (v) => v.code == value
                                          )?.price ||
                                          product.price ||
                                          0,
                                      },
                                    ]);
                                  }
                                }}
                                defaultValue={product.code}
                                value={
                                  orderItems.find(
                                    (item) => item.product == product._id
                                  )?.code
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Sélectionner le code" />
                                </SelectTrigger>
                                <SelectContent className="w-full">
                                  {product.code && (
                                    <SelectItem
                                      value={product.code}
                                      key={product.code}
                                    >
                                      {product.code}
                                    </SelectItem>
                                  )}
                                  {product.responses
                                    ?.filter(
                                      (v) => v.code && v.code != product.code
                                    )
                                    .map((res) => (
                                      <SelectItem
                                        value={res.code}
                                        key={res.code}
                                      >
                                        {res.code}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
              <Button
                variant="outline"
                size="icon"
                className="h-5 w-5"
                onClick={() => {
                  setShow(!show);
                }}
              >
                {!show ? "+" : "-"}
              </Button>
            </div>

            <div className="flex  items-center gap-2">
              <div className="space-y-2 w-6/12">
                <Label>Numéro sécondaire</Label>
                <Input
                  value={secondPhone}
                  onChange={(e) => setSecondPhone(e.target.value)}
                  placeholder="06 12 34 56 78"
                />
              </div>
              <div className="space-y-2 w-6/12">
                <Label>Numéro Principal</Label>
                <Input
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="06 12 34 56 78"
                />
              </div>
            </div>

            <div className="flex  items-center gap-2">
              <div className="space-y-2 w-6/12">
                <Label>Jour de livraison</Label>

                <Select
                  onValueChange={(value) => setDeliveryDate(value)}
                  value={deliveryDate}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un jour" />
                  </SelectTrigger>
                  <SelectContent className="w-full">
                    {jours.map((jour) => (
                      <SelectItem value={jour} key={jour}>
                        {(checkDay(jour).hour > 17 ||
                          checkDay(jour).hour < 6) &&
                        checkDay(jour).activeDay?.toLowerCase() ===
                          jour.toLocaleLowerCase()
                          ? "Demain"
                          : jour}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 w-6/12 ">
                <Label>Type de commande</Label>
                <Select
                  onValueChange={(value) => setOrderType(value)}
                  value={orderType}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner le type" />
                  </SelectTrigger>
                  <SelectContent className="w-full">
                    <SelectItem value={"order"}>Livraison</SelectItem>
                    <SelectItem value={"rechange"}>Echange</SelectItem>
                    <SelectItem value={"urgent"}>Urgence</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Note complementaire</Label>
              <Input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Ex: Urgent..."
              />
            </div>

            {/* Total */}
            <div className="border-t pt-4 space-y-2">
              <div className="flex justify-between items-center">
                <Label>TOTAL:</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={orderTotal}
                    onChange={(e) =>
                      setOrderTotal(parseInt(e.target.value) || 0)
                    }
                    className="w-50 text-left font-semibold"
                    placeholder="0"
                  />
                  <span className="text-sm">FCFA</span>
                </div>
              </div>
              {/* <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">
                  Frais de livraison:
                </span>
                <span className="text-sm">{deliveryFee} FCFA</span>
              </div>
              <div className="flex justify-between items-center border-t pt-2">
                <span className="font-semibold">Total:</span>
                <span className="font-bold text-lg">
                  {orderTotal + deliveryFee} FCFA
                </span>
              </div> */}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {currentOrder && currentOrder.status !== "canceled" && (
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleCancelOrder}
                disabled={isCreatingOrder || isUpdatingOrder || isCancellingOrder}
              >
                {isCancellingOrder ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Annulation...
                  </>
                ) : (
                  "Annuler"
                )}
              </Button>
            )}

            <Button
              onClick={currentOrder ? handleUpdateOrder : handleCreateOrder}
              disabled={
                zone === "" ||
                isCreatingOrder ||
                isUpdatingOrder ||
                isCancellingOrder ||
                orderItems.filter((v) => v.quantity > 0).length == 0
                // (orderTotal <= 0 && (!orderNote.trim()))
              }
              className="flex-1"
            >
              {isCreatingOrder || isUpdatingOrder ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {currentOrder ? "Modification..." : "Création..."}
                </>
              ) : currentOrder ? (
                "Modifier"
              ) : (
                "Valider"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const MessageCircleIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

export const checkDay = (day) => {
  const days = [
    "Dimanche",
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
  ];

  const now = new Date();
  const currentIndex = now.getDay(); // Jour réel du calendrier
  const hour = now.getHours();
  // ---- Déterminer le jour actif selon ta logique ----
  let activeIndex;

  if (hour >= 6 && hour < 18) {
    // De 6h à 20h → jour normal
    activeIndex = currentIndex;
  } else {
    // De 20h à 6h → demain (mais selon TA logique, pas le calendrier)
    // Demain = le jour suivant du calendrier
    const calendarTomorrow = (currentIndex + 1) % 7;

    // MAIS entre minuit et 6h → demain = le même jour qu’hier appelait “demain”
    if (hour < 6) {
      // On utilise le currentIndex comme "demain"
      activeIndex = currentIndex;
    } else {
      // On est entre 20h et minuit → demain = demain du calendrier
      activeIndex = calendarTomorrow;
    }
  }

  const activeDay = days[activeIndex];

  // Jour passé en paramètre correspond-il au jour actif ?
  const isToday =
    activeDay?.toLowerCase() === day?.toLowerCase() && hour >= 6 && hour < 18;

  return {
    result: isToday,
    activeDay, // le jour considéré comme "aujourd'hui" selon TA logique
    hour,
  };
};

export default ChatWindow;
