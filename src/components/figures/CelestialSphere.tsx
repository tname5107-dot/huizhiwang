import { useRef, useMemo, useState, Suspense, Component } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Line, Html } from '@react-three/drei'
import * as THREE from 'three'
import type { Figure } from '@/types'

// Error boundary for Canvas
class CanvasErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() { return { hasError: true } }
  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

// ============================================================
// Color palette for fields — tech accent tones
// ============================================================
const RING_COLORS: Record<string, string> = {
  '数学': '#00E5FF',     // cyan
  '物理学': '#00FF88',    // green
  '哲学': '#F59E0B',      // amber
  '天文学': '#7C3AED',    // purple
  '心理学': '#EC4899',    // pink
  '科学': '#64748B',      // slate
  '技术': '#64748B',      // slate
  '商业': '#F97316',      // orange
  '政治': '#EF4444',      // red
  '军事': '#DC2626',      // dark red
  '文学': '#EAB308',      // yellow
  '逻辑学': '#6366F1',    // indigo
}

const DEFAULT_RING_COLOR = '#00E5FF'

// ============================================================
// Figure positioning: map era + fields to 3D coordinates
// ============================================================
function figureToPosition(figure: Figure, index: number, total: number): [number, number, number] {
  // Map era to a latitude-like value (-PI/2 to PI/2)
  const eraYears = parseEra(figure.era)
  // Distribute figures in rings around a sphere
  // Latitude: earlier figures near top, modern near bottom
  let lat: number
  if (eraYears) {
    // Map years from ~600BC (-600) to ~2000AD (2000) onto -PI/3 to PI/3 range
    const t = Math.max(-600, Math.min(2025, eraYears))
    lat = ((t + 600) / 2625) * Math.PI * 0.7 - Math.PI * 0.35
  } else {
    // Unknown era: distribute based on index
    lat = (index / total) * Math.PI * 0.6 - Math.PI * 0.3
  }

  // Longitude: based on field + index
  const primaryField = figure.fields?.[0] || ''
  const fieldKeys = Object.keys(RING_COLORS)
  const fieldIndex = fieldKeys.indexOf(primaryField)
  const lon = fieldIndex >= 0
    ? (fieldIndex / fieldKeys.length) * Math.PI * 2
    : (index * 2.39996) % (Math.PI * 2) // golden angle distribution

  // Sphere radius
  const r = 2.4

  const x = r * Math.cos(lat) * Math.sin(lon)
  const y = r * Math.sin(lat)
  const z = r * Math.cos(lat) * Math.cos(lon)

  return [x, y, z]
}

function parseEra(era: string): number | null {
  if (!era) return null
  // Handle ranges like "约公元前369-前286年" → take the first year
  const bcMatch = era.match(/公元前\s*(\d+)/)
  if (bcMatch) return -parseInt(bcMatch[1])
  // Handle "181-234"
  const adRange = era.match(/^(\d+)/)
  if (adRange) return parseInt(adRange[1])
  // Handle "约公元前6世纪" → approximate -550
  const bcCentury = era.match(/公元前\s*(\d+)\s*世纪/)
  if (bcCentury) return -((parseInt(bcCentury[1]) - 1) * 100 + 50)
  return null
}

// ============================================================
// Star field background
// ============================================================
function StarField({ count = 400 }: { count?: number }) {
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30
      pos[i * 3 + 1] = (Math.random() - 0.5) * 20
      pos[i * 3 + 2] = (Math.random() - 0.5) * 20 - 2
    }
    return pos
  }, [count])

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial size={0.018} color="#00E5FF" transparent opacity={0.2} />
    </points>
  )
}

