import './style.css'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const scene = new THREE.Scene()
scene.background = new THREE.TextureLoader().load('/textures/bgimage.jpg')

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000)
const START_POS = new THREE.Vector3(0, 2, 8)
camera.position.copy(START_POS)

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
document.body.appendChild(renderer.domElement)

// -------------------- Lights --------------------
scene.add(new THREE.AmbientLight(0xffffff, 0.7))
const dir = new THREE.DirectionalLight(0xffffff, 1)
dir.position.set(5, 10, 5)
scene.add(dir)

// -------------------- Loader / Clock --------------------
const loader = new GLTFLoader()
const clock = new THREE.Clock()
let oceanMixer = null

// -------------------- HUD / UI --------------------
let saved = 0
const savedEl = document.getElementById('saved')
const factEl = document.getElementById('fact')
const talkEl = document.getElementById('talk')
const hintEl = document.getElementById('hint')
const dialogueEl = document.getElementById('dialogue')
const infoEl = document.getElementById('information')

// game start state (Start button will set this)
let isGameStarted = false
let introPlayed = false
let lastDialogueWasIntro = false

// create a simple Start overlay
const startOverlay = document.createElement('div')
startOverlay.style.position = 'fixed'
startOverlay.style.inset = '0'
startOverlay.style.display = 'flex'
startOverlay.style.alignItems = 'center'
startOverlay.style.justifyContent = 'center'
startOverlay.style.background = 'rgba(0,0,0,0.6)'
startOverlay.style.zIndex = '50'

const startCard = document.createElement('div')
startCard.style.padding = '20px 28px'
startCard.style.background = 'linear-gradient(145deg, #0f3057, #00587a)'
startCard.style.color = 'white'
startCard.style.borderRadius = '12px'
startCard.style.textAlign = 'center'
startCard.innerHTML = '<h2 style="margin:0 0 8px">ClimateChangers</h2><div style="margin-bottom:12px">Press Start to begin your swim. Save turtles and learn ways to help the ocean.</div>'

const startBtn = document.createElement('button')
startBtn.textContent = 'Start'
startBtn.style.padding = '10px 16px'
startBtn.style.fontSize = '16px'
startBtn.style.borderRadius = '8px'
startBtn.style.border = 'none'
startBtn.style.cursor = 'pointer'
startBtn.addEventListener('click', () => {
  beginStory()
  document.body.removeChild(startOverlay)
})

startCard.appendChild(startBtn)
startOverlay.appendChild(startCard)
document.body.appendChild(startOverlay)

function setHint(text) { if (hintEl) hintEl.textContent = text }
function clearDialogue() { if (factEl) factEl.textContent = ''; if (talkEl) talkEl.textContent = '' }
function showDialogue() { if (dialogueEl) dialogueEl.classList.remove('hidden') }
function hideDialogue() { if (dialogueEl) dialogueEl.classList.add('hidden') }

// -------------------- Speak --------------------
function speak(text) {
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 1
  u.pitch = 1.05
  u.volume = 1
  window.speechSynthesis.speak(u)
}

