import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  BB_HEIGHT,
  BUZZER_HEADER_TOP,
  BUZZER_PCB_Y,
  MODEL_TRANSFORMS,
  PITCH,
  WIRE_COLORS,
  colX,
  holePos,
  rowZ,
} from '../data/wiring.js';

const loader = new GLTFLoader();

// ---------------------------------------------------------------------------
// Shared materials (PBR values tuned for the RoomEnvironment IBL in main.js)
// ---------------------------------------------------------------------------
export const MAT = {
  gold: new THREE.MeshStandardMaterial({ color: 0xe2b65c, metalness: 1, roughness: 0.26 }),
  tin: new THREE.MeshStandardMaterial({ color: 0xd9dce0, metalness: 1, roughness: 0.3 }),
  solder: new THREE.MeshStandardMaterial({ color: 0xe6e8ea, metalness: 1, roughness: 0.18 }),
  blackPlastic: new THREE.MeshStandardMaterial({ color: 0x1f2126, roughness: 0.5 }),
  icBody: new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.38 }),
  whitePlastic: new THREE.MeshStandardMaterial({ color: 0xf2f1ec, roughness: 0.45 }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xc8a577, roughness: 0.5 }),
};

export function pcbMaterial(color) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.55,
    metalness: 0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.32,
  });
}

