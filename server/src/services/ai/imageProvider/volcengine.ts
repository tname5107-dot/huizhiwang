// 火山引擎 Ark Image Generation Provider — implements IImageProvider
// Uses doubao-seedream model for text-to-image generation
// API docs: https://www.volcengine.com/docs/6791/1347770
import { ARK_API_KEY, ARK_BASE_URL, ARK_IMAGE_MODEL } from '../../../config.js'
import type { IImageProvider, ImageGenOptions, ImageGenResult } from './interface.js'

const STYLE_PROMPTS: Record<string, string> = {
  illustration: '，教育插画风格，简洁清晰，适合学生阅读',
  diagram: '，图表/示意图风格，逻辑清晰，标注明确',
  infographic: '，信息图风格，数据可视化，色彩丰富',
  photo: '，写实照片风格，高清',
  abstract: '，抽象艺术风格，富有创意',
}

export const volcengineImageProvider: IImageProvider = {
  isAvailable(): boolean {
    return !!ARK_API_KEY
  },

  async generate(prompt: string, options?: ImageGenOptions): Promise<ImageGenResult[]> {
    const styleHint = options?.style ? (STYLE_PROMPTS[options.style] || '') : ''
    const fullPrompt = `${prompt}${styleHint}`

    const body: Record<string, unknown> = {
      model: ARK_IMAGE_MODEL,
      prompt: fullPrompt,
      n: options?.n ?? 1,
      size: `${options?.width || 1024}x${options?.height || 1024}`,
      response_format: 'b64_json',
    }

    if (options?.negativePrompt) {
      body.negative_prompt = options.negativePrompt
    }
    if (options?.seed != null) {
      body.seed = options.seed
    }

    const response = await fetch(`${ARK_BASE_URL}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ARK_API_KEY}`,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`Image generation API error ${response.status}: ${errText.slice(0, 300)}`)
    }

    const data = await response.json() as {
      data?: Array<{
        b64_json?: string
        revised_prompt?: string
        url?: string
      }>
    }

    return (data.data || []).map(item => ({
      imageBase64: item.b64_json || '',
      mimeType: 'image/png',
      revisedPrompt: item.revised_prompt,
    }))
  },
}
