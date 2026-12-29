/**
 * Text sanitization utilities for content encoding and safety.
 */

// Replace U+FFFD (Unicode replacement character) and other problematic chars
export function sanitizeText(text: string): string {
  if (!text) return text

  return text
    // Replace Unicode replacement character with empty string
    .replace(/�/g, '')
    // Replace other common encoding artifacts
    .replace(/￾|￿/g, '')
    // Normalize unicode (NFC form for consistency)
    .normalize('NFC')
}

// Regex patterns for IP/URL detection in user content
const IP_PATTERN = /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b/g
const URL_PATTERN = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi
const LOCALHOST_PATTERN = /\b(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d{1,5})?\b/gi

/**
 * Check if text contains IP addresses or URLs that might be a privacy concern.
 * Returns array of matched strings.
 */
export function detectPrivacyLeaks(text: string): string[] {
  if (!text) return []

  const matches: string[] = []

  const ipMatches = text.match(IP_PATTERN)
  if (ipMatches) matches.push(...ipMatches)

  const localMatches = text.match(LOCALHOST_PATTERN)
  if (localMatches) matches.push(...localMatches)

  const urlMatches = text.match(URL_PATTERN)
  if (urlMatches) {
    // Only flag URLs with IP addresses in them
    for (const url of urlMatches) {
      try {
        const host = new URL(url).hostname
        if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) {
          matches.push(url)
        }
      } catch {
        // Skip invalid URLs
      }
    }
  }

  return matches
}
