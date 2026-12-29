// Admin Image Generation Routes — trigger AI image generation for column articles
import { Router } from 'express'
import { authenticate } from '../../middleware/auth.js'
import { pool } from '../../db/pool.js'
import { generateArticleImages } from '../../services/ai/imageGenerator.js'

export const imageGenRouter = Router()

// POST /api/admin/image-gen/:contentId — Generate images for a specific article (admin only)
imageGenRouter.post('/:contentId', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { contentId } = req.params

    // Fetch article data
    const { rows: [article] } = await pool.query(
      `SELECT id, title, content, extra
       FROM contents
       WHERE id = $1 AND content_type = 'column'`,
      [contentId]
    )

    if (!article) {
      res.status(404).json({ error: '文章不存在或不是专栏文章' })
      return
    }

    // Check if images already exist
    const existingImages = article.extra?.generated_images
    if (existingImages && existingImages.length > 0) {
      res.json({
        message: '该文章已有生成图片',
        images: existingImages,
        regenerated: false,
      })
      return
    }

    // Extract outline from extra
    const outline = article.extra?.outline
    const chapters = outline?.chapters as Array<{ heading: string; keyPoints: string[] }> | undefined

    // Generate images
    const images = await generateArticleImages({
      contentId: article.id,
      title: article.title,
      chapters,
      summary: article.content?.slice(0, 500),
    })

    res.json({
      message: images.length > 0 ? `成功生成 ${images.length} 张图片` : '图片生成失败或未配置图片服务',
      images,
      regenerated: false,
    })
  } catch (err) {
    console.error('POST /api/admin/image-gen/:contentId error:', err)
    res.status(500).json({ error: '图片生成失败' })
  }
})

// POST /api/admin/image-gen/:contentId/regenerate — Regenerate images (admin only)
imageGenRouter.post('/:contentId/regenerate', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { contentId } = req.params

    const { rows: [article] } = await pool.query(
      `SELECT id, title, content, extra
       FROM contents
       WHERE id = $1 AND content_type = 'column'`,
      [contentId]
    )

    if (!article) {
      res.status(404).json({ error: '文章不存在或不是专栏文章' })
      return
    }

    // Clear existing images
    await pool.query(
      `UPDATE contents
       SET extra = extra - 'generated_images'
       WHERE id = $1`,
      [contentId]
    )

    const outline = article.extra?.outline
    const chapters = outline?.chapters as Array<{ heading: string; keyPoints: string[] }> | undefined

    const images = await generateArticleImages({
      contentId: article.id,
      title: article.title,
      chapters,
      summary: article.content?.slice(0, 500),
    })

    res.json({
      message: images.length > 0 ? `成功重新生成 ${images.length} 张图片` : '图片生成失败或未配置图片服务',
      images,
      regenerated: true,
    })
  } catch (err) {
    console.error('POST /api/admin/image-gen/:contentId/regenerate error:', err)
    res.status(500).json({ error: '图片重新生成失败' })
  }
})
