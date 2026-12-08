import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { STEPS, WIRE_COLORS, WIRES, colX, holeLabel } from './data/wiring.js';
import { buildParts, createPinBeacon, createWireMesh, setWireReveal, setWireStyle } from './scene/parts.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobileQuery = window.matchMedia('(max-width: 720px)');
const LAST = STEPS.length - 1;
const PART_COUNT = STEPS.filter((s) => s.kind === 'part').length;
const OVERVIEW = { pos: [0, 82, 72], target: [0, 8, 0] };

const hexCss = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const groupName = (g) => g.replace(/^\d+\.\s*/, '');
const clampStep = (i) => Math.max(0, Math.min(LAST, Number.isFinite(i) ? i : 0));

// ---------------------------------------------------------------------------
// 1. Renderer, scene, camera
// ---------------------------------------------------------------------------
const container = $('viewport');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.className = 'label-layer';
container.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1, 1200);
camera.position.set(...OVERVIEW.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.05;
controls.minDistance = 22;
controls.maxDistance = 420;
controls.target.set(...OVERVIEW.target);

// Key light with soft shadows + gentle sky fill (IBL does most of the work)
const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
keyLight.position.set(40, 120, 70);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
Object.assign(keyLight.shadow.camera, { near: 20, far: 320, left: -95, right: 95, top: 95, bottom: -95 });
keyLight.shadow.bias = -0.0003;
keyLight.shadow.normalBias = 0.02;
scene.add(keyLight);
scene.add(new THREE.HemisphereLight(0xffffff, 0xdde3ea, 0.4));

// Transparent floor that only shows shadows, plus a soft contact shadow under the board
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(800, 800),
  new THREE.ShadowMaterial({ color: 0x0b1f3a, opacity: 0.12 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
scene.add(makeContactShadow());

function makeContactShadow() {
  const W = 130;
  const D = 100;
  const S = 4;
  const canvas = document.createElement('canvas');
  canvas.width = W * S;
  canvas.height = D * S;
  const ctx = canvas.getContext('2d');
  const off = 2000;
  ctx.shadowColor = 'rgba(11, 31, 58, 1)';
  ctx.shadowBlur = 14 * S;
  ctx.shadowOffsetX = off;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.roundRect((W / 2 - 44) * S - off, (D / 2 - 29) * S, 88 * S, 58 * S, 4 * S);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.32, depthWrite: false })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.05;
  plane.renderOrder = -1;
  return plane;
}

// ---------------------------------------------------------------------------
// 2. View inset — keep the model centred in the area not covered by the sheet
// ---------------------------------------------------------------------------
const sheetEl = $('sheet');
const topbarEl = document.querySelector('.topbar');
const inspectEl = $('inspect-panel');
const inset = { l: 0, r: 0, t: 0, b: 0, tl: 0, tr: 0, tt: 0, tb: 0 };

function measureInsets() {
  const sheet = sheetEl.getBoundingClientRect();
  const inspect = inspectEl.classList.contains('hidden') ? null : inspectEl.getBoundingClientRect();
  if (mobileQuery.matches) {
    // On mobile the pin check replaces the step sheet as the bottom sheet
    inset.tl = 0;
    inset.tr = 0;
    inset.tt = topbarEl.getBoundingClientRect().bottom;
    inset.tb = Math.max(0, window.innerHeight - (inspect ? inspect.top : sheet.top));
  } else {
    inset.tl = sheet.right;
    inset.tr = inspect ? window.innerWidth - inspect.left : 0;
    inset.tt = 0;
    inset.tb = 0;
  }
}

// Shift the projection centre into the uncovered area (sheet/panels stay on top of the canvas)
function applyView() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dx = inset.l - inset.r;
  const dy = inset.t - inset.b;
  const fw = W + Math.abs(dx);
  const fh = H + Math.abs(dy);
  camera.aspect = fw / fh;
  camera.setViewOffset(fw, fh, Math.max(-dx, 0), Math.max(-dy, 0), W, H);
}

function snapInsets() {
  inset.l = inset.tl;
  inset.r = inset.tr;
  inset.t = inset.tt;
  inset.b = inset.tb;
  applyView();
}

