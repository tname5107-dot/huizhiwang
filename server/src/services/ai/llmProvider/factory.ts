// LLMProvider factory — returns the configured LLM provider implementation
import { LLM_PROVIDER_TYPE } from '../../../config.js'
import type { ILLMProvider } from './interface.js'
import { ollamaProvider } from './ollama.js'
import { deepseekProvider } from './deepseek.js'
import { qwenProvider } from './qwen.js'

let cached: ILLMProvider | null = null

export function getLLMProvider(): ILLMProvider {
  if (cached) return cached

  switch (LLM_PROVIDER_TYPE) {
    case 'ollama':
      cached = ollamaProvider
      return cached
    case 'deepseek':
      cached = deepseekProvider
      return cached
    case 'qwen':
      cached = qwenProvider
      return cached
    default:
      throw new Error(`Unknown LLM provider type: ${LLM_PROVIDER_TYPE}`)
  }
}
