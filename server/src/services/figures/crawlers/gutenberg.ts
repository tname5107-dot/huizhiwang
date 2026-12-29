// Gutenberg crawler — search for public domain books by author
// Uses Gutendex API (https://gutendex.com/)

export interface GutenbergBook {
  title: string
  url: string
  text?: string
  language: string
}

/**
 * Search Gutenberg for books by author name.
 * Returns metadata. Full text download is available via book URL.
 */
export async function searchGutenberg(authorName: string): Promise<GutenbergBook[]> {
  try {
    const url = `https://gutendex.com/books/?search=${encodeURIComponent(authorName)}&languages=en,zh`
    const resp = await fetch(url)
    const data = await resp.json() as any

    const books: GutenbergBook[] = []
    for (const book of (data.results || []).slice(0, 10)) {
      // Find plain text format URL
      const textFormat = book.formats?.['text/plain; charset=utf-8']
        || book.formats?.['text/plain']
      books.push({
        title: book.title,
        url: textFormat || '',
        language: (book.languages || ['en'])[0],
      })
      // Optionally download full text (can be large, so opt-in)
      // if (textFormat) {
      //   const textResp = await fetch(textFormat)
      //   books[books.length - 1].text = await textResp.text()
      // }
    }
    return books
  } catch (err) {
    console.warn('[gutenberg] Search failed:', err)
    return []
  }
}

/**
 * Download a specific book's full text from its plain text URL.
 */
export async function downloadGutenbergBook(textUrl: string): Promise<string | null> {
  try {
    const resp = await fetch(textUrl)
    return await resp.text()
  } catch (err) {
    console.warn('[gutenberg] Download failed:', err)
    return null
  }
}