export function mesh(geo, mat, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// ---------------------------------------------------------------------------
// GLB loading + material upgrade
// The converted CAD files only ship flat colours with the same default
// (metalness 0.18 / roughness 0.55) on every surface, so metal looks like grey
// plastic. Re-classify each material by colour and give it proper PBR values.
// ---------------------------------------------------------------------------
const _hsl = { h: 0, s: 0, l: 0 };
const upgradedCache = new Map();

function upgradeMaterial(src) {
  if (upgradedCache.has(src.uuid)) return upgradedCache.get(src.uuid);
  const color = src.color ? src.color.clone() : new THREE.Color(0x888888);
  color.getHSL(_hsl, THREE.SRGBColorSpace);
  const { h, s, l } = _hsl;

  let mat;
  if (s > 0.5 && h > 0.03 && h < 0.16) {
    mat = MAT.gold; // copper/gold pads and pins
  } else if (s < 0.15 && l > 0.55) {
    mat = MAT.tin; // tinned legs, metal covers, SMD terminations
  } else if (s < 0.15) {
    mat = new THREE.MeshStandardMaterial({
      color: l < 0.15 ? new THREE.Color(0x1f2126) : color,
      roughness: 0.48,
      metalness: 0,
    });
  } else {
    mat = pcbMaterial(color); // coloured solder mask
  }
  upgradedCache.set(src.uuid, mat);
  return mat;
}

export async function loadGLB(url) {
  try {
    const gltf = await loader.loadAsync(url);
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.material = Array.isArray(obj.material)
        ? obj.material.map(upgradeMaterial)
        : upgradeMaterial(obj.material);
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
export function normalizeModel(model, rot = [0, 0, 0]) {
  const wrapper = new THREE.Group();
  model.rotation.set(...rot);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  wrapper.add(model);
  return wrapper;
}

export function canvasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// 1. Breadboard (procedural: rounded ABS body + high-res printed/bumped top)
// ---------------------------------------------------------------------------
const BB_W = 85;
const BB_D = 55;
const BB_R = 1.4;

function makeBreadboardTopTextures(w, d) {
  const S = 24; // px per mm
  const W = Math.round(w * S);
  const H = Math.round(d * S);
  const px = (x) => (x + w / 2) * S;
  const pz = (z) => (z + d / 2) * S;

  const color = document.createElement('canvas');
  color.width = W;
  color.height = H;
  const c = color.getContext('2d');

  const bump = document.createElement('canvas');
  bump.width = W;
  bump.height = H;
  const b = bump.getContext('2d');

  // Body
  c.fillStyle = '#f5f4ef';
  c.fillRect(0, 0, W, H);
  b.fillStyle = '#ffffff';
  b.fillRect(0, 0, W, H);

  // Center DIP channel (recessed groove)
  const gx = px(colX(1) - 2.2);
  const gw = px(colX(30) + 2.2) - gx;
  c.fillStyle = '#e4e1d8';
  c.fillRect(gx, pz(-1.6), gw, 3.2 * S);
  b.fillStyle = '#6a6a6a';
  b.fillRect(gx, pz(-1.6), gw, 3.2 * S);

  // Power rail stripes
  const railLine = (zMm, col) => {
    c.strokeStyle = col;
    c.lineWidth = 0.45 * S;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(px(colX(2) - 1.2), pz(zMm));
    c.lineTo(px(colX(29) + 1.2), pz(zMm));
    c.stroke();
  };
  railLine(rowZ('top-') - 1.4, '#3b6fe0');
  railLine(rowZ('top+') + 1.4, '#e0464b');
  railLine(rowZ('bot+') - 1.4, '#e0464b');
  railLine(rowZ('bot-') + 1.4, '#3b6fe0');

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${Math.round(1.9 * S)}px "Helvetica Neue", Arial, sans-serif`;
  const railSign = (sign, row, col) => {
    c.fillStyle = col;
    c.fillText(sign, px(colX(1) - 1.4), pz(rowZ(row)));
    c.fillText(sign, px(colX(30) + 1.4), pz(rowZ(row)));
  };
  railSign('−', 'top-', '#3b6fe0');
  railSign('+', 'top+', '#e0464b');
  railSign('+', 'bot+', '#e0464b');
  railSign('−', 'bot-', '#3b6fe0');

  // Sockets: chamfered opening + dark square contact
  const hole = (xMm, zMm) => {
    const x = px(xMm);
    const z = pz(zMm);
    const outer = 1.55 * S;
    const inner = 0.92 * S;
    const grad = c.createLinearGradient(x - outer / 2, z - outer / 2, x + outer / 2, z + outer / 2);
    grad.addColorStop(0, '#c9c5ba');
    grad.addColorStop(1, '#e9e6de');
    c.fillStyle = grad;
    c.fillRect(x - outer / 2, z - outer / 2, outer, outer);
    c.fillStyle = '#26272b';
    c.fillRect(x - inner / 2, z - inner / 2, inner, inner);

    const bg = b.createRadialGradient(x, z, inner * 0.3, x, z, outer * 0.75);
    bg.addColorStop(0, '#000000');
    bg.addColorStop(0.55, '#3a3a3a');
    bg.addColorStop(1, '#ffffff');
    b.fillStyle = bg;
    b.fillRect(x - outer / 2, z - outer / 2, outer, outer);
  };

  const mainRows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  for (let col = 1; col <= 30; col++) {
    for (const r of mainRows) hole(colX(col), rowZ(r));
  }
  // Power rails: 5 groups of 5 holes
  for (let g = 0; g < 5; g++) {
    for (let i = 0; i < 5; i++) {
      const col = 2 + g * 6 + i;
      if (col > 29) continue;
      for (const r of ['top-', 'top+', 'bot+', 'bot-']) hole(colX(col), rowZ(r));
    }
  }

  // Row letters + column numbers (moulded grey print)
  c.fillStyle = '#9aa0a8';
  c.font = `600 ${Math.round(1.25 * S)}px "Helvetica Neue", Arial, sans-serif`;
  for (const r of mainRows) {
    c.fillText(r, px(colX(1) - 2.2), pz(rowZ(r)));
    c.fillText(r, px(colX(30) + 2.2), pz(rowZ(r)));
  }
  c.font = `600 ${Math.round(1.15 * S)}px "Helvetica Neue", Arial, sans-serif`;
  for (let col = 1; col <= 30; col++) {
    if (col !== 1 && col % 5 !== 0) continue;
    c.fillText(String(col), px(colX(col)), pz(rowZ('a') - 1.75));
    c.fillText(String(col), px(colX(col)), pz(rowZ('j') + 1.75));
  }

  const bumpTex = new THREE.CanvasTexture(bump);
  bumpTex.anisotropy = 8;
  return { map: canvasTexture(color), bumpMap: bumpTex };
}

function makeBreadboard() {
  const group = new THREE.Group();
  const body = mesh(
    new RoundedBoxGeometry(BB_W, BB_HEIGHT, BB_D, 4, BB_R),
    new THREE.MeshStandardMaterial({ color: 0xf5f4ef, roughness: 0.72 })
  );
  body.position.y = BB_HEIGHT / 2;
  group.add(body);

  const topW = BB_W - BB_R * 2;
  const topD = BB_D - BB_R * 2;
  const { map, bumpMap } = makeBreadboardTopTextures(topW, topD);
  const top = mesh(
    new THREE.PlaneGeometry(topW, topD),
    new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 1.5, roughness: 0.72 }),
    { cast: false }
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = BB_HEIGHT + 0.015;
  group.add(top);
  return group;
}

// ---------------------------------------------------------------------------
// Pin headers (2.54 mm, individual black spacers + gold pins)
// ---------------------------------------------------------------------------
const PIN_GEO_CACHE = new Map();
function pinGeo(length) {
  if (!PIN_GEO_CACHE.has(length)) PIN_GEO_CACHE.set(length, new THREE.BoxGeometry(0.64, length, 0.64));
  return PIN_GEO_CACHE.get(length);
}
const SPACER_GEO = new RoundedBoxGeometry(PITCH - 0.06, 2.5, 2.5, 2, 0.28);

// Spacer top sits at yTop; pins run `length` below it and `above` above it
// (`above` = PCB thickness + the short end that sticks out of the solder joint).
export function makePinRow(count, yTop, length = 5.5, above = 0) {
  const group = new THREE.Group();
  const total = length + above;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * PITCH;
    const spacer = mesh(SPACER_GEO, MAT.blackPlastic);
    spacer.position.set(x, yTop - 1.25, 0);
    spacer.userData.kind = 'spacer';
    const pin = mesh(pinGeo(total), MAT.gold);
    pin.userData.kind = 'pin';
    pin.position.set(x, yTop + (above - length) / 2, 0);
    group.add(spacer, pin);
  }
  return group;
}

const PAD_GEO = new THREE.RingGeometry(0.5, 0.95, 28);
const FILLET_GEO = new THREE.CylinderGeometry(0.34, 0.82, 0.6, 20);

// Solder joints (optional gold pad + shiny solder cone) on a PCB surface at y.
// flip = true puts the joint on the underside (for headers mounted pointing up).
export function makeSolderJoints(points, y, { pads = true, flip = false } = {}) {
  const group = new THREE.Group();
  const dir = flip ? -1 : 1;
  for (const [x, z] of points) {
    if (pads) {
      const pad = mesh(PAD_GEO, MAT.gold, { cast: false });
      pad.rotation.x = dir * -Math.PI / 2;
      pad.position.set(x, y + dir * 0.01, z);
      group.add(pad);
    }
    const fillet = mesh(FILLET_GEO, MAT.solder);
    fillet.userData.kind = 'solder';
    if (flip) fillet.rotation.x = Math.PI;
    fillet.position.set(x, y + dir * 0.3, z);
    group.add(fillet);
  }
  return group;
}

export const rowPoints = (count, fixed, axis = 'x') =>
  Array.from({ length: count }, (_, i) => {
    const v = (i - (count - 1) / 2) * PITCH;
    return axis === 'x' ? [v, fixed] : [fixed, v];
  });

// ---------------------------------------------------------------------------
// 2. ESP32-C3 SuperMini (procedural, 22.5 x 18 mm)
// Local frame: header pins centred on x = 0, rows at z = ±7.62, USB-C faces +X,
// PCB bottom at y = 0.
// ---------------------------------------------------------------------------
const ESP_TOP_LABELS = ['0', '1', '2', '3', '4', '3.3', 'G', '5V']; // cols 23 → 30 (row b)
const ESP_BOT_LABELS = ['21', '20', '10', '9', '8', '7', '6', '5']; // cols 23 → 30 (row f)

function makeEspSilkTexture(w, d, offsetX) {
  const S = 40;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * S);
  canvas.height = Math.round(d * S);
  const ctx = canvas.getContext('2d');
  const px = (x) => (x - offsetX + w / 2) * S;
  const pz = (z) => (z + d / 2) * S;

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(1.1 * S)}px "Helvetica Neue", Arial, sans-serif`;

  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * PITCH;
    ctx.fillText(ESP_TOP_LABELS[i], px(x), pz(-5.85));
    ctx.fillText(ESP_BOT_LABELS[i], px(x), pz(5.85));
  }

  // Button labels + board outline marks
  ctx.font = `700 ${Math.round(0.7 * S)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText('BOOT', px(3.6), pz(-2.25));
  ctx.fillText('RST', px(3.6), pz(2.25));
  ctx.font = `600 ${Math.round(0.85 * S)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.save();
  ctx.translate(px(-6.4), pz(0));
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('C3 SuperMini', 0, 0);
  ctx.restore();

  ctx.lineWidth = 0.12 * S;
  ctx.strokeRect(px(-5.6), pz(-3.0), 5.6 * S, 6.0 * S); // chip courtyard
  return canvasTexture(canvas);
}

function makeChipTopTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a2d33';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#7d828b';
  ctx.textAlign = 'center';
  ctx.font = '700 40px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('ESP32-C3', 128, 110);
  ctx.font = '600 30px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('FH4', 128, 156);
  ctx.beginPath();
  ctx.arc(34, 222, 10, 0, Math.PI * 2);
  ctx.fill();
  return canvasTexture(canvas);
}

function smd(group, w, h, d, x, z, bodyMat, endMat = MAT.tin, y = 1.0) {
  const body = mesh(new THREE.BoxGeometry(w * 0.6, h, d), bodyMat);
  body.position.set(x, y + h / 2, z);
  group.add(body);
  for (const s of [-1, 1]) {
    const cap = mesh(new THREE.BoxGeometry(w * 0.2, h * 1.02, d * 1.02), endMat);
    cap.position.set(x + s * w * 0.4, y + h / 2, z);
    group.add(cap);
  }
}

export function makeEsp32C3() {
  const group = new THREE.Group();
  const L = 22.52;
  const D = 18;
  const T = 1.0;
  const cx = 0.6; // board centre is shifted slightly toward the USB end

  const pcb = mesh(new RoundedBoxGeometry(L, T, D, 2, 0.35), pcbMaterial(0x16181d));
  pcb.position.set(cx, T / 2, 0);
  group.add(pcb);

  const silkW = L - 0.8;
  const silkD = D - 0.8;
  const silk = mesh(
    new THREE.PlaneGeometry(silkW, silkD),
    new THREE.MeshStandardMaterial({ map: makeEspSilkTexture(silkW, silkD, cx), transparent: true, roughness: 0.6 }),
    { cast: false }
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.set(cx, T + 0.006, 0);
  group.add(silk);

  // Pads + solder joints for the 16 header pins
  group.add(makeSolderJoints([...rowPoints(8, -7.62), ...rowPoints(8, 7.62)], T));

  // ESP32-C3 QFN with laser marking
  const chipTop = new THREE.MeshStandardMaterial({ map: makeChipTopTexture(), roughness: 0.38 });
  const chip = mesh(new THREE.BoxGeometry(5, 0.85, 5), [
    MAT.icBody, MAT.icBody, chipTop, MAT.icBody, MAT.icBody, MAT.icBody,
  ]);
  chip.position.set(-2.8, T + 0.425, 0);
  group.add(chip);

  // 40 MHz crystal (metal can) next to the chip
  const xtal = mesh(new RoundedBoxGeometry(3.2, 0.8, 2.5, 2, 0.2), MAT.tin);
  xtal.position.set(-2.8, T + 0.4, 4.4);
  group.add(xtal);

  // Ceramic chip antenna at the far end (red ceramic on purchased C3 SuperMini)
  smd(group, 2.0, 1.1, 5.4, -9.0, 0, new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.32 }));

  // LDO regulator (SOT-23-5)
  const ldo = mesh(new THREE.BoxGeometry(1.6, 1.0, 2.9), MAT.icBody);
  ldo.position.set(3.6, T + 0.5, 0);
  group.add(ldo);
  for (const s of [-1, 1]) {
    for (const z of [-0.95, 0, 0.95]) {
      if (s > 0 && z === 0) continue;
      const leg = mesh(new THREE.BoxGeometry(0.6, 0.15, 0.4), MAT.tin);
      leg.position.set(3.6 + s * 1.05, T + 0.08, z);
      group.add(leg);
    }
  }

  // BOOT / RST tactile buttons
  for (const z of [-4.0, 4.0]) {
    const base = mesh(new RoundedBoxGeometry(3.0, 0.9, 2.4, 2, 0.15), MAT.tin);
    base.position.set(3.6, T + 0.45, z);
    const cap = mesh(new RoundedBoxGeometry(1.5, 0.5, 1.1, 2, 0.2), MAT.whitePlastic);
    cap.position.set(3.6, T + 1.1, z);
    group.add(base, cap);
  }

  // Status LEDs (red = power, blue = GPIO8)
  const led = (color, z) => {
    const m = new THREE.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      clearcoat: 1,
    });
    smd(group, 1.6, 0.6, 0.8, 0.9, z, m, MAT.tin);
  };
  led(0xff3b30, -4.6);
  led(0x2f7bff, 4.6);

  // A few passives around the chip
  const passive = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.5 });
  for (const [x, z] of [[0.9, -2.5], [0.9, 2.5], [0.9, 0], [-6.0, -3.7], [-6.0, 3.7], [-6.0, 0]]) {
    smd(group, 1.0, 0.5, 0.5, x, z, passive);
  }

  // USB-C receptacle, overhanging the +X edge by ~1 mm
  const usbX = cx + L / 2 - 7.35 / 2 + 1.0;
  const shell = mesh(new RoundedBoxGeometry(7.35, 3.2, 8.94, 4, 1.4), MAT.tin);
  shell.position.set(usbX, T + 1.6, 0);
  const mouth = mesh(new RoundedBoxGeometry(0.4, 2.4, 8.1, 3, 1.0), MAT.blackPlastic, { cast: false });
  mouth.position.set(usbX + 7.35 / 2 - 0.17, T + 1.6, 0);
  const tongue = mesh(new THREE.BoxGeometry(0.45, 0.6, 6.4), MAT.blackPlastic, { cast: false });
  tongue.position.set(usbX + 7.35 / 2 - 0.1, T + 1.6, 0);
  group.add(shell, mouth, tongue);

  // Headers into b23..b30 / f23..f30 (short ends poke 1.2 mm through the PCB)
  const top = makePinRow(8, 0, 5.5, T + 1.2);
  top.position.z = -7.62;
  const bot = makePinRow(8, 0, 5.5, T + 1.2);
  bot.position.z = 7.62;
  group.add(top, bot);
  return group;
}

