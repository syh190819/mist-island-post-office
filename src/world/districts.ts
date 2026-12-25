import * as THREE from 'three';
import { PALETTE, mulberry32 } from '../palette';
import { islandHeight } from './terrain';
import type { CircleCollider } from './props';

/** 四个低多边形辨识分区。所有颜色均为既有色板或其明暗变体。 */

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const rockGeo = new THREE.IcosahedronGeometry(0.8, 0);
const trunkGeo = new THREE.CylinderGeometry(0.09, 0.14, 1, 7);
const pineGeo = new THREE.ConeGeometry(1, 1, 7);
const sphereGeo = new THREE.IcosahedronGeometry(0.16, 0);

const sandMat = new THREE.MeshStandardMaterial({ color: PALETTE.sand, flatShading: true, roughness: 0.9 });
const creamMat = new THREE.MeshStandardMaterial({ color: PALETTE.cream, flatShading: true, roughness: 0.85 });
const terraMat = new THREE.MeshStandardMaterial({ color: PALETTE.terra, flatShading: true, roughness: 0.8 });
const greenMat = new THREE.MeshStandardMaterial({ color: PALETTE.postGreen, flatShading: true, roughness: 0.8 });
const deepMat = new THREE.MeshStandardMaterial({ color: PALETTE.deepSea, flatShading: true, roughness: 0.75 });
const woodMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(PALETTE.sand).multiplyScalar(0.62),
  flatShading: true,
  roughness: 0.95,
});
const rockMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(PALETTE.fogBlue).lerp(new THREE.Color(PALETTE.deepSea), 0.2),
  flatShading: true,
  roughness: 0.82,
});
const rockDarkMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(PALETTE.fogBlue).multiplyScalar(0.72),
  flatShading: true,
  roughness: 0.88,
});
const poolMat = new THREE.MeshStandardMaterial({
  color: PALETTE.fogBlue,
  roughness: 0.16,
  metalness: 0.28,
  transparent: true,
  opacity: 0.82,
});
const leafMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(PALETTE.grass).lerp(new THREE.Color(PALETTE.deepSea), 0.3),
  flatShading: true,
  roughness: 0.9,
});
const leafLightMat = new THREE.MeshStandardMaterial({ color: PALETTE.grass, flatShading: true, roughness: 0.9 });