// How much further the camera should sit so the framing still fits the visible area
function frameScale() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const visW = Math.max(200, W - inset.tl - inset.tr);
  const visH = Math.max(200, H - inset.tt - inset.tb);
  const fh = H + Math.abs(inset.tt - inset.tb);
  const refAspect = mobileQuery.matches ? 1.15 : 1.3;
  const k = Math.max(fh / visH, (refAspect * fh) / visW) * 1.15;
  return THREE.MathUtils.clamp(k, 1, 3.8);
}

// ---------------------------------------------------------------------------
// 3. Camera transitions
// ---------------------------------------------------------------------------
let camGoal = null;
function focusCamera(pos, target, instant = false) {
  const t = new THREE.Vector3(...target);
  const p = new THREE.Vector3(...pos).sub(t).multiplyScalar(frameScale()).add(t);
  if (instant || reduceMotion) {
    camera.position.copy(p);
    controls.target.copy(t);
    camGoal = null;
    controls.update();
    return;
  }
  camGoal = { pos: p, target: t };
}
controls.addEventListener('start', () => {
  camGoal = null; // user took over
});

// ---------------------------------------------------------------------------
// 4. Static UI built from data (inspect sheet, step list)
// ---------------------------------------------------------------------------
function buildInspectRows() {
  const colorAt = (hole) => WIRES.find((w) => w.from === hole || w.to === hole)?.color;
  const rows = [
    { row: 'a', label: '위쪽 줄' },
    { row: 'g', label: '아래쪽 줄' },
  ];
  const html = rows
    .map(({ row, label }) => {
      const dots = [];
      for (let col = 30; col >= 23; col--) {
        const hole = `${row}${col}`;
        const color = colorAt(hole);
        dots.push(
          color
            ? `<div class="pin-dot" style="--c:${hexCss(WIRE_COLORS[color].hex)}"><i></i><b>${WIRE_COLORS[color].short}</b>${hole}</div>`
            : `<div class="pin-dot empty"><i></i><b>비움</b>${hole}</div>`
        );
      }
      return `<div class="pin-row"><div class="pin-row-label">${label}<span>${row}30 → ${row}23</span></div><div class="pin-dots">${dots.join('')}</div></div>`;
    })
    .join('');
  $('inspect-rows').innerHTML = html;
}

const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>';
const listItems = [];

function buildStepList(onSelect) {
  const list = $('step-list');
  let lastGroup = null;
  STEPS.forEach((s, i) => {
    if (s.group !== lastGroup) {
      lastGroup = s.group;
      const h = document.createElement('div');
      h.className = 'list-group';
      h.textContent = groupName(s.group);
      list.appendChild(h);
    }
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'list-item';
    item.dataset.index = String(i);
    let sub = '';
    if (s.kind === 'wire') {
      const w = s.wire;
      sub = `<small><i style="--c:${hexCss(WIRE_COLORS[w.color].hex)}"></i>${holeLabel(w.from).short} → ${holeLabel(w.to).short}</small>`;
    }
    item.innerHTML = `<span class="list-num"></span><span class="list-text"><strong>${s.title}</strong>${sub}</span>`;
    item.addEventListener('click', () => onSelect(i));
    list.appendChild(item);
    listItems.push(item);
  });
}

function updateStepList() {
  listItems.forEach((item, i) => {
    const done = i < currentStep;
    const current = i === currentStep;
    item.classList.toggle('done', done);
    item.classList.toggle('current', current);
    item.setAttribute('aria-current', current ? 'step' : 'false');
    item.querySelector('.list-num').innerHTML = done ? CHECK_SVG : String(i + 1);
  });
}

// ---------------------------------------------------------------------------
// 5. App
// ---------------------------------------------------------------------------
let currentStep = 0;
let showAll = false;
let autoPlayTimer = null;

