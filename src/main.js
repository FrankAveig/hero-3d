import './style.css'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'

const canvas = document.getElementById('bg')

// --------------------
// Scene / Camera / Renderer
// --------------------
const scene = new THREE.Scene()

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 3000)
camera.position.set(0, 2.2, 18)
camera.lookAt(0, 0, 0)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.NoToneMapping
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

// --------------------
// “Piscina de camaronera” look
// --------------------
const WATER_COLOR = 0x2bb9a6
const FOG_COLOR = 0x1ea596
scene.background = new THREE.Color(WATER_COLOR)
renderer.setClearColor(WATER_COLOR, 1)
scene.fog = new THREE.Fog(FOG_COLOR, 12, 120)

// --------------------
// Lights
// --------------------
scene.add(new THREE.AmbientLight(0xffffff, 0.55))

const key = new THREE.DirectionalLight(0xffffff, 0.75)
key.position.set(6, 10, 12)
scene.add(key)

const fill = new THREE.DirectionalLight(0xb8fff6, 0.25)
fill.position.set(-8, 2, -10)
scene.add(fill)

// --------------------
// Pool geometry (paredes + fondo)
// --------------------
const pool = new THREE.Group()
scene.add(pool)

const POOL_W = 140
const POOL_H = 60
const POOL_D = 220

const wallMat = new THREE.MeshStandardMaterial({
  color: 0x1c6f67,
  roughness: 0.95,
  metalness: 0.0,
})

const poolBoxGeo = new THREE.BoxGeometry(POOL_W, POOL_H, POOL_D)
const poolBox = new THREE.Mesh(poolBoxGeo, wallMat)
poolBox.material.side = THREE.BackSide
poolBox.position.set(0, 0, -60)
pool.add(poolBox)

const bottomGeo = new THREE.PlaneGeometry(POOL_W * 1.2, POOL_D * 1.2, 1, 1)
bottomGeo.rotateX(-Math.PI / 2)

function makeCausticsTexture(size = 512) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#0b3b35'
  ctx.fillRect(0, 0, size, size)

  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const r = 6 + Math.random() * 24
    const a = 0.02 + Math.random() * 0.06
    ctx.beginPath()
    ctx.fillStyle = `rgba(160, 255, 245, ${a})`
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.lineWidth = 1.2
  for (let i = 0; i < 260; i++) {
    const x1 = Math.random() * size
    const y1 = Math.random() * size
    const x2 = x1 + (Math.random() - 0.5) * 140
    const y2 = y1 + (Math.random() - 0.5) * 140
    ctx.strokeStyle = `rgba(190, 255, 250, ${0.015 + Math.random() * 0.03})`
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2.2, 2.2)
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
  return tex
}

const causticsTex = makeCausticsTexture(512)

const bottomMat = new THREE.MeshStandardMaterial({
  color: 0x0a4a43,
  roughness: 1.0,
  metalness: 0.0,
  emissive: 0x0b6f64,
  emissiveIntensity: 0.12,
  map: causticsTex,
})

const bottom = new THREE.Mesh(bottomGeo, bottomMat)
bottom.position.set(0, -POOL_H / 2 + 2.2, -60)
pool.add(bottom)

const surfaceGeo = new THREE.PlaneGeometry(POOL_W * 1.25, POOL_D * 1.25)
surfaceGeo.rotateX(-Math.PI / 2)

const surfaceMat = new THREE.MeshPhysicalMaterial({
  color: 0x52e0cf,
  roughness: 0.22,
  transmission: 0.55,
  transparent: true,
  opacity: 0.20,
  thickness: 1.0,
  ior: 1.33,
  metalness: 0.0,
})

const surface = new THREE.Mesh(surfaceGeo, surfaceMat)
surface.position.set(0, POOL_H / 2 - 6, -60)
pool.add(surface)

// --------------------
// Particles
// --------------------
function createParticles(count = 2600) {
  const geom = new THREE.BufferGeometry()
  const pos = new Float32Array(count * 3)
  const speed = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * POOL_W * 0.95
    pos[i * 3 + 1] = (Math.random() - 0.5) * POOL_H * 0.85
    pos[i * 3 + 2] = -60 + (Math.random() - 0.5) * POOL_D * 0.9
    speed[i] = 0.15 + Math.random() * 0.65
  }

  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geom.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))

  const mat = new THREE.PointsMaterial({
    color: 0xd9fff9,
    size: 0.10,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  })

  const points = new THREE.Points(geom, mat)
  scene.add(points)
  return points
}

const particles = createParticles(2600)

// --------------------
// Helpers: GLB color
// --------------------
function applySRGBToMaps(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    mats.forEach((m) => {
      if (!m) return
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace
      if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
        m.envMapIntensity = 0.6
      }
      m.needsUpdate = true
    })
  })
}

