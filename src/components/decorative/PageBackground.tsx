"use client"

import { useLocation } from "react-router-dom"
import { CanvasOverlay } from "./CanvasOverlay"
import { BACKGROUNDS, resolveVariant, type PageVariant } from "./backgrounds"

const FALLBACK_GRADIENT: Record<PageVariant, string> = {
  home:      "linear-gradient(180deg, #f5f0e8 0%, #ede4d3 50%, #e8dcc8 100%)",
  knowledge: "linear-gradient(180deg, #f2f1ec 0%, #e8e7df 50%, #dedcd2 100%)",
  news:      "linear-gradient(180deg, #f2f1eb 0%, #e8e6dd 50%, #dedbd0 100%)",
  community: "linear-gradient(180deg, #f5f3f0 0%, #ede8e2 50%, #e5dfd6 100%)",
  collaboration: "linear-gradient(180deg, #f2f0eb 0%, #e8e5de 50%, #dedad1 100%)",
  auth:      "linear-gradient(180deg, #e8e2d8 0%, #d6cfbf 50%, #c4bca8 100%)",
  profile:   "linear-gradient(180deg, #f3f1ec 0%, #e9e7df 50%, #dfdcd1 100%)",
  social:    "linear-gradient(180deg, #f2f0ea 0%, #e8e5dd 50%, #dedad0 100%)",
  tool:      "linear-gradient(180deg, #f5f4f1 0%, #ece9e3 50%, #e2dfd7 100%)",
  admin:     "linear-gradient(180deg, #3d3830 0%, #2d2922 50%, #1d1a15 100%)",
}

const FLOW_GRADIENTS: Record<PageVariant, string> = {
  home:      "linear-gradient(160deg, rgba(180,160,130,0.09), rgba(140,120,90,0.04), rgba(200,185,155,0.08), rgba(160,140,105,0.04))",
  knowledge: "linear-gradient(160deg, rgba(130,160,140,0.08), rgba(100,140,115,0.04), rgba(155,180,160,0.06), rgba(120,155,130,0.03))",
  news:      "linear-gradient(160deg, rgba(130,155,190,0.08), rgba(100,135,170,0.04), rgba(155,180,200,0.06), rgba(120,150,180,0.03))",
  community: "linear-gradient(160deg, rgba(170,155,140,0.08), rgba(145,130,115,0.04), rgba(190,170,150,0.06), rgba(160,140,120,0.03))",
  collaboration: "linear-gradient(160deg, rgba(110,165,160,0.08), rgba(80,140,135,0.04), rgba(140,180,175,0.06), rgba(100,160,150,0.03))",
  auth:      "linear-gradient(160deg, rgba(100,120,150,0.08), rgba(70,90,120,0.04), rgba(130,150,170,0.06), rgba(90,110,140,0.04))",
  profile:   "linear-gradient(160deg, rgba(130,155,145,0.06), rgba(105,135,120,0.03), rgba(155,175,160,0.05), rgba(125,150,135,0.02))",
  social:    "linear-gradient(160deg, rgba(140,160,185,0.08), rgba(110,135,160,0.04), rgba(165,180,200,0.06), rgba(130,155,175,0.03))",
  tool:      "linear-gradient(160deg, rgba(160,155,150,0.06), rgba(135,130,125,0.03), rgba(180,175,165,0.05), rgba(150,145,140,0.02))",
  admin:     "linear-gradient(160deg, rgba(120,90,90,0.06), rgba(90,65,65,0.04), rgba(150,110,110,0.05), rgba(110,80,80,0.03))",
}

export function PageBackground() {
  const { pathname } = useLocation()
  const variant = resolveVariant(pathname)
  const bg = BACKGROUNDS[variant]

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* Static background image */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url(${bg.image}), ${FALLBACK_GRADIENT[variant]}`,
        }}
      />
      {/* Flowing animated gradient overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: FLOW_GRADIENTS[variant],
          backgroundSize: "300% 300%",
        }}
      />
      <CanvasOverlay emitters={bg.emitters} />
    </div>
  )
}
