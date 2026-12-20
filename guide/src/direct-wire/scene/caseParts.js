import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WIRE_COLORS } from '../../data/wiring.js';
import { KORI_Y, cadToWorld, koriPinPos } from '../data/wiring.js';
import { MAT, canvasTexture, makeEsp32C3, mesh, pcbMaterial } from '../../scene/parts.js';
import { makePiezoDisc } from '../../magic-pact/scene/piezo.js';

// ----------------------------------------------------------------------------
// 1. 2D 타원형 3D 케이스 Shape 헬퍼 (68 × 72 mm, R30)
// ----------------------------------------------------------------------------
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw, hh);
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

function makeShellMaterial(opacity = 0.42, color = 0xf5ecd7) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.42,
    metalness: 0.0,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// ----------------------------------------------------------------------------
// 2. 전면 케이스 (frontShell): 타원형 본체 + 화면 창 + 버튼 홀 3개
// ----------------------------------------------------------------------------
function buildFrontShell() {
  const g = new THREE.Group();
  const shellMat = makeShellMaterial(0.22, 0xf2f4f8);

  // 본체 외곽 (화면 창 + 버튼 홀 3개 뚫린 전면 쉘, 68×72 R30)
  const bodyShape = roundedRectShape(68, 72, 30);

  // 1.54" AA 화면 창 (28.3 × 28.3, y = +10.5)
  const winHole = new THREE.Path();
  const wx = 14.15;
  const wy0 = 10.5 - 14.15;
  const wy1 = 10.5 + 14.15;
  winHole.moveTo(-wx, wy0);
  winHole.lineTo(wx, wy0);
  winHole.lineTo(wx, wy1);
  winHole.lineTo(-wx, wy1);
  winHole.closePath();
  bodyShape.holes.push(winHole);

  // 버튼 홀 3개 (12×12 스위치 3개 간격)
  for (const [bx, by, br] of [
    [-13.0, -21.0, 3.8],
    [0.0, -21.5, 4.8],
    [13.0, -21.0, 3.8],
  ]) {
    const h = new THREE.Path();
    h.absarc(bx, by, br, 0, Math.PI * 2, true);
    bodyShape.holes.push(h);
  }

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 9.0,
    bevelEnabled: true,
    bevelThickness: 2.0,
    bevelSize: 2.0,
    bevelSegments: 4,
    curveSegments: 32,
  });
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMesh = mesh(bodyGeo, shellMat);
  bodyMesh.position.y = KORI_Y + 12.0; // 앞면 외벽 ~ +34, 분할면 ~ +23
  g.add(bodyMesh);

  g.userData.baseY = 0;
  return g;
}

// ----------------------------------------------------------------------------
// 3. 전면 버튼 캡 3종 (빨간 2구 단추 B + 핑크 A·C) + 택트 스위치 3개
// ----------------------------------------------------------------------------
function buildButtons() {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc93038, roughness: 0.32, metalness: 0.05 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf4a8b8, roughness: 0.35 });
  const bodyDark = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.5 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xcfd4dc, metalness: 0.85, roughness: 0.25 });

  const specs = [
    { xc: -13.0, yc: -21.0, d: 7.0, isCenter: false, mat: pinkMat },
    { xc: 0.0, yc: -21.5, d: 9.0, isCenter: true, mat: redMat },
    { xc: 13.0, yc: -21.0, d: 7.0, isCenter: false, mat: pinkMat },
  ];

  for (const b of specs) {
    const [wx, wy, wz] = cadToWorld(b.xc, b.yc, 2.0);
    // 버튼 캡 (전면으로 1.8mm 돌출)
    const cap = mesh(new THREE.CylinderGeometry(b.d / 2 - 0.3, b.d / 2, 3.8, 28), b.mat);
    cap.position.set(wx, wy + 1.9, wz);
    g.add(cap);

    // 하단 빠짐 방지 플랜지
    const flange = mesh(new THREE.CylinderGeometry((b.d + 2.4) / 2, (b.d + 2.4) / 2, 1.2, 28), b.mat);
    flange.position.set(wx, wy - 0.6, wz);
    g.add(flange);

    // 가운데 버튼: 4구 단추 구멍 + 중앙 ×자 흰 실자국 장식
    if (b.isCenter) {
      const holeMat = new THREE.MeshStandardMaterial({ color: 0x6e1419, roughness: 0.6 });
      const threadMat = new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.5 });
      for (const sx of [-1.15, 1.15]) {
        for (const sz of [-1.15, 1.15]) {
          const h = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 12), holeMat);
          h.position.set(wx + sx, wy + 3.72, wz + sz);
          g.add(h);
        }
      }
      for (const ang of [Math.PI / 4, -Math.PI / 4]) {
        const stitch = mesh(new THREE.BoxGeometry(3.1, 0.28, 0.65), threadMat);
        stitch.position.set(wx, wy + 3.82, wz);
        stitch.rotation.y = ang;
        g.add(stitch);
      }
    }

    // 뒤쪽 12×12mm 택트 스위치 본체
    const sw = mesh(new RoundedBoxGeometry(12.0, 4.3, 12.0, 2, 0.5), bodyDark);
    sw.position.set(wx, wy - 3.6, wz);
    g.add(sw);

    const plate = mesh(new THREE.BoxGeometry(10.8, 0.3, 10.8), silverMat);
    plate.position.set(wx, wy - 1.4, wz);
    g.add(plate);

    // 대각선 납땜 다리 2개
    for (const [dx, dz] of [
      [-4.5, -4.5],
      [4.5, 4.5],
    ]) {
      const leg = mesh(new THREE.BoxGeometry(0.8, 2.5, 0.5), silverMat);
      leg.position.set(wx + dx, wy - 5.2, wz + dz);
      g.add(leg);
    }
  }

  g.userData.baseY = 0;
  return g;
}

