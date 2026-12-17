import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WIRE_COLORS } from '../data/wiring.js';
import {
  PERF_D,
  PERF_T,
  PERF_TOP,
  PERF_W,
  PERF_Y,
  PITCH,
  pColX,
  pRowZ,
  perfHolePos,
} from '../data/perfboard.js';
import {
  FEMALE_HEADER_H,
  MAT,
  canvasTexture,
  foldTactLegs,
  loadGLB,
  makeEsp32C3,
  makeFemaleHeader,
  makeLCDModule,
  makePinRow,
  makeSolderJoints,
  mesh,
  normalizeModel,
  pcbMaterial,
  rowPoints,
} from './parts.js';

// ---------------------------------------------------------------------------
// 1. 5x7 cm Blue Double-Sided FR-4 Perfboard (50 x 70 x 1.6 mm, 18 x 24 holes)
// ---------------------------------------------------------------------------
function makePerfboardTexture(side = 'front') {
  const S = 24;
  const W = Math.round(PERF_W * S);
  const H = Math.round(PERF_D * S);
  // On the back face (rotated +PI/2 around X), local +Z maps to -v, so mirror Z in canvas
  // while keeping text upright and readable!
  const px = (x) => (x + PERF_W / 2) * S;
  const pz = (z) => (side === 'back' ? (-z + PERF_D / 2) * S : (z + PERF_D / 2) * S);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');

  // Deep blue FR-4 solder mask
  c.fillStyle = '#154d9e';
  c.fillRect(0, 0, W, H);

  // Subtle fiberglass weave tint
  c.strokeStyle = 'rgba(255,255,255,0.04)';
  c.lineWidth = 1;
  for (let x = 0; x < W; x += 6) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }

  // White silkscreen border
  c.strokeStyle = 'rgba(255,255,255,0.75)';
  c.lineWidth = 0.25 * S;
  c.strokeRect(1.5 * S, 1.5 * S, (PERF_W - 3) * S, (PERF_D - 3) * S);

  // 4 corner M2 mounting holes
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mx = px(sx * 22);
      const mz = pz(sz * 32);
      c.fillStyle = '#d9dce0';
      c.beginPath();
      c.arc(mx, mz, 1.85 * S, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#141820';
      c.beginPath();
      c.arc(mx, mz, 1.1 * S, 0, Math.PI * 2);
      c.fill();
    }
  }

  // 18 x 24 plated through-hole pads
  for (let col = 1; col <= 18; col++) {
    for (let row = 1; row <= 24; row++) {
      const x = px(pColX(col));
      const z = pz(pRowZ(row));
      c.fillStyle = '#d7dbe0';
      c.beginPath();
      c.arc(x, z, 0.92 * S, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#151a24';
      c.beginPath();
      c.arc(x, z, 0.48 * S, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Column & row numbers
  c.fillStyle = 'rgba(255,255,255,0.88)';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${Math.round(1.05 * S)}px "Helvetica Neue", Arial, sans-serif`;
  for (let col = 1; col <= 18; col++) {
    if (col === 1 || col % 5 === 0 || col === 18) {
      c.fillText(String(col), px(pColX(col)), pz(pRowZ(1) - 2.1));
      c.fillText(String(col), px(pColX(col)), pz(pRowZ(24) + 2.1));
    }
  }
  for (let row = 1; row <= 24; row++) {
    if (row === 1 || row % 5 === 0 || row === 24) {
      c.fillText(String(row), px(pColX(1) - 2.2), pz(pRowZ(row)));
      c.fillText(String(row), px(pColX(18) + 2.2), pz(pRowZ(row)));
    }
  }

  // Side label
  c.font = `700 ${Math.round(1.3 * S)}px "Helvetica Neue", Arial, sans-serif`;
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.fillText(side === 'front' ? '5x7cm FRONT' : '5x7cm BACK', px(0), pz(33.2));

  return canvasTexture(canvas);
}

function makePerfboard() {
  const group = new THREE.Group();
  const body = mesh(new RoundedBoxGeometry(PERF_W, PERF_T, PERF_D, 2, 0.6), pcbMaterial(0x154d9e));
  body.position.y = PERF_Y + PERF_T / 2;
  group.add(body);

  const topTex = makePerfboardTexture('front');
  const top = mesh(
    new THREE.PlaneGeometry(PERF_W - 0.8, PERF_D - 0.8),
    new THREE.MeshPhysicalMaterial({ map: topTex, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
    { cast: false }
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = PERF_TOP + 0.015;
  group.add(top);

  const botTex = makePerfboardTexture('back');
  const bot = mesh(
    new THREE.PlaneGeometry(PERF_W - 0.8, PERF_D - 0.8),
    new THREE.MeshPhysicalMaterial({ map: botTex, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
    { cast: false }
  );
  bot.rotation.x = Math.PI / 2;
  bot.position.y = PERF_Y - 0.015;
  group.add(bot);

  return group;
}

// ---------------------------------------------------------------------------
// 2. 6x6 mm Tactile Switch (for A & C buttons)
// ---------------------------------------------------------------------------
function makeTact6x6(totalHeight = 7.5) {
  const group = new THREE.Group();
  const bodyH = 3.5;
  const body = mesh(new RoundedBoxGeometry(6.0, bodyH, 6.0, 2, 0.3), MAT.blackPlastic);
  body.position.y = bodyH / 2;
  group.add(body);

  const cover = mesh(new RoundedBoxGeometry(5.6, 0.35, 5.6, 2, 0.15), MAT.tin);
  cover.position.y = bodyH + 0.12;
  group.add(cover);

  // Corner brass rivets
  for (const sx of [-2.2, 2.2]) {
    for (const sz of [-2.2, 2.2]) {
      const r = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.45, 12), MAT.blackPlastic);
      r.position.set(sx, bodyH + 0.18, sz);
      group.add(r);
    }
  }

  // Round black plunger
  const stemH = Math.max(1.2, totalHeight - bodyH);
  const plunger = mesh(new THREE.CylinderGeometry(1.75, 1.75, stemH, 20), MAT.blackPlastic);
  plunger.position.y = bodyH + stemH / 2;
  group.add(plunger);

  // 4 legs going into perfboard holes (2.54 mm pitch: 2 holes wide = 5.08, 1 hole deep = 2.54)
  const legGeo = new THREE.BoxGeometry(0.45, 3.2, 0.7);
  for (const sx of [-PITCH, PITCH]) {
    for (const sz of [-PITCH / 2, PITCH / 2]) {
      const leg = mesh(legGeo, MAT.tin);
      leg.position.set(sx, -1.2, sz);
      group.add(leg);
    }
  }
  return group;
}

// ---------------------------------------------------------------------------
// 3. TP4056 USB-C LiPo Charger Module (26 x 17 x 4 mm, 6-pin with silkscreen)
// ---------------------------------------------------------------------------
function makeTP4056Silk(L, W) {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = Math.round(L * S);
  c.height = Math.round(W * S);
  const ctx = c.getContext('2d');
  const px = (x) => (x + L / 2) * S;
  const pz = (z) => (z + W / 2) * S;

  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(1.55 * S)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('TP4056', px(-1.5), pz(-6.2));

  // Pad labels right beside the 4 gold pads at +X edge (note: TP4056 is flipped 180° around X on back)
  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(1.35 * S)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText('OUT+', px(L / 2 - 3.0), pz(6.8));
  ctx.fillText('B+', px(L / 2 - 3.0), pz(3.5));
  ctx.fillText('B−', px(L / 2 - 3.0), pz(-3.5));
  ctx.fillText('OUT−', px(L / 2 - 3.0), pz(-6.8));
  return canvasTexture(c);
}

function makeTP4056() {
  const group = new THREE.Group();
  const L = 26;
  const W = 17;
  const T = 1.6;

  const pcb = mesh(new RoundedBoxGeometry(L, T, W, 2, 0.4), pcbMaterial(0x1b5fae));
  pcb.position.y = T / 2;
  group.add(pcb);

  const silk = mesh(
    new THREE.PlaneGeometry(L - 0.6, W - 0.6),
    new THREE.MeshStandardMaterial({ map: makeTP4056Silk(L - 0.6, W - 0.6), transparent: true, roughness: 0.6 }),
    { cast: false }
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.y = T + 0.012;
  group.add(silk);

  // USB-C port on -X edge (overhanging ~1 mm)
  const usbShell = mesh(new RoundedBoxGeometry(7.35, 3.2, 8.94, 4, 1.4), MAT.tin);
  usbShell.position.set(-L / 2 + 3.0, T + 1.6, 0);
  const usbMouth = mesh(new RoundedBoxGeometry(0.4, 2.3, 8.0, 3, 1.0), MAT.blackPlastic, { cast: false });
  usbMouth.position.set(-L / 2 - 0.55, T + 1.6, 0);
  group.add(usbShell, usbMouth);

  // Main TP4056 IC (SOP-8) + DW01A + 8205A protection ICs
  const tpIc = mesh(new THREE.BoxGeometry(5.0, 1.4, 4.0), MAT.icBody);
  tpIc.position.set(-1.5, T + 0.7, 0);
  const dwIc = mesh(new THREE.BoxGeometry(2.9, 1.1, 1.8), MAT.icBody);
  dwIc.position.set(4.0, T + 0.55, -2.2);
  const mosIc = mesh(new THREE.BoxGeometry(2.9, 1.1, 2.8), MAT.icBody);
  mosIc.position.set(4.0, T + 0.55, 2.5);
  group.add(tpIc, dwIc, mosIc);

  // Charging status LEDs (red + blue)
  const redLed = mesh(
    new THREE.BoxGeometry(1.6, 0.7, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff3b30, emissiveIntensity: 0.4 })
  );
  redLed.position.set(-5.0, T + 0.35, -5.8);
  const blueLed = mesh(
    new THREE.BoxGeometry(1.6, 0.7, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x2f7bff, emissive: 0x2f7bff, emissiveIntensity: 0.4 })
  );
  blueLed.position.set(-5.0, T + 0.35, 5.8);
  group.add(redLed, blueLed);

  // 4 output/battery solder pads on +X edge (OUT+, B+, B-, OUT-)
  const padGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.16, 16);
  for (const z of [-6.8, -3.5, 3.5, 6.8]) {
    const pad = mesh(padGeo, MAT.gold, { cast: false });
    pad.position.set(L / 2 - 1.5, T + 0.08, z);
    group.add(pad);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 4. Slide Power Switch (SS-12D00G3, 8.5 x 4.0 x 3.5 mm) with visible solder pins
// ---------------------------------------------------------------------------
function makeSlideSwitch() {
  const group = new THREE.Group();
  const housing = mesh(new RoundedBoxGeometry(8.5, 3.5, 4.0, 2, 0.25), MAT.tin);
  housing.position.y = 1.75;
  group.add(housing);

  // Black sliding knob (after rotation.x = PI, local -Z points +Z out the bottom edge!)
  const knob = mesh(new RoundedBoxGeometry(2.4, 2.2, 4.2, 2, 0.25), MAT.blackPlastic);
  knob.position.set(-1.2, 1.75, -3.8);
  group.add(knob);

  // 3 clearly visible brass solder pins (after rotation.x = PI, local +Z points -Z inward!)
  const pinGeo = new THREE.BoxGeometry(0.7, 0.7, 3.4);
  for (const x of [-PITCH, 0, PITCH]) {
    const pin = mesh(pinGeo, MAT.gold);
    pin.position.set(x, 1.4, 3.2);
    group.add(pin);
  }
  return group;
}

// ---------------------------------------------------------------------------
// 5. 3.7V LiPo Battery 503035 (500mAh, 35 x 30 x 5 mm)
// ---------------------------------------------------------------------------
function makeBatteryTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');

  // Silver foil pouch gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 440);
  grad.addColorStop(0, '#dfe4ea');
  grad.addColorStop(0.5, '#f1f4f8');
  grad.addColorStop(1, '#cfd6df');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 440);

  // Amber Kapton tape strip at bottom (+Z end where leads exit)
  ctx.fillStyle = 'rgba(217, 138, 24, 0.72)';
  ctx.fillRect(0, 385, 512, 55);

  ctx.fillStyle = '#4e5968';
  ctx.textAlign = 'center';
  ctx.font = '700 38px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('LiPo 503035', 256, 165);
  ctx.font = '600 30px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('3.7V  500mAh', 256, 220);
  ctx.font = '500 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#6b7684';
  ctx.fillText('1.85Wh · PCM 보호회로 내장', 256, 275);
  return canvasTexture(canvas);
}

function makeLiPoBattery() {
  const group = new THREE.Group();
  const foilMat = new THREE.MeshStandardMaterial({ color: 0xd8dee6, metalness: 0.78, roughness: 0.3 });
  const labelMat = new THREE.MeshStandardMaterial({
    map: makeBatteryTexture(),
    metalness: 0.55,
    roughness: 0.35,
  });

  const pouch = mesh(new RoundedBoxGeometry(30, 5.0, 35, 3, 1.2), foilMat);
  group.add(pouch);

  // Printed label on bottom (-Y, visible when viewing from back)
  const label = mesh(new THREE.PlaneGeometry(27.5, 32.5), labelMat, { cast: false });
  label.rotation.x = Math.PI / 2;
  label.position.y = -2.52;
  group.add(label);

  // Protection board edge wrapped in Kapton tape
  const kapton = mesh(
    new RoundedBoxGeometry(28.5, 4.2, 3.2, 2, 0.5),
    new THREE.MeshPhysicalMaterial({ color: 0xd98a18, roughness: 0.25, clearcoat: 0.8 })
  );
  kapton.position.set(0, 0, 16.5);
  group.add(kapton);

  return group;
}

// ---------------------------------------------------------------------------
// 6. MH-FMD High-Level Active Buzzer (32 x 13 x 11 mm, 高电平触发, VCC / I/O / GND)
// ---------------------------------------------------------------------------
function makeBuzzerSilk() {
  const S = 32;
  const W = 13;
  const L = 32;
  const c = document.createElement('canvas');
  c.width = Math.round(W * S);
  c.height = Math.round(L * S);
  const ctx = c.getContext('2d');
  const px = (x) => (x + W / 2) * S;
  const pz = (z) => (z + L / 2) * S;

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(1.4 * S)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText('MH-FMD', px(0), pz(-4.2));
  ctx.font = `700 ${Math.round(1.15 * S)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText('HIGH', px(0), pz(-6.4));

  // Pin labels matching purchased module: VCC (left) · I/O (middle) · GND (right)
  ctx.font = `700 ${Math.round(1.05 * S)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText('VCC', px(-2.54), pz(-9.0));
  ctx.fillText('I/O', px(0), pz(-9.0));
  ctx.fillText('GND', px(2.54), pz(-9.0));
  return canvasTexture(c);
}

function makeBuzzerSealTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('REMOVE', 128, 92);
  ctx.fillText('SEAL', 128, 122);
  ctx.font = '600 18px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('AFTER WASHING', 128, 152);
  ctx.font = '700 28px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('+', 190, 92);
  return canvasTexture(c);
}

function makePerfBuzzer(buzModel) {
  const group = new THREE.Group();
  const pcb = mesh(new RoundedBoxGeometry(13, 1.6, 32, 2, 0.5), pcbMaterial(0x1d4ed8));
  pcb.position.y = 0.8;
  group.add(pcb);

  const silk = mesh(
    new THREE.PlaneGeometry(12.6, 31.4),
    new THREE.MeshStandardMaterial({ map: makeBuzzerSilk(), transparent: true, roughness: 0.55 }),
    { cast: false }
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.y = 1.615;
  group.add(silk);

  if (buzModel) {
    const norm = normalizeModel(buzModel.clone(true), [-Math.PI / 2, 0, 0]);
    norm.position.set(0, 1.6, 5.5);
    group.add(norm);
  } else {
    const cyl = mesh(new THREE.CylinderGeometry(6, 6, 9.5, 24), MAT.blackPlastic);
    cyl.position.set(0, 1.6 + 4.75, 5.5);
    group.add(cyl);
  }

  // Iconic white circular "REMOVE SEAL AFTER WASHING" sticker on top of active buzzer
  const seal = mesh(
    new THREE.CircleGeometry(5.1, 28),
    new THREE.MeshStandardMaterial({ map: makeBuzzerSealTexture(), roughness: 0.65 }),
    { cast: false }
  );
  seal.rotation.x = -Math.PI / 2;
  seal.position.set(0, 1.6 + 9.55, 5.5);
  group.add(seal);

  // 3-pin header near the -Z end (VCC / I/O / GND)
  const pins = makePinRow(3, 4.1, 4.1, 3.5);
  pins.position.set(0, 0, -11.5);
  group.add(pins);

  return group;
}

// ---------------------------------------------------------------------------
// Build all perfboard assembly parts
// ---------------------------------------------------------------------------
export async function buildPerfParts() {
  const [mpuModel, lcdModel, tactModel, buzModel] = await Promise.all([
    loadGLB('./models/mpu6050_gy521.glb'),
    loadGLB('./models/st7735s_096.glb'),
    loadGLB('./models/tact_12x12.glb'),
    loadGLB('./models/buzzer_mh_fmd.glb'),
  ]);

  const parts = {};

  // 1. 5x7 blue perfboard
  parts.perfboard = makePerfboard();

  // 2. Front Tummy: 0.96" ST7735 Black IPS LCD (30x24mm, upright, 8 pins along top edge at cols 6..13, row 11)
  const lcdGroup = new THREE.Group();
  lcdGroup.add(makeLCDModule({ pinsAtTop: true }));
  lcdGroup.position.set((pColX(6) + pColX(13)) / 2, PERF_TOP + 3.3, pRowZ(11) + 10.2);
  parts.lcd = lcdGroup;

  // 3. Front Buttons: 3x 12x12mm Tactile Switches matching Dianaping Magic Pact STL!
  //    - Top Center (Power/Magic): cols 7..12, rows 6..7 (X = 0.0, Z = -15.24)
  //    - Bottom Left (A - Select): cols 2..7, rows 21..23 (X = -12.70, Z = +24.13)
  //    - Bottom Right (C - Confirm): cols 12..17, rows 21..23 (X = +12.70, Z = +24.13)
  const makeTact12 = () => {
    const g = new THREE.Group();
    if (tactModel) {
      g.add(tactModel.clone(true));
      foldTactLegs(g);
    } else {
      const body = mesh(new RoundedBoxGeometry(12, 4.5, 12, 2, 0.6), MAT.blackPlastic);
      body.position.y = 2.25;
      const stem = mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.8, 20), MAT.blackPlastic);
      stem.position.y = 5.9;
      g.add(body, stem);
    }
    return g;
  };

  const buttonsGroup = new THREE.Group();
  const chestZ = (pRowZ(6) + pRowZ(7)) / 2;
  const footZ = pRowZ(22); // Exact center of rows 21..23 (+24.13 mm)

  const btnA = makeTact12();
  btnA.position.set((pColX(2) + pColX(7)) / 2, PERF_TOP - 2.16, footZ);
  buttonsGroup.add(btnA);

  const btnB = makeTact12();
  btnB.position.set((pColX(7) + pColX(12)) / 2, PERF_TOP - 2.16, chestZ);
  buttonsGroup.add(btnB);

  const btnC = makeTact12();
  btnC.position.set((pColX(12) + pColX(17)) / 2, PERF_TOP - 2.16, footZ);
  buttonsGroup.add(btnC);
  parts.buttons = buttonsGroup;

  // 4. Back Female Header Sockets (3x 8-pin: ESP32 rows 10 & 16, MPU-6050 row 10)
  //    Shown as its own clear step so you solder the sockets & all wires BEFORE plugging in the boards!
  const socketsGroup = new THREE.Group();
  const espX = (pColX(10) + pColX(17)) / 2;
  const mpuX = (pColX(2) + pColX(9)) / 2;
  for (const row of [10, 16]) {
    const sock = makeFemaleHeader(8, 3.0);
    sock.rotation.x = Math.PI;
    sock.position.set(espX, PERF_Y, pRowZ(row));
    socketsGroup.add(sock);
  }
  const mpuSock = makeFemaleHeader(8, 3.0);
  mpuSock.rotation.x = Math.PI;
  mpuSock.position.set(mpuX, PERF_Y, pRowZ(10));
  socketsGroup.add(mpuSock);
  parts.sockets = socketsGroup;

  // 5. Back Mid-Right: ESP32-C3 SuperMini (plugs into the 2x 8-pin sockets at the end!)
  const espGroup = new THREE.Group();
  const espInner = makeEsp32C3();
  espInner.rotation.x = Math.PI;
  espInner.position.set(espX, PERF_Y - FEMALE_HEADER_H - 2.5, (pRowZ(10) + pRowZ(16)) / 2);
  espGroup.add(espInner);
  parts.esp32 = espGroup;

  // 6. Back Mid-Left: GY-521 MPU-6050 (plugs into the 8-pin socket at the end!)
  const mpuGroup = new THREE.Group();
  const mpuHolder = new THREE.Group();
  if (mpuModel) mpuHolder.add(mpuModel.clone(true));
  const mpuPins = makePinRow(8, 0, 5.5, 2.2);
  mpuPins.rotation.y = Math.PI / 2;
  mpuPins.position.set(-6.5, 0, 0);
  mpuHolder.add(mpuPins);
  if (mpuModel) mpuHolder.add(makeSolderJoints(rowPoints(8, -6.5, 'z'), 1.0, { pads: false }));
  mpuHolder.rotation.set(Math.PI, -Math.PI / 2, 0);
  mpuHolder.position.set(mpuX, PERF_Y - FEMALE_HEADER_H - 2.5, pRowZ(10) + 6.5);
  mpuGroup.add(mpuHolder);
  parts.mpu6050 = mpuGroup;

  // 7. Back Top: MH-FMD High-Level Buzzer (horizontal 32 x 13 mm at Z = -26.5, clear of row 6..7 top button pins!)
  const buzGroup = new THREE.Group();
  const buzInner = makePerfBuzzer(buzModel);
  buzInner.rotation.set(Math.PI, Math.PI / 2, 0);
  buzGroup.add(buzInner);
  buzGroup.position.set(0, PERF_Y - 1.8, -26.5);
  parts.buzzer = buzGroup;

  // 7. Back Bottom-Center: TP4056 USB-C (vertical, USB-C facing +Z bottom between feet) + Right Slide Switch
  const powerGroup = new THREE.Group();
  const tp = makeTP4056();
  tp.rotation.set(Math.PI, -Math.PI / 2, 0);
  tp.position.set(0, PERF_Y - 1.8, 22.0);
  powerGroup.add(tp);

  const sw = makeSlideSwitch();
  sw.rotation.set(Math.PI, Math.PI / 2, 0);
  sw.position.set(pColX(17), PERF_Y - 0.2, pRowZ(20));
  powerGroup.add(sw);
  parts.power = powerGroup;

  // 8. Back Final Layer: 3.7V LiPo Battery 503035 (clears 8.5mm female header stack!)
  const batGroup = new THREE.Group();
  batGroup.add(makeLiPoBattery());
  batGroup.position.set(0, PERF_Y - 19.0, -2.5);
  parts.battery = batGroup;

  for (const p of Object.values(parts)) p.userData.baseY = p.position.y;
  return parts;
}

// ---------------------------------------------------------------------------
// Soldered silicone wire (thin 30AWG PVC tube + shiny solder blobs at ends)
// ---------------------------------------------------------------------------
const BLOB_GEO = new THREE.SphereGeometry(0.85, 14, 12);

export function createPerfWireMesh(wire) {
  const group = new THREE.Group();
  const [x1, y1, z1] = perfHolePos(wire.from);
  const [x2, y2, z2] = perfHolePos(wire.to);
  const pStart = new THREE.Vector3(x1, y1, z1);
  const pEnd = new THREE.Vector3(x2, y2, z2);
  const solderMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8ea,
    metalness: 1,
    roughness: 0.2,
    transparent: true,
  });
  const b1 = mesh(BLOB_GEO, solderMat);
  b1.position.copy(pStart);
  const b2 = mesh(BLOB_GEO, solderMat);
  b2.position.copy(pEnd);

  const pts = [pStart];
  if (wire.via && wire.via.length > 0) {
    for (const [vx, vy, vz] of wire.via) pts.push(new THREE.Vector3(vx, vy, vz));
  } else {
    const arc = wire.arc ?? -5;
    const midY = Math.min(y1, y2) + arc;
    pts.push(
      new THREE.Vector3(THREE.MathUtils.lerp(x1, x2, 0.25), midY, THREE.MathUtils.lerp(z1, z2, 0.25)),
      new THREE.Vector3(THREE.MathUtils.lerp(x1, x2, 0.75), midY, THREE.MathUtils.lerp(z1, z2, 0.75))
    );
  }
  pts.push(pEnd);

  // Use a tight-cornered CurvePath (straight runs with rounded bends) so wires stay strictly in corridors
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.15);
  const tubeGeo = new THREE.TubeGeometry(curve, Math.max(72, pts.length * 28), 0.42, 10, false);
  const baseColor = WIRE_COLORS[wire.color]?.hex ?? 0x94a3b8;
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: 0.45,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.3,
    emissive: baseColor,
    emissiveIntensity: 0,
    transparent: true,
  });
  const tube = mesh(tubeGeo, tubeMat);

  group.add(b1, b2, tube);
  group.userData = {
    wire,
    tubeMat,
    housingMat: solderMat,
    tube,
    housings: [b1, b2],
    indexCount: tubeGeo.index.count,
    pStart,
    pEnd,
  };
  return group;
}
