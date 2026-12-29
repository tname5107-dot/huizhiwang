// 通义千问 DashScope LLM Provider — implements ILLMProvider using 阿里云 DashScope API
// DashScope provides an OpenAI-compatible endpoint, so we use the openai SDK
// Supports: chat (qwen-plus) + embeddings (text-embedding-v4, 1024-dim)
import OpenAI from 'openai'
import {
  DASHSCOPE_API_KEY,
  DASHSCOPE_BASE_URL,
  DASHSCOPE_CHAT_MODEL,
  DASHSCOPE_EMBEDDING_MODEL,
} from '../../../config.js'
import type { ILLMProvider, ChatMessage, ChatOptions, ChatResponse } from './interface.js'

// DashScope client (OpenAI-compatible) for both chat completions and embeddings
const dashscopeClient = new OpenAI({
  apiKey: DASHSCOPE_API_KEY,
  baseURL: DASHSCOPE_BASE_URL,
})

export const qwenProvider: ILLMProvider = {
  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse> {
    const createParams: any = {
      model: DASHSCOPE_CHAT_MODEL,
      messages: messages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 1024,
      stream: false,
    }
    // DashScope supports OpenAI-compatible response_format
    if (options?.responseFormat === 'json_object') {
      createParams.response_format = { type: 'json_object' }
    }
    const completion = await dashscopeClient.chat.completions.create(createParams)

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
    const response = await dashscopeClient.embeddings.create({
      model: DASHSCOPE_EMBEDDING_MODEL,
      input: text,
    })
    return response.data[0].embedding
  },

  async embedBatch(texts: string[]): Promise<number[][]> {
    const response = await dashscopeClient.embeddings.create({
      model: DASHSCOPE_EMBEDDING_MODEL,
      input: texts,
    })
    return response.data.map(d => d.embedding)
  },
}