// ----------------------------------------------------------------------------
// 4. 1.54" ST7789 IPS TFT 디스플레이 (32.0 × 43.7 × 5.0 mm)
// ----------------------------------------------------------------------------
function makeDirectScreenTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // 깔끔한 다마고치 하늘 + 잔디 배경
  ctx.fillStyle = '#e8f4fd';
  ctx.fillRect(0, 0, 256, 178);
  ctx.fillStyle = '#b9e39c';
  ctx.fillRect(0, 178, 256, 78);

  // 상단 상태 바
  ctx.fillStyle = '#334155';
  ctx.fillRect(28, 18, 146, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(32, 22, 138, 10);
  ctx.fillStyle = '#3182f6';
  ctx.fillRect(32, 22, 112, 10);

  // 중립 픽셀 알(Egg) 아이콘
  const px = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  px(96, 68, 64, 16, '#fffdf5');
  px(84, 84, 88, 24, '#fffdf5');
  px(76, 108, 104, 52, '#fffdf5');
  px(84, 160, 88, 22, '#fffdf5');
  px(96, 182, 64, 14, '#fffdf5');
  px(102, 118, 12, 12, '#334155');
  px(142, 118, 12, 12, '#334155');
  px(120, 134, 16, 8, '#f59e0b');

  return canvasTexture(c);
}

function buildLcd154() {
  const g = new THREE.Group();
  // PCB 중심: xc = 0, yc = 9.5 + 13.86 + 5.0 - 21.85 = +6.51, z = 2.0 ~ 7.0
  const [wx, wy, wz] = cadToWorld(0, 6.51, 5.5);

  // 파란색 PCB (32 × 43.7 × 1.2 mm)
  const pcb = mesh(new RoundedBoxGeometry(32.0, 1.2, 43.7, 2, 0.4), pcbMaterial(0x144ea3));
  pcb.position.set(wx, wy, wz);
  g.add(pcb);

  // 검은 LCM 유리 모듈 (31.52 × 33.72 × 2.8 mm)
  const [lx, ly, lz] = cadToWorld(0, 9.5, 3.6);
  const bezel = mesh(new THREE.BoxGeometry(31.52, 2.8, 33.72), new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.25 }));
  bezel.position.set(lx, ly, lz);
  g.add(bezel);

  // 실제 27.72 × 27.72mm 화면
  const screenTex = makeDirectScreenTex();
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    roughness: 0.2,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.35,
  });
  const screen = mesh(new THREE.PlaneGeometry(27.72, 27.72), screenMat);
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(lx, ly + 1.45, lz);
  g.add(screen);

  // 상단 8핀 골드 납땜 패드
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdcb448, metalness: 0.9, roughness: 0.25 });
  for (let i = 0; i < 8; i++) {
    const [px, py, pz] = cadToWorld((i - 3.5) * 2.54, 26.2, 6.8);
    const pin = mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.8, 12), goldMat);
    pin.position.set(px, py, pz);
    g.add(pin);
  }

  g.userData.baseY = 0;
  return g;
}