// -------------------- Facts / Dialogue --------------------
const CHECKPOINT_INFO = [
 {
  title: 'Ocean in Peril',
  lines: [
    'Plastic pollution spreads across our oceans, threatening marine life.',
    'Currents carry waste far from land, creating floating garbage zones.',
    'Millions of tons of plastic enter the oceans each year.'
  ]
},
  {
    title: 'A Massive Plastic Zone',
    lines: [
      'The patch covers about 1.6 million square kilometers.',
      'That is roughly twice the size of Texas.',
      'Plastic here is scattered across the water, not a solid island.'
    ]
  },
  {
    title: 'Trillions of Plastic Pieces',
    lines: [
      'Scientists estimate 1.8 trillion plastic pieces in the patch.',
      'Together they weigh about 100,000 metric tons.',
      'That is heavier than 740 Boeing 777 airplanes.'
    ]
  },
  {
    title: 'Microplastics',
    lines: [
      'Sunlight and waves break plastic into microplastics.',
      'These tiny pieces spread through the ocean surface.',
      'Fish and seabirds often mistake them for food.'
    ]
  },
  {
    title: 'Ghost Fishing Gear',
    lines: [
      'Lost fishing nets and ropes are called ghost gear.',
      'Fishing gear makes up nearly half the mass of the patch.',
      'Animals can become trapped and unable to escape.'
    ]
  },
  {
    title: 'Plastic From Fishing',
    lines: [
      'Research shows 75–86% of plastic here comes from fishing activity.',
      'Nets, ropes, and gear drift for years in the ocean.',
      'Preventing gear loss is key to reducing ocean plastic.'
    ]
  },
  {
    title: 'Hidden Toxic Chemicals',
    lines: [
      'About 84% of plastics contain toxic PBT chemicals.',
      'These chemicals stick to plastic floating in the ocean.',
      'Animals that eat plastic may absorb these toxins.'
    ]
  },
  {
    title: 'Tracking the Trash',
    lines: [
      'Scientists use aircraft, sensors, and satellites to study the patch.',
      'GPS trackers are attached to large plastic debris.',
      'This helps researchers predict how plastic moves.'
    ]
  },
  {
    title: 'Studying Ocean Plastic',
    lines: [
      'Researchers counted over 1.2 million plastic samples.',
      'Each piece was cleaned, measured, and classified.',
      'These studies help design better cleanup systems.'
    ]
  },
  {
    title: 'Hope for the Ocean',
    lines: [
      'Cleanup systems are removing plastic from the patch.',
      'Stopping plastic at rivers and fisheries is even more effective.',
      'Your actions can help protect turtles and oceans.'
    ]
  }
]
const TURTLE_ACTIONS = [
  'Carry a reusable water bottle so fewer plastic bottles end up in rivers and oceans.',
  'Say no to plastic straws, utensils, and bags when you can use reusable ones.',
  'Pick up trash at beaches, parks, or rivers—most ocean plastic starts on land.',
  'Recycle plastic correctly and rinse containers so recycling centers accept them.',
  'Avoid products with microbeads or unnecessary plastic packaging.',
  'Choose reusable containers, lunch boxes, and shopping bags instead of single-use plastic.',
  'Support companies and brands that reduce plastic packaging and pollution.',
  'Join or organize a local beach or river cleanup with friends or your community.',
  'Share what you learn about ocean plastic and inspire others to protect wildlife.',
  'Support organizations working to remove ghost fishing nets and ocean plastic.'
]
const THANK_YOUS = [
  'Thank you for freeing me! I can finally swim safely again.',
  'You saved me from the plastic trap. The ocean thanks you!',
  'I thought I was stuck forever. Thank you for helping me!',
  'Because of you, I can return to my reef and family.',
  'Thank you, ocean hero! Please keep protecting our home.',
  'You rescued me from dangerous plastic. I am so grateful!',
  'Now I can swim freely again. Thank you for saving my life!',
  'You made the ocean a little safer today. Thank you!',
  'Thank you for caring about turtles and the ocean.',
  'You helped me escape the garbage patch. Please save my friends too!'
]

function updateCheckpointInfo(index) {
  if (!infoEl) return
  const data = CHECKPOINT_INFO[Math.min(index, CHECKPOINT_INFO.length - 1)]
  if (!data) return
  infoEl.innerHTML = `
    <h3 style="margin:0 0 6px">${data.title}</h3>
    <p style="margin:0">${data.lines[0]}</p>
    <p style="margin:0">${data.lines[1]}</p>
    <p style="margin:0">${data.lines[2]}</p>
  `
}

// -------------------- Player --------------------
let isInDialogue = false
const PLAYER_SPEED_Z = 6
const PLAYER_SPEED_X = 6
const X_LIMIT = 6
const keys = { forward: false, back: false, left: false, right: false }

// ✅ BACK LIMIT will advance as player saves turtles
const BACK_LIMIT_DISTANCE = 1
let backLimitZGlobal = START_POS.z + BACK_LIMIT_DISTANCE

function clampPlayerBounds() {
  if (camera.position.z > backLimitZGlobal) camera.position.z = backLimitZGlobal
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -X_LIMIT, X_LIMIT)
}

// -------------------- Ocean Tiling --------------------
const TILE_LENGTH = 20
const NUM_TILES = 4
const tiles = []

// -------------------- Checkpoints --------------------
const turtleCheckpoints = []
const TURTLE_COUNT = 10
let currentCheckpointIndex = 0

