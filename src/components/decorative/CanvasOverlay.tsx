"use client"

import { useEffect, useRef } from "react"
import { InkParticleEngine, type EmitterConfig } from "@/lib/inkParticleEngine"

interface CanvasOverlayProps {
  emitters: EmitterConfig[]
}

export function CanvasOverlay({ emitters }: CanvasOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<InkParticleEngine | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new InkParticleEngine(canvas, emitters)
    engineRef.current = engine
    engine.start()

    const onActivity = () => engine.markActivity()
    document.addEventListener("mousemove", onActivity, { passive: true })
    document.addEventListener("touchmove", onActivity, { passive: true })
    document.addEventListener("scroll", onActivity, { passive: true })

    return () => {
      document.removeEventListener("mousemove", onActivity)
      document.removeEventListener("touchmove", onActivity)
      document.removeEventListener("scroll", onActivity)
      engine.stop()
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    engineRef.current?.updateEmitters(emitters)
  }, [emitters])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  )
}