// ----------------------------------------------------------------------------
// 5. ESP32-C3 SuperMini (좌측) & MPU-6050 (우측)
// ----------------------------------------------------------------------------
function buildEsp32() {
  const g = new THREE.Group();
  const esp = makeEsp32C3();
  // makeEsp32C3는 세로(22.5)가 Z축, 가로(18.0)가 X축
  const [wx, wy, wz] = cadToWorld(-11.5, 4.0, 9.8);
  esp.position.set(wx, wy, wz);
  esp.rotation.z = Math.PI; // 부품면이 뒤쪽(-Y)을 향하게 배치 (납땜 확인 용이)
  g.add(esp);
  g.userData.baseY = 0;
  return g;
}

function buildMpu6050() {
  const g = new THREE.Group();
  const [wx, wy, wz] = cadToWorld(12.0, 4.0, 9.8);

  const pcb = mesh(new RoundedBoxGeometry(15.6, 1.6, 20.5, 2, 0.4), pcbMaterial(0x1b5ec7));
  pcb.position.set(wx, wy, wz);
  g.add(pcb);

  // MPU-6050 QFN 칩
  const chip = mesh(new THREE.BoxGeometry(4.0, 0.9, 4.0), new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.45 }));
  chip.position.set(wx + 1.0, wy - 1.1, wz);
  g.add(chip);

  // 4개 주요 핀 (VCC, GND, SCL, SDA)
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdcb448, metalness: 0.9, roughness: 0.25 });
  for (let i = 0; i < 4; i++) {
    const [px, py, pz] = cadToWorld(12.0 - 6.0, 4.0 + (3.5 - i) * 2.54, 11.2);
    const pin = mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.8, 12), goldMat);
    pin.position.set(px, py, pz);
    g.add(pin);
  }

  g.userData.baseY = 0;
  return g;
}

// ----------------------------------------------------------------------------
// 6. 12mm 압전 세라믹 부저 (후면 하단 사운드 홀 위)
// ----------------------------------------------------------------------------
function buildBuzzer() {
  const g = new THREE.Group();
  const disc = makePiezoDisc(6.0); // 반지름 6mm = Ø12mm
  const [wx, wy, wz] = cadToWorld(0, -25.0, 23.0);
  disc.position.set(wx, wy, wz);
  g.add(disc);
  g.userData.baseY = 0;
  return g;
}

// ----------------------------------------------------------------------------
// 7. AAA 3구 배터리 홀더 (4.5V, 50.43 × 35.22 × 12.6 mm) + AAA 건전지 3개
// ----------------------------------------------------------------------------
function buildBatteryHolder() {
  const g = new THREE.Group();
  const [wx, wy, wz] = cadToWorld(0, 0.8, 19.7);

  const holderMat = new THREE.MeshStandardMaterial({ color: 0x22252b, roughness: 0.6 });
  // 외곽 하우징 (바닥판 + 좌우 벽)
  const base = mesh(new RoundedBoxGeometry(50.43, 1.8, 35.22, 2, 0.8), holderMat);
  base.position.set(wx, wy + 5.2, wz);
  g.add(base);

  for (const sx of [-1, 1]) {
    const side = mesh(new THREE.BoxGeometry(2.2, 12.0, 35.22), holderMat);
    side.position.set(wx + sx * 24.1, wy, wz);
    g.add(side);
  }
  for (const sz of [-1, 1]) {
    const wall = mesh(new THREE.BoxGeometry(50.43, 12.0, 1.6), holderMat);
    wall.position.set(wx, wy, wz + sz * 16.8);
    g.add(wall);
  }

  // AAA 건전지 3개 (Ø10.5 × 44.5 mm)
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2c6ecb, metalness: 0.35, roughness: 0.3 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd9a83e, metalness: 0.85, roughness: 0.25 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xd8dce2, metalness: 0.9, roughness: 0.2 });

  for (const dz of [-11.0, 0.0, 11.0]) {
    const cell = mesh(new THREE.CylinderGeometry(5.1, 5.1, 32.0, 24), bodyMat);
    cell.rotation.z = Math.PI / 2;
    cell.position.set(wx - 4.5, wy - 0.5, wz + dz);
    g.add(cell);

    const goldBand = mesh(new THREE.CylinderGeometry(5.12, 5.12, 11.0, 24), capMat);
    goldBand.rotation.z = Math.PI / 2;
    goldBand.position.set(wx + 16.5, wy - 0.5, wz + dz);
    g.add(goldBand);

    const nub = mesh(new THREE.CylinderGeometry(1.8, 1.8, 1.4, 16), tipMat);
    nub.rotation.z = Math.PI / 2;
    nub.position.set(wx + 22.5, wy - 0.5, wz + dz);
    g.add(nub);
  }

  g.userData.baseY = 0;
  return g;
}

