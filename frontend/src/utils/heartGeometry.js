import * as THREE from 'three'

/**
 * Procedural anatomical 3D heart geometry builders.
 * Produces sculpted organic chamber shells, tapered great vessels,
 * valve rings with cusps, septum, and exact 3D electrical conduction splines.
 */

/**
 * Loft an organic closed surface along a 3D Catmull-Rom curve with custom
 * radial scaling and optional anatomical asymmetry per cross-section.
 */
export function createSculptedChamberGeometry(
  points,
  radiusFn,
  {
    uSegments = 42,
    vSegments = 32,
    asymmetryFn = null,
  } = {}
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    0.5
  )

  const frames = curve.computeFrenetFrames(uSegments, false)
  const positions = []
  const uvs = []
  const indices = []

  for (let i = 0; i <= uSegments; i++) {
    const u = i / uSegments
    const pt = curve.getPointAt(u)
    const N = frames.normals[i]
    const B = frames.binormals[i]

    // Smooth dome closure at both ends
    const capEnvelope = Math.sin(Math.PI * u)
    const baseR = radiusFn(u) * Math.pow(Math.max(0.0001, capEnvelope), 0.48)

    for (let j = 0; j <= vSegments; j++) {
      const v = j / vSegments
      const theta = v * Math.PI * 2
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)

      let rx = baseR
      let ry = baseR
      if (asymmetryFn) {
        const mod = asymmetryFn(u, theta)
        rx *= mod.rx ?? 1
        ry *= mod.ry ?? 1
      }

      // Subtle organic myocardial surface undulation
      const micro = 1 + 0.025 * Math.sin(theta * 3 + u * 5) * capEnvelope

      const vx = pt.x + (cosT * rx * N.x + sinT * ry * B.x) * micro
      const vy = pt.y + (cosT * rx * N.y + sinT * ry * B.y) * micro
      const vz = pt.z + (cosT * rx * N.z + sinT * ry * B.z) * micro

      positions.push(vx, vy, vz)
      uvs.push(u, v)
    }
  }

  const stride = vSegments + 1
  for (let i = 0; i < uSegments; i++) {
    for (let j = 0; j < vSegments; j++) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = (i + 1) * stride + (j + 1)
      const d = i * stride + (j + 1)
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

/**
 * Create a smooth tapered vascular tube along 3D control points.
 */
export function createTaperedVesselGeometry(
  points,
  radiusFn,
  { uSegments = 36, vSegments = 22 } = {}
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    0.5
  )

  const frames = curve.computeFrenetFrames(uSegments, false)
  const positions = []
  const uvs = []
  const indices = []

  for (let i = 0; i <= uSegments; i++) {
    const u = i / uSegments
    const pt = curve.getPointAt(u)
    const N = frames.normals[i]
    const B = frames.binormals[i]
    const r = radiusFn(u)

    for (let j = 0; j <= vSegments; j++) {
      const v = j / vSegments
      const theta = v * Math.PI * 2
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)

      const vx = pt.x + r * (cosT * N.x + sinT * B.x)
      const vy = pt.y + r * (cosT * N.y + sinT * B.y)
      const vz = pt.z + r * (cosT * N.z + sinT * B.z)

      positions.push(vx, vy, vz)
      uvs.push(u, v)
    }
  }

  const stride = vSegments + 1
  for (let i = 0; i < uSegments; i++) {
    for (let j = 0; j < vSegments; j++) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = (i + 1) * stride + (j + 1)
      const d = i * stride + (j + 1)
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

/**
 * Create a TubeGeometry from raw 3D coordinate array.
 */
export function createSplineTube(points, radius = 0.018, tubularSegments = 36, radialSegments = 10) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    0.5
  )
  return {
    curve,
    geometry: new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false),
  }
}

/**
 * Build all anatomical geometries once (memoized by component) with clean disposal support.
 */
