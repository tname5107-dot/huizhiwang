"use client"

import { motion, AnimatePresence } from "motion/react"
import { useLocation } from "react-router-dom"
import { cn } from "@/lib/utils"

type TransitionMode = "fade" | "brush" | "ink"

interface PageTransitionProps {
  children: React.ReactNode
  mode?: TransitionMode
  className?: string
}

const modeConfig: Record<TransitionMode, {
  initial: Record<string, any>
  animate: Record<string, any>
  exit: Record<string, any>
  transition: Record<string, any>
}> = {
  fade: {
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -6 },
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
  },
  brush: {
    initial: { clipPath: "inset(0 100% 0 0)", opacity: 0.5 },
    animate: { clipPath: "inset(0 0% 0 0)", opacity: 1 },
    exit: { clipPath: "inset(0 0% 0 100%)", opacity: 0.5 },
    transition: { duration: 0.5, ease: [0.4, 0, 0.2, 1] },
  },
  ink: {
    initial: { opacity: 0, scale: 0.96, filter: "blur(8px)" },
    animate: { opacity: 1, scale: 1, filter: "blur(0px)" },
    exit: { opacity: 0, scale: 0.96, filter: "blur(4px)" },
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
}

export function PageTransition({ children, mode = "fade", className }: PageTransitionProps) {
  const location = useLocation()
  const config = modeConfig[mode]

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={config.initial}
        animate={config.animate}
        exit={config.exit}
        transition={config.transition}
        className={cn(className)}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
