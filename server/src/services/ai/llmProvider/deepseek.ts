// DeepSeek LLM Provider — implements ILLMProvider using DeepSeek API (chat) + Ollama (free local embeddings)
// DeepSeek API is OpenAI-compatible, so we use the openai SDK
// Embeddings use Ollama's bge-m3 (local, free, 1024-dim)
import OpenAI from 'openai'
import {
  DEEPSEEK_API_KEY,
  DEEPSEEK_BASE_URL,
  DEEPSEEK_MODEL,
  OLLAMA_BASE_URL,
  OLLAMA_EMBEDDING_MODEL,
} from '../../../config.js'
import type { ILLMProvider, ChatMessage, ChatOptions, ChatResponse } from './interface.js'

// DeepSeek client for chat completions
const deepseekClient = new OpenAI({
  apiKey: DEEPSEEK_API_KEY,
  baseURL: DEEPSEEK_BASE_URL,
})

// Ollama client for embeddings (bge-m3, local, free)
const ollamaClient = new OpenAI({
  apiKey: 'ollama',
  baseURL: OLLAMA_BASE_URL,
})

export const deepseekProvider: ILLMProvider = {
  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse> {
    const completion = await deepseekClient.chat.completions.create({
      model: DEEPSEEK_MODEL,
      messages: messages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 1024,
      stream: false,
    })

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
