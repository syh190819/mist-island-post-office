import * as THREE from 'three';
import { PALETTE, mulberry32 } from '../palette';
import { islandHeight } from './terrain';
import { NPCS } from '../data/letters';
import { buildDistricts } from './districts';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
export interface CircleCollider {
  x: number;
  z: number;
  r: number;
}
export interface NightLight {
  light: THREE.PointLight;
  base: number;
}

export interface WorldProps {
  group: THREE.Group;
  boxes: BoxCollider[];
  circles: CircleCollider[];
  mailboxPos: THREE.Vector3; // 领信点（绿邮筒）
  lighthousePos: THREE.Vector3; // 结局点灯点（山顶灯塔）
  glowMat: THREE.MeshStandardMaterial; // 夜间发光件共用材质，由昼夜系统调强度
  nightLights: NightLight[]; // 夜灯（灯塔/邮局门廊/路灯）
}

/* ---------- 共用几何与材质（AGENTS：贴图与几何体数量克制，复用材质） ---------- */
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const roofGeo = new THREE.ConeGeometry(1, 1, 4);
roofGeo.rotateY(Math.PI / 4); // 金字塔屋顶对齐坐标轴
const sphereGeo = new THREE.SphereGeometry(0.18, 10, 8);
const pineConeGeo = new THREE.ConeGeometry(1, 1, 7);
const pineTrunkGeo = new THREE.CylinderGeometry(0.09, 0.13, 1, 7);
const blobGeo = new THREE.IcosahedronGeometry(1, 0);

const creamMat = new THREE.MeshStandardMaterial({
  color: PALETTE.cream,
  emissive: PALETTE.cream,
  emissiveIntensity: 0.055,
  flatShading: true,
  roughness: 0.9,
});
const terraMat = new THREE.MeshStandardMaterial({ color: PALETTE.terra, flatShading: true, roughness: 0.8 });
const greenMat = new THREE.MeshStandardMaterial({ color: PALETTE.postGreen, flatShading: true, roughness: 0.7 });
const deepMat = new THREE.MeshStandardMaterial({ color: PALETTE.deepSea, flatShading: true, roughness: 0.7 });
const darkMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(PALETTE.deepSea).multiplyScalar(0.45),
  flatShading: true,
  roughness: 0.8,
});
const trunkMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(PALETTE.sand).multiplyScalar(0.55),
  flatShading: true,
  roughness: 0.95,
});
const leafMatA = new THREE.MeshStandardMaterial({ color: PALETTE.grass, flatShading: true, roughness: 0.9 });
const leafMatB = new THREE.MeshStandardMaterial({
  color: new THREE.Color(PALETTE.grass).lerp(new THREE.Color(PALETTE.deepSea), 0.28),
  flatShading: true,
  roughness: 0.9,
});
const glowMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(PALETTE.deepSea).multiplyScalar(0.55),
  emissive: PALETTE.warmYellow,
  emissiveIntensity: 0.15,
  flatShading: true,
});

function m(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* ---------- 建筑 ---------- */
interface HouseSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  chimney?: boolean;
}

