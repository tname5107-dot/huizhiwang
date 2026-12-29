// LLMProvider interface — abstracts LLM API calls for RAG
// v1: DeepSeek (chat) + OpenAI (embedding) | v2 (future): 豆包, etc.

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface ChatOptions {
  temperature?: number
  maxTokens?: number
  stream?: boolean
  responseFormat?: 'text' | 'json_object'
}

export interface ChatResponse {
  content: string
  usage?: {
    promptTokens: number
    completionTokens: number
  }
}

export interface ILLMProvider {
  /** Chat completion */
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse>

  /** Generate embedding vector for a single text */
  embed(text: string): Promise<number[]>

  /** Generate embedding vectors for multiple texts (batch) */
  embedBatch(texts: string[]): Promise<number[][]>
}
