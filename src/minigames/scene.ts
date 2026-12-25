/**
 * P1 小游戏场景呈现：两个钓点（渔港木栈桥 / 礁石滩）、星尘与贝壳、漂流瓶、浮标。
 * 全部程序化建模，复用 PALETTE 色板与共享几何体/材质，不引入外部资产。
 */
import * as THREE from 'three';
import { PALETTE } from '../palette';
import type { ActiveBottle, BottleSpot } from './bottles';
import type { CollectPoint } from './collection';
import type { FishingSpot, FishingState } from './fishing';

export interface FishingPlace {
  id: FishingSpot;
  label: string;
  x: number;
  z: number;
}

/** 两个钓点：均靠近水边，玩家站位在陆地上（离水 1~2 米），浮标抛向水面。 */
export const FISHING_PLACES: FishingPlace[] = [
  { id: 'harbor', label: '渔港', x: 10.2, z: 15.4 },
  { id: 'reef', label: '礁石滩', x: 16.2, z: 4.0 },
];

/** 星尘（6）与贝壳（6）收集点位，均落在陆地且避开建筑/NPC。 */
export const COLLECT_POINTS: CollectPoint[] = [
  { id: 'stardust-1', x: -11.5, y: 1.101, z: 8.5 },
  { id: 'stardust-2', x: -12.0, y: 0.669, z: -9.5 },
  { id: 'stardust-3', x: 3.5, y: 2.431, z: -12.0 },
  { id: 'stardust-4', x: 7.5, y: 0.823, z: 12.0 },
  { id: 'stardust-5', x: -4.0, y: 1.346, z: 14.5 },
  { id: 'stardust-6', x: 11.0, y: 1.348, z: -8.0 },
  { id: 'shell-1', x: 17.0, y: 0.281, z: 2.5 },
  { id: 'shell-2', x: 13.0, y: 0.505, z: 13.0 },
  { id: 'shell-3', x: -16.0, y: 1.137, z: -3.0 },
  { id: 'shell-4', x: 4.2, y: 0.295, z: 18.2 },
  { id: 'shell-5', x: -9.0, y: 0.321, z: 16.0 },
  { id: 'shell-6', x: 16.0, y: 0.739, z: -8.0 },
];

/** 漂流瓶海滩刷新点（5 处，沿岛边缘沙地）。 */
export const BOTTLE_SPOTS: BottleSpot[] = [
  { id: 'bs-harbor', x: 11.5, y: 0.377, z: 14.5 },
  { id: 'bs-reef', x: 16.5, y: 0.646, z: -6.5 },
  { id: 'bs-west', x: -17.0, y: 0.795, z: 3.0 },
  { id: 'bs-southwest', x: -16.0, y: 0.299, z: -8.0 },
  { id: 'bs-east', x: 14.0, y: 1.110, z: -10.0 },
];

export function findFishingPlace(spot: FishingSpot): FishingPlace {
  return FISHING_PLACES.find((p) => p.id === spot) ?? FISHING_PLACES[0];
}

