"use client"

import { useInkTheme } from "@/hooks/useInkTheme"
import type { EmitterConfig } from "@/lib/inkParticleEngine"

export const collaborationEmitters: EmitterConfig[] = [
  {
    kind: "mist", zone: { x: 0.35, y: 0.56, w: 0.35, h: 0.08 }, rate: 0.25, maxParticles: 2,
    style: { color: "rgba(13,148,136,0.20)", sizeMin: 90, sizeMax: 150, alphaMin: 0.2, alphaMax: 0.35, speedX: 5, speedY: 1, life: 20 },
  },
  {
    kind: "leaf", zone: { x: 0.0, y: 0.72, w: 0.12, h: 0.20 }, rate: 0.25, maxParticles: 4,
    style: { color: "rgba(15,118,110,0.22)", sizeMin: 3, sizeMax: 7, alphaMin: 0.15, alphaMax: 0.35, speedX: 3, speedY: 6, life: 7 },
  },
  {
    kind: "leaf", zone: { x: 0.88, y: 0.70, w: 0.12, h: 0.22 }, rate: 0.2, maxParticles: 3,
    style: { color: "rgba(15,118,110,0.20)", sizeMin: 3, sizeMax: 6, alphaMin: 0.15, alphaMax: 0.30, speedX: -2, speedY: 5, life: 7 },
  },
]

export function CollaborationVariant() {
  const { reduce } = useInkTheme()

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Twin peaks */}
      <g opacity="0.28" fill="#115e59">
        <path d="M0 600 Q120 420 220 380 Q280 350 320 370 Q340 350 380 420 Q420 380 460 460 Q500 440 540 520 L540 900 L0 900 Z" />
        <path d="M900 600 Q1020 400 1120 350 Q1180 310 1220 330 Q1260 300 1300 370 Q1340 340 1400 430 Q1420 410 1440 460 L1440 900 L900 900 Z" />
      </g>
      <g opacity="0.20" fill="#0f766e">
        <path d="M0 640 Q140 500 260 460 Q320 440 360 460 Q400 430 460 510 Q500 490 540 550 L540 900 L0 900 Z" />
        <path d="M900 640 Q1040 500 1160 450 Q1220 430 1260 450 Q1300 420 1360 500 Q1400 480 1440 520 L1440 900 L900 900 Z" />
      </g>

      {/* Bamboo bridge connecting peaks */}
      <g opacity="0.32" fill="none" stroke="#0f766e" strokeWidth="1.5">
        <path d="M540 540 Q640 500 740 520 Q840 540 900 540" strokeLinecap="round" />
        <path d="M540 545 Q640 505 740 525 Q840 545 900 545" strokeLinecap="round" strokeWidth="0.8" opacity="0.5" />
        <line x1="580" y1="538" x2="580" y2="555" strokeWidth="1" opacity="0.4" />
        <line x1="640" y1="520" x2="640" y2="540" strokeWidth="1" opacity="0.4" />
        <line x1="700" y1="523" x2="700" y2="543" strokeWidth="1" opacity="0.4" />
        <line x1="760" y1="530" x2="760" y2="550" strokeWidth="1" opacity="0.4" />
      </g>

      {/* Left bamboo */}
      <g opacity="0.28" fill="none" stroke="#115e59" strokeWidth="1.5">
        <line x1="40" y1="900" x2="60" y2="700" />
        <line x1="80" y1="900" x2="95" y2="720" />
        <line x1="120" y1="900" x2="130" y2="750" />
        <line x1="45" y1="820" x2="55" y2="818" strokeWidth="2" />
        <line x1="48" y1="770" x2="58" y2="768" strokeWidth="2" />
        <line x1="85" y1="830" x2="93" y2="828" strokeWidth="2" />
        <line x1="123" y1="840" x2="129" y2="838" strokeWidth="2" />
        <path d="M60 700 Q80 680 95 690 Q80 685 65 695" strokeLinecap="round" />
        <path d="M58 710 Q75 690 90 695 Q78 692 62 702" strokeLinecap="round" />
        <path d="M95 720 Q115 700 130 708 Q115 705 100 715" strokeLinecap="round" />
        <path d="M130 750 Q150 730 160 740 Q148 736 133 745" strokeLinecap="round" />
      </g>

      {/* Right bamboo */}
      <g opacity="0.28" fill="none" stroke="#115e59" strokeWidth="1.5">
        <line x1="1400" y1="900" x2="1385" y2="710" />
        <line x1="1360" y1="900" x2="1345" y2="740" />
        <path d="M1385 710 Q1365 690 1350 698 Q1365 694 1380 704" strokeLinecap="round" />
        <path d="M1382 725 Q1362 705 1348 712 Q1362 708 1377 718" strokeLinecap="round" />
        <path d="M1345 740 Q1325 720 1315 728 Q1328 724 1340 734" strokeLinecap="round" />
      </g>

      {/* Bamboo leaf sway */}
      {!reduce && (
        <g opacity="0.28" fill="none" stroke="#115e59" strokeWidth="1.5">
          <path d="M60 700 Q80 680 95 690 Q80 685 65 695" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" values="0,60,700; 2,60,700; 0,60,700" dur="5s" repeatCount="indefinite" />
          </path>
          <path d="M1385 710 Q1365 690 1350 698 Q1365 694 1380 704" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" values="0,1385,710; -2,1385,710; 0,1385,710" dur="4.5s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      {/* Bridge mist */}
      {!reduce && (
        <g filter="url(#mist-blur-collab)" opacity="0.18" fill="#0d9488">
          <defs>
            <filter id="mist-blur-collab">
              <feGaussianBlur stdDeviation="35" />
            </filter>
          </defs>
          <rect x="500" y="560" width="350" height="50" rx="25">
            <animateTransform attributeName="transform" type="translate" values="0,0; 20,10; 0,0" dur="18s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.6;1;0.6" dur="18s" repeatCount="indefinite" />
          </rect>
        </g>
      )}
    </svg>
  )
}
