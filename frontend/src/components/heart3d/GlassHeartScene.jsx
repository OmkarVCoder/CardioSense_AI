import React from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Environment, Lightformer, Html } from '@react-three/drei'
import {
  buildAnatomicalHeartGeometries,
  disposeHeartGeometries,
} from '../../utils/heartGeometry'
import { HEART_STRUCTURES, CONDUCTION_STAGES } from '../../utils/heartAnatomyData'

const DEFAULT_CAMERA_POS = [0.15, 0.25, 4.1]
const DEFAULT_CAMERA_TARGET = [0.0, -0.1, 0.0]

function getStageFromPhase(phase) {
  for (let i = 0; i < CONDUCTION_STAGES.length; i++) {
    const s = CONDUCTION_STAGES[i]
    if (phase >= s.phaseStart && phase < s.phaseEnd) return i
  }
  return CONDUCTION_STAGES.length - 1
}

function GlassMaterial({
  baseColor,
  isSelected,
  isHovered,
  isMultiHighlighted,
  isDimmed,
  isValve = false,
  isSeptum = false,
}) {
  const highlighted = isSelected || isMultiHighlighted
  let opacity = isValve ? 0.62 : isSeptum ? 0.34 : 0.28
  if (isDimmed && !highlighted && !isHovered) {
    opacity = isValve ? 0.36 : 0.16
  }
  if (isHovered && !highlighted) {
    opacity = isValve ? 0.78 : 0.48
  }
  if (highlighted) {
    opacity = isValve ? 0.92 : 0.68
  }

  const emissiveIntensity = isSelected ? 0.65 : isMultiHighlighted ? 0.42 : isHovered ? 0.32 : 0.06

  return (
    <meshPhysicalMaterial
      color={baseColor}
      emissive={baseColor}
      emissiveIntensity={emissiveIntensity}
      transparent
      opacity={opacity}
      roughness={isValve ? 0.18 : 0.08}
      metalness={0.04}
      clearcoat={1.0}
      clearcoatRoughness={0.06}
      ior={1.48}
      reflectivity={0.92}
      envMapIntensity={1.65}
      depthWrite={isValve}
      side={THREE.DoubleSide}
    />
  )
}

function CameraRig({ controlsRef, cameraGoalRef, userDraggingRef }) {
  const { camera } = useThree()
  const posTarget = React.useMemo(() => new THREE.Vector3(...DEFAULT_CAMERA_POS), [])
  const lookTarget = React.useMemo(() => new THREE.Vector3(...DEFAULT_CAMERA_TARGET), [])

  useFrame((_, delta) => {
    const goal = cameraGoalRef.current
    if (!goal || !goal.active || userDraggingRef.current) return

    posTarget.set(...goal.pos)
    lookTarget.set(...goal.target)

    const alpha = 1 - Math.exp(-5.5 * Math.min(delta, 0.05))
    camera.position.lerp(posTarget, alpha)

    if (controlsRef.current) {
      controlsRef.current.target.lerp(lookTarget, alpha)
      controlsRef.current.update()
    }

    if (
      camera.position.distanceTo(posTarget) < 0.015 &&
      (!controlsRef.current || controlsRef.current.target.distanceTo(lookTarget) < 0.015)
    ) {
      goal.active = false
    }
  })

  return null
}

