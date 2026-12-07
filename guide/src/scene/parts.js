import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  BB_HEIGHT,
  MODEL_TRANSFORMS,
  PITCH,
  WIRE_COLORS,
  colX,
  holePos,
  rowZ,
} from '../data/wiring.js';

const loader = new GLTFLoader();

async function loadGLB(url) {
  try {
    const gltf = await loader.loadAsync(url);
    gltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return gltf.scene;
  } catch {
    return null;
  }
}

function applyTransform(obj, key) {
  const t = MODEL_TRANSFORMS[key];
  if (!t) return;
  obj.position.set(...t.pos);
  obj.rotation.set(...t.rot);
  obj.scale.setScalar(t.scale);
}

// Rotate CAD mesh into Y-up orientation, then center X/Z at 0 and rest bottom at Y=0
function normalizeModel(model, rot = [0, 0, 0]) {
  const wrapper = new THREE.Group();
  model.rotation.set(...rot);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  wrapper.add(model);
  return wrapper;
}

// High-resolution 400-hole breadboard top surface texture (85mm x 55mm)
function makeBreadboardTopTexture() {
  const W = 1700;
  const H = 1100;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Convert mm (-42.5..42.5, -27.5..27.5) to canvas pixels
  const px = (x) => ((x + 42.5) / 85) * W;
  const pz = (z) => ((z + 27.5) / 55) * H;

  // Matte off-white ABS body
  ctx.fillStyle = '#f3f1ea';
  ctx.fillRect(0, 0, W, H);

  // Center DIP channel groove
  ctx.fillStyle = '#e2dfd5';
  ctx.fillRect(px(-40), pz(-2.0), (80 / 85) * W, (4.0 / 55) * H);

  // Power rail colored stripes
  const drawRailLine = (zMm, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px(colX(2) - 1), pz(zMm));
    ctx.lineTo(px(colX(29) + 1), pz(zMm));
    ctx.stroke();
  };
  drawRailLine(rowZ('top-') - 1.35, '#2563eb');
  drawRailLine(rowZ('top+') + 1.35, '#dc2626');
  drawRailLine(rowZ('bot+') - 1.35, '#dc2626');
  drawRailLine(rowZ('bot-') + 1.35, '#2563eb');

  // Rail +/- labels
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2563eb';
  ctx.fillText('-', px(colX(1) - 1.6), pz(rowZ('top-')));
  ctx.fillText('-', px(colX(1) - 1.6), pz(rowZ('bot-')));
  ctx.fillStyle = '#dc2626';
  ctx.fillText('+', px(colX(1) - 1.6), pz(rowZ('top+')));
  ctx.fillText('+', px(colX(1) - 1.6), pz(rowZ('bot+')));

  // Draw square sockets
  const drawHole = (xMm, zMm) => {
    const s = 18;
    ctx.fillStyle = '#2b2d31';
    ctx.fillRect(px(xMm) - s / 2, pz(zMm) - s / 2, s, s);
    ctx.strokeStyle = '#c5c1b6';
    ctx.lineWidth = 2;
    ctx.strokeRect(px(xMm) - s / 2, pz(zMm) - s / 2, s, s);
  };

  // Main 30x10 matrix
  const mainRows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  for (let col = 1; col <= 30; col++) {
    for (const r of mainRows) drawHole(colX(col), rowZ(r));
  }

  // Power rail holes (5 groups of 5 holes = 25 per rail)
  for (let g = 0; g < 5; g++) {
    for (let i = 0; i < 5; i++) {
      const col = 2 + g * 6 + i;
      if (col > 29) continue;
      for (const r of ['top-', 'top+', 'bot+', 'bot-']) {
        drawHole(colX(col), rowZ(r));
      }
    }
  }

  // Row letters (a~j) on both sides
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 22px monospace';
  for (const r of mainRows) {
    ctx.fillText(r, px(colX(1) - 2.6), pz(rowZ(r)));
    ctx.fillText(r, px(colX(30) + 2.6), pz(rowZ(r)));
  }

  // Column numbers (1, 5, 10, 15, 20, 25, 30)
  ctx.font = 'bold 20px monospace';
  for (const col of [1, 5, 10, 15, 20, 25, 30]) {
    ctx.fillText(String(col), px(colX(col)), pz(rowZ('a') - 2.0));
    ctx.fillText(String(col), px(colX(col)), pz(rowZ('j') + 2.0));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Helper: row of gold male pin headers pointing downward into breadboard
function makePinRow(count, yTop, length = 5.5) {
  const group = new THREE.Group();
  const pinGeo = new THREE.BoxGeometry(0.64, length, 0.64);
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.25,
  });
  const plasticGeo = new THREE.BoxGeometry(count * PITCH, 2.5, 2.5);
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.6 });
  const plastic = new THREE.Mesh(plasticGeo, plasticMat);
  plastic.position.y = yTop - 1.25;
  group.add(plastic);

  for (let i = 0; i < count; i++) {
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.position.set((i - (count - 1) / 2) * PITCH, yTop - length / 2, 0);
    group.add(pin);
  }
  return group;
}