// ----------------------------------------------------------------------------
// 8. 후면 케이스 + 키링 고리 + 배터리 커버 (반투명 결합 가이드)
// ----------------------------------------------------------------------------
function buildBackShell() {
  const g = new THREE.Group();
  const shellMat = makeShellMaterial(0.18, 0xe8edf5);
  const coverMat = makeShellMaterial(0.26, 0xdce3ee);

  const bodyShape = roundedRectShape(68, 72, 30);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 14.5,
    bevelEnabled: true,
    bevelThickness: 2.0,
    bevelSize: 2.0,
    bevelSegments: 4,
    curveSegments: 32,
  });
  bodyGeo.rotateX(Math.PI / 2);
  const backMesh = mesh(bodyGeo, shellMat);
  backMesh.position.y = KORI_Y + 2.0; // 분할면(+23) ~ 후면(+6)
  g.add(backMesh);

  // 상단 중앙 키링 고리
  const loop = mesh(new THREE.TorusGeometry(4.0, 1.45, 14, 28), shellMat);
  loop.rotation.x = Math.PI / 2;
  loop.position.set(0, KORI_Y - 9.5, -38.5);
  g.add(loop);

  // 후면 배터리 커버 윤곽
  const cover = mesh(new RoundedBoxGeometry(50.43, 2.0, 35.22, 2, 2.0), coverMat);
  cover.position.set(0, KORI_Y - 13.8, -2.0);
  g.add(cover);

  g.userData.baseY = 0;
  return g;
}

// ----------------------------------------------------------------------------
// 9. 3D 배선 메쉬 생성기 (main.js의 setWireReveal / setWireStyle 100% 호환)
// ----------------------------------------------------------------------------
export function createKoriWireMesh(wire) {
  const pStart = new THREE.Vector3(...koriPinPos(wire.from));
  const pEnd = new THREE.Vector3(...koriPinPos(wire.to));
  const lift = wire.lift || 2.8;

  // 뒷면(-Y) 쪽으로 살짝 아치형으로 휘어져 자연스럽게 연결
  const mid1 = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.25);
  const mid2 = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.75);
  const minY = Math.min(pStart.y, pEnd.y) - lift;
  mid1.y = minY;
  mid2.y = minY;

  const curve = new THREE.CatmullRomCurve3([pStart, mid1, mid2, pEnd]);
  const geo = new THREE.TubeGeometry(curve, 36, 0.52, 10, false);
  const colorHex = WIRE_COLORS[wire.color]?.hex ?? 0xffffff;
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.05,
    transparent: true,
    opacity: 1,
    emissive: colorHex,
    emissiveIntensity: 0,
  });

  const group = new THREE.Group();
  const tube = mesh(geo, mat);
  group.add(tube);

  // 양끝 납땜 포인트
  const housingMat = new THREE.MeshStandardMaterial({ color: 0xcfd4dc, metalness: 0.85, roughness: 0.25, transparent: true });
  const blobGeo = new THREE.SphereGeometry(0.72, 12, 10);
  const b1 = mesh(blobGeo, housingMat);
  b1.position.copy(pStart);
  const b2 = mesh(blobGeo, housingMat);
  b2.position.copy(pEnd);
  group.add(b1, b2);

  group.userData = {
    wire,
    pStart,
    pEnd,
    tube,
    tubeMat: mat,
    housingMat,
    housings: [b1, b2],
    indexCount: geo.index.count,
  };
  return group;
}

export async function buildDirectCaseParts() {
  return {
    frontShell: buildFrontShell(),
    buttons: buildButtons(),
    lcd: buildLcd154(),
    esp32: buildEsp32(),
    mpu6050: buildMpu6050(),
    buzzer: buildBuzzer(),
    battery: buildBatteryHolder(),
    backShell: buildBackShell(),
  };
}
