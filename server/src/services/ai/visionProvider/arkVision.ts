// Vision Provider — 火山引擎 Ark Vision API (doubao model)
// Uses the Responses API (NOT Chat Completions) for image analysis
// Docs: https://www.volcengine.com/docs/82379
import { ARK_API_KEY, ARK_BASE_URL, ARK_VISION_MODEL } from '../../../config.js'

export interface VisionInput {
  /** Base64-encoded image data (without data URI prefix) */
  imageBase64: string
  /** MIME type of the image (e.g., 'image/png', 'image/jpeg') */
  mimeType?: string
  /** Prompt/question about the image */
  prompt?: string
  /** System prompt for the vision model */
  systemPrompt?: string
}

export interface VisionOutput {
  text: string
  usage?: {
    promptTokens: number
    completionTokens: number
  }
}

/**
 * Analyze an image using the 火山引擎 Ark Vision API.
 * Uses the Responses API format with `input` array (input_image + input_text).
 */
export async function analyzeImage(input: VisionInput): Promise<VisionOutput> {
  const { imageBase64, mimeType = 'image/png', prompt, systemPrompt } = input

  const body: Record<string, unknown> = {
    model: ARK_VISION_MODEL,
    input: [
      {
        type: 'input_image',
        image_url: `data:${mimeType};base64,${imageBase64}`,
      },
      {
        type: 'input_text',
        text: prompt || '请描述这张图片的内容。',
      },
    ],
  }

  // Responses API supports instructions/system prompt
  if (systemPrompt) {
    body.instructions = systemPrompt
  }

  const response = await fetch(`${ARK_BASE_URL}/responses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ARK_API_KEY}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Vision API error ${response.status}: ${errText.slice(0, 300)}`)
  }

  const data = await response.json() as {
    output?: Array<{
      content?: Array<{ text?: string }>
    }>
    usage?: {
      input_tokens: number
      output_tokens: number
    }
  }

  // Extract text from response: output[0].content[0].text
  const text = data.output?.[0]?.content?.[0]?.text || ''

  return {
    text,
    usage: data.usage ? {
      promptTokens: data.usage.input_tokens,
      completionTokens: data.usage.output_tokens,
    } : undefined,
  }
}

/** Quick helper: analyze image with just base64 data and a prompt */
export async function visionChat(
  imageBase64: string,
  prompt: string,
  mimeType = 'image/png',
): Promise<string> {
  const result = await analyzeImage({ imageBase64, mimeType, prompt })
  return result.text
}