function distXZ(a, b) {
  const dx = a.position.x - b.position.x
  const dz = a.position.z - b.position.z
  return Math.sqrt(dx * dx + dz * dz)
}
const savedTurtles = new WeakSet()

// -------------------- World Height Tuning --------------------
const WATER_Y = 0.12
const TURTLE_Y = -0.85
const TRASH_Y_JITTER = 0.08

const plastic_water_bottle_Y_OFFSET = 1.2
const bottle_Y_OFFSET = 2
const GALLON_Y_OFFSET = 2

// -------------------- Turtle swim-away --------------------
const swimAways = []

function startSwimAwayZ(turtle) {
  turtle.visible = true
  const vx = (Math.random() - 0.5) * 0.8
  const vy = 0.05 + Math.random() * 0.12
  const vz = -(4.0 + Math.random() * 4.0)
  turtle.rotation.y = Math.PI / 2
  swimAways.push({ obj: turtle, vx, vy, vz, life: 5 + Math.random() * 1.5 })
}

function updateSwimAways(delta) {
  for (let i = swimAways.length - 1; i >= 0; i--) {
    const s = swimAways[i]
    const o = s.obj
    if (!o || !o.visible) { swimAways.splice(i, 1); continue }

    o.position.x += s.vx * delta
    o.position.y += s.vy * delta
    o.position.z += s.vz * delta
    o.rotation.y += Math.sin(performance.now() * 0.003) * 0.002

    s.life -= delta
    const farEnough = (camera.position.z - o.position.z) > 120
    if (s.life <= 0 || farEnough) { o.visible = false; swimAways.splice(i, 1) }
  }
}

// -------------------- Floating Trash System (instanced for performance) --------------------
const TRASH_MODELS = [
  { path: '/../models/plastic_water_bottle.glb', count: 150, scale: 0.1,  yOffset: plastic_water_bottle_Y_OFFSET },
  { path: '/../models/bottle_of_water.glb',      count: 150, scale: 1.0,  yOffset: bottle_Y_OFFSET },
  { path: '/../models/gallon_water_bottle.glb',  count: 150, scale: 0.08, yOffset: GALLON_Y_OFFSET }
]

const TRASH_X_RANGE = 50
const TRASH_Z_SPREAD = 160
const TRASH_WRAP_BEHIND = 25
const TRASH_WRAP_AHEAD = 110
const TRASH_SPIN_SPEED = 0.6 // uniform spin speed for all trash

const instancedTrash = []
function rand(min, max) { return min + Math.random() * (max - min) }

function createInstancedTrash(template, cfg) {
  // find a mesh inside the GLTF template
  let found = null

template.traverse((child) => {
  if (child.isMesh && !found) {
    found = child
  }
})
  if (!found) { console.warn('No mesh found in trash template', cfg.path); return }

  const count = Math.floor(cfg.count * 2) // spawn more instances
  const inst = new THREE.InstancedMesh(found.geometry, found.material, count)
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  scene.add(inst)

  const baseYs = new Float32Array(count)
  const bobSpeeds = new Float32Array(count)
  const bobAmps = new Float32Array(count)
  const baseRots = new Float32Array(count)
  const xs = new Float32Array(count)
  const zs = new Float32Array(count)

  const dummy = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    xs[i] = rand(-TRASH_X_RANGE, TRASH_X_RANGE)
    zs[i] = camera.position.z - rand(10, TRASH_Z_SPREAD)
    baseYs[i] = WATER_Y + cfg.yOffset + rand(-TRASH_Y_JITTER, TRASH_Y_JITTER)
    bobSpeeds[i] = rand(0.8, 1.6)
    bobAmps[i] = rand(0.03, 0.08)
    baseRots[i] = rand(0, Math.PI * 2)

    dummy.position.set(xs[i], baseYs[i], zs[i])
    dummy.rotation.set(rand(-0.2, 0.2), baseRots[i], rand(-0.2, 0.2))
    dummy.scale.setScalar(cfg.scale)
    dummy.updateMatrix()
    inst.setMatrixAt(i, dummy.matrix)
  }

  instancedTrash.push({ inst, count, baseYs, bobSpeeds, bobAmps, baseRots, xs, zs, yOffset: cfg.yOffset, scale: cfg.scale })
}

