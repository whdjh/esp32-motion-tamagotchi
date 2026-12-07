import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STEPS, WIRE_COLORS, WIRES, colX } from './data/wiring.js';
import { buildParts, createPinBeacon, createWireMesh } from './scene/parts.js';

// --- 1. Scene, Camera, Renderer ---
const container = document.getElementById('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.5, 800);
camera.position.set(0, 82, 72);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 22;
controls.maxDistance = 240;
controls.target.set(0, 8, 0);

// Studio lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.65));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
keyLight.position.set(55, 110, 65);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 10;
keyLight.shadow.camera.far = 260;
const d = 80;
keyLight.shadow.camera.left = -d;
keyLight.shadow.camera.right = d;
keyLight.shadow.camera.top = d;
keyLight.shadow.camera.bottom = -d;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
fillLight.position.set(-60, 50, -40);
scene.add(fillLight);

// Subtle workbench plane + grid
const bench = new THREE.Mesh(
  new THREE.PlaneGeometry(420, 420),
  new THREE.MeshStandardMaterial({ color: 0x131c31, roughness: 0.9 })
);
bench.rotation.x = -Math.PI / 2;
bench.receiveShadow = true;
scene.add(bench);

const grid = new THREE.GridHelper(240, 24, 0x334155, 0x1e293b);
grid.position.y = 0.02;
scene.add(grid);

// --- 2. Load Parts & Build 24 Wires ---
async function init() {
const parts = await buildParts();
const partOrder = ['breadboard', 'esp32', 'mpu6050', 'lcd', 'buttons', 'buzzer'];
for (const key of partOrder) scene.add(parts[key]);

const wireMeshes = WIRES.map((w) => {
  const m = createWireMesh(w);
  m.visible = false;
  scene.add(m);
  return m;
});

const beaconFrom = createPinBeacon(0x38bdf8);
const beaconTo = createPinBeacon(0x34d399);
scene.add(beaconFrom, beaconTo);

// --- 3. Smooth Camera Transition ---
let camGoal = null;
function focusCamera(pos, target) {
  camGoal = {
    pos: new THREE.Vector3(...pos),
    target: new THREE.Vector3(...target),
  };
}
controls.addEventListener('start', () => {
  camGoal = null; // Stop auto-pan when user drags manually
});

// --- 4. Step State & UI ---
let currentStep = 0;
let showAll = false;
let autoPlayTimer = null;

const elGroup = document.getElementById('step-group');
const elCounter = document.getElementById('step-counter');
const elTitle = document.getElementById('step-title');
const elDesc = document.getElementById('step-desc');
const elTip = document.getElementById('step-tip');
const elSwatch = document.getElementById('wire-swatch');
const elProgress = document.getElementById('progress-fill');
const elSelect = document.getElementById('step-select');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnPlay = document.getElementById('btn-play');
const btnShowAll = document.getElementById('btn-show-all');
const btnInspect = document.getElementById('btn-inspect');
const btnResetCam = document.getElementById('btn-reset-cam');
const btnCalibrate = document.getElementById('btn-calibrate');
const chkFocus = document.getElementById('chk-focus');
const inspectPanel = document.getElementById('inspect-panel');
const calPanel = document.getElementById('calibrate-panel');

// Populate quick jump dropdown
STEPS.forEach((s, i) => {
  const opt = document.createElement('option');
  opt.value = i;
  opt.textContent = `${i + 1}. ${s.title}`;
  elSelect.appendChild(opt);
});

function renderStep(index, moveCam = true) {
  currentStep = Math.max(0, Math.min(STEPS.length - 1, index));
  const step = STEPS[currentStep];

  // Show parts placed up to this step
  const maxPartIdx = showAll ? partOrder.length - 1 : Math.min(currentStep, partOrder.length - 1);
  partOrder.forEach((key, idx) => {
    parts[key].visible = idx <= maxPartIdx;
  });

  // Show wires up to this step; highlight active wire
  const activeWireIdx = step.kind === 'wire' ? step.wire.id - 1 : -1;
  wireMeshes.forEach((mesh, idx) => {
    const visible = showAll || idx <= activeWireIdx;
    mesh.visible = visible;
    const isCurrent = !showAll && idx === activeWireIdx;
    mesh.userData.tubeMat.emissiveIntensity = isCurrent ? 0.55 : 0.0;
  });

  // Update pin beacons for active wire
  if (!showAll && activeWireIdx >= 0) {
    const { pStart, pEnd } = wireMeshes[activeWireIdx].userData;
    beaconFrom.position.set(pStart.x, pStart.y + 0.25, pStart.z);
    beaconTo.position.set(pEnd.x, pEnd.y + 0.25, pEnd.z);
    beaconFrom.visible = true;
    beaconTo.visible = true;
  } else {
    beaconFrom.visible = false;
    beaconTo.visible = false;
  }

  // Update HUD text
  elGroup.textContent = step.group;
  elCounter.textContent = `${currentStep + 1} / ${STEPS.length}`;
  elTitle.textContent = step.title;
  elDesc.textContent = step.desc;
  elTip.textContent = step.tip;
  elSelect.value = String(currentStep);
  elProgress.style.width = `${((currentStep + 1) / STEPS.length) * 100}%`;

  if (step.kind === 'wire') {
    const hex = WIRE_COLORS[step.wire.color].hex.toString(16).padStart(6, '0');
    elSwatch.style.background = `#${hex}`;
    elSwatch.classList.remove('hidden');
  } else {
    elSwatch.classList.add('hidden');
  }

  btnPrev.disabled = currentStep === 0;
  btnNext.disabled = currentStep === STEPS.length - 1;

  if (moveCam && chkFocus.checked && step.cam) {
    focusCamera(step.cam.pos, step.cam.target);
  }
}

function stopAutoPlay() {
  if (autoPlayTimer) {
    clearInterval(autoPlayTimer);
    autoPlayTimer = null;
    btnPlay.textContent = '▶ 자동 재생';
  }
}

btnPrev.addEventListener('click', () => {
  stopAutoPlay();
  renderStep(currentStep - 1);
});

btnNext.addEventListener('click', () => {
  stopAutoPlay();
  renderStep(currentStep + 1);
});

elSelect.addEventListener('change', (e) => {
  stopAutoPlay();
  renderStep(Number(e.target.value));
});

btnPlay.addEventListener('click', () => {
  if (autoPlayTimer) {
    stopAutoPlay();
    return;
  }
  if (currentStep === STEPS.length - 1) renderStep(0);
  btnPlay.textContent = '⏸ 일시정지';
  autoPlayTimer = setInterval(() => {
    if (currentStep >= STEPS.length - 1) {
      stopAutoPlay();
    } else {
      renderStep(currentStep + 1);
    }
  }, 1600);
});

btnShowAll.addEventListener('click', () => {
  showAll = !showAll;
  btnShowAll.classList.toggle('active', showAll);
  renderStep(currentStep, false);
  if (showAll) focusCamera([0, 82, 72], [0, 10, 0]);
});

btnInspect.addEventListener('click', () => {
  const open = inspectPanel.classList.toggle('hidden');
  btnInspect.classList.toggle('active', !open);
  if (!open) {
    showAll = true;
    btnShowAll.classList.add('active');
    renderStep(STEPS.length - 1, false);
    // Top-down close-up of ESP32-C3 pins (a29~a23, g30~g23)
    focusCamera([colX(26.5), 62, 6], [colX(26.5), 10, 0]);
  }
});

btnResetCam.addEventListener('click', () => {
  focusCamera([0, 82, 72], [0, 8, 0]);
});

// --- 5. Optional Calibration Drawer (for fine-tuning swapped .glb models) ---
const calPartSel = document.getElementById('cal-part');
const calX = document.getElementById('cal-x');
const calY = document.getElementById('cal-y');
const calZ = document.getElementById('cal-z');
const calRy = document.getElementById('cal-ry');
const valX = document.getElementById('val-x');
const valY = document.getElementById('val-y');
const valZ = document.getElementById('val-z');
const valRy = document.getElementById('val-ry');

function syncCalSliders() {
  const obj = parts[calPartSel.value];
  if (!obj) return;
  calX.value = obj.position.x.toFixed(1);
  calY.value = obj.position.y.toFixed(1);
  calZ.value = obj.position.z.toFixed(1);
  calRy.value = Math.round(THREE.MathUtils.radToDeg(obj.rotation.y));
  valX.textContent = calX.value;
  valY.textContent = calY.value;
  valZ.textContent = calZ.value;
  valRy.textContent = `${calRy.value}°`;
}

function applyCalSliders() {
  const obj = parts[calPartSel.value];
  if (!obj) return;
  obj.position.set(Number(calX.value), Number(calY.value), Number(calZ.value));
  obj.rotation.y = THREE.MathUtils.degToRad(Number(calRy.value));
  valX.textContent = calX.value;
  valY.textContent = calY.value;
  valZ.textContent = calZ.value;
  valRy.textContent = `${calRy.value}°`;
}

btnCalibrate.addEventListener('click', () => {
  const hidden = calPanel.classList.toggle('hidden');
  btnCalibrate.classList.toggle('active', !hidden);
  if (!hidden) syncCalSliders();
});
calPartSel.addEventListener('change', syncCalSliders);
[calX, calY, calZ, calRy].forEach((el) => el.addEventListener('input', applyCalSliders));

document.getElementById('btn-cal-copy').addEventListener('click', async () => {
  const obj = parts[calPartSel.value];
  const json = JSON.stringify(
    {
      [calPartSel.value]: {
        pos: [+obj.position.x.toFixed(2), +obj.position.y.toFixed(2), +obj.position.z.toFixed(2)],
        rot: [+obj.rotation.x.toFixed(3), +obj.rotation.y.toFixed(3), +obj.rotation.z.toFixed(3)],
      },
    },
    null,
    2
  );
  await navigator.clipboard?.writeText(json);
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (e.key === 'ArrowRight') btnNext.click();
  else if (e.key === 'ArrowLeft') btnPrev.click();
  else if (e.key === ' ') {
    e.preventDefault();
    btnPlay.click();
  } else if (e.key.toLowerCase() === 'r') {
    btnResetCam.click();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- 6. Render Loop ---
const clock = new THREE.Clock();
const params = new URLSearchParams(window.location.search);
if (params.get('all') === '1') {
  showAll = true;
  btnShowAll.classList.add('active');
  renderStep(STEPS.length - 1, false);
} else {
  renderStep(Number(params.get('step') || 0), false);
}

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  if (camGoal) {
    camera.position.lerp(camGoal.pos, 0.08);
    controls.target.lerp(camGoal.target, 0.08);
    if (camera.position.distanceTo(camGoal.pos) < 0.3) camGoal = null;
  }

  // Pulse active hole beacons
  const pulse = 1 + Math.sin(t * 6) * 0.22;
  beaconFrom.scale.setScalar(pulse);
  beaconTo.scale.setScalar(pulse);

  controls.update();
  renderer.render(scene, camera);
}
animate();
}

init();
