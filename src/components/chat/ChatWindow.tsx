import { useState, useEffect, useRef } from "react";
import { Search, MoreVertical, Smile, Paperclip, Mic, Send, Tag as TagIcon, Trash2, Check, CheckCheck, Image, Camera, FileText, User, BarChart3, Pencil, X, Pause, Play, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
} from "@/components/ui/dialog";
import EmojiPicker from "@/components/chat/EmojiPicker";
import type { Conversation, Tag } from "@/pages/Chat";

interface ChatWindowProps {
  conversation?: Conversation;
  tags: Tag[];
  onTagConversation: (conversationId: string, tagId: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onBack?: () => void;
  isMobile?: boolean;
}

interface Message {
  id: string;
  text: string;
  sender: "user" | "contact";
  timestamp: string;
  status?: "sending" | "sent" | "delivered" | "read";
  attachments?: Attachment[];
}

interface Attachment {
  id: string;
  file: File;
  type: "image" | "video" | "document" | "audio";
  preview?: string;
  duration?: number; // Durée en secondes pour les messages vocaux
}

// Composant pour lire les messages vocaux
const VoiceMessagePlayer = ({ attachment, isSent }: { attachment: Attachment; isSent: boolean }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);
  
  const handlePlay = () => {
    if (attachment.preview) {
      if (!audioRef.current) {
        audioRef.current = new Audio(attachment.preview);
        audioRef.current.onended = () => setIsPlaying(false);
        audioRef.current.onpause = () => setIsPlaying(false);
        audioRef.current.onplay = () => setIsPlaying(true);
      }
      
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play();
        setIsPlaying(true);
      }
    }
  };
  
  return (
    <div className="flex items-center gap-3 p-2 min-w-[200px]">
      <Button
        variant="ghost"
        size="icon"
        className={`h-10 w-10 rounded-full ${isSent ? "bg-white/20 hover:bg-white/30" : "bg-primary/10 hover:bg-primary/20"}`}
        onClick={handlePlay}
      >
        {isPlaying ? (
          <Pause className={`h-5 w-5 ${isSent ? "text-white" : "text-primary"}`} fill="currentColor" />
        ) : (
          <Play className={`h-5 w-5 ${isSent ? "text-white" : "text-primary"}`} fill="currentColor" />
        )}
      </Button>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <div className={`flex-1 h-1 rounded-full overflow-hidden ${isSent ? "bg-white/20" : "bg-muted"}`}>
            <div className={`h-full ${isSent ? "bg-white" : "bg-primary"} w-full`} />
          </div>
          <span className={`text-xs ${isSent ? "text-white/70" : "text-muted-foreground"}`}>
            {attachment.duration ? `${Math.floor(attachment.duration / 60)}:${String(attachment.duration % 60).padStart(2, '0')}` : '0:00'}
          </span>
        </div>
      </div>
    </div>
  );
};

