import { useRef, useMemo, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Sphere, useTexture } from '@react-three/drei'
import * as THREE from 'three'

// ── Types ──────────────────────────────────────────────────────────
interface HallOfFameEarthProps {
  className?: string
}

// ── Earth with real texture + atmosphere ──────────────────────────
function EarthSphere({ radius }: { radius: number }) {
  const texture = useTexture('/images/earth-texture.jpg')

  return (
    <group>
      {/* Textured Earth */}
      <Sphere args={[radius, 64, 64]}>
        <meshStandardMaterial
          map={texture}
          roughness={0.75}
          metalness={0.02}
        />
      </Sphere>

      {/* Subtle wireframe — barely visible, light tech touch */}
      <lineSegments>
        <wireframeGeometry args={[new THREE.SphereGeometry(radius + 0.005, 36, 24)]} />
        <lineBasicMaterial color="#94a3b8" transparent opacity={0.04} />
      </lineSegments>

      {/* Inner atmosphere — thin bluish glow */}
      <Sphere args={[radius + 0.08, 64, 64]}>
        <meshBasicMaterial color="#93c5fd" transparent opacity={0.03} side={THREE.BackSide} />
      </Sphere>

      {/* Outer atmosphere — soft white-blue haze */}
      <Sphere args={[radius + 0.3, 64, 64]}>
        <meshBasicMaterial color="#bfdbfe" transparent opacity={0.04} side={THREE.BackSide} />
      </Sphere>
    </group>
  )
}

// ── Orbit arc decoration ──────────────────────────────────────────
function OrbitArc({ radius, tiltX, tiltZ, color, opacity = 0.12 }: {
  radius: number; tiltX: number; tiltZ: number; color: string; opacity?: number
}) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 120; i++) {
      const angle = (i / 120) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius))
    }
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [radius])

  return (
    <line geometry={geo} rotation={[tiltX, 0, tiltZ]}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </line>
  )
}

// ── Subtle light particles (replaces dark starfield) ──────────────
function LightParticles({ count = 60, spread = 10 }: { count?: number; spread?: number }) {
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = spread * (0.7 + Math.random() * 0.3)
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      pos[i * 3 + 2] = r * Math.cos(phi)
    }
    return pos
  }, [count, spread])

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial size={0.02} color="#93c5fd" transparent opacity={0.25} sizeAttenuation />
    </points>
  )
}

// ── Main globe group ──────────────────────────────────────────────
const GLOBE_RADIUS = 2.5

function GlobeOnly() {
  const groupRef = useRef<THREE.Group>(null)

  // Slow auto-rotation
  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.06
    }
  })

  return (
    <group ref={groupRef} rotation={[0.15, 0, 0]}>
      {/* Earth */}
      <EarthSphere radius={GLOBE_RADIUS} />

      {/* Orbit arcs — clean tech look */}
      <OrbitArc radius={GLOBE_RADIUS * 1.3} tiltX={0.35} tiltZ={0.2} color="#3b82f6" />
      <OrbitArc radius={GLOBE_RADIUS * 1.45} tiltX={-0.25} tiltZ={0.45} color="#6366f1" opacity={0.08} />
      <OrbitArc radius={GLOBE_RADIUS * 1.38} tiltX={0.55} tiltZ={-0.3} color="#06b6d4" opacity={0.07} />
    </group>
  )
}

// ── Exported component ────────────────────────────────────────────
export function HallOfFameEarth({ className = '' }: HallOfFameEarthProps) {
  return (
    <div
      className={className}
      style={{
        height: '70vh',
        minHeight: '450px',
        position: 'relative',
        borderRadius: '16px',
        overflow: 'hidden',
        border: '1px solid rgba(203,213,225,0.4)',
        background: '#f8fafc',
      }}
    >
      {/* Subtle center glow overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none',
          background: 'radial-gradient(ellipse 60% 50% at 50% 50%, rgba(59,130,246,0.04) 0%, transparent 65%)',
        }}
      />

      <Canvas
        camera={{ position: [0, 1.2, 5.8], fov: 40 }}
        style={{ background: '#f8fafc' }}
        gl={{ antialias: true }}
      >
        <Suspense fallback={null}>
          {/* Lighting */}
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 3, 5]} intensity={0.8} />
          <directionalLight position={[-3, -2, -3]} intensity={0.2} />

          {/* Subtle light particles */}
          <LightParticles />

          {/* Globe only — no markers */}
          <GlobeOnly />
        </Suspense>

        {/* Controls */}
        <OrbitControls
          enableZoom
          enablePan={false}
          minDistance={3.5}
          maxDistance={10}
          autoRotate={false}
          rotateSpeed={0.35}
        />
      </Canvas>
    </div>
  )
}
