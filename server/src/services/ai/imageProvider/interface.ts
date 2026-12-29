// IImageProvider interface — abstracts image generation APIs
// v1: 火山引擎 Seedream | v2 (future): DALL-E, Stable Diffusion, etc.

export interface ImageGenOptions {
  /** Image width in pixels (default 1024) */
  width?: number
  /** Image height in pixels (default 1024) */
  height?: number
  /** Number of images to generate (default 1) */
  n?: number
  /** Style hint for the generated image */
  style?: 'illustration' | 'diagram' | 'infographic' | 'photo' | 'abstract'
  /** Negative prompt — what NOT to include */
  negativePrompt?: string
  /** Seed for reproducible generation */
  seed?: number
}

export interface ImageGenResult {
  /** Base64-encoded image data */
  imageBase64: string
  /** MIME type */
  mimeType: string
  /** Revised prompt (what the model actually used) */
  revisedPrompt?: string
}

export interface IImageProvider {
  /** Generate image(s) from a text prompt */
  generate(prompt: string, options?: ImageGenOptions): Promise<ImageGenResult[]>

  /** Check if the provider is properly configured and available */
  isAvailable(): boolean
}