const ChatWindow = ({ conversation, tags, onTagConversation, onDeleteConversation, onBack, isMobile }: ChatWindowProps) => {
  const [message, setMessage] = useState("");
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ src: string; index: number; allMedia: Array<{ src: string; type: "image" | "video" }> } | null>(null);
  
  // États pour l'enregistrement vocal
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [audioWaveform, setAudioWaveform] = useState<number[]>([]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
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
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      text: "Stanley Cup -- Accessoires Offerts Pour vos journées actives et vos moments de détente, 13,500F → Best Deal! 📦 Je commande ici → wa.me/2416628952772",
      sender: "contact",
      timestamp: "14:32",
      status: "read",
    },
  ]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [messagePage, setMessagePage] = useState(1);

  // Générer des messages de test pour le scroll infini
  const generateOlderMessages = (page: number): Message[] => {
    const messagesPerPage = 10;
    const olderMessages: Message[] = [];
    const baseTime = new Date();
    baseTime.setDate(baseTime.getDate() - page);

    for (let i = 0; i < messagesPerPage; i++) {
      const messageTime = new Date(baseTime);
      messageTime.setHours(10 + i, 30 + (i * 2));
      const sender = i % 3 === 0 ? "user" : "contact";
      
      olderMessages.push({
        id: `old-${page}-${i}`,
        text: sender === "user" 
          ? `Message utilisateur ${page}-${i}`
          : `Message contact ${page}-${i} - Lorem ipsum dolor sit amet, consectetur adipiscing elit.`,
        sender: sender as "user" | "contact",
        timestamp: messageTime.toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        status: sender === "user" ? (i % 2 === 0 ? "read" : "delivered") : undefined,
      });
    }

    return olderMessages.reverse(); // Plus ancien en premier
  };

  // Charger plus de messages anciens
  const loadMoreMessages = async () => {
    if (isLoadingMore || !hasMoreMessages) return;

    setIsLoadingMore(true);
    
    // Simuler un délai de chargement
    await new Promise((resolve) => setTimeout(resolve, 500));

    const olderMessages = generateOlderMessages(messagePage + 1);
    
    // Simuler la fin des messages après 5 pages
    if (messagePage >= 5) {
      setHasMoreMessages(false);
    }

    setMessages((prev) => [...olderMessages, ...prev]);
    setMessagePage((prev) => prev + 1);
    setIsLoadingMore(false);
  };

  // Détecter le scroll vers le haut
  const handleScroll = () => {
    const container = messagesContainerRef.current;
    if (!container || isLoadingMore || !hasMoreMessages) return;

    // Si on est proche du haut (à moins de 200px), charger plus de messages
    if (container.scrollTop < 200) {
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

  // Scroll automatique vers le bas (seulement pour les nouveaux messages, pas au chargement initial)
  const scrollToBottom = (force: boolean = false) => {
    if (force || !isLoadingMore) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    // Ne scroll vers le bas que si on n'est pas en train de charger des messages anciens
    if (!isLoadingMore) {
      scrollToBottom();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, isLoadingMore]);

  // Ajuster la hauteur du textarea automatiquement
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [message]);

  // Nettoyer les previews lors du démontage
  useEffect(() => {
    return () => {
      // Nettoyer les previews des attachments
      attachments.forEach((attachment) => {
        if (attachment.preview) {
          URL.revokeObjectURL(attachment.preview);
        }
      });
      // Nettoyer l'enregistrement en cours
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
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
        const elapsed = Math.floor((Date.now() - recordingStartTimeRef.current - totalPausedTimeRef.current) / 1000);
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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, inputType: "image" | "document") => {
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
    setAttachments(attachments.filter((a) => a.id !== id));
  };

  const handleSend = () => {
    if (message.trim() || attachments.length > 0) {
      const newMessage: Message = {
          id: Date.now().toString(),
        text: message.trim(),
          sender: "user",
          timestamp: new Date().toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        status: "sending",
        attachments: attachments.length > 0 ? [...attachments] : undefined,
      };

      setMessages([...messages, newMessage]);
      setMessage("");
      setAttachments([]);

      // Simuler l'envoi et la réception
      setTimeout(() => {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === newMessage.id ? { ...msg, status: "sent" } : msg
          )
        );
      }, 500);

      setTimeout(() => {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === newMessage.id ? { ...msg, status: "delivered" } : msg
          )
        );
      }, 1000);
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

  // Fonction pour parser le markdown simple (gras avec *texte*)
  const parseMarkdown = (text: string) => {
    // Échapper le HTML existant pour éviter les injections
    const escapeHtml = (str: string) => {
      return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };
    
    // Traiter le markdown sur le texte original
    let result = '';
    let i = 0;
    
    while (i < text.length) {
      // Chercher *texte* (simple étoile pour le gras)
      if (text[i] === '*' && (i === 0 || text[i - 1] !== '*') && (i === text.length - 1 || text[i + 1] !== '*')) {
        const endIndex = text.indexOf('*', i + 1);
        if (endIndex !== -1 && (endIndex === text.length - 1 || text[endIndex + 1] !== '*')) {
          const content = text.substring(i + 1, endIndex);
          if (content.trim().length > 0) {
            result += `<strong>${escapeHtml(content)}</strong>`;
            i = endIndex + 1;
            continue;
          }
        }
      }
      
      // Caractère normal
      result += escapeHtml(text[i]);
      i++;
    }
    
    // Préserver les sauts de ligne
    result = result.replace(/\n/g, '<br />');
    
    return result;
  };

  // Fonctions pour l'enregistrement vocal
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Créer le contexte audio pour la forme d'onde
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;
      
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      source.connect(analyser);

      // Créer le MediaRecorder
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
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
      alert("Impossible d'accéder au microphone. Veuillez vérifier les permissions.");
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
      streamRef.current.getTracks().forEach(track => track.stop());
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
    // Attendre que le blob soit disponible
    let blobToSend = audioBlob;
    if (!blobToSend && audioChunks.length > 0) {
      const mimeType = mediaRecorderRef.current?.mimeType || 'audio/webm';
      blobToSend = new Blob(audioChunks, { type: mimeType });
    }
    
    if (blobToSend) {
      const duration = recordingTime;
      const audioFile = new File([blobToSend], `voice-message-${Date.now()}.${blobToSend.type.includes('webm') ? 'webm' : 'mp4'}`, {
        type: blobToSend.type
      });

      const audioAttachment: Attachment = {
        id: Date.now().toString(),
        file: audioFile,
        type: "audio",
        duration: duration,
        preview: URL.createObjectURL(blobToSend),
      };

      const newMessage: Message = {
        id: Date.now().toString(),
        text: "",
        sender: "user",
        timestamp: new Date().toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        status: "sending",
        attachments: [audioAttachment],
      };

      setMessages([...messages, newMessage]);
      setAudioBlob(null);
      setAudioChunks([]);
      setRecordingTime(0);
      setAudioWaveform([]);

      // Simuler l'envoi
      setTimeout(() => {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === newMessage.id ? { ...msg, status: "sent" } : msg
          )
        );
      }, 500);

      setTimeout(() => {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === newMessage.id ? { ...msg, status: "delivered" } : msg
          )
        );
      }, 1000);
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
    <div className={`${isMobile ? "w-full" : "flex-1"} flex flex-col bg-chat-bg`}>
      {/* Chat Header */}
      <div className="bg-chat-header p-3 flex items-center gap-3">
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
            {conversation.name.substring(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-white truncate">{conversation.name}</h3>
          <p className="text-sm text-white/70 truncate">{conversation.phone}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="text-white hover:bg-white/10">
            <Search className="h-5 w-5" />
          </Button>
          {conversation && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="text-white hover:bg-white/10">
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
                          const isTagged = conversation.tags?.includes(tag.name) || false;
                          return (
                            <DropdownMenuCheckboxItem
                              key={tag.id}
                              checked={isTagged}
                              onCheckedChange={() => onTagConversation(conversation.id, tag.id)}
                              className="flex items-center gap-2"
                            >
                              <div
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: tag.color || "#4ECDC4" }}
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
              <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Supprimer la conversation</AlertDialogTitle>
                    <AlertDialogDescription>
                      Êtes-vous sûr de vouloir supprimer la conversation avec{" "}
                      <strong>{conversation.name}</strong> ? Cette action est irréversible.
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
        className="flex-1 overflow-y-auto p-4 space-y-1"
        onScroll={handleScroll}
      >
        {/* Indicateur de chargement en haut */}
        {isLoadingMore && (
          <div className="flex justify-center py-2">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>Chargement des messages...</span>
            </div>
          </div>
        )}

        {/* Message indiquant qu'il n'y a plus de messages */}
        {!hasMoreMessages && messages.length > 10 && (
          <div className="flex justify-center py-2">
            <span className="text-xs text-muted-foreground">Aucun message plus ancien</span>
          </div>
        )}

        {messages.map((msg, index) => {
          // Pour l'instant, on affiche le séparateur seulement pour le premier message
          const showDateSeparator = index === 0;
          
          return (
            <div key={msg.id}>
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
              <div
                className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"} mb-1`}
          >
            <div
                  className={`max-w-[65%] rounded-lg px-3 py-2 ${
                msg.sender === "user"
                      ? "bg-chat-bubble-sent text-white rounded-tr-none"
                      : "bg-chat-bubble-received text-foreground rounded-tl-none shadow-sm"
                  }`}
                >
                  {/* Pièces jointes */}
                  {msg.attachments && msg.attachments.length > 0 && (() => {
                    const images = msg.attachments.filter(a => a.type === "image" && a.preview);
                    const videos = msg.attachments.filter(a => a.type === "video" && a.preview);
                    const documents = msg.attachments.filter(a => a.type === "document");
                    
                    // Combiner images et vidéos pour la galerie
                    const media = [
                      ...images.map(a => ({ ...a, mediaType: "image" as const })),
                      ...videos.map(a => ({ ...a, mediaType: "video" as const }))
                    ];
                    const mediaUrls = media.map(m => ({
                      src: m.preview!,
                      type: m.mediaType
                    }));
                    
                    return (
                      <div className="mb-2 space-y-2">
                        {/* Galerie d'images et vidéos */}
                        {media.length > 0 && (
                          <div 
                            className={`grid gap-1 rounded-lg overflow-hidden ${
                              media.length === 1 ? "grid-cols-1" :
                              media.length === 2 ? "grid-cols-2" :
                              media.length === 3 ? "grid-cols-2 grid-rows-2" :
                              "grid-cols-2 grid-rows-2"
                            }`}
                            style={{
                              maxWidth: media.length === 1 ? "250px" : "280px",
                              width: "100%"
                            }}
                          >
                            {media.slice(0, 4).map((attachment, idx) => {
                              const isFirstInThree = media.length === 3 && idx === 0;
                              return (
                                <div
                                  key={attachment.id}
                                  className={`relative cursor-pointer group ${
                                    isFirstInThree ? "row-span-2" : ""
                                  }`}
                                  style={{
                                    aspectRatio: isFirstInThree ? "1" : "1"
                                  }}
                                  onClick={() => setSelectedImage({
                                    src: attachment.preview!,
                                    index: idx,
                                    allMedia: mediaUrls
                                  })}
                                >
                                  {attachment.mediaType === "image" ? (
                                    <img
                                      src={attachment.preview}
                                      alt={attachment.file.name}
                                      className="w-full h-full object-cover rounded"
                                    />
                                  ) : (
                                    <>
                                      <video
                                        src={attachment.preview}
                                        className="w-full h-full object-cover rounded"
                                      />
                                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded">
                                        <div className="bg-black/50 rounded-full p-3">
                                          <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M8 5v14l11-7z"/>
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
                                          allMedia: mediaUrls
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
                          <div key={attachment.id} className="flex items-center gap-2 p-2 bg-background/50 rounded">
                            <FileText className="h-5 w-5" />
                            <span className="text-xs truncate">{attachment.file.name}</span>
                          </div>
                        ))}
                        
                        {/* Messages vocaux */}
                        {msg.attachments?.filter(a => a.type === "audio").map((attachment) => (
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
                    <p 
                      className={`text-sm whitespace-pre-wrap break-words ${
                        msg.sender === "user" ? "text-white" : "text-foreground"
                      }`}
                      dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.text) }}
                    />
                  )}
                  
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <span className={`text-xs ${
                      msg.sender === "user" ? "text-white/70" : "text-muted-foreground"
                    }`}>
                {msg.timestamp}
              </span>
                    {msg.sender === "user" && (
                      <span className="text-xs ml-1">
                        {msg.status === "sending" && (
                          <span className="text-white/70 animate-pulse">⏱</span>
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
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="bg-background border-t border-border">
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
                  {Math.floor(recordingTime / 60)}:{String(recordingTime % 60).padStart(2, '0')}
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
                        minHeight: '4px',
                      }}
                    />
                  ))
                ) : (
                  <div className="flex items-center gap-1 w-full">
                    {Array.from({ length: 20 }).map((_, index) => (
                      <div
                        key={index}
                        className="flex-1 bg-muted rounded-full"
                        style={{ height: '4px' }}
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
          <Popover open={isEmojiPickerOpen} onOpenChange={setIsEmojiPickerOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="text-muted-foreground flex-shrink-0">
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
          </Popover>
          
          {/* Menu de pièces jointes */}
          <Popover open={isAttachmentMenuOpen} onOpenChange={setIsAttachmentMenuOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="text-muted-foreground flex-shrink-0">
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
          </Popover>

          {/* Inputs file cachés */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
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
                onKeyDown={handleKeyDown}
                className="flex-1 resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 p-0 min-h-[24px] max-h-[120px] overflow-y-auto"
                rows={1}
              />
            </div>
          )}

          {message.trim() || attachments.length > 0 ? (
            <Button
              onClick={handleSend}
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
      <Dialog open={selectedImage !== null} onOpenChange={(open) => !open && setSelectedImage(null)}>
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
                      const prevIndex = selectedImage.index > 0 ? selectedImage.index - 1 : selectedImage.allMedia.length - 1;
                      setSelectedImage({
                        ...selectedImage,
                        src: selectedImage.allMedia[prevIndex].src,
                        index: prevIndex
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
                      const nextIndex = selectedImage.index < selectedImage.allMedia.length - 1 ? selectedImage.index + 1 : 0;
                      setSelectedImage({
                        ...selectedImage,
                        src: selectedImage.allMedia[nextIndex].src,
                        index: nextIndex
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

export default ChatWindow;
