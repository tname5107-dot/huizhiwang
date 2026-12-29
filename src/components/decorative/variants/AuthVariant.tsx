"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const authEmitters: EmitterConfig[] = [
  {
    kind: "mist", zone: { x: 0.6, y: 0.15, w: 0.35, h: 0.15 }, rate: 0.3, maxParticles: 2,
    style: { color: "rgba(148,163,184,0.20)", sizeMin: 100, sizeMax: 160, alphaMin: 0.2, alphaMax: 0.4, speedX: -4, speedY: 1, life: 22 },
  },
  {
    kind: "petal", zone: { x: 0.75, y: 0.05, w: 0.22, h: 0.40 }, rate: 0.3, maxParticles: 5,
    style: { color: "rgba(239,68,68,0.30)", sizeMin: 2.5, sizeMax: 5, alphaMin: 0.25, alphaMax: 0.50, speedX: 4, speedY: 22, life: 8 },
  },
  {
    kind: "petal", zone: { x: 0.70, y: 0.08, w: 0.25, h: 0.35 }, rate: 0.2, maxParticles: 3,
    style: { color: "rgba(251,113,133,0.25)", sizeMin: 2, sizeMax: 4, alphaMin: 0.2, alphaMax: 0.4, speedX: 3, speedY: 16, life: 9 },
  },
]

export function AuthVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Cool grey gradient base */}
      <defs>
        <linearGradient id="auth-cold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#475569" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1440" height="900" fill="url(#auth-cold)" />

      {/* Far mountains */}
      <g opacity="0.20" fill="#334155">
        <path d="M0 500 Q200 430 400 460 Q600 420 800 450 Q1000 430 1200 450 Q1320 430 1440 440 L1440 900 L0 900 Z" />
      </g>
      <g opacity="0.25" fill="#1e293b">
        <path d="M0 540 Q180 480 360 510 Q540 470 720 500 Q900 480 1080 500 Q1200 480 1440 490 L1440 900 L0 900 Z" />
      </g>

      {/* Old plum tree from bottom-right */}
      <g opacity="0.40" fill="none" stroke="#1e293b" strokeWidth="2">
        <path d="M1440 850 Q1380 800 1320 740 Q1280 700 1240 660 Q1200 620 1160 590" strokeLinecap="round" />
        <path d="M1320 740 Q1280 720 1240 710" strokeLinecap="round" strokeWidth="1.2" />
        <path d="M1280 700 Q1240 660 1200 630" strokeLinecap="round" strokeWidth="1.2" />
        <path d="M1240 660 Q1200 640 1160 620" strokeLinecap="round" strokeWidth="1" />
        <path d="M1200 620 Q1160 580 1120 550" strokeLinecap="round" strokeWidth="1" />
        <path d="M1240 710 Q1220 690 1200 680" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M1160 590 Q1140 570 1120 555" strokeLinecap="round" strokeWidth="0.8" />
      </g>

      {/* Plum blossoms */}
      <g opacity="0.55" fill="#ef4444">
        <circle cx="1200" cy="680" r="4" />
        <circle cx="1195" cy="675" r="2.5" />
        <circle cx="1160" cy="620" r="3.5" />
        <circle cx="1155" cy="616" r="2" />
        <circle cx="1120" cy="555" r="3" />
        <circle cx="1125" cy="550" r="2.5" />
        <circle cx="1230" cy="700" r="3.5" />
        <circle cx="1225" cy="696" r="2" />
        <circle cx="1180" cy="640" r="3" />
        <circle cx="1140" cy="575" r="3.5" />
      </g>

      {/* Falling petals */}
      {!reduce && (
        <g opacity="0.45" fill="#ef4444">
          <circle cx="1130" cy="560" r="2.5">
            <animateTransform attributeName="transform" type="translate" values="0,0; -20,60; 0,0" dur="7s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.8;0;0.8" dur="7s" repeatCount="indefinite" />
          </circle>
          <circle cx="1170" cy="600" r="2">
            <animateTransform attributeName="transform" type="translate" values="0,0; -15,80; 0,0" dur="8.5s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.7;0;0.7" dur="8.5s" repeatCount="indefinite" />
          </circle>
        </g>
      )}

      {/* Lamp glow - top left */}
      {!reduce && (
        <g opacity="0.25">
          <defs>
            <filter id="lamp-glow">
              <feGaussianBlur stdDeviation="50" />
            </filter>
          </defs>
          <circle cx="200" cy="240" r="60" fill="#fbbf24" filter="url(#lamp-glow)">
            <animate attributeName="opacity" values="0.5;0.9;0.5" dur="4s" repeatCount="indefinite" />
            <animate attributeName="r" values="55;65;55" dur="4s" repeatCount="indefinite" />
          </circle>
          <circle cx="200" cy="240" r="25" fill="#fbbf24" filter="url(#lamp-glow)">
            <animate attributeName="opacity" values="0.7;1;0.7" dur="4s" repeatCount="indefinite" />
          </circle>
        </g>
      )}

      {/* Lamp base */}
      <g opacity="0.25" fill="#334155">
        <rect x="196" y="300" width="8" height="40" rx="2" />
        <rect x="190" y="335" width="20" height="6" rx="3" />
      </g>
    </svg>
  )
}