// --------------------
// Swarm of shrimps
// --------------------
const SHRIMP_COUNT = 15

const shrimps = []

function getVisibleSizeAtZ(z = 0) {
  const distance = Math.abs(camera.position.z - z)
  const vFov = THREE.MathUtils.degToRad(camera.fov)
  const height = 2 * Math.tan(vFov / 2) * distance
  const width = height * camera.aspect
  return { width, height }
}

function rand(min, max) {
  return min + Math.random() * (max - min)
}

function dampAngle(current, target, lambda, dt) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI
  return current + diff * (1 - Math.exp(-lambda * dt))
}

function lookInMoveDirection(group, v, dt, yawOffset = 0) {
  if (v.lengthSq() < 1e-8) return
  const yawTarget = Math.atan2(v.x, 0.9) + yawOffset
  let pitchTarget = -Math.atan2(v.y, 3.2)
  const maxPitch = 0.55
  pitchTarget = Math.max(-maxPitch, Math.min(maxPitch, pitchTarget))

  // un toque más suave para evitar “latigazos”
  group.rotation.y = dampAngle(group.rotation.y, yawTarget, 3.6, dt)
  group.rotation.x = dampAngle(group.rotation.x, pitchTarget, 3.9, dt)
}

function pickNewTargetFor(s) {
  const { width, height } = getVisibleSizeAtZ(0)

  // targets amplios + padding grande (separación y menos bordes)
  const padX = width * s.params.edgePadding
  const padY = height * s.params.edgePadding

  s.target.set(
    rand(-width / 2 + padX, width / 2 - padX),
    rand(-height / 2 + padY, height / 2 - padY),
    rand(s.params.zMin, s.params.zMax)
  )

  // duran más antes de cambiar => menos zig-zag
  s.nextTargetTime = performance.now() * 0.001 + rand(s.params.targetEveryMin, s.params.targetEveryMax)
}

function steerToTarget(s) {
  // evita crear objetos cada frame
  s.tmp.copy(s.target).sub(s.pos)
  const d = s.tmp.length()
  if (d < 0.0001) return

  s.tmp.normalize()

  let speed = s.params.maxSpeed
  if (d < s.params.slowRadius) speed = s.params.maxSpeed * (d / s.params.slowRadius)

  s.tmp.multiplyScalar(speed)
  s.tmp.sub(s.vel)

  if (s.tmp.length() > s.params.maxForce) s.tmp.setLength(s.params.maxForce)
  s.acc.add(s.tmp)
}

function steerSoftBounds(s) {
  const { width, height } = getVisibleSizeAtZ(0)
  const halfW = width / 2
  const halfH = height / 2

  const padX = width * s.params.edgePadding
  const padY = height * s.params.edgePadding

  const left = -halfW + padX
  const right = halfW - padX
  const bottom = -halfH + padY
  const top = halfH - padY

  let fx = 0
  let fy = 0

  if (s.pos.x < left) fx = left - s.pos.x
  else if (s.pos.x > right) fx = -(s.pos.x - right)

  if (s.pos.y < bottom) fy = bottom - s.pos.y
  else if (s.pos.y > top) fy = -(s.pos.y - top)

  // empuje MUY suave para que no “rebote”
  if (fx !== 0 || fy !== 0) {
    s.force.set(fx, fy, 0)
    const mag = s.force.length()
    s.force.normalize()
    s.force.multiplyScalar(Math.min(s.params.maxForce, mag * s.params.edgeStrength))
    s.acc.add(s.force)
  }

  // Z soft
  if (s.pos.z < s.params.zMin) s.acc.z += (s.params.zMin - s.pos.z) * 0.02
  if (s.pos.z > s.params.zMax) s.acc.z -= (s.pos.z - s.params.zMax) * 0.02
}

// --------------------
// Load shrimp GLB once, clone N times
// --------------------
const loader = new GLTFLoader()
const clock = new THREE.Clock()