// Detailed 0.96" ST7735S IPS LCD fallback (used when st7735s_096.glb is not present)
function makeLCDModule() {
  const group = new THREE.Group();

  // Blue PCB (24 x 30 x 1.6 mm)
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(24, 1.6, 30),
    new THREE.MeshStandardMaterial({ color: 0x154c8a, roughness: 0.45, metalness: 0.1 })
  );
  pcb.castShadow = true;
  pcb.receiveShadow = true;
  group.add(pcb);

  // Black IPS glass bezel
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(15.5, 1.6, 25.5),
    new THREE.MeshStandardMaterial({ color: 0x0f1217, roughness: 0.15, metalness: 0.2 })
  );
  bezel.position.set(0, 1.5, -1.2);
  bezel.castShadow = true;
  group.add(bezel);

  // Active IPS screen with cute pixel tamagotchi preview
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8f5e9';
  ctx.fillRect(0, 0, 160, 320);
  ctx.fillStyle = '#a5d6a7';
  ctx.fillRect(0, 235, 160, 85);
  // Cute round pixel pet
  ctx.fillStyle = '#d6803c';
  ctx.beginPath();
  ctx.arc(80, 165, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(62, 152, 10, 12);
  ctx.fillRect(88, 152, 10, 12);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(65, 156, 5, 7);
  ctx.fillRect(91, 156, 5, 7);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(75, 174, 10, 5);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ST7735S', 80, 38);
  ctx.fillText('80x160 IPS', 80, 60);

  const screenTex = new THREE.CanvasTexture(c);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(12.2, 22.8),
    new THREE.MeshStandardMaterial({
      map: screenTex,
      emissiveMap: screenTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.35,
      roughness: 0.1,
    })
  );
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(0, 2.35, -1.0);
  group.add(screen);

  // 8-pin header aligned to a1..a8 (south edge of PCB)
  const pins = makePinRow(8, -0.8, 5.2);
  pins.position.set(0, 0, 12.0);
  group.add(pins);

  return group;
}