function buildHouse(spec: HouseSpec, boxes: BoxCollider[], greenDoor = false): THREE.Group {
  const { x, z, w, d, h } = spec;
  const g = new THREE.Group();
  const y = islandHeight(x, z) - 0.12;
  g.position.set(x, y, z);

  const walls = m(boxGeo, creamMat);
  walls.scale.set(w, h, d);
  walls.position.y = h / 2;
  g.add(walls);

  const roofH = 0.5 + Math.min(w, d) * 0.22;
  const roof = m(roofGeo, terraMat);
  roof.scale.set((w / 2 + 0.42) * Math.SQRT2, roofH, (d / 2 + 0.42) * Math.SQRT2);
  roof.position.y = h + roofH / 2;
  g.add(roof);

  const door = m(boxGeo, greenDoor ? greenMat : terraMat);
  door.scale.set(w * 0.24, h * 0.6, 0.12);
  door.position.set(0, h * 0.3, d / 2 + 0.05);
  g.add(door);

  for (const sx of [-1, 1]) {
    const win = m(boxGeo, glowMat);
    win.scale.set(0.55, 0.5, 0.1);
    win.position.set(sx * w * 0.28, h * 0.62, d / 2 + 0.04);
    g.add(win);
    const side = m(boxGeo, glowMat);
    side.scale.set(0.55, 0.5, 0.1);
    side.rotation.y = Math.PI / 2;
    side.position.set(sx * (w / 2 + 0.04), h * 0.62, -d * 0.1);
    g.add(side);
  }

  if (spec.chimney) {
    const chim = m(boxGeo, creamMat);
    chim.scale.set(0.32, 0.6, 0.32);
    chim.position.set(w * 0.26, h + 0.5, -d * 0.16);
    g.add(chim);
  }

  boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  return g;
}

