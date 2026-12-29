"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const socialEmitters: EmitterConfig[] = [
  {
    kind: "fish", zone: { x: 0.25, y: 0.38, w: 0.50, h: 0.06 }, rate: 0.2, maxParticles: 3,
    style: { color: "rgba(30,64,175,0.25)", sizeMin: 7, sizeMax: 12, alphaMin: 0.2, alphaMax: 0.4, speedX: 6, speedY: 0.5, life: 14 },
  },
  {
    kind: "bird", zone: { x: 0.15, y: 0.10, w: 0.25, h: 0.08 }, rate: 0.1, maxParticles: 2,
    style: { color: "rgba(51,65,85,0.30)", sizeMin: 6, sizeMax: 10, alphaMin: 0.25, alphaMax: 0.45, speedX: 4, speedY: 0.5, life: 20 },
  },
  {
    kind: "mist", zone: { x: 0.20, y: 0.35, w: 0.55, h: 0.06 }, rate: 0.2, maxParticles: 2,
    style: { color: "rgba(59,130,246,0.15)", sizeMin: 80, sizeMax: 140, alphaMin: 0.15, alphaMax: 0.30, speedX: 4, speedY: 1, life: 22 },
  },
]

export function SocialVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* S-curve water flow */}
      <g opacity="0.24" fill="none" stroke="#1d4ed8" strokeWidth="2">
        <path d="M200 200 Q400 400 600 350 Q800 300 1000 450 Q1150 550 1300 500 Q1400 460 1440 450" strokeLinecap="round" />
        <path d="M200 215 Q400 415 600 365 Q800 315 1000 465 Q1150 565 1300 515 Q1400 475 1440 465" strokeLinecap="round" strokeWidth="0.8" opacity="0.5" />
      </g>

      {/* Water flow particles */}
      {!reduce && (
        <g opacity="0.18" fill="#2563eb">
          <defs>
            <filter id="water-blur-s">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>
          {[350, 400, 450, 500, 550, 600, 650].map((x, i) => (
            <ellipse key={i} cx={x} cy={200 + x * 0.4} rx="3" ry="2" fill="#2563eb" filter="url(#water-blur-s)">
              <animateTransform attributeName="transform" type="translate" values={`0,0; 0,${10 + i * 3}; 0,0`} dur={`${3 + i * 0.5}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.5;0;0.5" dur={`${3 + i * 0.5}s`} repeatCount="indefinite" />
            </ellipse>
          ))}
        </g>
      )}

      {/* Fish shadows */}
      {!reduce && (
        <g opacity="0.35" fill="none" stroke="#1e40af" strokeWidth="1.2">
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 30, -5; 0,0" dur="10s" repeatCount="indefinite" />
            <ellipse cx="500" cy="400" rx="12" ry="5" />
            <path d="M512 400 L520 396 L520 404 Z" fill="#1e40af" opacity="0.5" />
          </g>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; -20, 8; 0,0" dur="12s" repeatCount="indefinite" />
            <ellipse cx="800" cy="460" rx="10" ry="4" />
            <path d="M810 460 L817 457 L817 463 Z" fill="#1e40af" opacity="0.5" />
          </g>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 25, -3; 0,0" dur="8s" repeatCount="indefinite" />
            <ellipse cx="650" cy="430" rx="8" ry="3.5" />
            <path d="M658 430 L664 428 L664 432 Z" fill="#1e40af" opacity="0.4" />
          </g>
        </g>
      )}

      {/* Water sparkles */}
      {!reduce && (
        <g opacity="0.15" fill="none" stroke="#3b82f6" strokeWidth="0.6">
          {[300, 400, 500, 600, 700, 800, 900, 1000].map((cx, i) => (
            <ellipse key={i} cx={cx} cy={200 + cx * 0.45} rx="15" ry="3">
              <animate attributeName="rx" values="12;18;12" dur={`${3 + i * 0.6}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.4;0;0.4" dur={`${3 + i * 0.6}s`} repeatCount="indefinite" />
            </ellipse>
          ))}
        </g>
      )}

      {/* Sky geese silhouette */}
      {!reduce && (
        <g opacity="0.30" fill="none" stroke="#334155" strokeWidth="1">
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 40, -8; 0,0" dur="18s" repeatCount="indefinite" />
            <path d="M300 160 Q310 153 320 160" strokeLinecap="round" />
            <path d="M320 160 Q327 155 330 158" strokeLinecap="round" strokeWidth="0.7" />
          </g>
        </g>
      )}

      {/* Distant mountains */}
      <g opacity="0.14" fill="#475569">
        <path d="M0 530 Q240 480 480 500 Q720 470 960 490 Q1200 475 1440 485 L1440 900 L0 900 Z" />
      </g>
    </svg>
  )
}