function updateTrash(delta) {
  const t = performance.now() * 0.001

  const behindZ = camera.position.z + TRASH_WRAP_BEHIND
  const aheadShift = TRASH_Z_SPREAD + TRASH_WRAP_AHEAD

  const dummy = new THREE.Object3D()
  for (const group of instancedTrash) {
    const { inst, count, baseYs, bobSpeeds, bobAmps, baseRots, xs, zs, yOffset, scale } = group
    for (let i = 0; i < count; i++) {
      // bobbing
      const baseY = baseYs[i]
      const y = baseY + Math.sin(t * bobSpeeds[i] + xs[i] * 0.1) * bobAmps[i]

      // rotation changes uniformly using TRASH_SPIN_SPEED
      const rotY = baseRots[i] + t * TRASH_SPIN_SPEED

      dummy.position.set(xs[i], y, zs[i])
      dummy.rotation.set(0, rotY, 0)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)

      // recycle if behind camera
      if (zs[i] > behindZ) {
        zs[i] = camera.position.z - aheadShift - rand(0, 50)
        xs[i] = rand(-TRASH_X_RANGE, TRASH_X_RANGE)
        baseYs[i] = WATER_Y + yOffset + rand(-TRASH_Y_JITTER, TRASH_Y_JITTER)
        baseRots[i] = rand(0, Math.PI * 2)
      }
    }
    inst.instanceMatrix.needsUpdate = true
  }
}

// load trash and create instanced groups
let trashToLoad = TRASH_MODELS.length
for (const cfg of TRASH_MODELS) {
  loader.load(cfg.path, (gltf) => {
    createInstancedTrash(gltf.scene, cfg)
    trashToLoad--
  }, undefined, console.error)
}

// -------------------- Ocean (looping tiles) --------------------
loader.load('/models/free_ocean_simulation-tiled.glb', (gltf) => {
  const oceanRoot = gltf.scene

  for (let i = 0; i < NUM_TILES; i++) {
    const tile = oceanRoot.clone(true)
    tile.position.z = -i * TILE_LENGTH
    scene.add(tile)
    tiles.push(tile)
  }

  if (gltf.animations && gltf.animations.length) {
    oceanMixer = new THREE.AnimationMixer(tiles[0])
    gltf.animations.forEach((clip) => oceanMixer.clipAction(clip).play())
  } else {
    console.log('Ocean GLB has no animations')
  }
}, undefined, console.error)

// -------------------- Turtles as checkpoints --------------------
loader.load('/models/low_poly_turtle.glb', (gltf) => {
  for (let i = 0; i < TURTLE_COUNT; i++) {
    const t = gltf.scene.clone(true)
    t.scale.setScalar(1)
    const x = (Math.random() * 6) - 3
    const z = -30 - i * 40
    t.position.set(x, TURTLE_Y, z)
    t.rotation.y = Math.PI * 2
    scene.add(t)
    turtleCheckpoints.push(t)
  }
}, undefined, console.error)

// -------------------- Dialogue --------------------
function startDialogue(turtle) {
  isInDialogue = true
  saved++
  if (savedEl) savedEl.textContent = String(saved)

  const fact = TURTLE_ACTIONS[saved % TURTLE_ACTIONS.length]
  const thanks = THANK_YOUS[saved % THANK_YOUS.length]
  updateCheckpointInfo(currentCheckpointIndex)
  if (factEl) factEl.textContent = fact
  if (talkEl) talkEl.textContent = `${thanks}`
  setHint('')

  showDialogue()
  speak(`${fact}`)
  startSwimAwayZ(turtle)
  // advance the back-limit so player can't go back past this checkpoint
  backLimitZGlobal = camera.position.z + BACK_LIMIT_DISTANCE
  lastDialogueWasIntro = false
  clampPlayerBounds()
}

function endDialogue() {
  isInDialogue = false
  clearDialogue()
  hideDialogue()
  setHint('')

  if (lastDialogueWasIntro) {
    // finished intro: begin the interactive portion
    isGameStarted = true
    introPlayed = true
    lastDialogueWasIntro = false
    return
  }

  currentCheckpointIndex++
  camera.position.z -= 1.5
  clampPlayerBounds()
}