function makeSignTexture(): THREE.CanvasTexture {
  const cnv = document.createElement('canvas');
  cnv.width = 256;
  cnv.height = 96;
  const ctx = cnv.getContext('2d')!;
  ctx.fillStyle = '#f3ead8';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#2e7d5b';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = '#2e7d5b';
  ctx.font = 'bold 44px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('雾岛邮局', 128, 52);
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildProps(): WorldProps {
  const group = new THREE.Group();
  const boxes: BoxCollider[] = [];
  const circles: CircleCollider[] = [];
  const nightLights: NightLight[] = [];
  const lighthousePos = new THREE.Vector3(2, islandHeight(2, -16), -16);

  /* --- 小镇：邮局 + 5 栋民居（奶油白墙 + 陶土红屋顶） --- */
  const houses: HouseSpec[] = [
    { x: 0, z: 3, w: 5.4, d: 4.6, h: 3.4 }, // 邮局（绿门 + 招牌）
    { x: -8.5, z: 5.5, w: 3.6, d: 3.2, h: 2.6, chimney: true },
    { x: 8, z: 6.5, w: 3.2, d: 3.4, h: 2.5 },
    { x: -11, z: -2.5, w: 3.8, d: 3.0, h: 2.8, chimney: true },
    { x: 10.5, z: -3.5, w: 3.0, d: 3.0, h: 2.5 },
    { x: 4, z: -8, w: 3.4, d: 3.2, h: 2.7 },
  ];
  for (let i = 0; i < houses.length; i++) {
    const hg = buildHouse(houses[i], boxes, i === 0);
    group.add(hg);
    if (i === 0) {
      // 邮局：招牌 + 门廊暖灯
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 0.78),
        new THREE.MeshStandardMaterial({
          map: makeSignTexture(),
          emissive: 0xffffff,
          emissiveMap: makeSignTexture(),
          emissiveIntensity: 0.22,
        }),
      );
      sign.position.set(0, houses[0].h - 0.45, houses[0].d / 2 + 0.08);
      hg.add(sign);
      // 门廊暖灯：挂在门楣高度（y 2.0 局部 = 世界约 3.0m，门顶 2.04 处）。
      // 强度 3.0cd：黄昏/夜里能照亮门前 2m 内的猫近景（0.75 高的猫在 2.2m 落差下
      // 侧照度随水平距离快速衰减，1.6cd 时猫只剩 lum≈45 看不清绿围巾）。
      const porch = new THREE.PointLight(PALETTE.warmYellow, 0, 12, 1.6);
      porch.position.set(0, 2.0, houses[0].d / 2 + 1.2);
      hg.add(porch);
      nightLights.push({ light: porch, base: 3.0 });
    }
  }

  /* --- 绿邮筒（领信点） --- */
  const mailboxPos = new THREE.Vector3(2.4, islandHeight(2.4, 7.0), 7.0);
  {
    const mb = new THREE.Group();
    mb.position.set(2.4, mailboxPos.y - 0.03, 7.0);
    const post = m(boxGeo, creamMat);
    post.scale.set(0.12, 1.1, 0.12);
    post.position.y = 0.55;
    const box = m(boxGeo, greenMat);
    box.scale.set(0.56, 0.46, 0.36);
    box.position.y = 1.18;
    const cap = m(boxGeo, terraMat);
    cap.scale.set(0.64, 0.1, 0.44);
    cap.position.y = 1.44;
    const slot = m(boxGeo, darkMat);
    slot.scale.set(0.3, 0.07, 0.04);
    slot.position.set(0, 1.26, 0.19);
    const flag = m(boxGeo, terraMat);
    flag.scale.set(0.07, 0.2, 0.04);
    flag.position.set(0.31, 1.3, 0);
    mb.add(post, box, cap, slot, flag);
    group.add(mb);
    circles.push({ x: 2.4, z: 7.0, r: 0.55 });
  }

  /* --- 路灯 --- */
  {
    const lp = new THREE.Group();
    const ly = islandHeight(-2.7, 7.0);
    lp.position.set(-2.7, ly - 0.02, 7.0);
    const post = m(boxGeo, deepMat);
    post.scale.set(0.1, 2.8, 0.1);
    post.position.y = 1.4;
    const lamp = new THREE.Mesh(sphereGeo, glowMat);
    lamp.position.y = 2.95;
    lamp.castShadow = false;
    const light = new THREE.PointLight(PALETTE.warmYellow, 0, 10, 1.8);
    light.position.y = 2.95;
    lp.add(post, lamp, light);
    group.add(lp);
    nightLights.push({ light, base: 1.3 });
    circles.push({ x: -2.7, z: 7.0, r: 0.35 });
  }

  /* --- 灯塔（北侧山上） --- */
  {
    const lh = new THREE.Group();
    lh.position.set(lighthousePos.x, lighthousePos.y - 0.2, lighthousePos.z);
    const tower = m(new THREE.CylinderGeometry(0.85, 1.3, 7.6, 12), creamMat);
    tower.position.y = 3.8;
    const band1 = m(new THREE.CylinderGeometry(1.13, 1.19, 0.6, 12), terraMat);
    band1.position.y = 2.3;
    const band2 = m(new THREE.CylinderGeometry(0.99, 1.05, 0.6, 12), terraMat);
    band2.position.y = 4.5;
    const gallery = m(new THREE.CylinderGeometry(1.2, 1.2, 0.22, 12), deepMat);
    gallery.position.y = 7.78;
    const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.8, 12), glowMat);
    lampRoom.position.y = 8.3;
    const cap = m(new THREE.ConeGeometry(0.82, 0.75, 12), terraMat);
    cap.position.y = 9.05;
    const beacon = new THREE.PointLight(PALETTE.warmYellow, 0, 32, 1.4);
    beacon.position.y = 8.3;
    lh.add(tower, band1, band2, gallery, lampRoom, cap, beacon);
    group.add(lh);
    nightLights.push({ light: beacon, base: 2.6 });
    circles.push({ x: 2, z: -16, r: 1.9 });
  }

  /* --- 树与灌木（确定性撒点，避开建筑/交互点） --- */
  const rng = mulberry32(20261224);
  const spots: { x: number; z: number }[] = [];
  const nearAny = (x: number, z: number, px: number, pz: number, d: number) =>
    Math.hypot(x - px, z - pz) < d;
  let guard = 0;
  while (spots.length < 24 && guard++ < 1200) {
    const ang = rng() * Math.PI * 2;
    const rad = 6.5 + rng() * 15;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (islandHeight(x, z) < 0.75) continue; // 只长在草地上
    if (nearAny(x, z, 2, -16, 5.2)) continue; // 灯塔山坡留白
    if (nearAny(x, z, 2.4, 7.0, 2.6)) continue; // 邮筒
    if (nearAny(x, z, -2.7, 7.0, 2.2)) continue; // 路灯
    if (nearAny(x, z, 0.8, 15.5, 3.2)) continue; // 猫出生点
    if (nearAny(x, z, 7, 19, 5.0)) continue; // 渔港
    if (nearAny(x, z, -12, 10, 5.0)) continue; // 花田
    if (nearAny(x, z, 17, 1, 5.0)) continue; // 礁石滩
    if (nearAny(x, z, -12, -10, 6.0)) continue; // 雾林（由密林布景单独填充）
    let bad = false;
    for (const hs of houses) {
      if (
        x > hs.x - hs.w / 2 - 1.8 &&
        x < hs.x + hs.w / 2 + 1.8 &&
        z > hs.z - hs.d / 2 - 1.8 &&
        z < hs.z + hs.d / 2 + 1.8
      ) {
        bad = true;
        break;
      }
    }
    if (bad) continue;
    for (const npc of NPCS) {
      if (nearAny(x, z, npc.x, npc.z, 2.4)) {
        bad = true;
        break;
      }
    }
    if (bad) continue;
    for (const s of spots) {
      if (nearAny(x, z, s.x, s.z, 1.9)) {
        bad = true;
        break;
      }
    }
    if (bad) continue;
    spots.push({ x, z });
  }
  for (const s of spots) {
    const t = new THREE.Group();
    const scale = 0.8 + rng() * 0.5;
    t.position.set(s.x, islandHeight(s.x, s.z) - 0.06, s.z);
    t.rotation.y = rng() * Math.PI * 2;
    if (rng() < 0.55) {
      // 松树
      const trunk = m(pineTrunkGeo, trunkMat);
      trunk.scale.set(1, 0.9, 1);
      trunk.position.y = 0.45;
      const lo = m(pineConeGeo, leafMatA);
      lo.scale.set(0.95, 1.35, 0.95);
      lo.position.y = 1.45;
      const hi = m(pineConeGeo, leafMatB);
      hi.scale.set(0.62, 1.0, 0.62);
      hi.position.y = 2.25;
      t.add(trunk, lo, hi);
    } else {
      // 阔叶树
      const trunk = m(pineTrunkGeo, trunkMat);
      trunk.scale.set(1.15, 0.75, 1.15);
      trunk.position.y = 0.38;
      const blob = m(blobGeo, leafMatA);
      blob.scale.set(0.95, 0.78, 0.95);
      blob.position.y = 1.35;
      const blob2 = m(blobGeo, leafMatB);
      blob2.scale.set(0.55, 0.45, 0.55);
      blob2.position.set(0.38, 1.72, 0.22);
      t.add(trunk, blob, blob2);
    }
    t.scale.setScalar(scale);
    group.add(t);
    circles.push({ x: s.x, z: s.z, r: 0.45 * scale });
  }
  // 灌木（无碰撞，纯装饰）
  let bushGuard = 0;
  let bushes = 0;
  while (bushes < 10 && bushGuard++ < 600) {
    const ang = rng() * Math.PI * 2;
    const rad = 5.5 + rng() * 14;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (islandHeight(x, z) < 0.7) continue;
    let bad = false;
    for (const s of spots) {
      if (nearAny(x, z, s.x, s.z, 1.4)) {
        bad = true;
        break;
      }
    }
    if (bad) continue;
    const bush = m(blobGeo, leafMatB);
    const sc = 0.3 + rng() * 0.25;
    bush.scale.setScalar(sc);
    bush.position.set(x, islandHeight(x, z) + sc * 0.45, z);
    bush.rotation.y = rng() * Math.PI * 2;
    group.add(bush);
    bushes++;
  }

  // 四个辨识分区；仅这里同步新增造景对应的碰撞数据，移动/碰撞算法保持不变。
  const districts = buildDistricts();
  group.add(districts.group);
  circles.push(...districts.circles);

  return { group, boxes, circles, mailboxPos, lighthousePos, glowMat, nightLights };
}
