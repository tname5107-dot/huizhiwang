"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const adminEmitters: EmitterConfig[] = [
  {
    kind: "ink-dot", zone: { x: 0.80, y: 0.72, w: 0.15, h: 0.15 }, rate: 0.08, maxParticles: 2,
    style: { color: "rgba(185,28,28,0.20)", sizeMin: 15, sizeMax: 35, alphaMin: 0.10, alphaMax: 0.25, speedX: 0, speedY: 0, life: 30 },
  },
  {
    kind: "mist", zone: { x: 0.70, y: 0.60, w: 0.25, h: 0.25 }, rate: 0.08, maxParticles: 1,
    style: { color: "rgba(71,85,105,0.10)", sizeMin: 120, sizeMax: 200, alphaMin: 0.06, alphaMax: 0.15, speedX: 2, speedY: 1, life: 35 },
  },
]

export function AdminVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Dark gradient base */}
      <defs>
        <linearGradient id="admin-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#64748b" stopOpacity="0.18" />
          <stop offset="50%" stopColor="#334155" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#1e293b" stopOpacity="0.38" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1440" height="900" fill="url(#admin-bg)" />

      {/* Large seal stone - bottom right */}
      <g opacity="0.30" fill="#334155">
        <path d="M1200 900 Q1200 820 1220 760 Q1240 710 1260 680 Q1280 660 1300 670 Q1320 680 1330 710 Q1340 740 1350 780 Q1360 820 1380 860 Q1400 890 1440 900 Z" />
        <path d="M1220 760 Q1240 740 1260 735 Q1280 730 1300 740 Q1310 745 1315 760 Q1320 770 1300 780 Q1280 790 1260 795 Q1240 800 1220 790 Q1210 780 1220 760 Z" opacity="0.7" />
      </g>

      {/* Cinnabar seal stamp */}
      <g opacity="0.50" fill="#dc2626">
        <rect x="1245" y="748" width="30" height="30" rx="2" />
        <text x="1260" y="770" textAnchor="middle" fontSize="16" fontFamily="serif" fontWeight="bold" fill="#dc2626">印</text>
      </g>

      {/* Seal breathing */}
      {!reduce && (
        <g opacity="0.50" fill="#dc2626">
          <rect x="1245" y="748" width="30" height="30" rx="2">
            <animate attributeName="opacity" values="0.6;0.9;0.6" dur="30s" repeatCount="indefinite" />
          </rect>
        </g>
      )}

      {/* Distant mountain outlines */}
      <g opacity="0.20" fill="#475569">
        <path d="M0 550 Q150 480 300 510 Q450 470 600 500 Q750 480 900 510 Q1050 490 1200 510 Q1320 495 1440 505 L1440 900 L0 900 Z" />
        <path d="M0 590 Q180 530 360 560 Q520 520 680 550 Q840 530 1000 550 Q1160 535 1440 545 L1440 900 L0 900 Z" opacity="0.7" />
      </g>

      {/* Stone light shift */}
      {!reduce && (
        <g opacity="0.10" fill="#94a3b8">
          <ellipse cx="1280" cy="800" rx="40" ry="20">
            <animate attributeName="opacity" values="0.3;0.6;0.3" dur="32s" repeatCount="indefinite" />
            <animateTransform attributeName="transform" type="translate" values="0,0; 5,3; 0,0" dur="32s" repeatCount="indefinite" />
          </ellipse>
        </g>
      )}

      {/* Order lines - geometric grid */}
      <g opacity="0.12" fill="none" stroke="#475569" strokeWidth="1">
        <line x1="80" y1="0" x2="80" y2="900" strokeDasharray="4 8" />
        <line x1="1360" y1="0" x2="1360" y2="900" strokeDasharray="4 8" />
      </g>
    </svg>
  )
}