// ============================================================
// Armillary rings
// ============================================================
function ArmillaryRing({
  radius,
  rotation,
  color,
  segments = 128,
  glowIntensity = 0.3,
}: {
  radius: number
  rotation: [number, number, number]
  color: string
  segments?: number
  glowIntensity?: number
}) {
  const points = useMemo(() => {
    const pts: [number, number, number][] = []
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2
      pts.push([Math.cos(angle) * radius, Math.sin(angle) * radius, 0])
    }
    return pts
  }, [radius, segments])

  const ringRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += 0.0002
    }
  })

  return (
    <group ref={ringRef} rotation={rotation}>
      {/* Main ring */}
      <Line
        points={points}
        color={color}
        lineWidth={1}
        transparent
        opacity={0.7}
      />
      {/* Glow ring (slightly larger, more transparent) */}
      <Line
        points={useMemo(() => {
          const pts: [number, number, number][] = []
          for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2
            pts.push([Math.cos(angle) * (radius + 0.03), Math.sin(angle) * (radius + 0.03), 0])
          }
          return pts
        }, [radius, segments])}
        color={color}
        lineWidth={1}
        transparent
        opacity={glowIntensity}
      />
    </group>
  )
}

// ============================================================
// Figure star (glowing point on the sphere)
// ============================================================
function FigureStar({
  figure,
  position,
  onClick,
  isHovered,
  onHover,
}: {
  figure: Figure
  position: [number, number, number]
  onClick: () => void
  isHovered: boolean
  onHover: (hovered: boolean) => void
}) {
  const color = RING_COLORS[figure.fields?.[0] || ''] || DEFAULT_RING_COLOR
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 2 + position[0]) * 0.15
      meshRef.current.scale.setScalar(isHovered ? pulse * 1.5 : pulse)
    }
  })

  return (
    <group>
      {/* Outer glow sphere */}
      <mesh
        ref={meshRef}
        position={position}
        onClick={(e) => { e.stopPropagation(); onClick() }}
        onPointerOver={(e) => { e.stopPropagation(); onHover(true) }}
        onPointerOut={() => onHover(false)}
      >
        <sphereGeometry args={[0.06, 16, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Inner bright core */}
      <mesh position={position}>
        <sphereGeometry args={[0.03, 8, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {/* Hover label */}
      {isHovered && (
        <Html position={[position[0], position[1] + 0.15, position[2]]} center style={{ pointerEvents: 'none' }}>
          <div className="px-2 py-0.5 rounded text-xs whitespace-nowrap font-medium"
            style={{
              background: 'rgba(8, 12, 20, 0.9)',
              color: color,
              border: `1px solid ${color}40`,
              backdropFilter: 'blur(4px)',
            }}>
            {figure.name} · {figure.era}
          </div>
        </Html>
      )}
    </group>
  )
}

// ============================================================
// Inner sphere with subtle wireframe
// ============================================================
function InnerSphere() {
  return (
    <mesh>
      <sphereGeometry args={[2.38, 32, 32]} />
      <meshBasicMaterial color="#0A1628" transparent opacity={0.15} wireframe />
    </mesh>
  )
}

// ============================================================
// Central axis rod
// ============================================================
function AxisRod() {
  return (
    <group>
      {/* Vertical axis */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 6, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* Top finial */}
      <mesh position={[0, 3.05, 0]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshStandardMaterial color="#00E5FF" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Bottom finial */}
      <mesh position={[0, -3.05, 0]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshStandardMaterial color="#00E5FF" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  )
}

// ============================================================
// Central glow sphere
// ============================================================
function CentralGlow() {
  return (
    <mesh>
      <sphereGeometry args={[0.15, 32, 32]} />
      <meshBasicMaterial color="#00E5FF" transparent opacity={0.5} />
    </mesh>
  )
}

// ============================================================
// 3D Scene content
// ============================================================
// Armillary rings — tech accent tones
const RING_CONFIGS = [
  { radius: 2.6, rotation: [0, 0, 0] as [number, number, number], color: '#00E5FF' },
  { radius: 2.55, rotation: [Math.PI * 0.38, 0, 0] as [number, number, number], color: '#7C3AED' },
  { radius: 2.52, rotation: [Math.PI * 0.38, Math.PI * 0.15, 0] as [number, number, number], color: '#00E5FF' },
  { radius: 2.48, rotation: [Math.PI * 0.38, -Math.PI * 0.12, Math.PI * 0.1] as [number, number, number], color: '#7C3AED' },
]

function SceneContent({ figures, onSelect }: { figures: Figure[]; onSelect: (f: Figure) => void }) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const groupRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.08
    }
  })

  const figurePositions = useMemo(() =>
    figures.map((f, i) => ({
      figure: f,
      position: figureToPosition(f, i, figures.length),
    })),
    [figures]
  )

  return (
    <>
      <ambientLight intensity={0.35} />
      <pointLight position={[5, 5, 5]} intensity={0.9} color="#E2E8F0" />
      <pointLight position={[-5, -3, -3]} intensity={0.4} color="#00E5FF" />

      <StarField />

      <group ref={groupRef}>
        {/* Armillary rings */}
        {RING_CONFIGS.map((config, i) => (
          <ArmillaryRing key={i} {...config} />
        ))}

        {/* Inner sphere */}
        <InnerSphere />

        {/* Axis */}
        <AxisRod />

        {/* Central glow */}
        <CentralGlow />

        {/* Figure stars */}
        {figurePositions.map(({ figure, position }) => (
          <FigureStar
            key={figure.id}
            figure={figure}
            position={position}
            onClick={() => onSelect(figure)}
            isHovered={hoveredId === figure.id}
            onHover={(h) => setHoveredId(h ? figure.id : null)}
          />
        ))}
      </group>

      <OrbitControls
        enableZoom={true}
        zoomSpeed={1}
        minDistance={4}
        maxDistance={15}
        enablePan={false}
        autoRotate
        autoRotateSpeed={0.3}
        target={[0, 0, 0]}
      />
    </>
  )
}

