"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const knowledgeEmitters: EmitterConfig[] = [
  {
    kind: "ink-dot", zone: { x: 0.08, y: 0.45, w: 0.84, h: 0.10 }, rate: 0.5, maxParticles: 8,
    style: { color: "rgba(30,41,59,0.18)", sizeMin: 8, sizeMax: 20, alphaMin: 0.15, alphaMax: 0.35, speedX: 0, speedY: 0, life: 16 },
  },
  {
    kind: "mist", zone: { x: 0.70, y: 0.42, w: 0.25, h: 0.15 }, rate: 0.2, maxParticles: 2,
    style: { color: "rgba(71,85,105,0.18)", sizeMin: 80, sizeMax: 140, alphaMin: 0.15, alphaMax: 0.3, speedX: -3, speedY: 1.5, life: 24 },
  },
  {
    kind: "petal", zone: { x: 0.0, y: 0.75, w: 0.10, h: 0.15 }, rate: 0.2, maxParticles: 3,
    style: { color: "rgba(6,95,70,0.18)", sizeMin: 3, sizeMax: 6, alphaMin: 0.15, alphaMax: 0.30, speedX: 2, speedY: 6, life: 7 },
  },
]

export function KnowledgeVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Scroll-like rolling hills */}
      <g opacity="0.28" fill="#065f46">
        <path d="M0 520 Q180 440 360 470 Q540 410 720 450 Q900 420 1080 450 Q1260 430 1440 450 L1440 900 L0 900 Z" />
      </g>
      <g opacity="0.35" fill="#064e3b">
        <path d="M0 560 Q200 480 400 510 Q600 460 800 500 Q1000 470 1200 500 Q1320 480 1440 490 L1440 900 L0 900 Z" />
      </g>
      <g opacity="0.22" fill="#047857">
        <path d="M0 480 Q160 410 320 440 Q480 380 640 420 Q800 380 960 410 Q1120 380 1280 400 Q1360 390 1440 400 L1440 900 L0 900 Z" />
      </g>

      {/* Scattered ink dots like calligraphy */}
      <g opacity="0.20" fill="#1e293b">
        <circle cx="200" cy="470" r="4" />
        <circle cx="215" cy="468" r="3" />
        <circle cx="350" cy="500" r="5" />
        <circle cx="370" cy="497" r="3" />
        <circle cx="520" cy="455" r="4" />
        <circle cx="540" cy="453" r="3.5" />
        <circle cx="700" cy="480" r="5" />
        <circle cx="720" cy="476" r="3" />
        <circle cx="860" cy="465" r="4" />
        <circle cx="880" cy="462" r="3" />
        <circle cx="1020" cy="490" r="5" />
        <circle cx="1040" cy="487" r="3.5" />
        <circle cx="1180" cy="485" r="4" />
      </g>

      {/* Pine smoke rising */}
      {!reduce && (
        <g opacity="0.22" fill="#475569">
          <defs>
            <filter id="smoke-blur-k">
              <feGaussianBlur stdDeviation="30" />
            </filter>
          </defs>
          <ellipse cx="1200" cy="520" rx="60" ry="30" filter="url(#smoke-blur-k)">
            <animateTransform attributeName="transform" type="translate" values="0,0; -40,-120; 0,0" dur="14s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.5;0;0.5" dur="14s" repeatCount="indefinite" />
          </ellipse>
          <ellipse cx="1220" cy="540" rx="40" ry="20" filter="url(#smoke-blur-k)">
            <animateTransform attributeName="transform" type="translate" values="0,0; -30,-90; 0,0" dur="16s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.4;0;0.4" dur="16s" repeatCount="indefinite" />
          </ellipse>
        </g>
      )}

      {/* Floating ink dots */}
      {!reduce && (
        <g opacity="0.16" fill="#334155">
          {[200, 350, 520, 700, 860, 1020, 1180].map((cx, i) => (
            <circle key={i} cx={cx} cy={470 + (i * 13) % 40} r={3 + (i % 3)}>
              <animate attributeName="cy" values={`${470 + (i * 13) % 40};${470 + (i * 13) % 40 - 8};${470 + (i * 13) % 40}`} dur={`${7 + i * 1.3}s`} repeatCount="indefinite" />
            </circle>
          ))}
        </g>
      )}

      {/* Foreground bamboo leaves */}
      <g opacity="0.22" fill="none" stroke="#065f46" strokeWidth="1.2">
        <path d="M40 900 Q60 850 80 820 Q70 840 45 860" strokeLinecap="round" />
        <path d="M70 860 Q90 830 100 805 Q85 825 70 840" strokeLinecap="round" />
        <path d="M50 840 Q75 810 95 790 Q80 815 55 835" strokeLinecap="round" />
        <path d="M1400 880 Q1380 830 1360 800 Q1370 820 1395 850" strokeLinecap="round" />
        <path d="M1370 850 Q1350 820 1335 795 Q1345 815 1365 835" strokeLinecap="round" />
      </g>
    </svg>
  )
}