// ---------------------------------------------------------------------------
// Female Pin Header Socket (2.54 mm pitch, 8.5 mm black housing + through-hole legs)
// Housing sits from y = 0 to y = +8.5; legs extend `legLen` below y = 0.
// ---------------------------------------------------------------------------
export const FEMALE_HEADER_H = 8.5;

export function makeFemaleHeader(count, legLen = 3.0) {
  const group = new THREE.Group();
  const len = count * PITCH;
  const body = mesh(
    new RoundedBoxGeometry(len, FEMALE_HEADER_H, 2.5, 2, 0.18),
    MAT.blackPlastic
  );
  body.position.y = FEMALE_HEADER_H / 2;
  group.add(body);

  const holeMat = new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.9 });
  const holeGeo = new THREE.BoxGeometry(0.95, 0.25, 0.95);
  const legGeo = pinGeo(legLen);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * PITCH;
    const hole = mesh(holeGeo, holeMat, { cast: false });
    hole.position.set(x, FEMALE_HEADER_H - 0.08, 0);
    const leg = mesh(legGeo, MAT.gold);
    leg.position.set(x, -legLen / 2, 0);
    group.add(hole, leg);
  }
  return group;
}

// ---------------------------------------------------------------------------
// 3. 0.96" ST7735 IPS LCD (30 x 24 mm, black PCB, 8 pins: GND..BLK, 4 M2 holes)
// pinsAtTop = true  -> matches real PCB upright: pins along -Z (top), FPC on -X
// pinsAtTop = false -> pins along +Z (bottom, used in breadboard mode)
// ---------------------------------------------------------------------------
const LCD_PIN_LABELS = ['GND', 'VCC', 'SCL', 'SDA', 'RES', 'DC', 'CS', 'BLK'];

