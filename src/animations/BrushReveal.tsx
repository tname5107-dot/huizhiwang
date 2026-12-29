"use client"

import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

interface BrushRevealProps {
  children: React.ReactNode
  className?: string
  delay?: number
  duration?: number
  direction?: "left-to-right" | "right-to-left" | "top-to-bottom"
}

const clipDirections: Record<string, [string, string]> = {
  "left-to-right":   ["inset(0 100% 0 0)", "inset(0 0% 0 0)"],
  "right-to-left":   ["inset(0 0 0 100%)", "inset(0 0 0 0%)"],
  "top-to-bottom":   ["inset(0 0 100% 0)", "inset(0 0 0% 0)"],
}

/**
 * Clip-path reveal on scroll into view.
 * Content slides into view with a smooth directional unmasking effect.
 */
export function BrushReveal({
  children,
  className,
  delay = 0,
  duration = 0.7,
  direction = "left-to-right",
}: BrushRevealProps) {
  const reduce = useReducedMotion()
  const [from, to] = clipDirections[direction]

  if (reduce) return <div className={cn(className)}>{children}</div>

  return (
    <motion.div
      className={cn(className)}
      initial={{ clipPath: from, opacity: 0.4 }}
      whileInView={{ clipPath: to, opacity: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration, delay, ease: [0.4, 0, 0.2, 1] }}
    >
      {children}
    </motion.div>
  )
}

interface BrushRevealHeadingProps {
  children: React.ReactNode
  className?: string
  as?: "h1" | "h2" | "h3"
  delay?: number
}

/**
 * Heading-specific clip reveal with smooth transition.
 */
export function BrushRevealHeading({
  children,
  className,
  as: Tag = "h1",
  delay = 0,
}: BrushRevealHeadingProps) {
  const reduce = useReducedMotion()

  if (reduce) return <Tag className={cn(className)}>{children}</Tag>

  return (
    <motion.div
      initial={{ clipPath: "inset(0 100% 0 0)", opacity: 0.4 }}
      whileInView={{ clipPath: "inset(0 0% 0 0)", opacity: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, delay, ease: [0.4, 0, 0.2, 1] }}
    >
      <motion.div
        initial={{ scale: 1.02, color: "var(--muted-foreground)" }}
        whileInView={{ scale: 1, color: "var(--foreground)" }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5, delay: delay + 0.15, ease: [0.16, 1, 0.3, 1] }}
      >
        <Tag className={cn(className)}>{children}</Tag>
      </motion.div>
    </motion.div>
  )
}
