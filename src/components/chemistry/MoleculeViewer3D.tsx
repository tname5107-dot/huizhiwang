import { useEffect, useMemo } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { elementColor, elementInfo } from '@/lib/chem/elements'
import type { Atom3D, Bond3D, Molecule3D } from '@/lib/chem/types'

export interface MoleculeViewer3DProps {
  molecule: Molecule3D
  theme: 'light' | 'dark'
  showHydrogens: boolean
  showLabels: boolean
  autoRotate: boolean
  selectedAtom: number | null
  onSelectAtom: (index: number | null) => void
  /** 变化时重新取景（重置视角） */
  resetNonce?: number
  /** 构象驱动后的坐标；缺省时使用 molecule.atoms（索引需与 molecule.bonds 一致） */
  atoms?: Atom3D[]
}

const Y_AXIS = new THREE.Vector3(0, 1, 0)

function atomRadius(symbol: string): number {
  // 球棍模型的球半径：比共价半径略小，保证键与多重键能露出来
  return Math.max(0.13, elementInfo(symbol).covalent * 0.45)
}

function labelColor(symbol: string, theme: 'light' | 'dark'): string {
  const hex = elementColor(symbol, theme).replace('#', '')
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  // 亮球体上用深色字，深球体上用白色字
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#0f172a' : '#ffffff'
}

