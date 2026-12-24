import * as THREE from 'three';
import { PALETTE, smoothstep } from '../palette';

/** 岛屿地形高度（纯函数，地形网格与碰撞检测共用同一份逻辑）。
 *  y=0 为海平面；岛心 (0,0)；北侧 (-z) 有一座灯塔山。 */
export function islandHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const body = 1 - smoothstep(14, 23, r); // 岛体：14 内全高，23 处没入海
  const inner = 1 - smoothstep(7, 14, r); // 岛心再抬升一点
  let h = body * (1.7 + inner * 0.5);
  // 确定性起伏（无随机数，天然可复现）
  h +=
    body *
    0.5 *
    (Math.sin(x * 0.32) * Math.cos(z * 0.28) +
      0.6 * Math.sin(x * 0.13 + 2.1) * Math.sin(z * 0.17 + 0.7));
  // 灯塔山（北侧）
  const dh = Math.hypot(x - 2, z + 16);
  h += Math.exp(-(dh * dh) / 24) * 3.9;
  // 小镇中心压平，方便放建筑
  const dt = Math.hypot(x, z - 3);
  const flat = 1 - smoothstep(6, 13, dt);
  h = h * (1 - flat * 0.6) + flat * 0.6 * 1.3;
  // 整体下沉：让 0 米线落在衰减带上，形成环岛沙滩
  h -= 0.55;
  // 岛外海床下潜
  if (r > 23) h -= (r - 23) * 0.25;
  return h;
}

const SAND = new THREE.Color(PALETTE.sand);
const GRASS = new THREE.Color(PALETTE.grass);
const ROCK = new THREE.Color(PALETTE.fogBlue);

function terrainColor(h: number, out: THREE.Color): void {
  if (h < 0.55) {
    out.copy(SAND);
    if (h < 0) out.multiplyScalar(0.72); // 水下沙色压暗
  } else if (h < 1.15) {
    out.lerpColors(SAND, GRASS, smoothstep(0.55, 1.15, h));
  } else {
    out.copy(GRASS);
    if (h > 3.4) out.lerp(ROCK, smoothstep(3.4, 5.4, h) * 0.5); // 高处风化岩
  }
}

export function buildTerrain(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(96, 96, 120, 120);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = islandHeight(x, z);
    pos.setY(i, h);
    terrainColor(h, c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.95,
    metalness: 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export interface Sea {
  mesh: THREE.Mesh;
  update(t: number): void;
}

export function buildSea(): Sea {
  const geo = new THREE.PlaneGeometry(380, 380, 52, 52);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const mat = new THREE.MeshStandardMaterial({
    color: PALETTE.fogBlue,
    transparent: true,
    opacity: 0.9,
    flatShading: true,
    roughness: 0.42,
    metalness: 0.05,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    update(t: number): void {
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setY(i, Math.sin(x * 0.14 + t * 1.1) * 0.1 + Math.sin(z * 0.11 + t * 0.8) * 0.08);
      }
      pos.needsUpdate = true;
    },
  };
}
