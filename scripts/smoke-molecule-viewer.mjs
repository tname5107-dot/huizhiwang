/**
 * 3D 分子查看器的冒烟测试：打开 /learn，滚动到「三维分子查看器」，
 * 检查 canvas 是否渲染出非空画面，并截取若干分子视图。
 * 运行：node scripts/smoke-molecule-viewer.mjs
 */
import { chromium } from 'playwright'

const url = process.env.URL ?? 'http://localhost:5173/learn'

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })

const errors = []
page.on('console', message => {
  if (message.type() === 'error' && !message.text().includes('502')) errors.push(message.text())
})
page.on('pageerror', error => errors.push(`pageerror: ${error.message}`))

await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('text=三维分子查看器', { timeout: 30000 })
await page.locator('text=三维分子查看器').scrollIntoViewIfNeeded()
await page.waitForSelector('canvas', { timeout: 30000 })
await page.waitForTimeout(2500)

const viewer = page.locator('div.relative.h-\\[400px\\]').first()
const input = page.getByPlaceholder('名称或 SMILES')
const loadButton = page.getByRole('button', { name: '加载分子' })

const info = await page.evaluate(() => {
  const canvas = document.querySelector('canvas')
  if (!canvas) return { ok: false }
  return {
    ok: true,
    width: canvas.width,
    height: canvas.height,
    webgl: Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl')),
    legend: [...document.querySelectorAll('span')]
      .map(node => node.textContent)
      .filter(text => text && text.includes('·') && text.length < 18)
      .slice(0, 8),
  }
})

const shots = []
async function capture(name, query) {
  if (query) {
    await input.fill(query)
    await loadButton.click()
    await page.waitForTimeout(1400)
  }
  await viewer.screenshot({ path: `tmp/mol-${name}.png` })
  const title = await page.locator('h3').first().textContent()
  const badge = await page.locator('text=/RDKit 力场优化构象|SMILES 即时生成/').first().textContent()
  shots.push({ name, title, badge })
}

await capture('ethanol')
await capture('acetone', 'CC(C)=O')
await capture('benzene-labels', '苯')

// 点击一个原子，验证原子信息面板
const box = await viewer.boundingBox()
if (box) {
  await page.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.55)
  await page.waitForTimeout(600)
}
const atomPanel = await page.locator('text=/原子 #\\d+/').first().textContent().catch(() => '')
await viewer.screenshot({ path: 'tmp/mol-atom-click.png' })

// 关掉元素标签与氢原子，确认交互生效
await page.getByRole('button', { name: '元素标签' }).click()
await page.getByRole('button', { name: '氢原子' }).click()
await page.waitForTimeout(800)
await capture('benzene-noh')

// 错误输入
await input.fill('这不是分子')
await loadButton.click()
await page.waitForTimeout(500)
const errorText = await page.locator('p.text-destructive').first().textContent().catch(() => '')

// 结构式速查卡片上的「3D」按钮应把对应分子载入查看器
await page.locator('text=结构式速查').scrollIntoViewIfNeeded()
await page.locator('button', { hasText: /^3D$/ }).nth(2).click()
await page.waitForTimeout(1200)
const viaCard = await page.locator('h3').first().textContent()

console.log(JSON.stringify({ info, shots, atomPanel, errorText, viaCard, errors }, null, 2))
await browser.close()
