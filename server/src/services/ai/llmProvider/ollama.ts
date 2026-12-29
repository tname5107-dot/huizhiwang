// Ollama LLM Provider — implements ILLMProvider using local Ollama models
// Chat model: qwen2.5:7b (strong Chinese performance)
// Embedding model: bge-m3 (1024-dim, multilingual)
// Uses OpenAI-compatible API: http://localhost:11434/v1
import OpenAI from 'openai'
import {
  OLLAMA_BASE_URL,
  OLLAMA_CHAT_MODEL,
  OLLAMA_EMBEDDING_MODEL,
} from '../../../config.js'
import type { ILLMProvider, ChatMessage, ChatOptions, ChatResponse } from './interface.js'

const ollamaClient = new OpenAI({
  apiKey: 'ollama', // Ollama doesn't require an API key, but the SDK requires a non-empty value
  baseURL: OLLAMA_BASE_URL,
  timeout: 120000, // 2 min timeout for local models (CPU inference can be slow)
  maxRetries: 0,   // We handle retries ourselves in callLLMWithRetry
})

export const ollamaProvider: ILLMProvider = {
  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse> {
    const createParams: any = {
      model: OLLAMA_CHAT_MODEL,
      messages: messages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
      temperature: options?.temperature ?? 0.3,
      max_tokens: options?.maxTokens ?? 1024,
      stream: false,
    }
    if (options?.responseFormat === 'json_object') {
      createParams.response_format = { type: 'json_object' }
    }
    const completion = await ollamaClient.chat.completions.create(createParams)

    const choice = completion.choices[0]
    return {
      content: choice.message?.content || '',
      usage: completion.usage
        ? {
            promptTokens: completion.usage.prompt_tokens,
            completionTokens: completion.usage.completion_tokens,
          }
        : undefined,
    }
  },

  async embed(text: string): Promise<number[]> {
    const response = await ollamaClient.embeddings.create({
      model: OLLAMA_EMBEDDING_MODEL,
      input: text,
    })
    return response.data[0].embedding
  },

  async embedBatch(texts: string[]): Promise<number[][]> {
    const response = await ollamaClient.embeddings.create({
      model: OLLAMA_EMBEDDING_MODEL,
      input: texts,
    })
    return response.data.map(d => d.embedding)
  },
}
