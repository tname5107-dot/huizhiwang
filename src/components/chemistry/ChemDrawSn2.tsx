// 由 tmp/chemdraw_assets.py 从 ChemDraw 26.0.0 ChemScript 生成的 CDXML 坐标导出
// 请勿手工改坐标；重新生成：python tmp/chemdraw_assets.py
import type { ReactNode } from 'react'

export function ChemDrawSn2Layer({ stepId }: { stepId: string }) {
  const content = CHEMDRAW_SN2[stepId]
  if (!content) return null
  return <g data-chemdraw="26.0.0">{content}</g>
}

const CHEMDRAW_SN2: Record<string, ReactNode> = {
  approach: (
    <>
      <g className="chemdraw-structure" data-source="ChemDraw 26.0.0">
      <text x="136.0" y="153.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="20" fontWeight="600" fill="#d64545">OH</text>
      <text x="151.0" y="132.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700" fill="#d64545">−</text>
      </g>
      <g className="chemdraw-structure" data-source="ChemDraw 26.0.0">
      <line x1="412.5" y1="115.7" x2="430.0" y2="146.0" stroke="var(--foreground, #1f2937)" strokeWidth="1.9" strokeLinecap="round"/>
      <line x1="430.0" y1="146.0" x2="467.5" y2="146.0" stroke="var(--foreground, #1f2937)" strokeWidth="1.9" strokeLinecap="round"/>
      <text x="406.0" y="110.4" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="17" fontWeight="600" fill="var(--foreground, #1f2937)">CH₃</text>
      <text x="478.0" y="153.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="20" fontWeight="600" fill="#c2562d">Br</text>
      </g>
      <line x1="196" y1="146" x2="410" y2="146" stroke="var(--muted-foreground, #6b7280)" strokeWidth="1.2" strokeDasharray="5 5" opacity="0.6"/>
      <text x="136" y="188" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="var(--muted-foreground, #6b7280)">亲核试剂</text>
      <text x="136" y="112" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="#d64545">δ−</text>
      <text x="430" y="202" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="#c2562d">δ+</text>
      <text x="478" y="228" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="var(--muted-foreground, #6b7280)">背面接近（180°）</text>
    </>
  ),
  ts: (
    <>
      <g className="chemdraw-structure" data-source="ChemDraw 26.0.0">
      <text x="226.0" y="157.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="20" fontWeight="600" fill="#d64545">OH</text>
      <text x="241.0" y="136.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700" fill="#d64545">−</text>
      </g>
      <line x1="256" y1="150" x2="342" y2="150" stroke="var(--primary, #2563eb)" strokeWidth="2.2" strokeDasharray="5 5"/>
      <line x1="378" y1="150" x2="462" y2="150" stroke="#c2562d" strokeWidth="2.2" strokeDasharray="5 5"/>
      <g className="chemdraw-structure" data-source="ChemDraw 26.0.0">
      <text x="488.0" y="157.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="20" fontWeight="600" fill="#c2562d">Br</text>
      <text x="503.0" y="136.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700" fill="#c2562d">−</text>
      </g>
      <line x1="360" y1="144" x2="360" y2="96" stroke="var(--foreground, #1f2937)" strokeWidth="1.8"/>
      <text x="360" y="86" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="var(--foreground, #1f2937)">H</text>
      <line x1="355" y1="154" x2="312" y2="204" stroke="var(--foreground, #1f2937)" strokeWidth="1.8"/>
      <text x="302" y="220" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="var(--foreground, #1f2937)">CH₃</text>
      <line x1="365" y1="154" x2="408" y2="204" stroke="var(--foreground, #1f2937)" strokeWidth="1.8"/>
      <text x="418" y="220" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="var(--foreground, #1f2937)">H</text>
      <text x="360" y="150" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="14" fill="var(--foreground, #1f2937)">C</text>
      <text x="226" y="118" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="#d64545">δ−</text>
      <text x="488" y="118" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="#c2562d">δ−</text>
      <text x="360" y="264" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="var(--muted-foreground, #6b7280)">虚线 = 部分成键 / 部分断键 · 轴向 O···C···Br 约 180°</text>
    </>
  ),
  products: (
    <>
      <g className="chemdraw-structure" data-source="ChemDraw 26.0.0">
      <line x1="273.3" y1="119.0" x2="290.0" y2="148.0" stroke="var(--foreground, #1f2937)" strokeWidth="1.9" strokeLinecap="round"/>
      <line x1="290.0" y1="148.0" x2="326.0" y2="148.0" stroke="var(--foreground, #1f2937)" strokeWidth="1.9" strokeLinecap="round"/>
      <text x="266.8" y="113.7" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="17" fontWeight="600" fill="var(--foreground, #1f2937)">CH₃</text>
      <text x="336.5" y="155.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="20" fontWeight="600" fill="#d64545">OH</text>
      </g>
      <text x="444" y="154" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="20" fill="var(--muted-foreground, #6b7280)">+</text>
      <g className="chemdraw-structure" data-source="ChemDraw 26.0.0">
      <text x="546.0" y="155.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="20" fontWeight="600" fill="#c2562d">Br</text>
      <text x="561.0" y="134.0" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700" fill="#c2562d">−</text>
      </g>
      <text x="314" y="196" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="var(--muted-foreground, #6b7280)">新 σ(C–O) 键</text>
      <text x="546" y="196" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fill="var(--muted-foreground, #6b7280)">离去基团</text>
    </>
  ),
}