const el = {
  num: $('step-num'),
  total: $('step-total'),
  fill: $('progress-fill'),
  content: $('step-content'),
  eyebrow: $('step-eyebrow'),
  title: $('step-title'),
  desc: $('step-desc'),
  route: $('route'),
  from: $('route-from'),
  fromSub: $('route-from-sub'),
  to: $('route-to'),
  toSub: $('route-to-sub'),
  line: $('route-line'),
  swatch: $('route-swatch'),
  wireName: $('route-wire-name'),
  tip: $('step-tip'),
  tipIcon: $('tip-icon'),
  tipText: $('tip-text'),
  prev: $('btn-prev'),
  next: $('btn-next'),
  play: $('btn-play'),
  playLabel: $('play-label'),
  icoPlay: $('ico-play'),
  icoPause: $('ico-pause'),
  focus: $('chk-focus'),
  showAll: $('btn-show-all'),
  inspect: $('btn-inspect'),
  inspectPanel: $('inspect-panel'),
  resetCam: $('btn-reset-cam'),
  calibrate: $('btn-calibrate'),
  calPanel: $('calibrate-panel'),
  list: $('btn-list'),
  overlay: $('list-overlay'),
};

async function init() {
  buildInspectRows();
  buildStepList((i) => {
    closeList();
    goTo(i);
  });

  const parts = await buildParts();
  const partOrder = ['breadboard', 'esp32', 'mpu6050', 'lcd', 'buttons', 'buzzer'];
  for (const key of partOrder) {
    parts[key].visible = false;
    scene.add(parts[key]);
  }

  const wireMeshes = WIRES.map((w) => {
    const m = createWireMesh(w);
    m.visible = false;
    scene.add(m);
    return m;
  });

  // Hole beacons with floating name tags
  const makeTag = (kind) => {
    const wrap = document.createElement('div');
    const span = document.createElement('span');
    span.className = `hole-tag ${kind}`;
    wrap.appendChild(span);
    const obj = new CSS2DObject(wrap);
    obj.center.set(0.5, 1);
    obj.position.set(0, 8.5, 0);
    return { obj, span };
  };
  const beaconFrom = createPinBeacon(0x3182f6);
  const beaconTo = createPinBeacon(0x03b26c);
  const tagFrom = makeTag('from');
  const tagTo = makeTag('to');
  beaconFrom.add(tagFrom.obj);
  beaconTo.add(tagTo.obj);
  scene.add(beaconFrom, beaconTo);

  // Animations
  const partAnims = new Map();
  let wireAnim = null;

  function dropIn(key) {
    if (reduceMotion) return;
    partAnims.set(key, performance.now());
  }

  // --- Render one step -----------------------------------------------------
  function renderStep(index, { moveCam = true, instant = false, animate = true } = {}) {
    const prevStep = currentStep;
    currentStep = clampStep(index);
    const step = STEPS[currentStep];
    const changed = prevStep !== currentStep || instant;

    // Parts placed up to this step
    const maxPartIdx = showAll ? partOrder.length - 1 : Math.min(currentStep, partOrder.length - 1);
    partOrder.forEach((key, idx) => {
      const p = parts[key];
      const wasVisible = p.visible;
      p.visible = idx <= maxPartIdx;
      if (!p.visible) {
        partAnims.delete(key);
        p.position.y = p.userData.baseY;
      } else if (!wasVisible && animate && idx === currentStep && !showAll) {
        dropIn(key);
      }
    });

    // Wires up to this step; dim earlier wires so the current one stands out
    const activeIdx = step.kind === 'wire' ? step.wire.id - 1 : -1;
    wireMeshes.forEach((m, idx) => {
      m.visible = showAll || idx <= activeIdx;
      if (!m.visible) return;
      const isCurrent = !showAll && idx === activeIdx;
      setWireStyle(m, { opacity: showAll || isCurrent ? 1 : 0.32, glow: isCurrent ? 0.16 : 0 });
      setWireReveal(m, 1);
    });
    wireAnim = null;
    if (activeIdx >= 0 && !showAll && animate && changed && !reduceMotion) {
      wireAnim = { mesh: wireMeshes[activeIdx], start: performance.now() };
      setWireReveal(wireAnim.mesh, 0);
    }

    // Beacons + tags
    if (!showAll && activeIdx >= 0) {
      const { pStart, pEnd, wire } = wireMeshes[activeIdx].userData;
      beaconFrom.position.set(pStart.x, pStart.y + 0.06, pStart.z);
      beaconTo.position.set(pEnd.x, pEnd.y + 0.06, pEnd.z);
      tagFrom.span.textContent = holeLabel(wire.from).short;
      tagTo.span.textContent = holeLabel(wire.to).short;
      beaconFrom.visible = true;
      beaconTo.visible = true;
    } else {
      beaconFrom.visible = false;
      beaconTo.visible = false;
    }

    // --- Sheet UI
    el.num.textContent = String(currentStep + 1);
    el.total.textContent = ` / ${STEPS.length}`;
    el.fill.style.width = `${((currentStep + 1) / STEPS.length) * 100}%`;
    el.title.textContent = step.title;
    el.desc.textContent = step.desc;

    if (step.kind === 'wire') {
      const w = step.wire;
      const from = holeLabel(w.from, w.fromNote);
      const to = holeLabel(w.to, w.toNote);
      const color = WIRE_COLORS[w.color];
      el.eyebrow.textContent = `${groupName(step.group)} · ${w.id}번째 선`;
      el.from.textContent = from.main;
      el.fromSub.textContent = from.sub;
      el.to.textContent = to.main;
      el.toSub.textContent = to.sub;
      el.route.style.setProperty('--wire', hexCss(color.hex));
      el.wireName.textContent = `${color.label} ${w.type} 점퍼선`;
      el.route.classList.remove('hidden');
    } else {
      el.eyebrow.textContent = `부품 배치 · ${currentStep + 1}/${PART_COUNT}`;
      el.route.classList.add('hidden');
    }

    el.tipText.textContent = step.tip || '';
    el.tip.classList.toggle('warn', Boolean(step.warn));
    el.tipIcon.textContent = step.warn ? '⚠️' : '💡';

    el.prev.textContent = '이전';
    el.prev.disabled = currentStep === 0;
    el.next.textContent = currentStep < LAST ? '다음' : '완성본 보기';

    // Overview mode replaces the step content with a short summary
    if (showAll) {
      el.eyebrow.textContent = '완성본';
      el.title.textContent = '모든 배선을 한눈에 봐요';
      el.desc.textContent = '점퍼선 24가닥이 모두 꽂힌 모습이에요. 화면을 드래그해서 이리저리 돌려보세요.';
      el.route.classList.add('hidden');
      el.tipText.textContent = '핀 점검을 누르면 ESP32-C3 주변의 선 색 순서를 확인할 수 있어요.';
      el.tip.classList.remove('warn');
      el.tipIcon.textContent = '💡';
      el.prev.textContent = '처음으로';
      el.prev.disabled = false;
      el.next.textContent = '단계로 돌아가기';
    }

    updateStepList();

    if (changed && animate) animateContent();

    // Measure the (possibly resized) sheet before framing the camera
    measureInsets();
    if (instant) snapInsets();
    if (moveCam && el.focus.checked && step.cam) focusCamera(step.cam.pos, step.cam.target, instant);
  }

  function animateContent() {
    if (reduceMotion) return;
    el.content.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
    );
  }

  // --- Modes ---------------------------------------------------------------
  function setShowAll(on, { moveCam = true } = {}) {
    if (showAll === on) return;
    showAll = on;
    el.showAll.setAttribute('aria-pressed', String(on));
    renderStep(currentStep, { moveCam: false, animate: false });
    animateContent();
    if (!moveCam) return;
    if (on) focusCamera(OVERVIEW.pos, [0, 10, 0]);
    else if (STEPS[currentStep].cam) focusCamera(STEPS[currentStep].cam.pos, STEPS[currentStep].cam.target);
  }

  function setInspect(open) {
    el.inspectPanel.classList.toggle('hidden', !open);
    document.body.classList.toggle('is-inspecting', open);
    el.inspect.setAttribute('aria-pressed', String(open));
    if (open && !showAll) {
      showAll = true;
      el.showAll.setAttribute('aria-pressed', 'true');
      renderStep(currentStep, { moveCam: false, animate: false });
      animateContent();
    }
    measureInsets();
    // High, slightly tilted view of the ESP32-C3 pin rows (a30~a23, g30~g23)
    if (open) focusCamera([colX(26.5), 50, 18], [colX(26.5), 10, -3]);
  }

  function goTo(index) {
    stopAutoPlay();
    if (!el.inspectPanel.classList.contains('hidden')) setInspect(false);
    if (showAll) {
      showAll = false;
      el.showAll.setAttribute('aria-pressed', 'false');
    }
    renderStep(index);
  }

  // --- Auto play -----------------------------------------------------------
  function setPlaying(on) {
    el.play.classList.toggle('playing', on);
    el.playLabel.textContent = on ? '멈추기' : '자동 재생';
    el.icoPlay.classList.toggle('hidden', on);
    el.icoPause.classList.toggle('hidden', !on);
  }

  function stopAutoPlay() {
    if (!autoPlayTimer) return;
    clearInterval(autoPlayTimer);
    autoPlayTimer = null;
    setPlaying(false);
  }

  function startAutoPlay() {
    if (currentStep === LAST) goTo(0);
    else if (showAll) setShowAll(false, { moveCam: false });
    setPlaying(true);
    autoPlayTimer = setInterval(() => {
      if (currentStep >= LAST) stopAutoPlay();
      else renderStep(currentStep + 1);
    }, 2000);
  }

  // --- Step list dialog ----------------------------------------------------
  function openList() {
    el.overlay.classList.remove('hidden');
    const current = listItems[currentStep];
    current.scrollIntoView({ block: 'center' });
    current.focus({ preventScroll: true });
  }

  function closeList() {
    if (el.overlay.classList.contains('hidden')) return;
    el.overlay.classList.add('hidden');
    el.list.focus({ preventScroll: true });
  }

  // --- Events --------------------------------------------------------------
  el.prev.addEventListener('click', () => goTo(showAll ? 0 : currentStep - 1));
  el.next.addEventListener('click', () => {
    stopAutoPlay();
    if (showAll) {
      if (!el.inspectPanel.classList.contains('hidden')) setInspect(false);
      setShowAll(false);
    } else if (currentStep < LAST) goTo(currentStep + 1);
    else setShowAll(true);
  });
  el.play.addEventListener('click', () => (autoPlayTimer ? stopAutoPlay() : startAutoPlay()));
  el.showAll.addEventListener('click', () => {
    stopAutoPlay();
    setShowAll(!showAll);
  });
  el.inspect.addEventListener('click', () => {
    stopAutoPlay();
    setInspect(el.inspectPanel.classList.contains('hidden'));
  });
  $('btn-inspect-close').addEventListener('click', () => setInspect(false));
  el.resetCam.addEventListener('click', () => {
    const step = STEPS[currentStep];
    const cam = showAll ? OVERVIEW : step.cam || OVERVIEW;
    focusCamera(cam.pos, cam.target);
  });
  el.focus.addEventListener('change', () => {
    if (el.focus.checked) {
      const { cam } = STEPS[currentStep];
      if (cam && !showAll) focusCamera(cam.pos, cam.target);
    }
  });
  el.list.addEventListener('click', openList);
  $('btn-list-close').addEventListener('click', closeList);
  el.overlay.addEventListener('click', (e) => {
    if (e.target === el.overlay) closeList();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.overlay.classList.contains('hidden')) closeList();
      else if (!el.inspectPanel.classList.contains('hidden')) setInspect(false);
      return;
    }
    if (!el.overlay.classList.contains('hidden')) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
    if (e.key === 'ArrowRight') {
      if (currentStep < LAST) goTo(currentStep + 1);
    } else if (e.key === 'ArrowLeft') {
      if (currentStep > 0) goTo(currentStep - 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      el.play.click();
    } else if (e.key.toLowerCase() === 'r') {
      el.resetCam.click();
    }
  });

  // --- Dev-only calibration drawer (?dev=1) --------------------------------
  if (params.get('dev') === '1') {
    window.__guide = { THREE, scene, parts, wireMeshes }; // for automated physical checks
    el.calibrate.classList.remove('hidden');
    const sel = $('cal-part');
    const inputs = { x: $('cal-x'), y: $('cal-y'), z: $('cal-z'), ry: $('cal-ry') };
    const outs = { x: $('val-x'), y: $('val-y'), z: $('val-z'), ry: $('val-ry') };
    const showValues = () => {
      outs.x.textContent = inputs.x.value;
      outs.y.textContent = inputs.y.value;
      outs.z.textContent = inputs.z.value;
      outs.ry.textContent = `${inputs.ry.value}°`;
    };
    const sync = () => {
      const obj = parts[sel.value];
      inputs.x.value = obj.position.x.toFixed(1);
      inputs.y.value = obj.userData.baseY.toFixed(1);
      inputs.z.value = obj.position.z.toFixed(1);
      inputs.ry.value = Math.round(THREE.MathUtils.radToDeg(obj.rotation.y));
      showValues();
    };
    const apply = () => {
      const obj = parts[sel.value];
      partAnims.delete(sel.value);
      obj.userData.baseY = Number(inputs.y.value);
      obj.position.set(Number(inputs.x.value), obj.userData.baseY, Number(inputs.z.value));
      obj.rotation.y = THREE.MathUtils.degToRad(Number(inputs.ry.value));
      showValues();
    };
    el.calibrate.addEventListener('click', () => {
      const open = el.calPanel.classList.contains('hidden');
      el.calPanel.classList.toggle('hidden', !open);
      el.calibrate.setAttribute('aria-pressed', String(open));
      if (open) sync();
    });
    sel.addEventListener('change', sync);
    Object.values(inputs).forEach((input) => input.addEventListener('input', apply));
    $('btn-cal-copy').addEventListener('click', async () => {
      const obj = parts[sel.value];
      const round = (v, d) => +v.toFixed(d);
      const json = JSON.stringify(
        {
          [sel.value]: {
            pos: [round(obj.position.x, 2), round(obj.userData.baseY, 2), round(obj.position.z, 2)],
            rot: [round(obj.rotation.x, 3), round(obj.rotation.y, 3), round(obj.rotation.z, 3)],
          },
        },
        null,
        2
      );
      await navigator.clipboard?.writeText(json);
    });
  }

  // --- Resize --------------------------------------------------------------
  function onResize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
    measureInsets();
    snapInsets();
    const { cam } = STEPS[currentStep];
    if (el.focus.checked && cam && !showAll) focusCamera(cam.pos, cam.target, true);
  }
  window.addEventListener('resize', onResize);
  new ResizeObserver(() => measureInsets()).observe(sheetEl);

  // --- Initial state -------------------------------------------------------
  if (params.get('all') === '1') {
    showAll = true;
    el.showAll.setAttribute('aria-pressed', 'true');
    renderStep(LAST, { moveCam: false, instant: true, animate: false });
    focusCamera(OVERVIEW.pos, [0, 10, 0], true);
  } else {
    renderStep(clampStep(Number(params.get('step') || 0)), { instant: true });
  }
  $('loading').classList.add('done');

  // --- Render loop ---------------------------------------------------------
  const clock = new THREE.Clock();
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const now = performance.now();

    // Ease the view inset when the sheet changes size
    const ki = 1 - Math.exp(-dt * 12);
    if (
      Math.abs(inset.l - inset.tl) + Math.abs(inset.r - inset.tr) + Math.abs(inset.t - inset.tt) + Math.abs(inset.b - inset.tb) >
      0.5
    ) {
      inset.l += (inset.tl - inset.l) * ki;
      inset.r += (inset.tr - inset.r) * ki;
      inset.t += (inset.tt - inset.t) * ki;
      inset.b += (inset.tb - inset.b) * ki;
      applyView();
    }

    if (camGoal) {
      const k = 1 - Math.exp(-dt * 5);
      camera.position.lerp(camGoal.pos, k);
      controls.target.lerp(camGoal.target, k);
      if (camera.position.distanceTo(camGoal.pos) < 0.15) camGoal = null;
    }

    // Parts drop in from above
    for (const [key, start] of partAnims) {
      const p = Math.min(1, (now - start) / 520);
      parts[key].position.y = parts[key].userData.baseY + 16 * (1 - easeOut(p));
      if (p >= 1) partAnims.delete(key);
    }

    // Current wire draws itself from the start hole to the end hole
    if (wireAnim) {
      const p = Math.min(1, (now - wireAnim.start) / 700);
      setWireReveal(wireAnim.mesh, easeInOut(p));
      if (p >= 1) wireAnim = null;
    }

    // Beacon pulse
    const pulse = 1 + Math.sin(t * 5) * 0.16;
    for (const b of [beaconFrom, beaconTo]) {
      b.userData.halo.scale.setScalar(pulse);
      b.userData.halo.material.opacity = 0.18 + (pulse - 1) * 0.6;
    }

    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  });
}

init();
