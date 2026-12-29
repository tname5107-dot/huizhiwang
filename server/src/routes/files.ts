import { Router, Request, Response, NextFunction } from 'express'
import multer from 'multer'
import { randomUUID } from 'crypto'
import { extname, join, dirname, resolve as resolvePath } from 'path'
import { fileURLToPath } from 'url'
import { existsSync, mkdirSync } from 'fs'
import sharp from 'sharp'
import { authenticate } from '../middleware/auth.js'
import { extractText } from '../services/fileParser.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const uploadsDir = join(__dirname, '../../uploads')

if (!existsSync(uploadsDir)) {
  mkdirSync(uploadsDir, { recursive: true })
}

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (_req, file, cb) => {
    const id = randomUUID()
    const ext = extname(file.originalname)
    cb(null, `${id}${ext}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain', 'text/markdown', 'text/csv',
      'image/png', 'image/jpeg', 'image/gif', 'image/webp',
    ]
    if (allowed.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error(`不支持的文件类型: ${file.mimetype}`))
    }
  },
})

export const filesRouter = Router()

// Multer error handling middleware — catches file size / type rejection
function handleMulterError(err: any, _req: Request, res: Response, next: NextFunction) {
  if (err) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: '文件过大，最大支持 100MB' })
      return
    }
    if (err.message?.startsWith('不支持的文件类型')) {
      res.status(415).json({ error: err.message })
      return
    }
    res.status(400).json({ error: err.message || '文件上传失败' })
    return
  }
  next()
}

// Process image: compress + generate thumbnail
async function processImage(filePath: string, fileId: string) {
  const image = sharp(filePath)
  const metadata = await image.metadata()
  const ext = extname(filePath).toLowerCase()

  // Determine output format (keep original, webp for JPEG/PNG)
  const useWebp = ['.jpg', '.jpeg', '.png'].includes(ext)

  // Resize to max 2000px wide, compress
  const mainBuf = await image
    .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
    .toBuffer()

  // Generate thumbnail: 400px
  const thumbBuf = await sharp(filePath)
    .resize(400, 400, { fit: 'inside', withoutEnlargement: true })
    .toBuffer()

  // Overwrite original with compressed version
  await sharp(mainBuf).toFile(filePath)

  // Write thumbnail
  const thumbName = `${fileId}_thumb${ext}`
  const thumbPath = join(uploadsDir, thumbName)
  await sharp(thumbBuf).toFile(thumbPath)

  return {
    width: metadata.width || 0,
    height: metadata.height || 0,
    format: metadata.format,
    thumbnailUrl: `/api/files/${thumbName}`,
  }
}

// Upload file — returns file metadata + extracted text
filesRouter.post('/upload', authenticate, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) { res.status(400).json({ error: '请选择文件' }); return }

    const { path, originalname, mimetype, size } = req.file
    const isImage = mimetype.startsWith('image/')
    const fileId = req.file.filename.replace(extname(req.file.filename), '')
    const text = await extractText(path, mimetype)

    let imageMeta = null
    if (isImage) {
      try {
        imageMeta = await processImage(path, fileId)
      } catch (e) {
        console.error('Image processing failed:', e)
      }
    }

    res.json({
      fileName: originalname,
      fileUrl: `/api/files/${req.file.filename}`,
      fileType: mimetype,
      fileSize: size,
      extractedText: text.slice(0, 50000),
      previewable: mimetype === 'application/pdf' || mimetype.startsWith('image/') || mimetype.startsWith('text/'),
      ...(imageMeta || {}),
    })
  } catch (err) {
    console.error('File upload error:', err)
    res.status(500).json({ error: '文件上传失败' })
  }
})

// Image-only upload (for avatars, inline images)
filesRouter.post('/upload/image', authenticate, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) { res.status(400).json({ error: '请选择图片' }); return }

    const { path, originalname, mimetype } = req.file
    if (!mimetype.startsWith('image/')) {
      res.status(400).json({ error: '只支持图片文件' }); return
    }

    const fileId = req.file.filename.replace(extname(req.file.filename), '')
    const imageMeta = await processImage(path, fileId)

    res.json({
      fileName: originalname,
      fileUrl: `/api/files/${req.file.filename}`,
      thumbnailUrl: imageMeta.thumbnailUrl,
      fileType: mimetype,
      width: imageMeta.width,
      height: imageMeta.height,
    })
  } catch (err) {
    console.error('Image upload error:', err)
    res.status(500).json({ error: '图片上传失败' })
  }
})

// Serve uploaded files
filesRouter.get('/:filename', (req, res) => {
  const resolved = resolvePath(uploadsDir, req.params.filename)
  if (!resolved.startsWith(uploadsDir)) { res.status(403).json({ error: '禁止访问' }); return }
  if (!existsSync(resolved)) { res.status(404).json({ error: '文件不存在' }); return }
  res.sendFile(resolved)
})

// Catch Multer errors (file too large, wrong type, etc.)
filesRouter.use(handleMulterError)
