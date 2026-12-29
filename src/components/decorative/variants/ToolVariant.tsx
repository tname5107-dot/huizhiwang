"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const toolEmitters: EmitterConfig[] = [
  {
    kind: "ink-dot", zone: { x: 0.35, y: 0.30, w: 0.30, h: 0.40 }, rate: 0.15, maxParticles: 4,
    style: { color: "rgba(51,65,85,0.15)", sizeMin: 20, sizeMax: 50, alphaMin: 0.10, alphaMax: 0.25, speedX: 0, speedY: 0, life: 25 },
  },
  {
    kind: "mist", zone: { x: 0.50, y: 0.50, w: 0.35, h: 0.20 }, rate: 0.10, maxParticles: 1,
    style: { color: "rgba(71,85,105,0.12)", sizeMin: 150, sizeMax: 250, alphaMin: 0.08, alphaMax: 0.18, speedX: 2, speedY: 1, life: 35 },
  },
]

export function ToolVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Ink pool gradients */}
      <defs>
        <linearGradient id="ink-pool" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#475569" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#1e293b" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="ink-pool-h" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#64748b" stopOpacity="0.18" />
          <stop offset="50%" stopColor="#334155" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1440" height="900" fill="url(#ink-pool)" />
      <rect x="0" y="0" width="1440" height="900" fill="url(#ink-pool-h)" />

      {/* Ink stone border */}
      <g opacity="0.24" fill="none" stroke="#334155" strokeWidth="1.5">
        <rect x="80" y="60" width="1280" height="780" rx="16" />
        <rect x="100" y="80" width="1240" height="740" rx="12" opacity="0.6" />
      </g>

      {/* Slow ink density shift */}
      {!reduce && (
        <g opacity="0.16" fill="#475569">
          <defs>
            <filter id="ink-shift">
              <feGaussianBlur stdDeviation="80" />
            </filter>
          </defs>
          <ellipse cx="720" cy="450" rx="300" ry="200" fill="#475569" filter="url(#ink-shift)">
            <animate attributeName="opacity" values="0.3;0.7;0.3" dur="40s" repeatCount="indefinite" />
            <animate attributeName="rx" values="280;320;280" dur="40s" repeatCount="indefinite" />
          </ellipse>
          <ellipse cx="500" cy="600" rx="200" ry="120" fill="#475569" filter="url(#ink-shift)">
            <animate attributeName="opacity" values="0.5;0.2;0.5" dur="35s" repeatCount="indefinite" />
          </ellipse>
        </g>
      )}

      {/* Ink stone grain texture */}
      <g opacity="0.10" fill="none" stroke="#475569" strokeWidth="0.8">
        <path d="M200 300 Q400 280 600 310 Q800 340 1000 300 Q1200 260 1300 290" strokeLinecap="round" />
        <path d="M200 350 Q400 330 600 360 Q800 390 1000 350 Q1200 310 1300 340" strokeLinecap="round" />
        <path d="M200 550 Q400 530 600 560 Q800 590 1000 550 Q1200 510 1300 540" strokeLinecap="round" />
        <path d="M200 600 Q400 580 600 610 Q800 640 1000 600 Q1200 560 1300 590" strokeLinecap="round" />
      </g>

      {/* Ink drops */}
      {!reduce && (
        <g opacity="0.12" fill="#334155">
          <circle cx="350" cy="280" r="15">
            <animate attributeName="r" values="14;17;14" dur="20s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.5;0.8;0.5" dur="20s" repeatCount="indefinite" />
          </circle>
          <circle cx="1000" cy="650" r="12">
            <animate attributeName="r" values="11;14;11" dur="18s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.6;0.3;0.6" dur="18s" repeatCount="indefinite" />
          </circle>
        </g>
      )}
    </svg>
  )
}
