import sharp from 'sharp'
import { existsSync } from 'fs'
import { mkdir } from 'fs/promises'
import { join } from 'path'

const LOGO_DIR = join(import.meta.dirname, '..', 'logo')
const OUT_DIR = join(import.meta.dirname, '..', 'public', 'logos')

const MAPPING: Record<string, string> = {
  '国家中小学生智慧教育平台.png': 'smartedu',
  '可汗学院.png': 'khanacademy',
  '学堂在线.png': 'xuetangx',
  '国家智慧教育公共服务平台.png': 'smartedu-main',
  '人民教育出版社.png': 'pep',
  '中国国家数字图书馆.png': 'nlc',
  '华东师范大学出版社.png': 'ecnupress',
  '电子课本网.png': 'dzkbw',
  '书香中国.png': 'chineseall',
  '万方.png': 'wanfang',
  '知网.png': 'cnki',
  '百度.png': 'baiduxueshu',
  '网易公开课.png': 'open163',
  '学习通.png': 'chaoxing',
}

await mkdir(OUT_DIR, { recursive: true })

const results: { id: string; size: number; dims: string }[] = []

for (const [filename, id] of Object.entries(MAPPING)) {
  const src = join(LOGO_DIR, filename)
  const dest = join(OUT_DIR, `${id}.png`)
  if (!existsSync(src)) {
    console.error(`MISSING: ${filename}`)
    continue
  }

  try {
    // Trim transparent edges, then resize+pad to 112x112 with white background
    await sharp(src)
      .trim()
      .resize(112, 112, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255 },
      })
      .png({ quality: 85, compressionLevel: 9 })
      .toFile(dest)

    const meta = await sharp(dest).metadata()
    const kb = ((meta.size ?? 0) / 1024).toFixed(1)
    results.push({ id, size: meta.size!, dims: `${meta.width}x${meta.height}` })
    console.log(`${id}.png  ${meta.width}x${meta.height}  ${kb}KB`)
  } catch (err) {
    console.error(`FAIL: ${filename}`, err)
  }
}

// Summary
const total = results.reduce((s, r) => s + r.size, 0)
console.log(`\n—— ${results.length} logos, total ${(total / 1024).toFixed(1)}KB ——`)
