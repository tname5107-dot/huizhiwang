import { createNoise } from "./simplexNoise"

export type EmitterKind = "mist" | "petal" | "ink-dot" | "bird" | "fish" | "leaf" | "stream"

export interface ParticleStyle {
  color: string
  sizeMin: number
  sizeMax: number
  alphaMin: number
  alphaMax: number
  speedX: number
  speedY: number
  life: number
  flowSpeed?: number
}

export interface EmitterConfig {
  kind: EmitterKind
  zone: { x: number; y: number; w: number; h: number }
  rate: number
  maxParticles: number
  style: ParticleStyle
  useFlowField?: boolean
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  alpha: number
  kind: EmitterKind
  phase: number
  emitterIdx: number
  history: { x: number; y: number }[]
  useFlow: boolean
}

interface FlowLine {
  x: number
  y: number
  life: number
  maxLife: number
  alpha: number
  segments: { x: number; y: number }[]
}

export class InkParticleEngine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private emitters: EmitterConfig[] = []
  private particles: Particle[] = []
  private flowLines: FlowLine[] = []
  private running = false
  private rafId = 0
  private lastFrame = 0
  private lastActivity = 0
  private dpr = 1
  private width = 0
  private height = 0
  private resizeObserver: ResizeObserver | null = null
  private noiseX = createNoise(42)
  private noiseY = createNoise(137)
  private flowTime = 0
  private flowSpawnTimer = 0

  constructor(canvas: HTMLCanvasElement, emitters: EmitterConfig[]) {
    this.canvas = canvas
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("Cannot get 2d context")
    this.ctx = ctx
    this.emitters = emitters
    this.resize()

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas.parentElement || canvas)
  }

  start() {
    if (this.running) return
    this.running = true
    this.lastFrame = performance.now()
    this.lastActivity = this.lastFrame
    this.rafId = requestAnimationFrame(this.loop)
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.rafId)
    this.resizeObserver?.disconnect()
  }

  updateEmitters(emitters: EmitterConfig[]) {
    this.emitters = emitters
  }

  markActivity() {
    this.lastActivity = performance.now()
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    this.width = rect.width
    this.height = rect.height
    this.canvas.width = rect.width * this.dpr
    this.canvas.height = rect.height * this.dpr
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
  }

  private sampleFlow(x: number, y: number, t: number): { vx: number; vy: number } {
    const scale = 0.0012
    const nx = this.noiseX(x * scale, y * scale + t * 0.03)
    const ny = this.noiseY(x * scale + 1000, y * scale + t * 0.03)
    // Bias downward for a gentle waterfall feel
    return { vx: nx * 1.5, vy: ny * 0.8 + 0.4 }
  }

  private loop = (now: number) => {
    if (!this.running) return

    const dt = Math.min((now - this.lastFrame) / 1000, 0.1)
    this.lastFrame = now

    if (now - this.lastActivity < 3000) {
      this.flowTime += dt
      this.update(dt)
      this.updateFlowLines(dt)
    }

    this.draw()

    this.rafId = requestAnimationFrame(this.loop)
  }

  private updateFlowLines(dt: number) {
    this.flowSpawnTimer += dt
    // Spawn flow lines periodically
    if (this.flowSpawnTimer > 0.6 && this.flowLines.length < 8) {
      this.flowSpawnTimer = 0
      const x = Math.random() * this.width
      const y = Math.random() * this.height * 0.6
      const line: FlowLine = {
        x, y,
        life: 8 + Math.random() * 10,
        maxLife: 8 + Math.random() * 10,
        alpha: 0.03 + Math.random() * 0.05,
        segments: [{ x, y }],
      }
      this.flowLines.push(line)
    }

    for (let i = this.flowLines.length - 1; i >= 0; i--) {
      const line = this.flowLines[i]
      line.life -= dt
      if (line.life <= 0) {
        this.flowLines.splice(i, 1)
        continue
      }
      // Extend the flow line
      const last = line.segments[line.segments.length - 1]
      if (!last) continue
      const flow = this.sampleFlow(last.x, last.y, this.flowTime)
      const step = 3 + Math.random() * 4
      const nx = last.x + flow.vx * step
      const ny = last.y + flow.vy * step
      line.segments.push({ x: nx, y: ny })
      if (line.segments.length > 60) line.segments.shift()
      // Keep in bounds
      if (nx < -50 || nx > this.width + 50 || ny < -50 || ny > this.height + 50) {
        line.life = 0
      }
    }
  }

  private update(dt: number) {
    for (let i = 0; i < this.emitters.length; i++) {
      const e = this.emitters[i]
      const active = this.countActive(i)
      if (active < e.maxParticles && Math.random() < e.rate * dt) {
        this.spawn(e)
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life -= dt
      if (p.life <= 0) {
        this.particles.splice(i, 1)
        continue
      }

      const progress = 1 - p.life / p.maxLife

      // Apply flow field influence if enabled
      if (p.useFlow) {
        const flow = this.sampleFlow(p.x, p.y, this.flowTime)
        const fs = (this.emitters[p.emitterIdx]?.style.flowSpeed) ?? 0.5
        p.vx += (flow.vx * fs - p.vx) * 0.02
        p.vy += (flow.vy * fs - p.vy) * 0.02
      }

      switch (p.kind) {
        case "mist":
          p.x += p.vx * dt
          p.y += p.vy * dt + Math.sin(progress * Math.PI * 2 + p.phase) * 0.15
          break
        case "petal":
          p.x += Math.sin(progress * Math.PI * 3 + p.phase) * p.vx * dt * 4
          p.y += p.vy * dt
          break
        case "ink-dot":
          break
        case "bird":
          p.x += p.vx * dt
          p.y += Math.sin(progress * Math.PI * 2) * 0.4
          break
        case "fish":
          p.x += p.vx * dt + Math.sin(progress * Math.PI * 2 + p.phase) * 0.6
          p.y += p.vy * dt
          break
        case "leaf":
          p.x += Math.sin(progress * Math.PI * 2 + p.phase) * 1.2
          p.y += p.vy * dt
          break
        case "stream":
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.history.push({ x: p.x, y: p.y })
          if (p.history.length > 20) p.history.shift()
          break
      }

      if (p.x < -60) p.x = this.width + 60
      if (p.x > this.width + 60) p.x = -60
      if (p.y < -60) p.y = this.height + 60
      if (p.y > this.height + 60) p.y = -60
    }
  }

  private countActive(emitterIdx: number): number {
    let count = 0
    for (const p of this.particles) {
      if (p.emitterIdx === emitterIdx) count++
    }
    return count
  }

  private spawn(config: EmitterConfig) {
    const z = config.zone
    const s = config.style
    const x = (z.x + Math.random() * z.w) * this.width
    const y = (z.y + Math.random() * z.h) * this.height

    const useFlow = config.useFlowField ?? false

    const particle: Particle = {
      x,
      y,
      vx: useFlow ? 0 : (Math.random() - 0.5) * s.speedX,
      vy: useFlow ? 0 : s.speedY * (0.5 + Math.random() * 0.5),
      life: s.life * (0.6 + Math.random() * 0.4),
      maxLife: s.life,
      size: s.sizeMin + Math.random() * (s.sizeMax - s.sizeMin),
      color: s.color,
      alpha: s.alphaMin + Math.random() * (s.alphaMax - s.alphaMin),
      kind: config.kind,
      phase: Math.random() * Math.PI * 2,
      emitterIdx: this.emitters.indexOf(config),
      history: useFlow ? [{ x, y }] : [],
      useFlow,
    }

    if (useFlow) {
      const flow = this.sampleFlow(x, y, this.flowTime)
      particle.vx = flow.vx * (s.flowSpeed ?? 0.5)
      particle.vy = flow.vy * (s.flowSpeed ?? 0.5)
    }

    this.particles.push(particle)
  }

  private draw() {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.width, this.height)

    // Draw flow lines first (behind particles)
    for (const line of this.flowLines) {
      const fadeIn = Math.min(1, line.life / (line.maxLife * 0.2))
      const fadeOut = Math.min(1, line.life / 0.6)
      const alpha = line.alpha * fadeIn * fadeOut
      if (alpha <= 0.002 || line.segments.length < 4) continue

      ctx.globalAlpha = alpha
      ctx.strokeStyle = "rgba(148,163,184,0.4)"
      ctx.lineWidth = 0.8
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.beginPath()
      const first = line.segments[0]
      if (!first) continue
      ctx.moveTo(first.x, first.y)
      for (let i = 1; i < line.segments.length; i++) {
        const s = line.segments[i]
        if (s) ctx.lineTo(s.x, s.y)
      }
      ctx.stroke()
    }

    for (const p of this.particles) {
      const fadeIn = Math.min(1, p.life / (p.maxLife * 0.2))
      const fadeOut = Math.min(1, p.life / 0.6)
      const alpha = p.alpha * fadeIn * fadeOut
      if (alpha <= 0.01) continue

      ctx.globalAlpha = alpha

      switch (p.kind) {
        case "mist":
          this.drawMist(ctx, p)
          break
        case "petal":
          this.drawPetal(ctx, p)
          break
        case "ink-dot":
          this.drawInkDot(ctx, p)
          break
        case "bird":
          this.drawBird(ctx, p)
          break
        case "fish":
          this.drawFish(ctx, p)
          break
        case "leaf":
          this.drawLeaf(ctx, p)
          break
        case "stream":
          this.drawStream(ctx, p)
          break
      }
    }

    ctx.globalAlpha = 1
  }

  private drawMist(ctx: CanvasRenderingContext2D, p: Particle) {
    const r = p.size
    const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
    gradient.addColorStop(0, p.color)
    gradient.addColorStop(0.5, p.color)
    gradient.addColorStop(1, "transparent")
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  private drawPetal(ctx: CanvasRenderingContext2D, p: Particle) {
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.ellipse(p.x, p.y, p.size, p.size * 0.55, p.phase, 0, Math.PI * 2)
    ctx.fill()
  }

  private drawInkDot(ctx: CanvasRenderingContext2D, p: Particle) {
    const r = p.size * (1 + Math.sin(p.phase + p.life) * 0.15)
    const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
    gradient.addColorStop(0, p.color)
    gradient.addColorStop(0.6, p.color)
    gradient.addColorStop(1, "transparent")
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  private drawBird(ctx: CanvasRenderingContext2D, p: Particle) {
    ctx.strokeStyle = p.color
    ctx.lineWidth = 1.2
    ctx.lineCap = "round"
    const s = p.size
    ctx.beginPath()
    ctx.moveTo(p.x - s, p.y)
    ctx.quadraticCurveTo(p.x - s * 0.5, p.y - s * 0.7, p.x, p.y)
    ctx.quadraticCurveTo(p.x + s * 0.5, p.y - s * 0.7, p.x + s, p.y)
    ctx.stroke()
  }

  private drawFish(ctx: CanvasRenderingContext2D, p: Particle) {
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.ellipse(p.x, p.y, p.size, p.size * 0.4, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(p.x + p.size, p.y)
    ctx.lineTo(p.x + p.size * 1.6, p.y - p.size * 0.45)
    ctx.lineTo(p.x + p.size * 1.6, p.y + p.size * 0.45)
    ctx.closePath()
    ctx.fill()
  }

  private drawLeaf(ctx: CanvasRenderingContext2D, p: Particle) {
    ctx.fillStyle = p.color
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.phase + p.life * 0.5)
    ctx.beginPath()
    ctx.ellipse(0, 0, p.size, p.size * 0.35, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  private drawStream(ctx: CanvasRenderingContext2D, p: Particle) {
    if (p.history.length < 2) {
      // Fallback: draw as small mist
      const r = p.size * 1.5
      const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
      gradient.addColorStop(0, p.color)
      gradient.addColorStop(1, "transparent")
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      ctx.fill()
      return
    }

    ctx.strokeStyle = p.color
    ctx.lineWidth = p.size * 0.6
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.beginPath()
    const first = p.history[0]
    if (!first) return
    ctx.moveTo(first.x, first.y)
    for (let i = 1; i < p.history.length; i++) {
      const h = p.history[i]
      if (h) ctx.lineTo(h.x, h.y)
    }
    ctx.stroke()

    // Soft glow around the stream
    const last = p.history[p.history.length - 1]
    if (last) {
      const gr = ctx.createRadialGradient(last.x, last.y, 0, last.x, last.y, p.size * 2)
      gr.addColorStop(0, p.color)
      gr.addColorStop(1, "transparent")
      ctx.fillStyle = gr
      ctx.beginPath()
      ctx.arc(last.x, last.y, p.size * 2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
