"use client"

import { useInkTheme } from "@/hooks/useInkTheme"

/**
 * 宋代山水画背景 — 五层 SVG + CSS 组合山水
 * Layer 0: 宣纸纹理 (CSS ::before, in index.css)
 * Layer 1: 远山淡墨
 * Layer 2: 中景松林
 * Layer 3: 云雾漂移动画
 * Layer 4: 前景墨竹 (仅桌面端)
 */
export function MountainBackground() {
  const { reduce } = useInkTheme()

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* ── Layer 1: 远山 — 董源披麻皴风格 ── */}
        <g opacity="0.10" fill="currentColor" className="text-foreground">
          {/* 最远层山峦 */}
          <path d="M0 500 Q100 380 200 420 Q280 350 380 390 Q450 320 540 370 Q620 310 700 360 Q790 300 880 350 Q960 290 1060 340 Q1140 300 1220 350 Q1320 310 1440 370 L1440 900 L0 900 Z" />
          {/* 远山第二层 */}
          <path d="M0 550 Q120 460 220 490 Q310 420 400 460 Q500 400 600 450 Q700 390 800 440 Q900 380 1000 430 Q1100 390 1200 440 Q1300 400 1440 430 L1440 900 L0 900 Z" opacity="0.7" />
          {/* 远山第三层 — 更淡 */}
          <path d="M0 480 Q80 400 160 430 Q240 370 340 400 Q420 340 520 380 Q600 320 700 360 Q780 310 860 360 Q940 310 1020 350 Q1100 300 1180 340 Q1260 300 1340 330 Q1400 310 1440 340 L1440 900 L0 900 Z" opacity="0.5" />
        </g>

        {/* ── Layer 2: 中景 — 稍浓的山脊 + 松林剪影 ── */}
        <g opacity="0.16" fill="currentColor" className="text-foreground">
          {/* 主山脉 */}
          <path d="M0 600 Q80 520 180 550 Q260 490 360 530 Q430 470 500 520 Q560 460 620 510 Q680 450 740 500 Q820 440 880 490 Q960 440 1020 480 Q1080 430 1140 470 Q1200 420 1280 460 Q1340 420 1400 450 Q1440 430 1440 470 L1440 900 L0 900 Z" />
          {/* 右峰 — 如范宽《溪山行旅》主峰 */}
          <path d="M900 600 Q960 380 1020 320 Q1060 280 1080 300 Q1120 260 1160 340 Q1180 380 1200 440 Q1240 420 1300 480 Q1340 460 1440 520 L1440 900 L900 900 Z" opacity="0.8" />
          {/* 左侧小山 */}
          <path d="M0 620 Q60 540 140 560 Q200 520 280 570 Q340 540 400 580 L400 900 L0 900 Z" opacity="0.6" />
        </g>

        {/* ── 松林剪影 — 散布在山脊上 ── */}
        <g opacity="0.12" fill="currentColor" className="text-foreground">
          {/* 左侧松树群 */}
          <ellipse cx="180" cy="555" rx="30" ry="18" />
          <ellipse cx="220" cy="548" rx="25" ry="20" />
          <ellipse cx="260" cy="558" rx="22" ry="15" />
          <ellipse cx="340" cy="535" rx="28" ry="18" />
          {/* 中间松林 */}
          <ellipse cx="520" cy="525" rx="35" ry="22" />
          <ellipse cx="570" cy="518" rx="28" ry="18" />
          <ellipse cx="620" cy="522" rx="30" ry="20" />
          <ellipse cx="680" cy="510" rx="32" ry="20" />
          {/* 右侧峰下松林 */}
          <ellipse cx="980" cy="430" rx="22" ry="14" />
          <ellipse cx="1020" cy="420" rx="18" ry="12" />
          <ellipse cx="1060" cy="425" rx="20" ry="14" />
          <ellipse cx="1120" cy="380" rx="16" ry="10" />
          {/* 更右侧 */}
          <ellipse cx="1280" cy="480" rx="25" ry="16" />
          <ellipse cx="1320" cy="475" rx="20" ry="14" />
        </g>

        {/* ── Layer 3: 云雾 — 用 SVG rect + blur 模拟漂移的云雾 ── */}
        {!reduce && (
          <g filter="url(#mist-blur)" opacity="0.08" fill="currentColor" className="text-foreground">
            <defs>
              <filter id="mist-blur">
                <feGaussianBlur stdDeviation="40" />
              </filter>
            </defs>
            <rect x="0" y="300" width="500" height="80" rx="40">
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0,0; 60,10; 0,0"
                dur="24s"
                repeatCount="indefinite"
              />
            </rect>
            <rect x="400" y="420" width="600" height="70" rx="35">
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0,0; -40,8; 0,0"
                dur="30s"
                repeatCount="indefinite"
              />
            </rect>
            <rect x="800" y="360" width="400" height="90" rx="45">
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0,0; 50,-5; 0,0"
                dur="28s"
                repeatCount="indefinite"
              />
            </rect>
            <rect x="100" y="500" width="350" height="60" rx="30">
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0,0; -30,5; 0,0"
                dur="22s"
                repeatCount="indefinite"
              />
            </rect>
          </g>
        )}

        {/* ── Layer 4: 前景枯枝/墨竹 — 仅桌面端可见 ── */}
        <g opacity="0.08" fill="none" stroke="currentColor" className="text-foreground hidden lg:block" strokeWidth="1.5">
          {/* 左下角枯枝 */}
          <path d="M0 900 Q30 850 50 800 Q60 770 40 740" strokeLinecap="round" />
          <path d="M30 840 Q60 820 80 810" strokeLinecap="round" />
          <path d="M45 780 Q70 750 85 730" strokeLinecap="round" />
          <path d="M35 760 Q20 730 25 700" strokeLinecap="round" />
          {/* 右下角墨竹叶 */}
          <path d="M1440 850 Q1410 800 1380 770" strokeLinecap="round" />
          <path d="M1410 820 Q1380 810 1360 815" strokeLinecap="round" />
          <path d="M1400 790 Q1370 760 1340 745" strokeLinecap="round" />
          <path d="M1390 780 Q1420 750 1430 720" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  )
}
