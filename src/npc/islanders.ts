import * as THREE from 'three';
import { PALETTE } from '../palette';
import { islandHeight } from '../world/terrain';
import { NPCS, type NpcDef } from '../data/letters';
import type { CircleCollider } from '../world/props';

export interface Islander {
  def: NpcDef;
  group: THREE.Group;
  pos: THREE.Vector3; // 脚底世界坐标（判定交互距离用）
}

export interface Islanders {
  list: Islander[]; // 与 NPCS / LETTERS 索引对齐
  group: THREE.Group;
  circles: CircleCollider[];
  /** 绿色光柱目标标记（null = 隐藏） */
  setMarker(target: THREE.Vector3 | null): void;
  update(dt: number): void;
}

function makeLabel(name: string): THREE.Sprite {
  const cnv = document.createElement('canvas');
  cnv.width = 256;
  cnv.height = 80;
  const ctx = cnv.getContext('2d')!;
  ctx.fillStyle = 'rgba(51, 86, 107, 0.78)';
  ctx.fillRect(8, 14, 240, 52);
  ctx.strokeStyle = 'rgba(243, 234, 216, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 14, 240, 52);
  ctx.fillStyle = '#f3ead8';
  ctx.font = '600 34px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 41);
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  sprite.scale.set(2.0, 0.625, 1);
  sprite.position.y = 2.35;
  return sprite;
}

/** 程序化岛民：胶囊身体 + 球头 + 姓名牌。衣着只用辅助色 */
export function buildIslanders(): Islanders {
  const group = new THREE.Group();
  const circles: CircleCollider[] = [];
  const list: Islander[] = [];

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.cream).lerp(new THREE.Color(PALETTE.terra), 0.18),
    flatShading: true,
    roughness: 0.9,
  });
  // 7 位岛民衣着只用既有色板及其明暗/混色变体，不引入新强调色
  const clothesMats: Record<string, THREE.MeshStandardMaterial> = {
    baker: new THREE.MeshStandardMaterial({ color: PALETTE.sand, flatShading: true, roughness: 0.9 }),
    fisherman: new THREE.MeshStandardMaterial({ color: PALETTE.fogBlue, flatShading: true, roughness: 0.9 }),
    florist: new THREE.MeshStandardMaterial({ color: PALETTE.grass, flatShading: true, roughness: 0.9 }),
    shipwright: new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.deepSea).lerp(new THREE.Color(PALETTE.sand), 0.22),
      flatShading: true,
      roughness: 0.9,
    }),
    girl: new THREE.MeshStandardMaterial({ color: PALETTE.terra, flatShading: true, roughness: 0.9 }),
    writer: new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.deepSea).lerp(new THREE.Color(PALETTE.fogBlue), 0.42),
      flatShading: true,
      roughness: 0.9,
    }),
    keeper: new THREE.MeshStandardMaterial({ color: PALETTE.deepSea, flatShading: true, roughness: 0.9 }),
  };

  for (const def of NPCS) {
    const g = new THREE.Group();
    const y = islandHeight(def.x, def.z);
    g.position.set(def.x, y - 0.05, def.z);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.55, 6, 12), clothesMats[def.key]);
    torso.position.y = 1.02;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skinMat);
    head.position.y = 1.68;
    const armGeo = new THREE.CapsuleGeometry(0.06, 0.3, 4, 8);
    const armL = new THREE.Mesh(armGeo, clothesMats[def.key]);
    armL.position.set(-0.34, 1.05, 0);
    armL.rotation.z = 0.18;
    const armR = armL.clone();
    armR.position.x = 0.34;
    armR.rotation.z = -0.18;
    const legGeo = new THREE.CapsuleGeometry(0.07, 0.32, 4, 8);
    const legL = new THREE.Mesh(legGeo, clothesMats[def.key]);
    legL.position.set(-0.12, 0.38, 0);
    const legR = legL.clone();
    legR.position.x = 0.12;
    g.add(torso, head, armL, armR, legL, legR);

    // 帽子/体型/小饰物区分身份（全部复用共用几何与色板）
    if (def.key === 'keeper') {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), clothesMats.keeper);
      cap.position.y = 1.86;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.03, 10), clothesMats.keeper);
      brim.position.y = 1.82;
      g.add(cap, brim);
    } else if (def.key === 'fisherman') {
      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.28, 0.17, 10),
        new THREE.MeshStandardMaterial({ color: PALETTE.terra, flatShading: true }),
      );
      hat.position.y = 1.88;
      g.add(hat);
    } else if (def.key === 'baker') {
      const toque = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.17, 0.24, 10),
        new THREE.MeshStandardMaterial({ color: PALETTE.cream, flatShading: true }),
      );
      toque.position.y = 1.9;
      g.add(toque);
    } else if (def.key === 'florist') {
      const flowerMat = new THREE.MeshStandardMaterial({ color: PALETTE.warmYellow, flatShading: true });
      const petalGeo = new THREE.IcosahedronGeometry(0.075, 0);
      for (const [fx, fy, fz] of [[-0.18, 1.84, 0.08], [0, 1.88, -0.16], [0.18, 1.84, 0.08]] as const) {
        const petal = new THREE.Mesh(petalGeo, flowerMat);
        petal.position.set(fx, fy, fz);
        g.add(petal);
      }
    } else if (def.key === 'girl') {
      g.scale.setScalar(0.78); // 小女孩体型
    }

    g.add(makeLabel(def.name));
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    group.add(g);
    circles.push({ x: def.x, z: def.z, r: 0.62 });
    list.push({ def, group: g, pos: new THREE.Vector3(def.x, y, def.z) });
  }

  // 绿色光柱标记（任务指引）
  const marker = new THREE.Group();
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.75, 8, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: PALETTE.postGreen,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, 8, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: PALETTE.postGreen,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  marker.add(pillar, core);
  marker.visible = false;
  group.add(marker);

  let t = 0;
  return {
    list,
    group,
    circles,
    setMarker(target: THREE.Vector3 | null): void {
      if (target) {
        marker.visible = true;
        marker.position.set(target.x, target.y + 4.0, target.z);
      } else {
        marker.visible = false;
      }
    },
    update(dt: number): void {
      t += dt;
      marker.rotation.y += dt * 0.8;
      marker.position.y += Math.sin(t * 2) * dt * 0.4; // 轻微浮动（累加正弦近似）
    },
  };
}
