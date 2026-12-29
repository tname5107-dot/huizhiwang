import 'dotenv/config'

export const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3001
const dbUrl = process.env.DATABASE_URL
if (!dbUrl) {
  console.error('FATAL: DATABASE_URL environment variable is not set. Refusing to start.')
  process.exit(1)
}
export const DATABASE_URL: string = dbUrl
const rawSecret = process.env.JWT_SECRET
if (!rawSecret) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Refusing to start.')
  process.exit(1)
}
export const JWT_SECRET: string = rawSecret
export const JWT_ACCESS_EXPIRES_IN = '1h'
export const JWT_REFRESH_EXPIRES_MS = 30 * 24 * 60 * 60 * 1000 // 30 days
export const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true'
export const RESEND_API_KEY = process.env.RESEND_API_KEY || ''
export const EMAIL_FROM = process.env.EMAIL_FROM || 'noreply@huizhiwang.com'
export const APP_URL = process.env.APP_URL || 'http://localhost:5173'

// AI Q&A Configuration
// LLM provider: 'ollama' (local, free), 'deepseek' (API), 'qwen' (通义千问), 'doubao' (豆包)
export const LLM_PROVIDER_TYPE = (process.env.LLM_PROVIDER_TYPE || 'ollama') as 'ollama' | 'deepseek' | 'doubao' | 'qwen'
// Ollama (local models, free — OpenAI-compatible endpoint)
export const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1'
export const OLLAMA_CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || 'qwen2.5:7b'
export const OLLAMA_EMBEDDING_MODEL = process.env.OLLAMA_EMBEDDING_MODEL || 'bge-m3'
// DeepSeek (paid API, kept as fallback)
export const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || ''
export const DEEPSEEK_BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1'
export const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat'
// 通义千问 DashScope (阿里云 — OpenAI-compatible endpoint)
export const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY || ''
export const DASHSCOPE_BASE_URL = process.env.DASHSCOPE_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1'
export const DASHSCOPE_CHAT_MODEL = process.env.DASHSCOPE_CHAT_MODEL || 'qwen-plus'
export const DASHSCOPE_EMBEDDING_MODEL = process.env.DASHSCOPE_EMBEDDING_MODEL || 'text-embedding-v4'
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY || process.env.DEEPSEEK_API_KEY || ''
export const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'text-embedding-ada-002'
export const VECTOR_STORE_TYPE = (process.env.VECTOR_STORE_TYPE || 'pgvector') as 'pgvector' | 'qdrant'

// Vision & Image Generation (火山引擎 Ark)
export const ARK_API_KEY = process.env.ARK_API_KEY || ''
export const ARK_BASE_URL = process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3'
export const ARK_VISION_MODEL = process.env.ARK_VISION_MODEL || 'doubao-seed-2-0-lite-260215'
export const ARK_IMAGE_MODEL = process.env.ARK_IMAGE_MODEL || 'doubao-seedream-4-0-250828'
