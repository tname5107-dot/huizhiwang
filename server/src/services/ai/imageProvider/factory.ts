// ImageProvider factory — returns the configured image generation provider
import { volcengineImageProvider } from './volcengine.js'
import type { IImageProvider } from './interface.js'

let cachedProvider: IImageProvider | null = null

export function getImageProvider(): IImageProvider {
  if (!cachedProvider) {
    // v1: 火山引擎 Seedream (only provider for now)
    cachedProvider = volcengineImageProvider
  }
  return cachedProvider
}

/** Reset cached provider (for testing) */
export function resetImageProvider(): void {
  cachedProvider = null
}
