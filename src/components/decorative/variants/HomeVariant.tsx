"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const homeEmitters: EmitterConfig[] = [
  {
    kind: "mist", zone: { x: 0, y: 0.28, w: 0.55, h: 0.10 }, rate: 0.4, maxParticles: 4,
    style: { color: "rgba(148,163,184,0.25)", sizeMin: 120, sizeMax: 200, alphaMin: 0.3, alphaMax: 0.5, speedX: 8, speedY: 2, life: 28 },
  },
  {
    kind: "mist", zone: { x: 0.35, y: 0.40, w: 0.55, h: 0.10 }, rate: 0.35, maxParticles: 3,
    style: { color: "rgba(148,163,184,0.20)", sizeMin: 100, sizeMax: 180, alphaMin: 0.25, alphaMax: 0.45, speedX: -6, speedY: 1.5, life: 32 },
  },
  {
    kind: "bird", zone: { x: 0.1, y: 0.10, w: 0.35, h: 0.12 }, rate: 0.08, maxParticles: 2,
    style: { color: "rgba(71,85,105,0.35)", sizeMin: 8, sizeMax: 12, alphaMin: 0.3, alphaMax: 0.5, speedX: 6, speedY: 1, life: 35 },
  },
  {
    kind: "petal", zone: { x: 0.55, y: 0.05, w: 0.40, h: 0.35 }, rate: 0.15, maxParticles: 4,
    style: { color: "rgba(239,68,68,0.30)", sizeMin: 3, sizeMax: 6, alphaMin: 0.25, alphaMax: 0.45, speedX: 3, speedY: 18, life: 10 },
  },
]

export function HomeVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Warm rice-paper base */}
      <defs>
        <linearGradient id="home-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5f0e8" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#ede4d3" stopOpacity="0.75" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1440" height="900" fill="url(#home-base)" />

      {/* Far mountains layer 1 */}
      <g opacity="0.25" fill="#475569">
        <path d="M0 450 Q120 360 240 400 Q360 330 480 370 Q600 310 720 350 Q840 290 960 340 Q1080 290 1200 330 Q1320 280 1440 320 L1440 900 L0 900 Z" />
      </g>
      {/* Far mountains layer 2 */}
      <g opacity="0.30" fill="#334155">
        <path d="M0 500 Q100 400 200 440 Q320 380 440 420 Q560 360 680 400 Q800 350 920 390 Q1040 340 1160 380 Q1280 340 1440 370 L1440 900 L0 900 Z" />
      </g>
      {/* Mid mountains layer 3 */}
      <g opacity="0.35" fill="#334155">
        <path d="M0 540 Q140 450 280 480 Q400 420 520 460 Q640 410 760 450 Q880 400 1000 440 Q1140 400 1280 430 Q1380 400 1440 420 L1440 900 L0 900 Z" />
      </g>
      {/* Near mountains layer 4 */}
      <g opacity="0.40" fill="#1e293b">
        <path d="M0 580 Q100 500 200 530 Q320 470 460 510 Q560 460 660 500 Q760 450 860 490 Q960 440 1060 480 Q1140 445 1220 475 Q1300 445 1380 465 Q1420 455 1440 460 L1440 900 L0 900 Z" />
        <path d="M880 560 Q940 350 1000 280 Q1040 240 1060 260 Q1100 220 1140 300 Q1160 340 1180 400 Q1220 380 1280 440 Q1320 420 1440 480 L1440 900 L880 900 Z" opacity="0.9" />
      </g>

      {/* Pine forest silhouettes */}
      <g opacity="0.30" fill="#1e293b">
        <ellipse cx="160" cy="535" rx="35" ry="20" />
        <ellipse cx="200" cy="528" rx="28" ry="22" />
        <ellipse cx="250" cy="540" rx="25" ry="16" />
        <ellipse cx="330" cy="515" rx="30" ry="18" />
        <ellipse cx="500" cy="505" rx="38" ry="24" />
        <ellipse cx="550" cy="498" rx="30" ry="20" />
        <ellipse cx="600" cy="502" rx="32" ry="22" />
        <ellipse cx="660" cy="490" rx="34" ry="22" />
        <ellipse cx="960" cy="390" rx="24" ry="16" />
        <ellipse cx="1000" cy="380" rx="20" ry="14" />
        <ellipse cx="1040" cy="385" rx="22" ry="15" />
        <ellipse cx="1100" cy="340" rx="18" ry="12" />
        <ellipse cx="1260" cy="450" rx="28" ry="18" />
        <ellipse cx="1300" cy="445" rx="22" ry="16" />
      </g>

      {/* Cranes */}
      {!reduce && (
        <g opacity="0.35" fill="none" stroke="#475569" strokeWidth="1.2">
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 30,-15; 0,0" dur="60s" repeatCount="indefinite" />
            <path d="M400 220 Q410 210 420 215 Q415 212 410 218 Z" strokeLinecap="round" />
          </g>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 25,-10; 0,0" dur="55s" repeatCount="indefinite" />
            <path d="M460 240 Q470 230 480 235 Q475 232 470 238 Z" strokeLinecap="round" />
          </g>
        </g>
      )}

      {/* Mist bands */}
      {!reduce && (
        <g filter="url(#mist-blur-home)" opacity="0.20" fill="#94a3b8">
          <defs>
            <filter id="mist-blur-home">
              <feGaussianBlur stdDeviation="45" />
            </filter>
          </defs>
          <rect x="0" y="280" width="500" height="80" rx="40">
            <animateTransform attributeName="transform" type="translate" values="0,0; 60,10; 0,0" dur="26s" repeatCount="indefinite" />
          </rect>
          <rect x="400" y="400" width="600" height="70" rx="35">
            <animateTransform attributeName="transform" type="translate" values="0,0; -50,8; 0,0" dur="32s" repeatCount="indefinite" />
          </rect>
          <rect x="800" y="340" width="450" height="85" rx="42">
            <animateTransform attributeName="transform" type="translate" values="0,0; 40,-6; 0,0" dur="30s" repeatCount="indefinite" />
          </rect>
        </g>
      )}

      {/* Foreground dead branches */}
      <g opacity="0.25" fill="none" stroke="#334155" strokeWidth="1.5">
        <path d="M0 900 Q30 840 50 790 Q60 760 40 730" strokeLinecap="round" />
        <path d="M30 830 Q60 810 80 800" strokeLinecap="round" />
        <path d="M45 770 Q70 740 85 720" strokeLinecap="round" />
        <path d="M35 750 Q20 720 25 690" strokeLinecap="round" />
        <path d="M1440 840 Q1410 790 1380 760" strokeLinecap="round" />
        <path d="M1410 810 Q1380 800 1360 805" strokeLinecap="round" />
        <path d="M1400 780 Q1370 750 1340 735" strokeLinecap="round" />
        <path d="M1390 770 Q1420 740 1430 710" strokeLinecap="round" />
      </g>
    </svg>
  )
}
