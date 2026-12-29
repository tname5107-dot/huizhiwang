import type { EmitterConfig } from "@/lib/inkParticleEngine"

export type PageVariant =
  | "home" | "knowledge" | "news" | "community" | "collaboration"
  | "auth" | "profile" | "social" | "tool" | "admin"

export interface BackgroundConfig {
  image: string
  emitters: EmitterConfig[]
}

export const BACKGROUNDS: Record<PageVariant, BackgroundConfig> = {
  home: {
    image: "/images/backgrounds/home.webp",
    emitters: [
      // Flowing ink streams — follow the flow field for organic motion
      { kind: "stream", zone: { x: 0.05, y: 0.15, w: 0.35, h: 0.30 }, rate: 0.3, maxParticles: 3, useFlowField: true, style: { color: "rgba(148,163,184,0.10)", sizeMin: 30, sizeMax: 50, alphaMin: 0.08, alphaMax: 0.16, speedX: 0, speedY: 0, life: 18, flowSpeed: 1.0 } },
      { kind: "stream", zone: { x: 0.40, y: 0.25, w: 0.35, h: 0.30 }, rate: 0.25, maxParticles: 3, useFlowField: true, style: { color: "rgba(148,163,184,0.08)", sizeMin: 25, sizeMax: 45, alphaMin: 0.06, alphaMax: 0.14, speedX: 0, speedY: 0, life: 20, flowSpeed: 0.8 } },
      { kind: "stream", zone: { x: 0.60, y: 0.10, w: 0.35, h: 0.35 }, rate: 0.2, maxParticles: 2, useFlowField: true, style: { color: "rgba(180,160,130,0.08)", sizeMin: 20, sizeMax: 40, alphaMin: 0.06, alphaMax: 0.13, speedX: 0, speedY: 0, life: 22, flowSpeed: 0.7 } },
      // Mist bands — also follow flow field for more natural drift
      { kind: "mist", zone: { x: 0, y: 0.28, w: 0.55, h: 0.10 }, rate: 0.5, maxParticles: 5, useFlowField: true, style: { color: "rgba(148,163,184,0.13)", sizeMin: 120, sizeMax: 200, alphaMin: 0.14, alphaMax: 0.27, speedX: 0, speedY: 0, life: 28, flowSpeed: 0.4 } },
      { kind: "mist", zone: { x: 0.35, y: 0.40, w: 0.55, h: 0.10 }, rate: 0.4, maxParticles: 4, useFlowField: true, style: { color: "rgba(148,163,184,0.10)", sizeMin: 100, sizeMax: 180, alphaMin: 0.11, alphaMax: 0.22, speedX: 0, speedY: 0, life: 32, flowSpeed: 0.35 } },
      { kind: "bird", zone: { x: 0.1, y: 0.10, w: 0.35, h: 0.12 }, rate: 0.08, maxParticles: 2, style: { color: "rgba(71,85,105,0.30)", sizeMin: 8, sizeMax: 12, alphaMin: 0.25, alphaMax: 0.45, speedX: 6, speedY: 1, life: 35 } },
      { kind: "petal", zone: { x: 0.55, y: 0.05, w: 0.40, h: 0.35 }, rate: 0.15, maxParticles: 4, useFlowField: true, style: { color: "rgba(239,68,68,0.22)", sizeMin: 3, sizeMax: 6, alphaMin: 0.18, alphaMax: 0.35, speedX: 0, speedY: 0, life: 10, flowSpeed: 0.5 } },
    ],
  },
  knowledge: {
    image: "/images/backgrounds/knowledge.webp",
    emitters: [
      { kind: "ink-dot", zone: { x: 0.08, y: 0.45, w: 0.84, h: 0.10 }, rate: 0.5, maxParticles: 8, style: { color: "rgba(30,41,59,0.15)", sizeMin: 8, sizeMax: 20, alphaMin: 0.12, alphaMax: 0.3, speedX: 0, speedY: 0, life: 16 } },
      { kind: "mist", zone: { x: 0.70, y: 0.42, w: 0.25, h: 0.15 }, rate: 0.2, maxParticles: 2, style: { color: "rgba(71,85,105,0.11)", sizeMin: 80, sizeMax: 140, alphaMin: 0.08, alphaMax: 0.18, speedX: -3, speedY: 1.5, life: 24 } },
      { kind: "petal", zone: { x: 0.0, y: 0.75, w: 0.10, h: 0.15 }, rate: 0.2, maxParticles: 3, style: { color: "rgba(6,95,70,0.15)", sizeMin: 3, sizeMax: 6, alphaMin: 0.12, alphaMax: 0.25, speedX: 2, speedY: 6, life: 7 } },
    ],
  },
  news: {
    image: "/images/backgrounds/news.webp",
    emitters: [
      { kind: "mist", zone: { x: 0.05, y: 0.16, w: 0.40, h: 0.06 }, rate: 0.3, maxParticles: 3, style: { color: "rgba(2,132,199,0.11)", sizeMin: 100, sizeMax: 180, alphaMin: 0.11, alphaMax: 0.21, speedX: 10, speedY: 1, life: 24 } },
      { kind: "mist", zone: { x: 0.40, y: 0.22, w: 0.40, h: 0.06 }, rate: 0.25, maxParticles: 2, style: { color: "rgba(2,132,199,0.09)", sizeMin: 90, sizeMax: 150, alphaMin: 0.08, alphaMax: 0.18, speedX: -7, speedY: 1, life: 28 } },
      { kind: "bird", zone: { x: 0.10, y: 0.08, w: 0.30, h: 0.12 }, rate: 0.2, maxParticles: 4, style: { color: "rgba(7,89,133,0.25)", sizeMin: 6, sizeMax: 10, alphaMin: 0.2, alphaMax: 0.4, speedX: 5, speedY: 0.5, life: 18 } },
      { kind: "bird", zone: { x: 0.45, y: 0.06, w: 0.30, h: 0.10 }, rate: 0.15, maxParticles: 3, style: { color: "rgba(7,89,133,0.20)", sizeMin: 5, sizeMax: 8, alphaMin: 0.16, alphaMax: 0.35, speedX: -4, speedY: 0.5, life: 20 } },
    ],
  },
  community: {
    image: "/images/backgrounds/community.webp",
    emitters: [
      { kind: "mist", zone: { x: 0.25, y: 0.42, w: 0.5, h: 0.08 }, rate: 0.3, maxParticles: 2, style: { color: "rgba(168,162,158,0.11)", sizeMin: 100, sizeMax: 160, alphaMin: 0.11, alphaMax: 0.21, speedX: 6, speedY: 1, life: 22 } },
      { kind: "fish", zone: { x: 0.35, y: 0.62, w: 0.30, h: 0.06 }, rate: 0.12, maxParticles: 2, style: { color: "rgba(30,64,175,0.20)", sizeMin: 8, sizeMax: 13, alphaMin: 0.16, alphaMax: 0.35, speedX: 5, speedY: 0.5, life: 14 } },
      { kind: "leaf", zone: { x: 0.0, y: 0.52, w: 0.06, h: 0.12 }, rate: 0.15, maxParticles: 3, style: { color: "rgba(6,95,70,0.16)", sizeMin: 3, sizeMax: 6, alphaMin: 0.12, alphaMax: 0.3, speedX: 1, speedY: 8, life: 6 } },
    ],
  },
  collaboration: {
    image: "/images/backgrounds/collaboration.webp",
    emitters: [
      { kind: "mist", zone: { x: 0.35, y: 0.56, w: 0.35, h: 0.08 }, rate: 0.25, maxParticles: 2, style: { color: "rgba(13,148,136,0.11)", sizeMin: 90, sizeMax: 150, alphaMin: 0.11, alphaMax: 0.21, speedX: 5, speedY: 1, life: 20 } },
      { kind: "leaf", zone: { x: 0.0, y: 0.72, w: 0.12, h: 0.20 }, rate: 0.25, maxParticles: 4, style: { color: "rgba(15,118,110,0.18)", sizeMin: 3, sizeMax: 7, alphaMin: 0.12, alphaMax: 0.3, speedX: 3, speedY: 6, life: 7 } },
      { kind: "leaf", zone: { x: 0.88, y: 0.70, w: 0.12, h: 0.22 }, rate: 0.2, maxParticles: 3, style: { color: "rgba(15,118,110,0.16)", sizeMin: 3, sizeMax: 6, alphaMin: 0.12, alphaMax: 0.25, speedX: -2, speedY: 5, life: 7 } },
    ],
  },
  auth: {
    image: "/images/backgrounds/auth.webp",
    emitters: [
      { kind: "mist", zone: { x: 0.6, y: 0.15, w: 0.35, h: 0.15 }, rate: 0.3, maxParticles: 2, style: { color: "rgba(148,163,184,0.11)", sizeMin: 100, sizeMax: 160, alphaMin: 0.11, alphaMax: 0.25, speedX: -4, speedY: 1, life: 22 } },
      { kind: "petal", zone: { x: 0.75, y: 0.05, w: 0.22, h: 0.40 }, rate: 0.3, maxParticles: 5, style: { color: "rgba(239,68,68,0.25)", sizeMin: 2.5, sizeMax: 5, alphaMin: 0.2, alphaMax: 0.45, speedX: 4, speedY: 22, life: 8 } },
      { kind: "petal", zone: { x: 0.70, y: 0.08, w: 0.25, h: 0.35 }, rate: 0.2, maxParticles: 3, style: { color: "rgba(251,113,133,0.20)", sizeMin: 2, sizeMax: 4, alphaMin: 0.16, alphaMax: 0.35, speedX: 3, speedY: 16, life: 9 } },
    ],
  },
  profile: {
    image: "/images/backgrounds/profile.webp",
    emitters: [
      { kind: "mist", zone: { x: 0.25, y: 0.38, w: 0.50, h: 0.08 }, rate: 0.25, maxParticles: 2, style: { color: "rgba(13,148,136,0.11)", sizeMin: 100, sizeMax: 160, alphaMin: 0.08, alphaMax: 0.18, speedX: 5, speedY: 1, life: 24 } },
      { kind: "petal", zone: { x: 0.0, y: 0.80, w: 0.10, h: 0.15 }, rate: 0.2, maxParticles: 3, style: { color: "rgba(5,150,105,0.15)", sizeMin: 2.5, sizeMax: 5, alphaMin: 0.12, alphaMax: 0.25, speedX: 2, speedY: 5, life: 6 } },
    ],
  },
  social: {
    image: "/images/backgrounds/social.webp",
    emitters: [
      { kind: "fish", zone: { x: 0.25, y: 0.38, w: 0.50, h: 0.06 }, rate: 0.2, maxParticles: 3, style: { color: "rgba(30,64,175,0.20)", sizeMin: 7, sizeMax: 12, alphaMin: 0.16, alphaMax: 0.35, speedX: 6, speedY: 0.5, life: 14 } },
      { kind: "bird", zone: { x: 0.15, y: 0.10, w: 0.25, h: 0.08 }, rate: 0.1, maxParticles: 2, style: { color: "rgba(51,65,85,0.25)", sizeMin: 6, sizeMax: 10, alphaMin: 0.2, alphaMax: 0.4, speedX: 4, speedY: 0.5, life: 20 } },
      { kind: "mist", zone: { x: 0.20, y: 0.35, w: 0.55, h: 0.06 }, rate: 0.2, maxParticles: 2, style: { color: "rgba(59,130,246,0.09)", sizeMin: 80, sizeMax: 140, alphaMin: 0.08, alphaMax: 0.18, speedX: 4, speedY: 1, life: 22 } },
    ],
  },
  tool: {
    image: "/images/backgrounds/tools.webp",
    emitters: [
      { kind: "ink-dot", zone: { x: 0.35, y: 0.30, w: 0.30, h: 0.40 }, rate: 0.15, maxParticles: 4, style: { color: "rgba(51,65,85,0.12)", sizeMin: 20, sizeMax: 50, alphaMin: 0.08, alphaMax: 0.2, speedX: 0, speedY: 0, life: 25 } },
      { kind: "mist", zone: { x: 0.50, y: 0.50, w: 0.35, h: 0.20 }, rate: 0.1, maxParticles: 1, style: { color: "rgba(71,85,105,0.07)", sizeMin: 150, sizeMax: 250, alphaMin: 0.04, alphaMax: 0.11, speedX: 2, speedY: 1, life: 35 } },
    ],
  },
  admin: {
    image: "/images/backgrounds/admin.webp",
    emitters: [
      { kind: "ink-dot", zone: { x: 0.80, y: 0.72, w: 0.15, h: 0.15 }, rate: 0.08, maxParticles: 2, style: { color: "rgba(185,28,28,0.16)", sizeMin: 15, sizeMax: 35, alphaMin: 0.08, alphaMax: 0.2, speedX: 0, speedY: 0, life: 30 } },
      { kind: "mist", zone: { x: 0.70, y: 0.60, w: 0.25, h: 0.25 }, rate: 0.08, maxParticles: 1, style: { color: "rgba(71,85,105,0.06)", sizeMin: 120, sizeMax: 200, alphaMin: 0.03, alphaMax: 0.09, speedX: 2, speedY: 1, life: 35 } },
    ],
  },
}

export function resolveVariant(pathname: string): PageVariant {
  if (pathname === "/") return "home"
  if (pathname.startsWith("/zhizhiwu") || pathname.startsWith("/knowledge")) return "knowledge"
  if (pathname.startsWith("/news")) return "news"
  if (pathname.startsWith("/community")) return "community"
  if (pathname.startsWith("/collaboration")) return "collaboration"
  if (pathname.startsWith("/login") || pathname.startsWith("/forgot-password") || pathname.startsWith("/reset-password")) return "auth"
  if (pathname.startsWith("/profile") || pathname.startsWith("/settings") || pathname.startsWith("/user")) return "profile"
  if (pathname.startsWith("/friends") || pathname.startsWith("/messages") || pathname.startsWith("/chat") || pathname.startsWith("/notifications")) return "social"
  if (pathname.startsWith("/search") || pathname.startsWith("/upload") || pathname.startsWith("/report-history")) return "tool"
  if (pathname.startsWith("/admin")) return "admin"
  return "home"
}
