import { Router } from 'express'
import multer from 'multer'
import { randomUUID } from 'crypto'
import { extname, join, dirname, resolve as resolvePath } from 'path'
import { fileURLToPath } from 'url'
import { existsSync, mkdirSync } from 'fs'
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
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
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

// Upload file — returns file metadata + extracted text
filesRouter.post('/upload', authenticate, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) { res.status(400).json({ error: '请选择文件' }); return }

    const { path, originalname, mimetype, size } = req.file
    const text = await extractText(path, mimetype)

    res.json({
      fileName: originalname,
      fileUrl: `/api/files/${req.file.filename}`,
      fileType: mimetype,
      fileSize: size,
      extractedText: text.slice(0, 50000), // truncate for DB storage
      previewable: mimetype === 'application/pdf' || mimetype.startsWith('image/') || mimetype.startsWith('text/'),
    })
  } catch (err) {
    console.error('File upload error:', err)
    res.status(500).json({ error: '文件上传失败' })
  }
})

// Serve uploaded files
filesRouter.get('/:filename', (req, res) => {
  const resolved = resolvePath(uploadsDir, req.params.filename)
  if (!resolved.startsWith(uploadsDir)) { res.status(403).json({ error: '禁止访问' }); return }
  if (!existsSync(resolved)) { res.status(404).json({ error: '文件不存在' }); return }
  res.sendFile(resolved)
})