// ============================================================
// Loading fallback
// ============================================================
function SceneLoading() {
  return (
    <Html center>
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#00E5FF] border-t-transparent animate-spin" />
        <p className="text-sm text-[#64748B]">构建浑天仪...</p>
      </div>
    </Html>
  )
}

// ============================================================
// Main exported component
// ============================================================
interface CelestialSphereProps {
  figures: Figure[]
  onSelectFigure: (figure: Figure) => void
}

export function CelestialSphere({ figures, onSelectFigure }: CelestialSphereProps) {
  return (
    <div
      className="relative w-full h-[500px] md:h-[600px] rounded-xl overflow-hidden armillary-container"
      style={{
        background: 'radial-gradient(ellipse at center, #0F172A 0%, #080C14 70%)',
        boxShadow: 'inset 0 0 80px rgba(0,0,0,0.4), 0 4px 20px rgba(0,0,0,0.25)',
        border: '1px solid rgba(0,229,255,0.12)',
      }}
    >
      {/* Top/bottom fade masks for seamless UI → scene transition */}
      <div
        className="absolute inset-x-0 top-0 h-10 z-10 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(8,12,20,0.22), transparent)' }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-14 z-10 pointer-events-none"
        style={{ background: 'linear-gradient(to top, rgba(8,12,20,0.25), transparent)' }}
      />
      <CanvasErrorBoundary
        fallback={
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <p className="text-[#64748B] mb-2">3D 浑天仪加载失败</p>
              <button
                onClick={() => setHasError(false)}
                className="px-3 py-1 text-xs rounded bg-[#00E5FF]/10 text-[#00E5FF] border border-[#00E5FF]/20 hover:bg-[#00E5FF]/20 transition-colors"
              >
                重试
              </button>
            </div>
          </div>
        }
      >
        <Canvas
          camera={{ position: [0, 1, 7], fov: 50 }}
          gl={{ antialias: true, alpha: false }}
          onCreated={({ gl }) => {
            gl.setClearColor(new THREE.Color('#080C14'))
          }}
        >
          <Suspense fallback={<SceneLoading />}>
            <SceneContent figures={figures} onSelect={onSelectFigure} />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>

      {/* Hint text */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[0.65rem] text-[#64748B]/50 pointer-events-none z-20">
        拖拽旋转 · 滚轮缩放 · 点击星辰查看名人
      </div>
    </div>
  )
}
