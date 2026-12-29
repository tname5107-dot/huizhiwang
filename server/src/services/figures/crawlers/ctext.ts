// ctext crawler — Chinese Text Project (ctext.org) for classical Chinese texts
// Ideal for figures like 孔子, 王阳明, 墨子

export interface CtextResult {
  title: string
  url: string
  text?: string
}

/**
 * Search ctext.org for texts related to a figure.
 */
export async function searchCtext(figureName: string): Promise<CtextResult[]> {
  try {
    // Search for texts
    const searchUrl = `https://ctext.org/search.pl?if=en&remap=${encodeURIComponent(figureName)}`
    const resp = await fetch(searchUrl, {
      headers: { 'User-Agent': 'HuiZhiWang/1.0 (Educational Research)' }
    })
    const html = await resp.text()

    // Parse search results — extract text links
    const results: CtextResult[] = []
    const linkRegex = /<a[^>]*href="(\/texts?\.pl\?[^"]*)"[^>]*>([^<]+)<\/a>/g
    let match
    while ((match = linkRegex.exec(html)) !== null) {
      const href = match[1]
      const title = match[2].replace(/<[^>]*>/g, '').trim()
      if (title && !results.find(r => r.url === href)) {
        results.push({
          title,
          url: `https://ctext.org${href}`,
        })
      }
    }

    return results.slice(0, 10)
  } catch (err) {
    console.warn('[ctext] Search failed:', err)
    return []
  }
}

/**
 * Fetch the full text of a specific ctext page.
 * Note: ctext.org texts are typically paginated by chapter.
 */
export async function fetchCtextText(ctextUrl: string): Promise<string | null> {
  try {
    const resp = await fetch(ctextUrl, {
      headers: { 'User-Agent': 'HuiZhiWang/1.0 (Educational Research)' }
    })
    const html = await resp.text()

    // Extract main text content (between <div class="ctext"> or similar)
    const textMatch = html.match(/<div[^>]*class="[^"]*ctext[^"]*"[^>]*>([\s\S]*?)<\/div>/)
    if (textMatch) {
      // Strip HTML tags
      return textMatch[1].replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim()
    }

    // Fallback: extract all text from body
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/)
    if (bodyMatch) {
      return bodyMatch[1].replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().slice(0, 50000)
    }

    return null
  } catch (err) {
    console.warn('[ctext] Text fetch failed:', err)
    return null
  }
}
