import * as THREE from 'three';
import { WIRE_COLORS } from '../../data/wiring.js';
import {
  PERF_Y,
  pColX,
  pRowZ,
  perfHolePos,
} from '../data/perfboard.js';
import { makeFemaleHeader, mesh } from '../../scene/parts.js';
import { buildPerfParts as buildBasePerfParts } from '../../scene/perfParts.js';
import { makePiezoDisc } from './piezo.js';

// Build 5x7 perfboard parts for Magic Pact:
// - Reuses perfboard, lcd, buttons, esp32 from base (zero overlap/duplication)
// - Removes mpu6050 & its left socket (only 2x 8-pin sockets for ESP32-C3 remain!)
// - Replaces MH-FMD active buzzer with flat Ø20mm passive brass piezo disc on back top vent
export async function buildPerfParts() {
  const base = await buildBasePerfParts();
  const parts = {
    perfboard: base.perfboard,
    lcd: base.lcd,
    buttons: base.buttons,
    esp32: base.esp32,
  };

  // Only 2x 8-pin female header sockets for ESP32-C3 (cols 10..17, rows 10 & 16)
  const socketsGroup = new THREE.Group();
  const espX = (pColX(10) + pColX(17)) / 2;
  for (const row of [10, 16]) {
    const sock = makeFemaleHeader(8, 3.0);
    sock.rotation.x = Math.PI;
    sock.position.set(espX, PERF_Y, pRowZ(row));
    socketsGroup.add(sock);
  }
  socketsGroup.userData.baseY = socketsGroup.position.y;
  parts.sockets = socketsGroup;

  // Back top: flat Ø20mm passive brass piezo disc aligned with the case back sound vent
  const piezoGroup = new THREE.Group();
  const disc = makePiezoDisc(10);
  disc.rotation.set(Math.PI, Math.PI / 2, 0);
  piezoGroup.add(disc);
  piezoGroup.position.set(0, PERF_Y - 0.5, -26.5);
  piezoGroup.userData.baseY = piezoGroup.position.y;
  parts.piezo = piezoGroup;

  return parts;
}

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
