"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const newsEmitters: EmitterConfig[] = [
  {
    kind: "mist", zone: { x: 0.05, y: 0.16, w: 0.40, h: 0.06 }, rate: 0.3, maxParticles: 3,
    style: { color: "rgba(2,132,199,0.18)", sizeMin: 100, sizeMax: 180, alphaMin: 0.2, alphaMax: 0.35, speedX: 10, speedY: 1, life: 24 },
  },
  {
    kind: "mist", zone: { x: 0.40, y: 0.22, w: 0.40, h: 0.06 }, rate: 0.25, maxParticles: 2,
    style: { color: "rgba(2,132,199,0.15)", sizeMin: 90, sizeMax: 150, alphaMin: 0.15, alphaMax: 0.30, speedX: -7, speedY: 1, life: 28 },
  },
  {
    kind: "bird", zone: { x: 0.10, y: 0.08, w: 0.30, h: 0.12 }, rate: 0.2, maxParticles: 4,
    style: { color: "rgba(7,89,133,0.30)", sizeMin: 6, sizeMax: 10, alphaMin: 0.25, alphaMax: 0.45, speedX: 5, speedY: 0.5, life: 18 },
  },
  {
    kind: "bird", zone: { x: 0.45, y: 0.06, w: 0.30, h: 0.10 }, rate: 0.15, maxParticles: 3,
    style: { color: "rgba(7,89,133,0.25)", sizeMin: 5, sizeMax: 8, alphaMin: 0.2, alphaMax: 0.40, speedX: -4, speedY: 0.5, life: 20 },
  },
]

export function NewsVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Sky-blue white base */}
      <defs>
        <linearGradient id="news-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0f4f8" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#e3eaf1" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1440" height="900" fill="url(#news-base)" />

      {/* Distant mountain line */}
      <g opacity="0.20" fill="#075985">
        <path d="M0 580 Q200 540 440 560 Q640 530 800 550 Q960 535 1100 545 Q1240 530 1440 545 L1440 900 L0 900 Z" />
      </g>
      <g opacity="0.14" fill="#0369a1">
        <path d="M0 610 Q180 580 380 595 Q560 570 740 590 Q920 575 1080 585 Q1220 570 1440 580 L1440 900 L0 900 Z" />
      </g>

      {/* Flowing clouds */}
      {!reduce && (
        <g filter="url(#cloud-blur-n)" opacity="0.22" fill="#0284c7">
          <defs>
            <filter id="cloud-blur-n">
              <feGaussianBlur stdDeviation="35" />
            </filter>
          </defs>
          <rect x="100" y="180" width="350" height="40" rx="20">
            <animateTransform attributeName="transform" type="translate" values="0,0; 80,5; 0,0" dur="22s" repeatCount="indefinite" />
          </rect>
          <rect x="500" y="240" width="280" height="35" rx="17">
            <animateTransform attributeName="transform" type="translate" values="0,0; -60,3; 0,0" dur="26s" repeatCount="indefinite" />
          </rect>
          <rect x="300" y="310" width="400" height="45" rx="22">
            <animateTransform attributeName="transform" type="translate" values="0,0; 50,-4; 0,0" dur="30s" repeatCount="indefinite" />
          </rect>
          <rect x="800" y="200" width="320" height="38" rx="19">
            <animateTransform attributeName="transform" type="translate" values="0,0; -40,2; 0,0" dur="24s" repeatCount="indefinite" />
          </rect>
        </g>
      )}

      {/* Flying birds */}
      {!reduce && (
        <g opacity="0.30" fill="none" stroke="#075985" strokeWidth="1">
          {[
            { x: 300, y: 160 },
            { x: 340, y: 150 },
            { x: 280, y: 175 },
            { x: 320, y: 170 },
            { x: 360, y: 180 },
          ].map((bird, i) => (
            <g key={i}>
              <animateTransform attributeName="transform" type="translate" values={`${bird.x},${bird.y}; ${bird.x + 15},${bird.y - 8}; ${bird.x},${bird.y}`} dur={`${8 + i * 2}s`} repeatCount="indefinite" />
              <path d="M0 0 Q5 -4 10 0 Q7 -2 5 1 Z" strokeLinecap="round" />
            </g>
          ))}
        </g>
      )}

      {/* Foreground reeds */}
      <g opacity="0.18" fill="none" stroke="#0c4a6e" strokeWidth="1">
        <path d="M0 900 Q20 860 15 820" strokeLinecap="round" />
        <path d="M30 900 Q50 850 45 800" strokeLinecap="round" />
        <path d="M10 840 Q25 820 35 810" strokeLinecap="round" />
        <path d="M1440 900 Q1420 850 1425 800" strokeLinecap="round" />
        <path d="M1410 900 Q1390 860 1395 820" strokeLinecap="round" />
        <path d="M1425 830 Q1410 810 1400 800" strokeLinecap="round" />
      </g>
    </svg>
  )
}