export function nearestFishingPlace(x: number, z: number, radius = 2.2): FishingPlace | null {
  let best: FishingPlace | null = null;
  let bestD = radius * radius;
  for (const p of FISHING_PLACES) {
    const dx = p.x - x;
    const dz = p.z - z;
    const d = dx * dx + dz * dz;
    if (d <= bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export interface MinigameView {
  sync(
    collectActive: CollectPoint[],
    bottleActive: ActiveBottle[],
    fishingState: FishingState,
    fishingSpot: FishingSpot | null,
    t: number,
  ): void;
}

export function buildMinigameView(scene: THREE.Scene): MinigameView {
  const group = new THREE.Group();
  group.name = 'minigames';
  scene.add(group);

  // 共享材质：严格套色板
  const starMat = new THREE.MeshStandardMaterial({
    color: PALETTE.warmYellow,
    emissive: PALETTE.warmYellow,
    emissiveIntensity: 0.65,
    roughness: 0.4,
  });
  const starHaloMat = new THREE.MeshBasicMaterial({
    color: PALETTE.warmYellow,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const shellMat = new THREE.MeshStandardMaterial({ color: PALETTE.cream, roughness: 0.85 });
  const shellInnerMat = new THREE.MeshStandardMaterial({ color: PALETTE.sand, roughness: 0.85 });
  const bottleMat = new THREE.MeshStandardMaterial({
    color: PALETTE.postGreen,
    roughness: 0.35,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  const corkMat = new THREE.MeshStandardMaterial({ color: PALETTE.terra, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: PALETTE.sand, roughness: 0.9 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: PALETTE.postGreen,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bobberMat = new THREE.MeshStandardMaterial({ color: PALETTE.terra, roughness: 0.6 });
  const bobberTopMat = new THREE.MeshStandardMaterial({ color: PALETTE.cream, roughness: 0.6 });

  // 共享几何体
  const starGeo = new THREE.OctahedronGeometry(0.22, 0);
  const haloGeo = new THREE.SphereGeometry(0.38, 8, 6);
  const shellGeo = new THREE.SphereGeometry(0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const bottleBodyGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.36, 8);
  const bottleNeckGeo = new THREE.CylinderGeometry(0.05, 0.07, 0.13, 8);
  const corkGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.09, 8);
  const ringGeo = new THREE.RingGeometry(0.42, 0.52, 20);
  const lineGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 5);

  // 收集点模型：按 id 预建，按活跃集合显隐
  const collectMeshes = new Map<string, THREE.Group>();
  for (const p of COLLECT_POINTS) {
    const g = new THREE.Group();
    if (p.id.startsWith('stardust-')) {
      const core = new THREE.Mesh(starGeo, starMat);
      const halo = new THREE.Mesh(haloGeo, starHaloMat);
      g.add(core, halo);
      g.position.set(p.x, p.y + 0.55, p.z);
      g.userData.core = core;
    } else {
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.scale.set(1.1, 0.55, 0.9);
      const inner = new THREE.Mesh(shellGeo, shellInnerMat);
      inner.scale.set(0.65, 0.4, 0.55);
      inner.position.y = 0.02;
      g.add(shell, inner);
      g.position.set(p.x, p.y + 0.08, p.z);
    }
    g.visible = false;
    group.add(g);
    collectMeshes.set(p.id, g);
  }

  // 漂流瓶模型：按刷新点预建，按活跃集合显隐
  const bottleMeshes = new Map<string, THREE.Group>();
  for (const s of BOTTLE_SPOTS) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(bottleBodyGeo, bottleMat);
    const neck = new THREE.Mesh(bottleNeckGeo, bottleMat);
    neck.position.y = 0.24;
    const cork = new THREE.Mesh(corkGeo, corkMat);
    cork.position.y = 0.35;
    g.add(body, neck, cork);
    g.rotation.z = Math.PI * 0.38;
    g.position.set(s.x, s.y + 0.14, s.z);
    g.visible = false;
    group.add(g);
    bottleMeshes.set(s.id, g);
  }

  // 钓点地标：木竿 + 地面绿环
  for (const place of FISHING_PLACES) {
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(place.x, 0.34, place.z);
    group.add(ring);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.7, 6), woodMat);
    rod.position.set(place.x + 0.6, 0.95, place.z - 0.35);
    rod.rotation.z = 0.25;
    group.add(rod);
  }

  // 浮标与钓线（钓鱼时朝向水面显示）
  const bobber = new THREE.Group();
  const bobberBottom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), bobberMat);
  const bobberTop = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), bobberTopMat);
  bobberTop.position.y = 0.04;
  bobber.add(bobberBottom, bobberTop);
  const line = new THREE.Mesh(lineGeo, corkMat);
  const bobberAnchor = new THREE.Vector3();
  const rodTip = new THREE.Vector3();
  bobber.visible = false;
  line.visible = false;
  group.add(bobber, line);

  function sync(
    collectActive: CollectPoint[],
    bottleActive: ActiveBottle[],
    fishingState: FishingState,
    fishingSpot: FishingSpot | null,
    t: number,
  ): void {
    const activeCollect = new Set(collectActive.map((p) => p.id));
    for (const [id, mesh] of collectMeshes) {
      mesh.visible = activeCollect.has(id);
      if (mesh.visible) {
        if (id.startsWith('stardust-')) {
          mesh.position.y = COLLECT_POINTS.find((p) => p.id === id)!.y + 0.55 + Math.sin(t * 2 + id.length) * 0.1;
          const core = mesh.userData.core as THREE.Mesh;
          core.rotation.y = t * 0.9;
        } else {
          mesh.rotation.y = Math.sin(t * 0.6 + id.length) * 0.2;
        }
      }
    }

    const activeBottles = new Set(bottleActive.map((b) => b.spotId));
    for (const [spotId, mesh] of bottleMeshes) {
      mesh.visible = activeBottles.has(spotId);
      if (mesh.visible) mesh.position.y = BOTTLE_SPOTS.find((s) => s.id === spotId)!.y + 0.14 + Math.sin(t * 1.8 + spotId.length) * 0.04;
    }

    const fishing = fishingState !== 'idle' && fishingSpot !== null;
    bobber.visible = fishing;
    line.visible = fishing;
    if (fishing) {
      const place = findFishingPlace(fishingSpot);
      // 浮标落在靠近钓点的水面上（岛半径 22.6，按钓点方向外推一点）
      const len = Math.hypot(place.x, place.z) || 1;
      bobberAnchor.set(place.x + (place.x / len) * 2.0, 0.28, place.z + (place.z / len) * 2.0);
      rodTip.set(place.x + 0.6, 1.8, place.z - 0.35);
      const bob = fishingState === 'bite' ? Math.sin(t * 24) * 0.09 : Math.sin(t * 2.5) * 0.03;
      bobber.position.set(bobberAnchor.x, bobberAnchor.y + bob, bobberAnchor.z);
      line.position.copy(rodTip).add(bobber.position).multiplyScalar(0.5);
      line.scale.y = rodTip.distanceTo(bobber.position);
      line.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        bobber.position.clone().sub(rodTip).normalize(),
      );
    }
  }

  return { sync };
}
