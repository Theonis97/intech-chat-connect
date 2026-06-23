/**
 * Client OpenRouter — API REST compatible OpenAI (chat completions).
 * On utilise l'endpoint REST directement (via axios déjà présent) plutôt que le
 * SDK beta, pour un typage stable et une boucle d'appel d'outils maîtrisée.
 */
import axios from "axios";
import { aiEnv } from "./aiConfig";

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface ToolDef {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

interface CompletionResponse {
  choices?: Array<{ message: ChatMessage; finish_reason?: string }>;
  usage?: unknown;
}

export async function chatCompletion(
  messages: ChatMessage[],
  tools?: ToolDef[]
): Promise<ChatMessage | null> {
  if (!aiEnv.apiKey) {
    throw new Error("Clé OpenRouter manquante (VITE_OPENROUTER_API_KEY).");
  }

  const response = await axios.post<CompletionResponse>(
    `${aiEnv.baseUrl}/chat/completions`,
    {
      model: aiEnv.model,
      messages,
      tools: tools && tools.length ? tools : undefined,
      tool_choice: tools && tools.length ? "auto" : undefined,
      temperature: 0.4,
      max_tokens: aiEnv.maxTokens,
    },
    {
      headers: {
        Authorization: `Bearer ${aiEnv.apiKey}`,
        "Content-Type": "application/json",
        // En-têtes recommandés OpenRouter (classement / quotas).
        "HTTP-Referer":
          typeof window !== "undefined" ? window.location.origin : "",
        "X-Title": "Intech Chat Connect",
      },
    }
  );

  return response.data.choices?.[0]?.message ?? null;
}
