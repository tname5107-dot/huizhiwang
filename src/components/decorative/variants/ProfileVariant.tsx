"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const profileEmitters: EmitterConfig[] = [
  {
    kind: "mist", zone: { x: 0.25, y: 0.38, w: 0.50, h: 0.08 }, rate: 0.25, maxParticles: 2,
    style: { color: "rgba(13,148,136,0.18)", sizeMin: 100, sizeMax: 160, alphaMin: 0.15, alphaMax: 0.30, speedX: 5, speedY: 1, life: 24 },
  },
  {
    kind: "petal", zone: { x: 0.0, y: 0.80, w: 0.10, h: 0.15 }, rate: 0.2, maxParticles: 3,
    style: { color: "rgba(5,150,105,0.18)", sizeMin: 2.5, sizeMax: 5, alphaMin: 0.15, alphaMax: 0.30, speedX: 2, speedY: 5, life: 6 },
  },
]

export function ProfileVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Pale teal distant mountains */}
      <g opacity="0.20" fill="#0f766e">
        <path d="M0 520 Q180 450 360 480 Q540 440 720 470 Q900 450 1080 470 Q1260 450 1440 460 L1440 900 L0 900 Z" />
      </g>

      {/* Left orchid grass clusters */}
      <g opacity="0.30" fill="none" stroke="#065f46" strokeWidth="1.2">
        <path d="M20 900 Q25 860 15 820" strokeLinecap="round" />
        <path d="M20 820 Q40 800 55 790" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M18 830 Q0 815 -5 800" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M16 840 Q30 825 40 815" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M60 900 Q65 850 55 800" strokeLinecap="round" />
        <path d="M55 810 Q75 790 90 780" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M58 820 Q40 805 30 790" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M100 900 Q98 860 105 820" strokeLinecap="round" />
        <path d="M105 830 Q120 815 130 805" strokeLinecap="round" strokeWidth="0.8" />
        <path d="M103 840 Q90 825 80 815" strokeLinecap="round" strokeWidth="0.8" />
      </g>

      {/* Orchid leaf sway */}
      {!reduce && (
        <g opacity="0.30" fill="none" stroke="#065f46" strokeWidth="1.2">
          <path d="M20 900 Q25 860 15 820" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" values="0,20,900; 2,20,900; 0,20,900" dur="6s" repeatCount="indefinite" />
          </path>
          <path d="M60 900 Q65 850 55 800" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" values="0,60,900; -1.5,60,900; 0,60,900" dur="5.5s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      {/* Right Taihu stone */}
      <g opacity="0.28" fill="#57534e">
        <path d="M1340 900 Q1330 850 1345 800 Q1355 760 1340 720 Q1335 690 1350 660 Q1360 640 1380 650 Q1395 660 1390 690 Q1385 720 1400 750 Q1410 780 1405 820 Q1400 860 1420 900 Z" />
        <circle cx="1365" cy="740" r="8" fill="#f8fafc" opacity="0.7" />
        <circle cx="1360" cy="690" r="5" fill="#f8fafc" opacity="0.7" />
        <circle cx="1380" cy="800" r="6" fill="#f8fafc" opacity="0.7" />
      </g>

      {/* Stone shimmer */}
      {!reduce && (
        <g opacity="0.12" fill="#a8a29e">
          <ellipse cx="1370" cy="760" rx="15" ry="8">
            <animate attributeName="opacity" values="0.4;0.7;0.4" dur="30s" repeatCount="indefinite" />
          </ellipse>
        </g>
      )}

      {/* Pine shadows behind stone */}
      <g opacity="0.22" fill="#064e3b">
        <ellipse cx="1280" cy="520" rx="50" ry="30" />
        <ellipse cx="1260" cy="530" rx="40" ry="25" />
        <ellipse cx="1300" cy="525" rx="35" ry="22" />
      </g>

      {/* Mist */}
      {!reduce && (
        <g filter="url(#mist-blur-p)" opacity="0.15" fill="#0d9488">
          <defs>
            <filter id="mist-blur-p">
              <feGaussianBlur stdDeviation="38" />
            </filter>
          </defs>
          <rect x="300" y="380" width="500" height="60" rx="30">
            <animateTransform attributeName="transform" type="translate" values="0,0; 40,5; 0,0" dur="22s" repeatCount="indefinite" />
          </rect>
        </g>
      )}
    </svg>
  )
}
