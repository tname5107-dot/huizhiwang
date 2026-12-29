// Image Generator Service — generates illustrations for column articles
// Generates images based on article title, outline chapters, and key concepts
import { getImageProvider } from './imageProvider/factory.js'
import { pool } from '../../db/pool.js'
import type { ImageGenResult } from './imageProvider/interface.js'

const IMAGE_STORAGE_DIR = 'public/images/column'

export interface ArticleImageTask {
  contentId: string
  title: string
  /** Outline chapters — one image per chapter */
  chapters?: Array<{ heading: string; keyPoints: string[] }>
  /** Overall article summary for a hero image */
  summary?: string
}

export interface GeneratedImage {
  url: string
  prompt: string
  chapterIndex?: number
  chapterHeading?: string
  width: number
  height: number
}

/**
 * Generate images for a column article.
 * Strategy: one hero image for the article + one illustration per chapter.
 * Images are stored as base64 in the database (extra JSONB) for simplicity.
 */
export async function generateArticleImages(task: ArticleImageTask): Promise<GeneratedImage[]> {
  const provider = getImageProvider()

  if (!provider.isAvailable()) {
    console.warn('Image provider not configured, skipping image generation')
    return []
  }

  const images: GeneratedImage[] = []

  try {
    // 1. Generate hero image based on title + summary
    const heroPrompt = buildImagePrompt({
      title: task.title,
      summary: task.summary,
      type: 'hero',
    })

    const [heroResult] = await provider.generate(heroPrompt, {
      width: 1024,
      height: 576, // 16:9
      style: 'illustration',
    })

    if (heroResult?.imageBase64) {
      const url = await saveImage(heroResult.imageBase64, task.contentId, 'hero')
      images.push({
        url,
        prompt: heroPrompt,
        width: 1024,
        height: 576,
      })
    }

    // 2. Generate chapter illustrations (max 3 to control cost)
    const chapters = task.chapters?.slice(0, 3) || []
    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i]
      const chPrompt = buildImagePrompt({
        title: task.title,
        chapter: ch.heading,
        keyPoints: ch.keyPoints,
        type: 'chapter',
      })

      const [chResult] = await provider.generate(chPrompt, {
        width: 768,
        height: 432, // 16:9, slightly smaller for inline
        style: 'diagram',
      })

      if (chResult?.imageBase64) {
        const url = await saveImage(chResult.imageBase64, task.contentId, `chapter-${i}`)
        images.push({
          url,
          prompt: chPrompt,
          chapterIndex: i,
          chapterHeading: ch.heading,
          width: 768,
          height: 432,
        })
      }
    }
  } catch (err) {
    console.error('Image generation failed:', err)
    // Don't throw — image generation is best-effort
  }

  return images
}

/** Build a prompt optimized for educational illustrations */
function buildImagePrompt(params: {
  title: string
  summary?: string
  chapter?: string
  keyPoints?: string[]
  type: 'hero' | 'chapter'
}): string {
  const { title, summary, chapter, keyPoints, type } = params

  if (type === 'hero') {
    return [
      `为教育文章创建插图：${title}`,
      summary ? `内容概要：${summary.slice(0, 200)}` : '',
      '风格：简洁现代的教育插图，配色温暖专业，适合学习平台使用。',
      '不要包含任何文字或标签在图片中。',
    ].filter(Boolean).join(' ')
  }

  // Chapter illustration
  const kpStr = keyPoints?.length ? `关键点：${keyPoints.join('、')}` : ''
  return [
    `为教育文章章节创建示意图：${chapter || title}`,
    kpStr,
    '风格：清晰的概念示意图/思维导图风格，帮助读者理解抽象概念。',
    '背景简洁，重点突出，配色协调。',
    '不要包含文字标签在图片中。',
  ].filter(Boolean).join(' ')
}

/** Save base64 image and return the public URL */
async function saveImage(base64: string, contentId: string, suffix: string): Promise<string> {
  // Store in extra JSONB on the contents table
  const imageData = {
    suffix,
    base64,
    mimeType: 'image/png',
    createdAt: new Date().toISOString(),
  }

  // Append to existing images array in extra
  await pool.query(
    `UPDATE contents
     SET extra = COALESCE(extra, '{}'::jsonb) || jsonb_build_object(
       'generated_images',
       COALESCE(extra->'generated_images', '[]'::jsonb) || $2::jsonb
     )
     WHERE id = $1`,
    [contentId, JSON.stringify(imageData)]
  )

  // Return a data URL that can be used directly in the frontend
  return `data:image/png;base64,${base64}`
}