loader.load(
  '/models/mysis_shrimp_w_notes.glb',
  (gltf) => {
    const baseScene = gltf.scene
    applySRGBToMaps(baseScene)

    const clips = gltf.animations ?? []

    for (let i = 0; i < SHRIMP_COUNT; i++) {
      const rig = new THREE.Group()
      scene.add(rig)

      const clone = SkeletonUtils.clone(baseScene)
      rig.add(clone)

      // --- escalas ---
      // Uno MUY grande (hero) cerca de cámara
      if (i === 0) {
        const heroScale = 52 * 3.2
        clone.scale.set(heroScale, heroScale, heroScale)
      } else {
        // el resto, más grande en general que antes
        const scale = 12 * rand(0.85, 1.85)
        clone.scale.set(scale, scale, scale)
      }

      const s = {
        rig,
        clone,
        mixer: null,
        action: null,

        // ✅ más separados desde el inicio (X/Y/Z amplios)
        pos: new THREE.Vector3(rand(-10, 10), rand(-5, 5), rand(-18, 18)),

        // ✅ velocidades más suaves (menos brusco)
        vel: new THREE.Vector3(rand(0.10, 0.35), rand(-0.10, 0.25), rand(-0.08, 0.08)),

        acc: new THREE.Vector3(),
        target: new THREE.Vector3(),
        nextTargetTime: 0,

        // temporales para no crear objetos cada frame
        tmp: new THREE.Vector3(),
        force: new THREE.Vector3(),

        params: {
          // ✅ mucho más “nado” (sin rebote)
          maxSpeed: rand(0.35, 0.65),
          maxForce: rand(0.12, 0.20),
          slowRadius: rand(6.0, 10.0),

          // ✅ cambia de objetivo menos seguido => menos zig-zag
          targetEveryMin: rand(5.0, 8.0),
          targetEveryMax: rand(8.0, 13.0),

          // ✅ más padding y empuje débil => no rebota
          edgePadding: rand(0.18, 0.26),
          edgeStrength: rand(0.18, 0.28),

          // ✅ más profundidad para perspectiva
          zMin: -18,
          zMax: 18,
        },

        yawOffset: 0,

        // ✅ bobbing más suave (menos “rebotín”)
        bobAmp: rand(0.08, 0.16),
        bobSpeed: rand(1.0, 1.7),
      }

      // Hero: posición y movimiento ultra suave
      if (i === 0) {
        s.pos.set(0, -0.6, 7)
        s.vel.set(0.12, 0.03, -0.02)
        s.params.maxSpeed = 0.28
        s.params.maxForce = 0.10
        s.params.slowRadius = 12
        s.params.targetEveryMin = 7
        s.params.targetEveryMax = 12
        s.params.zMin = 2
        s.params.zMax = 10
        s.bobAmp = 0.07
        s.bobSpeed = 1.0
      }

      if (clips.length > 0) {
        s.mixer = new THREE.AnimationMixer(clone)
        s.action = s.mixer.clipAction(clips[0])
        s.action.timeScale = rand(0.85, 1.15)
        s.action.play()
      }

      pickNewTargetFor(s)
      shrimps.push(s)
    }
  },
  undefined,
  (err) => console.error('Error cargando shrimp GLB:', err)
)

// --------------------
// Animate
// --------------------
function animate() {
  const dt = clock.getDelta()
  const t = performance.now() * 0.001

  // caústicas vivas
  causticsTex.offset.x += dt * 0.018
  causticsTex.offset.y += dt * 0.012

  // superficie leve
  surface.position.y = POOL_H / 2 - 6 + Math.sin(t * 0.9) * 0.15

  // partículas
  const attr = particles.geometry.getAttribute('position')
  const spd = particles.geometry.getAttribute('aSpeed')
  for (let i = 0; i < attr.count; i++) {
    const idx = i * 3
    attr.array[idx] += Math.sin(t * 0.25 + i) * 0.0006
    attr.array[idx + 2] += Math.cos(t * 0.22 + i) * 0.0006
    attr.array[idx + 1] += dt * 0.06 * spd.array[i]
    if (attr.array[idx + 1] > POOL_H / 2 - 6) {
      attr.array[idx + 1] = -POOL_H / 2 + 4 + Math.random() * 6
      attr.array[idx] = (Math.random() - 0.5) * POOL_W * 0.95
      attr.array[idx + 2] = -60 + (Math.random() - 0.5) * POOL_D * 0.9
    }
  }
  attr.needsUpdate = true

  // actualizar camarones
  for (const s of shrimps) {
    if (s.mixer) s.mixer.update(dt)

    if (t >= s.nextTargetTime) pickNewTargetFor(s)

    s.acc.set(0, 0, 0)
    steerToTarget(s)
    steerSoftBounds(s)

    s.vel.addScaledVector(s.acc, dt)
    if (s.vel.length() > s.params.maxSpeed) s.vel.setLength(s.params.maxSpeed)

    s.pos.addScaledVector(s.vel, dt)
    s.rig.position.copy(s.pos)

    // bobbing suave
    s.rig.position.y += Math.sin(t * s.bobSpeed + s.pos.x * 0.2) * s.bobAmp

    lookInMoveDirection(s.rig, s.vel, dt, s.yawOffset)
  }

  renderer.render(scene, camera)
  requestAnimationFrame(animate)
}
animate()

// --------------------
// Resize
// --------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  for (const s of shrimps) pickNewTargetFor(s)
})