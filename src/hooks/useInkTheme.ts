"use client"

import { useReducedMotion } from "motion/react"
import { useCallback, useSyncExternalStore } from "react"

function getCssVar(name: string): string {
  if (typeof document === "undefined") return ""
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function subscribeToResize(cb: () => void) {
  window.addEventListener("resize", cb)
  return () => window.removeEventListener("resize", cb)
}

/**
 * Centralized hook for ink-wash theme values.
 * Reads CSS custom properties so colors stay in sync with the stylesheet.
 */
export function useInkTheme() {
  const reduce = useReducedMotion()

  // Re-read CSS vars on window resize (responsive themes may change)
  const getSnapshot = useCallback(() => {
    if (typeof document === "undefined") return ""
    return getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()
  }, [])

  // Use primary as a canary — when it changes, consumers re-render
  useSyncExternalStore(subscribeToResize, getSnapshot, getSnapshot)

  const colors = {
    primary: getCssVar("--primary"),
    foreground: getCssVar("--foreground"),
    muted: getCssVar("--muted-foreground"),
    accent: getCssVar("--accent"),
    background: getCssVar("--background"),
  }

  return { colors, reduce }
}