function AnatomicalHeartModel({
  selectedId,
  multiHighlightIds,
  onSelectStructure,
  simClockRef,
  onStageChange,
}) {
  const [hoveredId, setHoveredId] = React.useState(null)
  const bundle = React.useMemo(() => buildAnatomicalHeartGeometries(), [])

  React.useEffect(() => {
    return () => {
      disposeHeartGeometries(bundle)
    }
  }, [bundle])

  React.useEffect(() => {
    document.body.style.cursor = hoveredId ? 'pointer' : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hoveredId])

  const atriaGroupRef = React.useRef(null)
  const ventriclesGroupRef = React.useRef(null)

  // Conduction refs for zero-rerender animation in useFrame
  const saNodeRef = React.useRef(null)
  const avNodeRef = React.useRef(null)
  const particleRefs = React.useRef([])
  const tractMatRefs = React.useRef({})
  const lastReportedStageRef = React.useRef(-1)

  const particleCurves = React.useMemo(
    () => [
      { id: 'p_ant', curve: bundle.conduction.internodalAnterior.curve, phaseStart: 0.02, phaseEnd: 0.22, color: '#facc15' },
      { id: 'p_mid', curve: bundle.conduction.internodalMiddle.curve, phaseStart: 0.02, phaseEnd: 0.22, color: '#38bdf8' },
      { id: 'p_bach', curve: bundle.conduction.bachmannBundle.curve, phaseStart: 0.03, phaseEnd: 0.21, color: '#38bdf8' },
      { id: 'p_his', curve: bundle.conduction.bundleOfHis.curve, phaseStart: 0.31, phaseEnd: 0.40, color: '#22d3ee' },
      { id: 'p_rbb', curve: bundle.conduction.rightBundleBranch.curve, phaseStart: 0.38, phaseEnd: 0.49, color: '#34d399' },
      { id: 'p_lbb', curve: bundle.conduction.leftBundleBranch.curve, phaseStart: 0.38, phaseEnd: 0.49, color: '#34d399' },
      { id: 'p_purk_l', curve: bundle.conduction.purkinjeLeft.curve, phaseStart: 0.47, phaseEnd: 0.60, color: '#a3e635' },
      { id: 'p_purk_lp', curve: bundle.conduction.purkinjeLeftPost.curve, phaseStart: 0.47, phaseEnd: 0.60, color: '#a3e635' },
      { id: 'p_purk_r', curve: bundle.conduction.purkinjeRight.curve, phaseStart: 0.47, phaseEnd: 0.60, color: '#a3e635' },
    ],
    [bundle]
  )

  const tempVec = React.useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    const clock = simClockRef.current
    if (clock.isPlaying) {
      // One full cardiac cycle ~1.35s at 1x speed for clear educational inspection
      clock.phase = (clock.phase + Math.min(delta, 0.05) * 0.62 * clock.speed) % 1
    }

    const phase = clock.phase
    const stageIdx = getStageFromPhase(phase)
    if (stageIdx !== lastReportedStageRef.current) {
      lastReportedStageRef.current = stageIdx
      if (onStageChange) onStageChange(stageIdx)
    }

    // Physiological gentle contraction synced with electrical cycle
    if (atriaGroupRef.current) {
      const atrialKick =
        phase >= 0.06 && phase <= 0.30
          ? Math.sin(((phase - 0.06) / 0.24) * Math.PI)
          : 0
      const s = 1 - 0.032 * atrialKick
      atriaGroupRef.current.scale.set(s, s, s)
    }

    if (ventriclesGroupRef.current) {
      const ventSystole =
        phase >= 0.38 && phase <= 0.68
          ? Math.sin(((phase - 0.38) / 0.30) * Math.PI)
          : 0
      const s = 1 - 0.038 * ventSystole
      ventriclesGroupRef.current.scale.set(s, 1 - 0.02 * ventSystole, s)
    }

    // SA & AV node pulsing glow
    if (saNodeRef.current) {
      const saActive = phase < 0.16 ? 1 - phase / 0.16 : 0
      const highlightBoost = selectedId === 'sa_node' ? 1 : 0
      const scale = 1 + 0.45 * saActive + 0.25 * highlightBoost
      saNodeRef.current.scale.set(scale, scale, scale)
      if (saNodeRef.current.material) {
        saNodeRef.current.material.emissiveIntensity = 0.7 + 2.4 * saActive + 1.1 * highlightBoost
      }
    }

    if (avNodeRef.current) {
      const avActive =
        phase >= 0.19 && phase <= 0.36
          ? Math.sin(((phase - 0.19) / 0.17) * Math.PI)
          : 0
      const highlightBoost = selectedId === 'av_node' ? 1 : 0
      const scale = 1 + 0.55 * avActive + 0.25 * highlightBoost
      avNodeRef.current.scale.set(scale, scale, scale)
      if (avNodeRef.current.material) {
        avNodeRef.current.material.emissiveIntensity = 0.6 + 2.6 * avActive + 1.1 * highlightBoost
      }
    }

    // Update glowing pathway tubes according to stage
    const stage = CONDUCTION_STAGES[stageIdx]
    const activeConductionSet = new Set(stage?.conductionIds || [])

    const setTractGlow = (key, conductionKey, activeWindow) => {
      const mat = tractMatRefs.current[key]
      if (!mat) return
      const isSelected = selectedId === conductionKey || (multiHighlightIds && multiHighlightIds.includes(conductionKey))
      const isLive = activeConductionSet.has(conductionKey) && activeWindow
      mat.emissiveIntensity = isSelected ? 2.1 : isLive ? 1.7 : 0.35
      mat.opacity = isSelected || isLive ? 0.96 : 0.42
    }

    setTractGlow('atria', 'sa_node', phase < 0.24)
    setTractGlow('his', 'bundle_of_his', phase >= 0.28 && phase <= 0.45)
    setTractGlow('branches', 'bundle_branches', phase >= 0.36 && phase <= 0.55)
    setTractGlow('purkinje', 'purkinje_fibres', phase >= 0.45 && phase <= 0.85)

    // Move luminous electrical particles along 3D conduction splines
    particleCurves.forEach((pCfg, idx) => {
      const mesh = particleRefs.current[idx]
      if (!mesh) return
      if (phase >= pCfg.phaseStart && phase <= pCfg.phaseEnd) {
        const u = Math.min(1, Math.max(0, (phase - pCfg.phaseStart) / (pCfg.phaseEnd - pCfg.phaseStart)))
        pCfg.curve.getPointAt(u, tempVec)
        mesh.position.copy(tempVec)
        mesh.visible = true
        const pulse = 1 + 0.35 * Math.sin(u * Math.PI)
        mesh.scale.set(pulse, pulse, pulse)
      } else {
        mesh.visible = false
      }
    })
  })

  const hasAnySelection = Boolean(selectedId) || (multiHighlightIds && multiHighlightIds.length > 0)

  const partProps = (id, opts = {}) => {
    const meta = HEART_STRUCTURES[id]
    const isSelected = selectedId === id
    const isMulti = Boolean(multiHighlightIds && multiHighlightIds.includes(id))
    const isHovered = hoveredId === id
    return {
      isSelected,
      isHovered,
      isMultiHighlighted: isMulti,
      isDimmed: hasAnySelection && !isSelected && !isMulti,
      baseColor: meta.color,
      ...opts,
    }
  }

  const interactiveHandlers = (id) => ({
    onClick: (e) => {
      e.stopPropagation()
      onSelectStructure(id)
    },
    onPointerOver: (e) => {
      e.stopPropagation()
      setHoveredId(id)
    },
    onPointerOut: (e) => {
      e.stopPropagation()
      setHoveredId((cur) => (cur === id ? null : cur))
    },
  })

  const selectedMeta = selectedId ? HEART_STRUCTURES[selectedId] : null

  return (
    <group position={[0, 0.1, 0]}>
      {/* === UPPER CHAMBERS (ATRIA) === */}
      <group ref={atriaGroupRef}>
        <mesh geometry={bundle.meshes.rightAtrium} {...interactiveHandlers('right_atrium')}>
          <GlassMaterial {...partProps('right_atrium')} />
        </mesh>
        <mesh geometry={bundle.meshes.rightAuricle} {...interactiveHandlers('right_atrium')}>
          <GlassMaterial {...partProps('right_atrium')} />
        </mesh>

        <mesh geometry={bundle.meshes.leftAtrium} {...interactiveHandlers('left_atrium')}>
          <GlassMaterial {...partProps('left_atrium')} />
        </mesh>
        <mesh geometry={bundle.meshes.leftAuricle} {...interactiveHandlers('left_atrium')}>
          <GlassMaterial {...partProps('left_atrium')} />
        </mesh>
      </group>

      {/* === LOWER CHAMBERS (VENTRICLES & SEPTUM) === */}
      <group ref={ventriclesGroupRef}>
        <mesh geometry={bundle.meshes.leftVentricle} {...interactiveHandlers('left_ventricle')}>
          <GlassMaterial {...partProps('left_ventricle')} />
        </mesh>

        <mesh geometry={bundle.meshes.rightVentricle} {...interactiveHandlers('right_ventricle')}>
          <GlassMaterial {...partProps('right_ventricle')} />
        </mesh>
        <mesh geometry={bundle.meshes.rvOutflow} {...interactiveHandlers('right_ventricle')}>
          <GlassMaterial {...partProps('right_ventricle')} />
        </mesh>

        <mesh geometry={bundle.meshes.septum} {...interactiveHandlers('interventricular_septum')}>
          <GlassMaterial {...partProps('interventricular_septum', { isSeptum: true })} />
        </mesh>

        {/* Subtle superficial epicardial coronary vessels */}
        <mesh geometry={bundle.meshes.ladCoronary}>
          <meshPhysicalMaterial color="#fb7185" emissive="#e11d48" emissiveIntensity={0.25} transparent opacity={0.42} roughness={0.2} />
        </mesh>
        <mesh geometry={bundle.meshes.rcaCoronary}>
          <meshPhysicalMaterial color="#fb7185" emissive="#e11d48" emissiveIntensity={0.25} transparent opacity={0.42} roughness={0.2} />
        </mesh>
      </group>

      {/* === GREAT VESSELS === */}
      <group {...interactiveHandlers('aorta')}>
        <mesh geometry={bundle.meshes.aortaMain}>
          <GlassMaterial {...partProps('aorta')} />
        </mesh>
        <mesh geometry={bundle.meshes.aortaBranch1}>
          <GlassMaterial {...partProps('aorta')} />
        </mesh>
        <mesh geometry={bundle.meshes.aortaBranch2}>
          <GlassMaterial {...partProps('aorta')} />
        </mesh>
        <mesh geometry={bundle.meshes.aortaBranch3}>
          <GlassMaterial {...partProps('aorta')} />
        </mesh>
      </group>

      <group {...interactiveHandlers('pulmonary_artery')}>
        <mesh geometry={bundle.meshes.pulmonaryTrunk}>
          <GlassMaterial {...partProps('pulmonary_artery')} />
        </mesh>
        <mesh geometry={bundle.meshes.leftPulmonaryArtery}>
          <GlassMaterial {...partProps('pulmonary_artery')} />
        </mesh>
        <mesh geometry={bundle.meshes.rightPulmonaryArtery}>
          <GlassMaterial {...partProps('pulmonary_artery')} />
        </mesh>
      </group>

      <mesh geometry={bundle.meshes.superiorVenaCava} {...interactiveHandlers('superior_vena_cava')}>
        <GlassMaterial {...partProps('superior_vena_cava')} />
      </mesh>
      <mesh geometry={bundle.meshes.inferiorVenaCava} {...interactiveHandlers('inferior_vena_cava')}>
        <GlassMaterial {...partProps('inferior_vena_cava')} />
      </mesh>

      <group {...interactiveHandlers('pulmonary_veins')}>
        <mesh geometry={bundle.meshes.pvRightSup}>
          <GlassMaterial {...partProps('pulmonary_veins')} />
        </mesh>
        <mesh geometry={bundle.meshes.pvRightInf}>
          <GlassMaterial {...partProps('pulmonary_veins')} />
        </mesh>
        <mesh geometry={bundle.meshes.pvLeftSup}>
          <GlassMaterial {...partProps('pulmonary_veins')} />
        </mesh>
        <mesh geometry={bundle.meshes.pvLeftInf}>
          <GlassMaterial {...partProps('pulmonary_veins')} />
        </mesh>
      </group>

      {/* === 4 HEART VALVES (Visible inside the glass chambers) === */}
      {/* Tricuspid Valve (3 cusps) */}
      <group position={[-0.42, -0.02, 0.08]} rotation={[Math.PI * 0.45, 0.15, 0.2]} {...interactiveHandlers('tricuspid_valve')}>
        <mesh geometry={bundle.meshes.tricuspidAnnulus}>
          <GlassMaterial {...partProps('tricuspid_valve', { isValve: true })} />
        </mesh>
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang) => (
          <mesh
            key={ang}
            geometry={bundle.meshes.valveCuspCone}
            position={[0.055 * Math.cos(ang), 0.055 * Math.sin(ang), -0.03]}
            rotation={[Math.PI * 0.5, 0, ang]}
          >
            <GlassMaterial {...partProps('tricuspid_valve', { isValve: true })} />
          </mesh>
        ))}
      </group>

      {/* Pulmonary Valve (3 semilunar cusps) */}
      <group position={[-0.10, 0.30, 0.32]} rotation={[Math.PI * 0.38, -0.1, -0.15]} {...interactiveHandlers('pulmonary_valve')}>
        <mesh geometry={bundle.meshes.pulmonaryAnnulus}>
          <GlassMaterial {...partProps('pulmonary_valve', { isValve: true })} />
        </mesh>
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang) => (
          <mesh
            key={ang}
            geometry={bundle.meshes.valveCuspCone}
            position={[0.045 * Math.cos(ang), 0.045 * Math.sin(ang), 0.02]}
            rotation={[-Math.PI * 0.5, 0, ang]}
          >
            <GlassMaterial {...partProps('pulmonary_valve', { isValve: true })} />
          </mesh>
        ))}
      </group>

      {/* Mitral Valve (2 bicuspid leaflets) */}
      <group position={[0.36, 0.08, -0.06]} rotation={[Math.PI * 0.46, -0.2, -0.25]} {...interactiveHandlers('mitral_valve')}>
        <mesh geometry={bundle.meshes.mitralAnnulus}>
          <GlassMaterial {...partProps('mitral_valve', { isValve: true })} />
        </mesh>
        {[0, Math.PI].map((ang) => (
          <mesh
            key={ang}
            geometry={bundle.meshes.valveCuspCone}
            position={[0.055 * Math.cos(ang), 0.055 * Math.sin(ang), -0.03]}
            rotation={[Math.PI * 0.5, 0, ang]}
          >
            <GlassMaterial {...partProps('mitral_valve', { isValve: true })} />
          </mesh>
        ))}
      </group>

      {/* Aortic Valve (3 semilunar cusps) */}
      <group position={[0.10, 0.24, 0.03]} rotation={[Math.PI * 0.45, 0.08, 0.1]} {...interactiveHandlers('aortic_valve')}>
        <mesh geometry={bundle.meshes.aorticAnnulus}>
          <GlassMaterial {...partProps('aortic_valve', { isValve: true })} />
        </mesh>
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang) => (
          <mesh
            key={ang}
            geometry={bundle.meshes.valveCuspCone}
            position={[0.045 * Math.cos(ang), 0.045 * Math.sin(ang), 0.02]}
            rotation={[-Math.PI * 0.5, 0, ang]}
          >
            <GlassMaterial {...partProps('aortic_valve', { isValve: true })} />
          </mesh>
        ))}
      </group>

      {/* === ELECTRICAL CONDUCTION SYSTEM === */}
      {/* SA Node */}
      <mesh
        ref={saNodeRef}
        position={[-0.52, 0.62, 0.06]}
        {...interactiveHandlers('sa_node')}
      >
        <sphereGeometry args={[0.068, 24, 24]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#facc15"
          emissiveIntensity={1.2}
          roughness={0.2}
        />
      </mesh>

      {/* AV Node */}
      <mesh
        ref={avNodeRef}
        position={[-0.14, 0.10, 0.03]}
        {...interactiveHandlers('av_node')}
      >
        <sphereGeometry args={[0.062, 24, 24]} />
        <meshStandardMaterial
          color="#fb923c"
          emissive="#fb923c"
          emissiveIntensity={1.0}
          roughness={0.2}
        />
      </mesh>

      {/* Internodal & Bachmann's atrial pathways */}
      <mesh geometry={bundle.conduction.internodalAnterior.geometry} {...interactiveHandlers('sa_node')}>
        <meshStandardMaterial
          ref={(el) => { tractMatRefs.current.atria = el }}
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={0.45}
          transparent
          opacity={0.55}
        />
      </mesh>
      <mesh geometry={bundle.conduction.internodalMiddle.geometry} {...interactiveHandlers('sa_node')}>
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={0.45}
          transparent
          opacity={0.45}
        />
      </mesh>
      <mesh geometry={bundle.conduction.bachmannBundle.geometry} {...interactiveHandlers('sa_node')}>
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={0.45}
          transparent
          opacity={0.45}
        />
      </mesh>

      {/* Bundle of His */}
      <mesh geometry={bundle.conduction.bundleOfHis.geometry} {...interactiveHandlers('bundle_of_his')}>
        <meshStandardMaterial
          ref={(el) => { tractMatRefs.current.his = el }}
          color="#22d3ee"
          emissive="#22d3ee"
          emissiveIntensity={0.5}
          transparent
          opacity={0.65}
        />
      </mesh>

      {/* Right & Left Bundle Branches */}
      <mesh geometry={bundle.conduction.rightBundleBranch.geometry} {...interactiveHandlers('bundle_branches')}>
        <meshStandardMaterial
          ref={(el) => { tractMatRefs.current.branches = el }}
          color="#34d399"
          emissive="#34d399"
          emissiveIntensity={0.5}
          transparent
          opacity={0.65}
        />
      </mesh>
      <mesh geometry={bundle.conduction.leftBundleBranch.geometry} {...interactiveHandlers('bundle_branches')}>
        <meshStandardMaterial
          color="#34d399"
          emissive="#34d399"
          emissiveIntensity={0.5}
          transparent
          opacity={0.65}
        />
      </mesh>

      {/* Purkinje Fibres */}
      <mesh geometry={bundle.conduction.purkinjeLeft.geometry} {...interactiveHandlers('purkinje_fibres')}>
        <meshStandardMaterial
          ref={(el) => { tractMatRefs.current.purkinje = el }}
          color="#a3e635"
          emissive="#a3e635"
          emissiveIntensity={0.45}
          transparent
          opacity={0.6}
        />
      </mesh>
      <mesh geometry={bundle.conduction.purkinjeLeftPost.geometry} {...interactiveHandlers('purkinje_fibres')}>
        <meshStandardMaterial
          color="#a3e635"
          emissive="#a3e635"
          emissiveIntensity={0.45}
          transparent
          opacity={0.55}
        />
      </mesh>
      <mesh geometry={bundle.conduction.purkinjeRight.geometry} {...interactiveHandlers('purkinje_fibres')}>
        <meshStandardMaterial
          color="#a3e635"
          emissive="#a3e635"
          emissiveIntensity={0.45}
          transparent
          opacity={0.6}
        />
      </mesh>

      {/* Animated Glowing Impulse Particles */}
      {particleCurves.map((p, idx) => (
        <mesh
          key={p.id}
          ref={(el) => { particleRefs.current[idx] = el }}
          visible={false}
        >
          <sphereGeometry args={[0.042, 16, 16]} />
          <meshBasicMaterial color="#ffffff" />
          <mesh>
            <sphereGeometry args={[0.075, 16, 16]} />
            <meshBasicMaterial color={p.color} transparent opacity={0.55} />
          </mesh>
        </mesh>
      ))}

      {/* Clean floating anatomical callout when a structure is selected */}
      {selectedMeta && (
        <Html
          position={selectedMeta.cameraTarget}
          center
          distanceFactor={6}
          style={{ pointerEvents: 'none' }}
        >
          <div className="whitespace-nowrap rounded-lg border border-white/20 bg-slate-950/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur">
            <span
              className="mr-1.5 inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: selectedMeta.color }}
            />
            {selectedMeta.name}
          </div>
        </Html>
      )}
    </group>
  )
}

class WebGLErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

function checkWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    )
  } catch (_) {
    return false
  }
}

function GlassHeartScene({
  selectedId,
  multiHighlightIds,
  onSelectStructure,
  autoRotate,
  cameraCommand,
  simClockRef,
  onStageChange,
}) {
  const [webglSupported] = React.useState(checkWebGLAvailable)
  const [sceneReady, setSceneReady] = React.useState(false)
  const controlsRef = React.useRef(null)
  const userDraggingRef = React.useRef(false)
  const cameraGoalRef = React.useRef({
    active: false,
    pos: DEFAULT_CAMERA_POS,
    target: DEFAULT_CAMERA_TARGET,
  })

  React.useEffect(() => {
    if (!cameraCommand) return
    cameraGoalRef.current = {
      active: true,
      pos: cameraCommand.pos || DEFAULT_CAMERA_POS,
      target: cameraCommand.target || DEFAULT_CAMERA_TARGET,
    }
  }, [cameraCommand])

  const fallbackUI = (
    <div className="flex h-[460px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-700 bg-slate-950 p-6 text-center text-slate-300">
      <p className="font-display text-base font-semibold text-white">
        3D WebGL Renderer Unavailable
      </p>
      <p className="max-w-md text-xs leading-relaxed text-slate-400">
        Your browser or device does not currently expose WebGL hardware acceleration. You can still
        explore all cardiac chambers, structures, conduction stages, and synchronized ECG waves using
        the panels below.
      </p>
    </div>
  )

  if (!webglSupported) return fallbackUI

  return (
    <WebGLErrorBoundary fallback={fallbackUI}>
      <div className="relative h-[430px] w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-[radial-gradient(ellipse_at_center,_#0f213a_0%,_#060d18_75%)] sm:h-[520px]">
        {!sceneReady && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#060d18]/90 text-slate-300">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-aqua-400 border-t-transparent" />
            <p className="text-xs font-medium">Initializing 3D Glass Heart Laboratory…</p>
          </div>
        )}

        <Canvas
          dpr={[1, 2]}
          camera={{ position: DEFAULT_CAMERA_POS, fov: 42, near: 0.1, far: 50 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          onCreated={() => setSceneReady(true)}
          onPointerMissed={() => onSelectStructure(null)}
        >
          {/* Studio Lighting & Local Offline Reflection Environment */}
          <ambientLight intensity={0.45} />
          <directionalLight position={[4, 6, 5]} intensity={1.35} color="#ffffff" />
          <directionalLight position={[-5, 2, -3]} intensity={0.75} color="#67e8f9" />
          <pointLight position={[0, -3, 3]} intensity={0.55} color="#f43f5e" />

          <Environment resolution={256}>
            <group rotation={[-Math.PI / 4, 0, 0]}>
              <Lightformer form="rect" intensity={2.6} color="#ffffff" position={[0, 4, 3]} scale={[8, 4, 1]} />
              <Lightformer form="rect" intensity={1.8} color="#22d3ee" position={[-5, 1, 2]} scale={[4, 6, 1]} />
              <Lightformer form="rect" intensity={1.6} color="#fb7185" position={[5, -1, 2]} scale={[4, 5, 1]} />
              <Lightformer form="ring" intensity={1.4} color="#e0f2fe" position={[0, 2, -5]} scale={[6, 6, 1]} />
            </group>
          </Environment>

          <AnatomicalHeartModel
            selectedId={selectedId}
            multiHighlightIds={multiHighlightIds}
            onSelectStructure={onSelectStructure}
            simClockRef={simClockRef}
            onStageChange={onStageChange}
          />

          <OrbitControls
            ref={controlsRef}
            enableDamping
            dampingFactor={0.07}
            enablePan
            enableZoom
            enableRotate
            minDistance={1.9}
            maxDistance={6.8}
            autoRotate={autoRotate}
            autoRotateSpeed={0.95}
            onStart={() => {
              userDraggingRef.current = true
              cameraGoalRef.current.active = false
            }}
            onEnd={() => {
              userDraggingRef.current = false
            }}
          />

          <CameraRig
            controlsRef={controlsRef}
            cameraGoalRef={cameraGoalRef}
            userDraggingRef={userDraggingRef}
          />
        </Canvas>

        {/* Corner Controls Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-xl border border-white/10 bg-slate-950/75 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur sm:block">
          Drag to rotate · Scroll to zoom · Right-drag to pan · Click any structure
        </div>
      </div>
    </WebGLErrorBoundary>
  )
}

export default GlassHeartScene