function m(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addHarbor(group: THREE.Group): void {
  // 栈桥：甲板向海侧延伸，但既有可行走区域仍以原地形判定为准。
  const dock = new THREE.Group();
  dock.position.set(7, 0, 16.8);
  for (let i = 0; i < 10; i++) {
    const plank = m(boxGeo, i % 3 === 0 ? creamMat : sandMat);
    plank.scale.set(2.6, 0.12, 0.48);
    plank.position.set(0, 0.95, i * 0.55);
    dock.add(plank);
  }
  for (const x of [-1.08, 1.08]) {
    for (const z of [0.25, 2.45, 4.7]) {
      const post = m(boxGeo, woodMat);
      post.scale.set(0.15, 1.75, 0.15);
      post.position.set(x, 0.18, z);
      dock.add(post);
    }
  }
  group.add(dock);

  // 小船：陶土红船壳、奶油白船帆，停泊在栈桥旁。
  const boat = new THREE.Group();
  boat.position.set(11.1, 0.18, 21.6);
  boat.rotation.y = -0.48;
  const hullGeo = new THREE.CapsuleGeometry(0.58, 1.55, 4, 8);
  hullGeo.rotateX(Math.PI / 2);
  const hull = m(hullGeo, terraMat);
  hull.scale.y = 0.46;
  hull.position.y = 0.12;
  const inside = m(boxGeo, deepMat);
  inside.scale.set(0.74, 0.12, 1.62);
  inside.position.y = 0.39;
  boat.add(hull, inside);
  for (const z of [-0.48, 0.42]) {
    const bench = m(boxGeo, sandMat);
    bench.scale.set(0.95, 0.09, 0.2);
    bench.position.set(0, 0.52, z);
    boat.add(bench);
  }
  const mast = m(boxGeo, woodMat);
  mast.scale.set(0.07, 1.85, 0.07);
  mast.position.y = 1.25;
  boat.add(mast);
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1.42, 0, 0.92, 0.08, 0], 3));
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({ color: PALETTE.cream, side: THREE.DoubleSide, roughness: 0.9 }));
  sail.position.set(0.04, 0.86, 0);
  boat.add(sail);
  group.add(boat);

  // 渔网架：网格合并为一次 LineSegments 绘制。
  const rack = new THREE.Group();
  rack.position.set(2.0, islandHeight(2.0, 17.2), 17.2);
  rack.rotation.y = 0.18;
  for (const x of [-0.92, 0.92]) {
    const post = m(boxGeo, woodMat);
    post.scale.set(0.1, 1.7, 0.1);
    post.position.set(x, 0.85, 0);
    rack.add(post);
  }
  const beam = m(boxGeo, woodMat);
  beam.scale.set(2.05, 0.1, 0.1);
  beam.position.y = 1.64;
  rack.add(beam);
  const lines: number[] = [];
  for (let i = 0; i <= 8; i++) {
    const x = -0.84 + i * 0.21;
    lines.push(x, 0.28, 0, x, 1.52, 0);
  }
  for (let i = 0; i <= 6; i++) {
    const y = 0.28 + i * 0.206;
    lines.push(-0.84, y, 0, 0.84, y, 0);
  }
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  rack.add(new THREE.LineSegments(netGeo, new THREE.LineBasicMaterial({ color: PALETTE.fogBlue, transparent: true, opacity: 0.78 })));
  for (let i = 0; i < 5; i++) {
    const float = m(sphereGeo, i % 2 ? creamMat : terraMat);
    float.scale.setScalar(0.55);
    float.position.set(-0.68 + i * 0.34, 1.52, 0);
    rack.add(float);
  }
  group.add(rack);

  for (const [x, z, s] of [[8.8, 16.4, 0.62], [9.5, 16.8, 0.48], [8.7, 17.1, 0.42]] as const) {
    const crate = m(boxGeo, woodMat);
    crate.scale.set(s, s, s);
    crate.position.set(x, islandHeight(x, z) + s * 0.5, z);
    crate.rotation.y = x * 0.4;
    group.add(crate);
  }
}

function addFlowerField(group: THREE.Group): void {
  const rng = mulberry32(41027);
  const patches = [
    { x: -13.4, z: 9.2, color: PALETTE.warmYellow },
    { x: -10.7, z: 11.0, color: PALETTE.cream },
    { x: -13.0, z: 12.2, color: PALETTE.terra },
  ];
  const perPatch = 18;
  const stemGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.36, 5);
  const stems = new THREE.InstancedMesh(stemGeo, greenMat, patches.length * perPatch);
  const dummy = new THREE.Object3D();
  let stemIndex = 0;
  for (const patch of patches) {
    const flowerMat = new THREE.MeshStandardMaterial({ color: patch.color, flatShading: true, roughness: 0.78 });
    const flowers = new THREE.InstancedMesh(sphereGeo, flowerMat, perPatch);
    for (let i = 0; i < perPatch; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * 1.65;
      const x = patch.x + Math.cos(a) * r;
      const z = patch.z + Math.sin(a) * r * 0.72;
      const y = islandHeight(x, z);
      const scale = 0.75 + rng() * 0.65;
      dummy.position.set(x, y + 0.18, z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      stems.setMatrixAt(stemIndex++, dummy.matrix);
      dummy.position.set(x, y + 0.4 + scale * 0.05, z);
      dummy.scale.set(scale, scale * 0.62, scale);
      dummy.rotation.y = rng() * Math.PI;
      dummy.updateMatrix();
      flowers.setMatrixAt(i, dummy.matrix);
    }
    flowers.instanceMatrix.needsUpdate = true;
    flowers.castShadow = false;
    group.add(flowers);
  }
  stems.instanceMatrix.needsUpdate = true;
  stems.castShadow = false;
  group.add(stems);

  // 小镇通往花田的踏石，帮助读出海岛上的行走路径。
  const steppingGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.07, 7);
  for (let i = 0; i < 8; i++) {
    const x = -5.5 - i * 0.82;
    const z = 7.4 + i * 0.38;
    const stone = m(steppingGeo, sandMat);
    stone.position.set(x, islandHeight(x, z) + 0.035, z);
    stone.rotation.y = i * 0.7;
    stone.castShadow = false;
    group.add(stone);
  }
}