export function buildAnatomicalHeartGeometries() {
  // === 1. CHAMBERS ===
  // Left Ventricle: Conical muscular apex angled down, left (+X), and slightly anterior (+Z)
  const leftVentricle = createSculptedChamberGeometry(
    [
      [0.24, 0.14, -0.04],
      [0.34, -0.28, 0.05],
      [0.44, -0.82, 0.16],
      [0.54, -1.36, 0.25],
    ],
    (u) => 0.44 * (1 - 0.56 * u) + 0.08 * Math.sin(Math.PI * u),
    {
      asymmetryFn: (u, theta) => ({
        // Slightly flattened toward the interventricular septum (-X)
        rx: Math.cos(theta) < 0 ? 0.85 : 1.05,
        ry: 0.96,
      }),
    }
  )

  // Right Ventricle: Crescentic chamber wrapping anteriorly and right (-X, +Z), tapering up to infundibulum
  const rightVentricle = createSculptedChamberGeometry(
    [
      [-0.42, -0.05, 0.14],
      [-0.28, -0.45, 0.28],
      [-0.02, -0.88, 0.26],
      [0.26, -1.16, 0.22],
    ],
    (u) => 0.36 * (1 - 0.42 * u) + 0.07 * Math.sin(Math.PI * u),
    {
      asymmetryFn: () => ({
        rx: 1.08,
        ry: 0.78,
      }),
    }
  )

  // Right Ventricle Outflow Tract (Infundibulum / Conus Arteriosus) rising to Pulmonary Valve
  const rvOutflow = createTaperedVesselGeometry(
    [
      [-0.25, -0.08, 0.28],
      [-0.18, 0.12, 0.34],
      [-0.10, 0.32, 0.32],
    ],
    (u) => 0.26 - 0.09 * u
  )

  // Right Atrium: Rounded supero-lateral chamber on anatomical right (-X)
  const rightAtrium = createSculptedChamberGeometry(
    [
      [-0.56, 0.78, -0.04],
      [-0.58, 0.44, 0.04],
      [-0.52, 0.10, 0.06],
    ],
    () => 0.34,
    {
      asymmetryFn: (u, theta) => ({
        rx: 1.0,
        ry: Math.sin(theta) > 0 ? 1.08 : 0.92,
      }),
    }
  )

  // Right Auricle (atrial appendage) curving anteriorly toward aortic root
  const rightAuricle = createSculptedChamberGeometry(
    [
      [-0.52, 0.52, 0.16],
      [-0.36, 0.46, 0.30],
      [-0.22, 0.40, 0.34],
    ],
    (u) => 0.14 * (1 - 0.35 * u)
  )

  // Left Atrium: Posterior-superior chamber (-Z, +X)
  const leftAtrium = createSculptedChamberGeometry(
    [
      [0.10, 0.56, -0.34],
      [0.34, 0.48, -0.32],
      [0.54, 0.34, -0.22],
    ],
    () => 0.31,
    {
      asymmetryFn: () => ({ rx: 1.05, ry: 0.92 }),
    }
  )

  // Left Auricle peeking anteriorly around the left border
  const leftAuricle = createSculptedChamberGeometry(
    [
      [0.46, 0.44, -0.08],
      [0.54, 0.38, 0.12],
      [0.50, 0.30, 0.26],
    ],
    (u) => 0.12 * (1 - 0.3 * u)
  )

  // === 2. INTERVENTRICULAR SEPTUM ===
  const septum = createSculptedChamberGeometry(
    [
      [0.02, 0.08, -0.02],
      [0.06, -0.35, 0.06],
      [0.16, -0.78, 0.14],
      [0.32, -1.16, 0.20],
    ],
    (u) => 0.16 * (1 - 0.2 * u),
    {
      asymmetryFn: () => ({ rx: 0.48, ry: 1.85 }),
    }
  )

  // === 3. GREAT VESSELS ===
  // Aorta: Ascending -> Aortic Arch -> Descending Thoracic Aorta
  const aortaMain = createTaperedVesselGeometry(
    [
      [0.10, 0.22, 0.02],
      [0.04, 0.62, 0.08],
      [-0.02, 1.02, 0.05],
      [0.08, 1.24, -0.08],
      [0.24, 1.18, -0.26],
      [0.26, 0.72, -0.44],
      [0.20, -0.40, -0.48],
      [0.16, -1.25, -0.48],
    ],
    (u) => 0.175 - 0.03 * u,
    { uSegments: 64, vSegments: 24 }
  )

  // Supra-aortic branches (Brachiocephalic, Left Common Carotid, Left Subclavian)
  const aortaBranch1 = createTaperedVesselGeometry(
    [
      [-0.02, 1.18, 0.00],
      [-0.12, 1.46, 0.02],
      [-0.16, 1.66, 0.02],
    ],
    (u) => 0.068 - 0.015 * u
  )
  const aortaBranch2 = createTaperedVesselGeometry(
    [
      [0.09, 1.25, -0.09],
      [0.08, 1.54, -0.09],
      [0.07, 1.72, -0.09],
    ],
    (u) => 0.052 - 0.01 * u
  )
  const aortaBranch3 = createTaperedVesselGeometry(
    [
      [0.20, 1.20, -0.21],
      [0.27, 1.48, -0.23],
      [0.32, 1.66, -0.24],
    ],
    (u) => 0.052 - 0.01 * u
  )

  // Pulmonary Artery Trunk + Left & Right Pulmonary Arteries
  const pulmonaryTrunk = createTaperedVesselGeometry(
    [
      [-0.10, 0.30, 0.32],
      [0.02, 0.62, 0.28],
      [0.12, 0.84, 0.10],
      [0.14, 0.88, -0.08],
    ],
    (u) => 0.16 - 0.015 * u
  )
  const leftPulmonaryArtery = createTaperedVesselGeometry(
    [
      [0.12, 0.86, -0.04],
      [0.42, 0.88, -0.10],
      [0.76, 0.84, -0.18],
    ],
    (u) => 0.115 - 0.025 * u
  )
  const rightPulmonaryArtery = createTaperedVesselGeometry(
    [
      [0.10, 0.84, -0.06],
      [-0.25, 0.82, -0.16],
      [-0.72, 0.78, -0.18],
    ],
    (u) => 0.115 - 0.025 * u
  )

  // Superior & Inferior Vena Cava
  const superiorVenaCava = createTaperedVesselGeometry(
    [
      [-0.55, 0.68, -0.06],
      [-0.56, 1.10, -0.06],
      [-0.54, 1.55, -0.05],
    ],
    (u) => 0.155 - 0.01 * u
  )
  const inferiorVenaCava = createTaperedVesselGeometry(
    [
      [-0.52, 0.05, -0.14],
      [-0.54, -0.50, -0.20],
      [-0.54, -1.10, -0.22],
    ],
    (u) => 0.17
  )

  // Four Pulmonary Veins entering posterior Left Atrium
  const pvRightSup = createTaperedVesselGeometry(
    [
      [0.14, 0.56, -0.36],
      [-0.22, 0.58, -0.44],
      [-0.64, 0.60, -0.46],
    ],
    (u) => 0.072 - 0.01 * u
  )
  const pvRightInf = createTaperedVesselGeometry(
    [
      [0.14, 0.36, -0.36],
      [-0.22, 0.34, -0.44],
      [-0.64, 0.32, -0.46],
    ],
    (u) => 0.07 - 0.01 * u
  )
  const pvLeftSup = createTaperedVesselGeometry(
    [
      [0.48, 0.52, -0.28],
      [0.74, 0.56, -0.32],
      [0.98, 0.58, -0.34],
    ],
    (u) => 0.072 - 0.01 * u
  )
  const pvLeftInf = createTaperedVesselGeometry(
    [
      [0.48, 0.32, -0.28],
      [0.74, 0.30, -0.32],
      [0.98, 0.28, -0.34],
    ],
    (u) => 0.07 - 0.01 * u
  )

  // === 4. HEART VALVES (Annulus + Leaflet Rings) ===
  const tricuspidAnnulus = new THREE.TorusGeometry(0.14, 0.028, 16, 36)
  const mitralAnnulus = new THREE.TorusGeometry(0.135, 0.028, 16, 36)
  const pulmonaryAnnulus = new THREE.TorusGeometry(0.115, 0.024, 16, 32)
  const aorticAnnulus = new THREE.TorusGeometry(0.12, 0.025, 16, 32)
  const valveCuspCone = new THREE.ConeGeometry(0.065, 0.11, 12)

  // === 5. EPICARDIAL CORONARY VESSELS (Subtle anatomical realism) ===
  const ladCoronary = createSplineTube(
    [
      [0.12, 0.24, 0.16],
      [0.12, -0.10, 0.36],
      [0.20, -0.52, 0.38],
      [0.34, -0.95, 0.34],
      [0.48, -1.28, 0.27],
    ],
    0.015,
    36,
    8
  ).geometry

  const rcaCoronary = createSplineTube(
    [
      [-0.08, 0.22, 0.16],
      [-0.36, 0.10, 0.26],
      [-0.56, -0.14, 0.18],
      [-0.50, -0.45, 0.04],
    ],
    0.014,
    32,
    8
  ).geometry

  // === 6. ELECTRICAL CONDUCTION PATHWAYS (Exact internal 3D splines) ===
  const internodalAnterior = createSplineTube(
    [
      [-0.52, 0.62, 0.06], // SA Node
      [-0.44, 0.56, 0.16],
      [-0.28, 0.34, 0.14],
      [-0.14, 0.10, 0.03], // AV Node
    ],
    0.014,
    30,
    10
  )

  const internodalMiddle = createSplineTube(
    [
      [-0.52, 0.62, 0.06], // SA Node
      [-0.58, 0.40, -0.02],
      [-0.42, 0.18, 0.02],
      [-0.14, 0.10, 0.03], // AV Node
    ],
    0.014,
    30,
    10
  )

  const bachmannBundle = createSplineTube(
    [
      [-0.52, 0.62, 0.06], // SA Node
      [-0.18, 0.66, -0.08],
      [0.18, 0.58, -0.22],
      [0.44, 0.44, -0.24], // Left Atrium
    ],
    0.013,
    28,
    10
  )

  const bundleOfHis = createSplineTube(
    [
      [-0.14, 0.10, 0.03], // AV Node
      [-0.05, 0.02, 0.04],
      [0.02, -0.12, 0.04], // Bifurcation
    ],
    0.021,
    18,
    10
  )

  const rightBundleBranch = createSplineTube(
    [
      [0.02, -0.12, 0.04],
      [-0.02, -0.42, 0.12],
      [0.05, -0.78, 0.18],
      [0.18, -1.08, 0.22],
    ],
    0.016,
    28,
    10
  )

  const leftBundleBranch = createSplineTube(
    [
      [0.02, -0.12, 0.04],
      [0.12, -0.40, 0.08],
      [0.24, -0.78, 0.14],
      [0.44, -1.24, 0.23],
    ],
    0.017,
    28,
    10
  )

  // Purkinje arborizations spreading up LV & RV free walls
  const purkinjeLeft = createSplineTube(
    [
      [0.44, -1.24, 0.23],
      [0.64, -0.96, 0.18],
      [0.68, -0.52, 0.10],
      [0.54, -0.16, 0.02],
    ],
    0.013,
    28,
    8
  )
  const purkinjeLeftPost = createSplineTube(
    [
      [0.44, -1.24, 0.23],
      [0.58, -0.92, -0.12],
      [0.58, -0.48, -0.16],
      [0.44, -0.14, -0.12],
    ],
    0.012,
    28,
    8
  )
  const purkinjeRight = createSplineTube(
    [
      [0.18, -1.08, 0.22],
      [-0.14, -0.96, 0.30],
      [-0.38, -0.62, 0.32],
      [-0.46, -0.22, 0.22],
    ],
    0.013,
    28,
    8
  )

  return {
    meshes: {
      leftVentricle,
      rightVentricle,
      rvOutflow,
      rightAtrium,
      rightAuricle,
      leftAtrium,
      leftAuricle,
      septum,
      aortaMain,
      aortaBranch1,
      aortaBranch2,
      aortaBranch3,
      pulmonaryTrunk,
      leftPulmonaryArtery,
      rightPulmonaryArtery,
      superiorVenaCava,
      inferiorVenaCava,
      pvRightSup,
      pvRightInf,
      pvLeftSup,
      pvLeftInf,
      tricuspidAnnulus,
      mitralAnnulus,
      pulmonaryAnnulus,
      aorticAnnulus,
      valveCuspCone,
      ladCoronary,
      rcaCoronary,
    },
    conduction: {
      internodalAnterior,
      internodalMiddle,
      bachmannBundle,
      bundleOfHis,
      rightBundleBranch,
      leftBundleBranch,
      purkinjeLeft,
      purkinjeLeftPost,
      purkinjeRight,
    },
  }
}

export function disposeHeartGeometries(bundle) {
  if (!bundle) return
  Object.values(bundle.meshes).forEach((g) => g?.dispose?.())
  Object.values(bundle.conduction).forEach((item) => item?.geometry?.dispose?.())
}
