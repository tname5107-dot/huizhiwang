"use client"

import { motion, useReducedMotion, type Variants } from "motion/react"
import { cn } from "@/lib/utils"

interface ScrollRevealProps {
  children: React.ReactNode
  className?: string
  delay?: number
  direction?: "up" | "down" | "left" | "right"
  once?: boolean
  effect?: "fade" | "cyber" | "reveal"
}

const directionVariants: Record<string, Variants> = {
  up:    { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0 } },
  down:  { hidden: { opacity: 0, y: -24 }, visible: { opacity: 1, y: 0 } },
  left:  { hidden: { opacity: 0, x: -24 }, visible: { opacity: 1, x: 0 } },
  right: { hidden: { opacity: 0, x: 24 }, visible: { opacity: 1, x: 0 } },
}

const effectTransitions: Record<string, any> = {
  fade:   { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
  cyber:  { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  reveal: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
}

export function ScrollReveal({
  children,
  className,
  delay = 0,
  direction = "up",
  once = true,
  effect = "fade",
}: ScrollRevealProps) {
  const reduce = useReducedMotion()

  return (
    <motion.div
      className={cn(className)}
      initial={reduce ? false : "hidden"}
      whileInView="visible"
      viewport={{ once, amount: 0.15 }}
      variants={directionVariants[direction]}
      transition={{ ...effectTransitions[effect], delay }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerList({
  children,
  className,
  staggerDelay = 0.06,
}: {
  children: React.ReactNode
  className?: string
  staggerDelay?: number
}) {
  const reduce = useReducedMotion()

  return (
    <motion.div
      className={cn(className)}
      initial={reduce ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: staggerDelay } },
      }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const reduce = useReducedMotion()

  return (
    <motion.div
      className={cn(className)}
      variants={
        reduce
          ? undefined
          : {
              hidden: { opacity: 0, y: 20 },
              visible: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
              },
            }
      }
    >
      {children}
    </motion.div>
  )
}