function addRockyBeach(group: THREE.Group, circles: CircleCollider[]): void {
  const rng = mulberry32(81173);
  for (let i = 0; i < 17; i++) {
    const a = -1.0 + rng() * 2.2;
    const r = 16.0 + rng() * 8.0;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = islandHeight(x, z);
    const scale = 0.42 + rng() * 0.92;
    const rock = m(rockGeo, i % 3 === 0 ? rockDarkMat : rockMat);
    rock.scale.set(scale, scale * (0.55 + rng() * 0.25), scale * 0.9);
    rock.position.set(x, y + scale * 0.32, z);
    rock.rotation.set(rng() * 0.3, rng() * Math.PI, rng() * 0.2);
    group.add(rock);
    if (scale > 0.95 && y > 0.26) circles.push({ x, z, r: scale * 0.48 });
  }

  for (const [x, z, sx, sz] of [[15.8, 4.8, 1.35, 0.8], [18.1, 5.8, 0.95, 0.65], [18.9, -2.1, 1.15, 0.72]] as const) {
    const y = islandHeight(x, z);
    if (y < 0.08) continue;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(sx, sz, 1);
    pool.position.set(x, y + 0.035, z);
    group.add(pool);
    const glint = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.055),
      new THREE.MeshBasicMaterial({ color: PALETTE.cream, transparent: true, opacity: 0.38, depthWrite: false }),
    );
    glint.rotation.x = -Math.PI / 2;
    glint.position.set(x - 0.15, y + 0.045, z + 0.08);
    group.add(glint);
  }
}

function addMistForest(group: THREE.Group, circles: CircleCollider[]): void {
  const rng = mulberry32(20261225);
  let made = 0;
  let guard = 0;
  while (made < 15 && guard++ < 120) {
    const a = rng() * Math.PI * 2;
    const r = 1.2 + Math.sqrt(rng()) * 4.8;
    const x = -12 + Math.cos(a) * r;
    const z = -10 + Math.sin(a) * r;
    const y = islandHeight(x, z);
    if (y < 0.72) continue;
    const scale = 0.95 + rng() * 0.65;
    const tree = new THREE.Group();
    tree.position.set(x, y - 0.04, z);
    tree.rotation.y = rng() * Math.PI * 2;
    const trunk = m(trunkGeo, woodMat);
    trunk.scale.set(1.15, 1.2, 1.15);
    trunk.position.y = 0.6;
    const low = m(pineGeo, made % 3 === 0 ? leafLightMat : leafMat);
    low.scale.set(1.08, 1.65, 1.08);
    low.position.y = 1.72;
    const high = m(pineGeo, leafMat);
    high.scale.set(0.72, 1.35, 0.72);
    high.position.y = 2.75;
    tree.add(trunk, low, high);
    tree.scale.setScalar(scale);
    group.add(tree);
    circles.push({ x, z, r: 0.38 * scale });
    made++;
  }
}

export function buildDistricts(): { group: THREE.Group; circles: CircleCollider[] } {
  const group = new THREE.Group();
  const circles: CircleCollider[] = [];
  addHarbor(group);
  addFlowerField(group);
  addRockyBeach(group, circles);
  addMistForest(group, circles);
  return { group, circles };
}
