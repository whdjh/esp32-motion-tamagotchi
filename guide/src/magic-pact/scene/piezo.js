import * as THREE from 'three';
import { MAT, mesh } from '../../scene/parts.js';

// Ø20 mm Passive Brass Piezo Disc with white ceramic resonator & 2 solder pads (+ / -)
export function makePiezoDisc(radius = 10) {
  const group = new THREE.Group();

  // Outer thin brass plate (gold-brass metallic)
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a83e,
    metalness: 0.92,
    roughness: 0.25,
  });
  const brass = mesh(new THREE.CylinderGeometry(radius, radius, 0.4, 40), brassMat);
  brass.position.y = 0.2;
  group.add(brass);

  // Inner white piezoelectric ceramic layer
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf6f7f9,
    roughness: 0.35,
    metalness: 0.05,
  });
  const ceramic = mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, 0.22, 36), ceramicMat);
  ceramic.position.y = 0.51;
  group.add(ceramic);

  // Inner silver electrode coating
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe3e7ec,
    metalness: 0.8,
    roughness: 0.28,
  });
  const electrode = mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.08, 32), silverMat);
  electrode.position.y = 0.64;
  group.add(electrode);

  // Two tiny solder blobs where red (+) and black (-) leads attach
  const blobGeo = new THREE.SphereGeometry(0.75, 12, 10);
  const posBlob = mesh(blobGeo, MAT.solder);
  posBlob.position.set(0, 0.72, radius * 0.42);
  const negBlob = mesh(blobGeo, MAT.solder);
  negBlob.position.set(radius * 0.26, 0.45, radius * 0.84);
  group.add(posBlob, negBlob);

  // Short color-coded strain-relief sleeves at solder points
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.45 });
  const blkMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.45 });
  const sleeveGeo = new THREE.CylinderGeometry(0.45, 0.45, 2.2, 10);
  sleeveGeo.rotateX(Math.PI / 2);

  const redLead = mesh(sleeveGeo, redMat);
  redLead.position.set(0, 0.65, radius * 0.42 + 1.2);
  const blkLead = mesh(sleeveGeo, blkMat);
  blkLead.position.set(radius * 0.26, 0.45, radius * 0.84 + 1.2);
  group.add(redLead, blkLead);

  return group;
}