/** 用 canvas 生成元素符号贴图，避免引入字体文件或网络请求 */
function useLabelTexture(symbol: string, color: string): THREE.CanvasTexture | null {
  return useMemo(() => {
    if (typeof document === 'undefined') return null
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) return null
    context.clearRect(0, 0, size, size)
    context.fillStyle = color
    context.font = `bold ${symbol.length > 1 ? 62 : 78}px "Inter", "Helvetica Neue", Arial, sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(symbol, size / 2, size / 2 + 4)
    const texture = new THREE.CanvasTexture(canvas)
    texture.minFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
  }, [symbol, color])
}

function AtomSphere({
  position,
  radius,
  color,
  highlighted,
  onSelect,
}: {
  position: [number, number, number]
  radius: number
  color: string
  highlighted: boolean
  onSelect: () => void
}) {
  return (
    <group position={position}>
      <mesh
        onClick={event => {
          event.stopPropagation()
          onSelect()
        }}
        onPointerOver={() => {
          if (typeof document !== 'undefined') document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          if (typeof document !== 'undefined') document.body.style.cursor = ''
        }}
      >
        <sphereGeometry args={[radius, 26, 20]} />
        <meshStandardMaterial
          color={color}
          roughness={0.32}
          metalness={0.06}
          emissive={highlighted ? '#2563eb' : '#000000'}
          emissiveIntensity={highlighted ? 0.55 : 0}
        />
      </mesh>
      {highlighted && (
        <mesh scale={1.22}>
          <sphereGeometry args={[radius, 24, 18]} />
          <meshBasicMaterial color="#2563eb" wireframe transparent opacity={0.55} />
        </mesh>
      )}
    </group>
  )
}

function LabelSprite({ symbol, color, position, scale }: { symbol: string; color: string; position: [number, number, number]; scale: number }) {
  const texture = useLabelTexture(symbol, color)
  useEffect(() => () => {
    texture?.dispose()
  }, [texture])
  if (!texture) return null
  return (
    <sprite position={position} scale={[scale, scale, scale]} renderOrder={999}>
      <spriteMaterial map={texture} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </sprite>
  )
}

function BondCylinder({
  start,
  end,
  color,
  radius,
}: {
  start: THREE.Vector3
  end: THREE.Vector3
  color: string
  radius: number
}) {
  const { position, quaternion, length } = useMemo(() => {
    const direction = new THREE.Vector3().subVectors(end, start)
    const len = direction.length() || 0.001
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5)
    const quaternion = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, direction.clone().normalize())
    return { position: mid, quaternion, length: len }
  }, [start, end])

  return (
    <mesh position={position} quaternion={quaternion}>
      <cylinderGeometry args={[radius, radius, length, 14, 1]} />
      <meshStandardMaterial color={color} roughness={0.4} metalness={0.05} />
    </mesh>
  )
}

/** 多重键的偏移轴：优先取与键共面的邻居确定 sp² 平面，让双键两条线落在分子平面内 */
function bondOffsetAxis(a: number, b: number, molecule: Molecule3D, positions: THREE.Vector3[]): THREE.Vector3 {
  const direction = new THREE.Vector3().subVectors(positions[b], positions[a]).normalize()
  const neighbor = molecule.bonds.find(bond => bond.a === a && bond.b !== b) ?? molecule.bonds.find(bond => bond.b === a && bond.a !== b)
  if (neighbor) {
    const third = neighbor.a === a ? neighbor.b : neighbor.a
    const planeNormal = new THREE.Vector3().crossVectors(
      direction,
      new THREE.Vector3().subVectors(positions[third], positions[a])
    )
    if (planeNormal.lengthSq() > 1e-6) {
      const axis = new THREE.Vector3().crossVectors(planeNormal.normalize(), direction)
      if (axis.lengthSq() > 1e-6) return axis.normalize()
    }
  }
  const reference = Math.abs(direction.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
  return new THREE.Vector3().crossVectors(direction, reference).normalize()
}

function MoleculeModel({
  molecule,
  theme,
  showHydrogens,
  showLabels,
  autoRotate,
  selectedAtom,
  onSelectAtom,
  resetNonce,
  atoms,
}: MoleculeViewer3DProps) {
  const { camera } = useThree()

  const visibleAtoms = atoms ?? molecule.atoms

  const positions = useMemo(
    () => visibleAtoms.map(atom => new THREE.Vector3(...atom.position)),
    [visibleAtoms]
  )

  const visible = useMemo(() => {
    const flags = molecule.atoms.map(atom => showHydrogens || atom.element !== 'H')
    return flags
  }, [molecule, showHydrogens])

  const bonds = useMemo<Bond3D[]>(
    () => molecule.bonds.filter(bond => visible[bond.a] && visible[bond.b]),
    [molecule, visible]
  )

  // 根据分子尺寸调整相机距离；切换分子时重新取景（构象变化不重置视角）
  useEffect(() => {
    const radius = molecule.atoms.reduce(
      (max, atom) => Math.max(max, Math.hypot(...atom.position)),
      0.6
    )
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 45
    const distance = Math.max(3.2, (radius / Math.tan((fov * Math.PI) / 360)) * 1.1)
    camera.position.set(distance * 0.35, distance * 0.28, distance)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }, [molecule, camera, resetNonce])

  return (
    <group>
      <group>
        {visibleAtoms.map((atom, index) => {
          if (!visible[index]) return null
          const radius = atomRadius(atom.element)
          const color = elementColor(atom.element, theme)
          return (
            <group key={`atom-${index}`}>
              <AtomSphere
                position={atom.position}
                radius={radius}
                color={color}
                highlighted={selectedAtom === index}
                onSelect={() => onSelectAtom(selectedAtom === index ? null : index)}
              />
              {showLabels && atom.element !== 'H' && (
                <LabelSprite
                  symbol={atom.element}
                  color={labelColor(atom.element, theme)}
                  position={atom.position}
                  scale={radius * 1.7}
                />
              )}
            </group>
          )
        })}

        {bonds.map((bond, index) => {
          const start = positions[bond.a]
          const end = positions[bond.b]
          const middle = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5)

          const order = bond.order >= 3 ? 3 : bond.order >= 2 ? 2 : 1
          const offsetAxis =
            order > 1
              ? bondOffsetAxis(bond.a, bond.b, molecule, positions)
              : new THREE.Vector3(0, 1, 0)
          const offsets = order === 3 ? [-0.16, 0, 0.16] : order === 2 ? [-0.12, 0.12] : [0]
          const radius = order === 1 ? 0.085 : 0.055

          return offsets.map((offset, sub) => {
            const shift = offsetAxis.clone().multiplyScalar(offset)
            const lineStart = start.clone().add(shift)
            const lineEnd = end.clone().add(shift)
            return (
              <group key={`bond-${index}-${sub}`}>
                <BondCylinder
                  start={lineStart}
                  end={middle.clone().add(shift)}
                  color={elementColor(molecule.atoms[bond.a].element, theme)}
                  radius={radius}
                />
                <BondCylinder
                  start={middle.clone().add(shift)}
                  end={lineEnd}
                  color={elementColor(molecule.atoms[bond.b].element, theme)}
                  radius={radius}
                />
              </group>
            )
          })
        })}
      </group>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate}
        autoRotateSpeed={1.1}
        minDistance={1.8}
        maxDistance={60}
      />
    </group>
  )
}

export function MoleculeViewer3D(props: MoleculeViewer3DProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0, 10], fov: 45, near: 0.1, far: 400 }}
      onPointerMissed={() => props.onSelectAtom(null)}
    >
      <ambientLight intensity={1.15} />
      <hemisphereLight args={[props.theme === 'dark' ? '#93c5fd' : '#ffffff', '#64748b', 0.75]} />
      <directionalLight position={[6, 8, 10]} intensity={1.35} />
      <directionalLight position={[-8, -4, -6]} intensity={0.55} />
      <MoleculeModel {...props} />
    </Canvas>
  )
}

export default MoleculeViewer3D