function beginStory() {
  // show an introductory dialogue about the garbage crisis
  isInDialogue = true
  lastDialogueWasIntro = true
  const intro = 'The ocean is filled with discarded plastic that hurts wildlife. Swim forward and save turtles — they will tell you how to make a difference.'
  if (factEl) factEl.textContent = 'The Garbage Crisis'
  if (talkEl) talkEl.textContent = intro
  showDialogue()
  speak(intro)
  setHint('')
}

// -------------------- Input --------------------
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase()
  if (k === 'w' || e.key === 'ArrowUp') keys.forward = true
  if (k === 's' || e.key === 'ArrowDown') keys.back = true
  if (k === 'a' || e.key === 'ArrowLeft') keys.left = true
  if (k === 'd' || e.key === 'ArrowRight') keys.right = true

  if (k === 'e') {
    if (isInDialogue) return
    const turtle = turtleCheckpoints[currentCheckpointIndex]
    if (!turtle || !turtle.visible || savedTurtles.has(turtle)) return
    const SAVE_RADIUS = 2.2
    if (distXZ(turtle, camera) < SAVE_RADIUS) {
      savedTurtles.add(turtle)
      startDialogue(turtle)
    }
  }

  if (e.key === 'Enter') {
    if (isInDialogue) endDialogue()
  }
})

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase()
  if (k === 'w' || e.key === 'ArrowUp') keys.forward = false
  if (k === 's' || e.key === 'ArrowDown') keys.back = false
  if (k === 'a' || e.key === 'ArrowLeft') keys.left = false
  if (k === 'd' || e.key === 'ArrowRight') keys.right = false
})

// -------------------- Ocean Wrap (BIDIRECTIONAL) --------------------
function wrapOceanTilesBothWays() {
  if (!tiles.length) return

  // how far we allow tiles to drift from camera before recycling
  const bufferBehind = 10
  const bufferAhead = TILE_LENGTH * (NUM_TILES + 1)

  let minZ = Infinity
  let maxZ = -Infinity
  for (const t of tiles) {
    minZ = Math.min(minZ, t.position.z)
    maxZ = Math.max(maxZ, t.position.z)
  }

  const tooFarBehind = camera.position.z + bufferBehind
  const tooFarAhead = camera.position.z - bufferAhead

  for (const t of tiles) {
    if (t.position.z > tooFarBehind) {
      t.position.z = minZ - TILE_LENGTH
      minZ = t.position.z
    }

    if (t.position.z < tooFarAhead) {
      t.position.z = maxZ + TILE_LENGTH
      maxZ = t.position.z
    }
  }
}

// -------------------- Main Loop --------------------
function animate() {
  requestAnimationFrame(animate)

  const delta = clock.getDelta()
  if (oceanMixer) oceanMixer.update(delta)

  if (!isInDialogue && isGameStarted) {
    if (keys.forward) camera.position.z -= PLAYER_SPEED_Z * delta

    // back-stop advances as player saves turtles
    if (keys.back) {
      const nextZ = camera.position.z + PLAYER_SPEED_Z * delta
      camera.position.z = Math.min(nextZ, backLimitZGlobal)
    }

    if (keys.left) camera.position.x -= PLAYER_SPEED_X * delta
    if (keys.right) camera.position.x += PLAYER_SPEED_X * delta
  }

  clampPlayerBounds()

  updateSwimAways(delta)
  updateTrash(delta)

  for (const t of turtleCheckpoints) {
    if (t.visible && !savedTurtles.has(t)) t.rotation.y += delta * 0.1
  }

  wrapOceanTilesBothWays()

  const currentTurtle = turtleCheckpoints[currentCheckpointIndex]
  if (!isInDialogue && currentTurtle && currentTurtle.visible) {
    const d = distXZ(currentTurtle, camera)
    if (d < 3.2) setHint('Press E to save the turtle')
    else setHint('W/↑ forward • S/↓ back • A/D or ←/→ move • E save')
  } else if (!isInDialogue) {
    if (!isGameStarted) setHint('Press Start to begin')
    else setHint('W/↑ forward • S/↓ back • A/D or ←/→ move')
  }

  renderer.render(scene, camera)
}
animate()

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})
