import { readFileSync } from 'fs'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const pdfParse = require('pdf-parse')

// mammoth is ESM-only, lazy load
async function extractDocx(filePath: string): Promise<string> {
  const mammoth = await import('mammoth')
  const result = await mammoth.extractRawText({ path: filePath })
  return result.value
}

export async function extractText(filePath: string, mimeType: string): Promise<string> {
  try {
    if (mimeType === 'application/pdf') {
      const buffer = readFileSync(filePath)
      const data = await pdfParse(buffer)
      return data.text
    }

    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return await extractDocx(filePath)
    }

    if (mimeType === 'text/plain' || mimeType === 'text/markdown' || mimeType === 'text/csv') {
      return readFileSync(filePath, 'utf-8')
    }

    if (mimeType.startsWith('image/')) {
      return '' // OCR not available for MVP
    }

    return '' // unsupported format
  } catch {
    return '' // extraction failure is non-fatal
  }
}

export function isPreviewable(mimeType: string): boolean {
  return mimeType === 'application/pdf' ||
    mimeType.startsWith('image/') ||
    mimeType.startsWith('text/') ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
}