// Build all hardware components using converted CAD .glb files
export async function buildParts() {
  const parts = {};

  // 1. Breadboard (CAD shell + crisp 400-hole top surface overlay)
  const bbGroup = new THREE.Group();
  const bbModel = await loadGLB('./models/breadboard_400.glb');
  if (bbModel) {
    bbGroup.add(normalizeModel(bbModel, [-Math.PI / 2, 0, 0]));
  } else {
    const fallback = new THREE.Mesh(
      new THREE.BoxGeometry(85, BB_HEIGHT, 55),
      new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.7 })
    );
    fallback.position.y = BB_HEIGHT / 2;
    fallback.receiveShadow = true;
    bbGroup.add(fallback);
  }
  const topPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(85, 55),
    new THREE.MeshStandardMaterial({
      map: makeBreadboardTopTexture(),
      roughness: 0.65,
    })
  );
  topPlane.rotation.x = -Math.PI / 2;
  topPlane.position.y = BB_HEIGHT + 0.04;
  topPlane.receiveShadow = true;
  bbGroup.add(topPlane);
  parts.breadboard = bbGroup;

  // 2. ESP32-C3 SuperMini (CAD model + 2x8 pin headers into b23..b30 & f23..f30)
  const espGroup = new THREE.Group();
  const espModel = await loadGLB('./models/esp32_c3_supermini.glb');
  if (espModel) {
    espGroup.add(espModel);
  } else {
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(22.5, 1.6, 18),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    espGroup.add(pcb);
  }
  const espTopPins = makePinRow(8, 0, 5.5);
  espTopPins.position.set(-1.4, 0, -7.62);
  const espBotPins = makePinRow(8, 0, 5.5);
  espBotPins.position.set(-1.4, 0, 7.62);
  espGroup.add(espTopPins, espBotPins);
  applyTransform(espGroup, 'esp32');
  parts.esp32 = espGroup;

  // 3. GY-521 MPU-6050 (CAD model + 8-pin header into a14..a21)
  const mpuGroup = new THREE.Group();
  const mpuModel = await loadGLB('./models/mpu6050_gy521.glb');
  if (mpuModel) {
    mpuGroup.add(mpuModel);
  }
  const mpuPins = makePinRow(8, 0, 5.5);
  mpuPins.rotation.y = Math.PI / 2;
  mpuPins.position.set(-6.5, 0, 0);
  mpuGroup.add(mpuPins);
  applyTransform(mpuGroup, 'mpu6050');
  parts.mpu6050 = mpuGroup;

  // 4. 0.96" ST7735S IPS LCD (loads .glb if present, else detailed accurate module)
  const lcdGroup = new THREE.Group();
  const lcdModel = await loadGLB('./models/st7735s_096.glb');
  lcdGroup.add(lcdModel || makeLCDModule());
  applyTransform(lcdGroup, 'lcd');
  parts.lcd = lcdGroup;

  // 5. 3x 12x12mm Tactile Switches (CAD model cloned for C, B, A)
  const buttonsGroup = new THREE.Group();
  const tactModel = await loadGLB('./models/tact_12x12.glb');
  const btnKeys = ['btnC', 'btnB', 'btnA'];
  for (const key of btnKeys) {
    const holder = new THREE.Group();
    if (tactModel) {
      holder.add(tactModel.clone(true));
    } else {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(12, 4.5, 12),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      body.position.y = 2.25;
      holder.add(body);
    }
    applyTransform(holder, key);
    buttonsGroup.add(holder);
  }
  parts.buttons = buttonsGroup;

  // 6. MH-FMD Active Buzzer (CAD cylinder on blue 3-pin breakout PCB)
  const buzGroup = new THREE.Group();
  const buzPcb = new THREE.Mesh(
    new THREE.BoxGeometry(15, 1.6, 20),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
  );
  buzPcb.position.set(26.46, BB_HEIGHT + 0.8, -42);
  buzPcb.castShadow = true;
  buzPcb.receiveShadow = true;
  buzGroup.add(buzPcb);

  const buzPins = makePinRow(3, BB_HEIGHT + 3.0, 2.0);
  buzPins.position.set(26.46, 0, -34.5);
  buzGroup.add(buzPins);

  const buzModel = await loadGLB('./models/buzzer_mh_fmd.glb');
  if (buzModel) {
    const normBuz = normalizeModel(buzModel, [-Math.PI / 2, 0, 0]);
    normBuz.position.set(26.46, BB_HEIGHT + 1.6, -42.0);
    buzGroup.add(normBuz);
  }
  parts.buzzer = buzGroup;

  return parts;
}

// Create a realistic 3D jumper wire with Dupont housings at both ends
export function createWireMesh(wire) {
  const group = new THREE.Group();
  const [x1, y1, z1] = holePos(wire.from);
  const [x2, y2, z2] = holePos(wire.to);

  const pStart = new THREE.Vector3(x1, y1, z1);
  const pEnd = new THREE.Vector3(x2, y2, z2);
  const h = wire.arc || 16;

  // Dupont connector housings (vertical black sleeves)
  const housingGeo = new THREE.BoxGeometry(2.2, 6.2, 2.2);
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.55,
  });
  const h1 = new THREE.Mesh(housingGeo, housingMat);
  h1.position.set(x1, y1 + 3.1, z1);
  h1.castShadow = true;

  const h2 = new THREE.Mesh(housingGeo, housingMat);
  h2.position.set(x2, y2 + 3.1, z2);
  h2.castShadow = true;

  // Smooth 3D arched curve rising out of the housings
  const lift1 = new THREE.Vector3(x1, y1 + 6.2, z1);
  const lift2 = new THREE.Vector3(x2, y2 + 6.2, z2);
  const mid1 = new THREE.Vector3(
    THREE.MathUtils.lerp(x1, x2, 0.25),
    Math.max(y1, y2) + h,
    THREE.MathUtils.lerp(z1, z2, 0.25)
  );
  const mid2 = new THREE.Vector3(
    THREE.MathUtils.lerp(x1, x2, 0.75),
    Math.max(y1, y2) + h,
    THREE.MathUtils.lerp(z1, z2, 0.75)
  );

  const curve = new THREE.CatmullRomCurve3([lift1, mid1, mid2, lift2]);
  const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.65, 10, false);
  const baseColor = WIRE_COLORS[wire.color]?.hex ?? 0x94a3b8;
  const tubeMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.35,
    metalness: 0.05,
    emissive: baseColor,
    emissiveIntensity: 0.0,
  });

  const tube = new THREE.Mesh(tubeGeo, tubeMat);
  tube.castShadow = true;

  group.add(h1, h2, tube);
  group.userData = { wire, tubeMat, pStart, pEnd };
  return group;
}

// Pulsing ring beacon to highlight exact start/end holes of the current wire
export function createPinBeacon(colorHex) {
  const geo = new THREE.RingGeometry(1.1, 2.0, 24);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.visible = false;
  return mesh;
}