function makeLcdSilkTexture(w, d, pinsAtTop) {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = Math.round(w * S);
  c.height = Math.round(d * S);
  const ctx = c.getContext('2d');
  const px = (x) => (x + w / 2) * S;
  const pz = (z) => (z + d / 2) * S;

  // 4 corner M2 mounting holes (silver ring + dark hole)
  for (const sx of [-12.5, 12.5]) {
    for (const sz of [-9.5, 9.5]) {
      ctx.fillStyle = '#d4d8de';
      ctx.beginPath();
      ctx.arc(px(sx), pz(sz), 1.65 * S, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d0f13';
      ctx.beginPath();
      ctx.arc(px(sx), pz(sz), 1.0 * S, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pin labels next to the 8 header pads
  const pinLabelZ = pinsAtTop ? -7.4 : 7.4;
  ctx.fillStyle = '#f1f5f9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(0.95 * S)}px "Helvetica Neue", Arial, sans-serif`;
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * PITCH;
    ctx.fillText(LCD_PIN_LABELS[i], px(x), pz(pinLabelZ));
  }

  // Bottom/opposite edge spec marking (matches purchased black PCB)
  const specZ = pinsAtTop ? 9.8 : -9.8;
  ctx.font = `700 ${Math.round(1.35 * S)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText('0.96"80x160(RGB)IPS', px(0), pz(specZ));
  return canvasTexture(c);
}

export function makeLCDModule({ pinsAtTop = false } = {}) {
  const group = new THREE.Group();
  const pinZ = pinsAtTop ? -10.2 : 10.2;
  const glassZ = pinsAtTop ? 1.1 : -1.1;

  // Purchased 0.96 TFT black 8P: 30 x 24 x 1.6 mm matte black PCB
  const pcb = mesh(new RoundedBoxGeometry(30, 1.6, 24, 2, 0.5), pcbMaterial(0x16181d));
  pcb.position.set(0, 0, 0);
  group.add(pcb);

  const silk = mesh(
    new THREE.PlaneGeometry(29.4, 23.4),
    new THREE.MeshStandardMaterial({ map: makeLcdSilkTexture(29.4, 23.4, pinsAtTop), transparent: true, roughness: 0.55 }),
    { cast: false }
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.y = 0.815;
  group.add(silk);

  // Amber FPC ribbon folded along the left (-X) edge of the glass
  const fpc = mesh(
    new RoundedBoxGeometry(2.2, 0.45, 11.2, 2, 0.15),
    new THREE.MeshStandardMaterial({ color: 0xb4691e, roughness: 0.4, metalness: 0.15 })
  );
  fpc.position.set(-13.4, 1.05, glassZ);
  group.add(fpc);

  // Glossy glass bezel (24.5 x 14.2 mm)
  const bezel = mesh(
    new RoundedBoxGeometry(24.8, 1.6, 14.4, 2, 0.35),
    new THREE.MeshPhysicalMaterial({ color: 0x0b0d11, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 })
  );
  bezel.position.set(0.6, 1.5, glassZ);
  group.add(bezel);

  // Upright 160x80 landscape canvas (640 x 320 px)
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 320;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#e9f4ff');
  bg.addColorStop(1, '#d4ebff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 320);
  ctx.fillStyle = '#b9e3a8';
  ctx.fillRect(0, 232, 640, 88);

  // Cute pet centered horizontally
  ctx.fillStyle = '#fff5dc';
  ctx.beginPath();
  ctx.arc(276, 122, 26, 0, Math.PI * 2);
  ctx.arc(364, 122, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8a5c2';
  ctx.beginPath();
  ctx.arc(276, 122, 14, 0, Math.PI * 2);
  ctx.arc(364, 122, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff5dc';
  ctx.beginPath();
  ctx.ellipse(320, 178, 66, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#191f28';
  ctx.beginPath();
  ctx.arc(294, 170, 8, 0, Math.PI * 2);
  ctx.arc(346, 170, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(320, 192, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#191f28';
  ctx.beginPath();
  ctx.ellipse(320, 188, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4e5968';
  ctx.font = '700 24px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('Lv.3', 28, 44);
  ctx.textAlign = 'right';
  ctx.fillText('160×80 IPS', 612, 44);

  const screenTex = canvasTexture(c);
  const screen = mesh(
    new THREE.PlaneGeometry(21.7, 10.85),
    new THREE.MeshStandardMaterial({
      map: screenTex,
      emissiveMap: screenTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.08,
    }),
    { cast: false }
  );
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(0.6, 2.31, glassZ);
  group.add(screen);

  const pins = makePinRow(8, -0.8, 5.2, 1.6 + 1.2);
  pins.position.set(0, 0, pinZ);
  group.add(pins, makeSolderJoints(rowPoints(8, pinZ), 0.8));
  return group;
}

// ---------------------------------------------------------------------------
// Tact switch: only the diagonal legs (j·h, e.g. j1-h6) go into the board; the other
// two are bent outward so the switch is not shorted. Fold the (-x,-z) and (+x,+z) legs.
// ---------------------------------------------------------------------------
const TACT_BODY_BOTTOM = 2.96; // model-space height where the legs leave the body

export function foldTactLegs(holder) {
  holder.updateMatrixWorld(true);
  const legs = [];
  holder.traverse((o) => {
    if (!o.isMesh || o.material !== MAT.tin) return;
    const box = new THREE.Box3().setFromObject(o);
    if (box.max.y < TACT_BODY_BOTTOM + 0.5) legs.push({ mesh: o, center: box.getCenter(new THREE.Vector3()) });
  });
  for (const { mesh: leg, center } of legs) {
    if (Math.sign(center.x) !== Math.sign(center.z)) continue; // keep j1 (-x,+z) and h6 (+x,-z)
    const pivot = new THREE.Group();
    pivot.position.set(center.x, TACT_BODY_BOTTOM, center.z);
    holder.add(pivot);
    holder.updateMatrixWorld(true);
    pivot.attach(leg);
    pivot.rotation.z = center.x > 0 ? Math.PI / 2 : -Math.PI / 2; // swing the leg outward
  }
}

// ---------------------------------------------------------------------------
// Build every part. Each part group keeps userData.baseY for the drop-in animation.
// ---------------------------------------------------------------------------
export async function buildParts() {
  const [mpuModel, lcdModel, tactModel, buzModel] = await Promise.all([
    loadGLB('./models/mpu6050_gy521.glb'),
    loadGLB('./models/st7735s_096.glb'),
    loadGLB('./models/tact_12x12.glb'),
    loadGLB('./models/buzzer_mh_fmd.glb'),
  ]);

  const parts = {};

  // 1. Breadboard
  parts.breadboard = makeBreadboard();

  // 2. ESP32-C3 SuperMini
  const espGroup = new THREE.Group();
  espGroup.add(makeEsp32C3());
  applyTransform(espGroup, 'esp32');
  parts.esp32 = espGroup;

  // 3. GY-521 MPU-6050 (CAD model + 8-pin header into a14..a21)
  const mpuGroup = new THREE.Group();
  if (mpuModel) mpuGroup.add(mpuModel);
  const mpuPins = makePinRow(8, 0, 5.5, 1.0 + 1.2); // GY-521 PCB is 1.0 mm thick
  mpuPins.rotation.y = Math.PI / 2;
  mpuPins.position.set(-6.5, 0, 0);
  mpuGroup.add(mpuPins);
  if (mpuModel) mpuGroup.add(makeSolderJoints(rowPoints(8, -6.5, 'z'), 1.0, { pads: false }));
  applyTransform(mpuGroup, 'mpu6050');
  parts.mpu6050 = mpuGroup;

  // 4. ST7735S LCD
  const lcdGroup = new THREE.Group();
  lcdGroup.add(lcdModel || makeLCDModule());
  applyTransform(lcdGroup, 'lcd');
  parts.lcd = lcdGroup;

  // 5. 3x 12x12mm tactile switches (C, B, A)
  const buttonsGroup = new THREE.Group();
  for (const key of ['btnC', 'btnB', 'btnA']) {
    const holder = new THREE.Group();
    if (tactModel) {
      holder.add(tactModel.clone(true));
      foldTactLegs(holder);
    } else {
      const body = mesh(new RoundedBoxGeometry(12, 4.5, 12, 2, 0.6), MAT.blackPlastic);
      body.position.y = 2.25;
      holder.add(body);
    }
    applyTransform(holder, key);
    buttonsGroup.add(holder);
  }
  parts.buttons = buttonsGroup;

  // 6. MH-FMD active buzzer module resting on the desk beside the board.
  // Upright 3-pin header: spacer on top of the PCB, solder joints underneath.
  const buzGroup = new THREE.Group();
  const buzPcb = mesh(new RoundedBoxGeometry(15, 1.6, 20, 2, 0.5), pcbMaterial(0x1d4ed8));
  buzPcb.position.set(26.46, BUZZER_PCB_Y + 0.8, -42);
  buzGroup.add(buzPcb);
  const buzPins = makePinRow(3, BUZZER_HEADER_TOP, BUZZER_HEADER_TOP, 5.8); // stubs rest on the desk
  buzPins.position.set(26.46, 0, -34.5);
  const buzJoints = makeSolderJoints(rowPoints(3, -34.5), BUZZER_PCB_Y, { flip: true });
  buzJoints.position.x = 26.46;
  buzGroup.add(buzPins, buzJoints);
  if (buzModel) {
    const normBuz = normalizeModel(buzModel, [-Math.PI / 2, 0, 0]);
    normBuz.position.set(26.46, BUZZER_PCB_Y + 1.6, -42.0);
    buzGroup.add(normBuz);
  }
  parts.buzzer = buzGroup;

  for (const p of Object.values(parts)) p.userData.baseY = p.position.y;
  return parts;
}

// ---------------------------------------------------------------------------
// Jumper wire: Dupont housings at both ends + smooth PVC tube
// ---------------------------------------------------------------------------
const HOUSING_GEO = new RoundedBoxGeometry(2.3, 6.2, 2.3, 2, 0.32);

export function createWireMesh(wire) {
  const group = new THREE.Group();
  const [x1, y1, z1] = holePos(wire.from);
  const [x2, y2, z2] = holePos(wire.to);
  const pStart = new THREE.Vector3(x1, y1, z1);
  const pEnd = new THREE.Vector3(x2, y2, z2);
  const h = wire.arc || 16;

  const housingMat = new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.5, transparent: true });
  const h1 = mesh(HOUSING_GEO, housingMat);
  h1.position.set(x1, y1 + 3.1, z1);
  const h2 = mesh(HOUSING_GEO, housingMat);
  h2.position.set(x2, y2 + 3.1, z2);

  const lift1 = new THREE.Vector3(x1, y1 + 6.2, z1);
  const lift2 = new THREE.Vector3(x2, y2 + 6.2, z2);
  const top = Math.max(y1, y2) + h;
  const mid1 = new THREE.Vector3(THREE.MathUtils.lerp(x1, x2, 0.25), top, THREE.MathUtils.lerp(z1, z2, 0.25));
  const mid2 = new THREE.Vector3(THREE.MathUtils.lerp(x1, x2, 0.75), top, THREE.MathUtils.lerp(z1, z2, 0.75));

  const curve = new THREE.CatmullRomCurve3([lift1, mid1, mid2, lift2], false, 'centripetal');
  const tubeGeo = new THREE.TubeGeometry(curve, 120, 0.72, 16, false);
  const baseColor = WIRE_COLORS[wire.color]?.hex ?? 0x94a3b8;
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
    emissive: baseColor,
    emissiveIntensity: 0,
    transparent: true,
  });
  const tube = mesh(tubeGeo, tubeMat);

  group.add(h1, h2, tube);
  group.userData = {
    wire,
    tubeMat,
    housingMat,
    tube,
    housings: [h1, h2],
    indexCount: tubeGeo.index.count,
    pStart,
    pEnd,
  };
  return group;
}

// Reveal progress 0..1: the tube grows from the start hole, then the end housing appears
export function setWireReveal(wireGroup, t) {
  const { tube, housings, indexCount } = wireGroup.userData;
  const clamped = Math.min(1, Math.max(0, t));
  const count = Math.floor((indexCount / 6) * clamped) * 6;
  tube.geometry.setDrawRange(0, clamped >= 1 ? Infinity : count);
  housings[1].visible = clamped >= 1;
}

export function setWireStyle(wireGroup, { opacity = 1, glow = 0 }) {
  const { tubeMat, housingMat } = wireGroup.userData;
  tubeMat.opacity = opacity;
  housingMat.opacity = opacity;
  tubeMat.depthWrite = opacity > 0.99;
  housingMat.depthWrite = opacity > 0.99;
  tubeMat.emissiveIntensity = glow;
}

// Pulsing ring beacon to highlight the exact start/end holes of the current wire
export function createPinBeacon(colorHex) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.9, 40),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 3.2, 40),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.25, depthWrite: false })
  );
  halo.rotation.x = -Math.PI / 2;
  group.add(ring, halo);
  group.userData = { ring, halo };
  group.visible = false;
  return group;
}
