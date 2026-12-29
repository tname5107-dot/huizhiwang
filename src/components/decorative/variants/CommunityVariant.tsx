"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const communityEmitters: EmitterConfig[] = [
  {
    kind: "mist", zone: { x: 0.25, y: 0.42, w: 0.5, h: 0.08 }, rate: 0.3, maxParticles: 2,
    style: { color: "rgba(168,162,158,0.20)", sizeMin: 100, sizeMax: 160, alphaMin: 0.2, alphaMax: 0.35, speedX: 6, speedY: 1, life: 22 },
  },
  {
    kind: "fish", zone: { x: 0.35, y: 0.62, w: 0.30, h: 0.06 }, rate: 0.12, maxParticles: 2,
    style: { color: "rgba(30,64,175,0.25)", sizeMin: 8, sizeMax: 13, alphaMin: 0.2, alphaMax: 0.4, speedX: 5, speedY: 0.5, life: 14 },
  },
  {
    kind: "leaf", zone: { x: 0.0, y: 0.52, w: 0.06, h: 0.12 }, rate: 0.15, maxParticles: 3,
    style: { color: "rgba(6,95,70,0.20)", sizeMin: 3, sizeMax: 6, alphaMin: 0.15, alphaMax: 0.35, speedX: 1, speedY: 8, life: 6 },
  },
]

export function CommunityVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Distant mountains */}
      <g opacity="0.22" fill="#92400e">
        <path d="M0 530 Q200 460 400 490 Q600 440 800 470 Q1000 450 1200 470 Q1320 450 1440 460 L1440 900 L0 900 Z" />
      </g>
      <g opacity="0.16" fill="#78350f">
        <path d="M0 500 Q180 430 360 460 Q520 410 680 440 Q840 420 1000 440 Q1160 420 1320 435 Q1380 425 1440 430 L1440 900 L0 900 Z" />
      </g>

      {/* Stone bridge */}
      <g opacity="0.35" fill="none" stroke="#44403c" strokeWidth="2">
        <path d="M520 620 Q620 570 720 620" strokeLinecap="round" />
        <path d="M525 625 Q620 575 715 625" strokeLinecap="round" opacity="0.6" />
        <line x1="560" y1="615" x2="560" y2="640" strokeWidth="1.5" opacity="0.5" />
        <line x1="620" y1="598" x2="620" y2="625" strokeWidth="1.5" opacity="0.5" />
        <line x1="680" y1="615" x2="680" y2="640" strokeWidth="1.5" opacity="0.5" />
      </g>

      {/* Willow branches - bottom left */}
      <g opacity="0.30" fill="none" stroke="#065f46" strokeWidth="1.2">
        <path d="M0 500 Q30 480 50 520 Q45 510 40 530" strokeLinecap="round" />
        <path d="M15 490 Q40 470 60 510 Q55 500 50 520" strokeLinecap="round" />
        <path d="M30 480 Q50 460 70 500 Q65 490 60 510" strokeLinecap="round" />
        <path d="M50 520 Q55 540 48 555" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M55 515 Q62 535 58 550" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M45 525 Q48 545 42 560" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M60 500 Q68 520 65 540" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M50 500 Q55 520 50 538" strokeLinecap="round" strokeWidth="0.8" />
      </g>

      {/* Willow sway animation */}
      {!reduce && (
        <g opacity="0.30" fill="none" stroke="#065f46" strokeWidth="1.2">
          <path d="M0 500 Q30 480 50 520 Q45 510 40 530" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" values="-1,0,500; 1,0,500; -1,0,500" dur="3.5s" repeatCount="indefinite" />
          </path>
          <path d="M15 490 Q40 470 60 510 Q55 500 50 520" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" values="0.5,0,500; -1.5,0,500; 0.5,0,500" dur="4s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      {/* Water ripples */}
      {!reduce && (
        <g opacity="0.20" fill="none" stroke="#1e40af" strokeWidth="0.8">
          {[580, 600, 620, 640, 660].map((y, i) => (
            <path key={i} d={`M450 ${y} Q550 ${y + 3} 650 ${y} Q750 ${y - 3} 850 ${y}`} strokeLinecap="round">
              <animate attributeName="d" values={`M450 ${y} Q550 ${y + 3} 650 ${y} Q750 ${y - 3} 850 ${y};M450 ${y} Q550 ${y - 3} 650 ${y} Q750 ${y + 3} 850 ${y};M450 ${y} Q550 ${y + 3} 650 ${y} Q750 ${y - 3} 850 ${y}`} dur={`${4 + i * 0.8}s`} repeatCount="indefinite" />
            </path>
          ))}
        </g>
      )}

      {/* Distant village huts */}
      <g opacity="0.20" fill="#44403c">
        <rect x="200" y="460" width="20" height="15" rx="1" />
        <rect x="230" y="455" width="18" height="18" rx="1" />
        <rect x="260" y="462" width="16" height="13" rx="1" />
      </g>

      {/* Mist */}
      {!reduce && (
        <g filter="url(#mist-blur-c)" opacity="0.16" fill="#a8a29e">
          <defs>
            <filter id="mist-blur-c">
              <feGaussianBlur stdDeviation="40" />
            </filter>
          </defs>
          <rect x="200" y="400" width="400" height="70" rx="35">
            <animateTransform attributeName="transform" type="translate" values="0,0; 30,5; 0,0" dur="20s" repeatCount="indefinite" />
          </rect>
        </g>
      )}
    </svg>
  )
}
