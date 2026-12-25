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

  // 柔和目标光柱：暖黄→邮局绿渐变 + 边缘羽化/上下渐隐，替代高亮加色硬边圆柱
  const makeMarkerMat = (opacity: number) => new THREE.ShaderMaterial({
    uniforms: {
      uWarm: { value: new THREE.Color(PALETTE.warmYellow) },
      uGreen: { value: new THREE.Color(PALETTE.postGreen) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vAlong;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorldPos = world.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vAlong = uv.y;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uWarm;
      uniform vec3 uGreen;
      uniform float uOpacity;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vAlong;
      void main() {
        float facing = abs(dot(normalize(vWorldNormal), normalize(cameraPosition - vWorldPos)));
        float feather = smoothstep(0.0, 0.65, facing);
        float endFade = smoothstep(0.0, 0.08, vAlong) * (1.0 - smoothstep(0.62, 1.0, vAlong));
        vec3 col = mix(uGreen, uWarm, smoothstep(0.0, 0.55, vAlong));
        gl_FragColor = vec4(col, uOpacity * feather * endFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const marker = new THREE.Group();
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.82, 8, 20, 1, true),
    makeMarkerMat(0.26),
  );
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.30, 8, 16, 1, true),
    makeMarkerMat(0.18),
  );
  // 目标脚下柔边光晕：白天/黄昏仍能一眼定位，且无硬边
  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uWarm: { value: new THREE.Color(PALETTE.warmYellow) },
      uGreen: { value: new THREE.Color(PALETTE.postGreen) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uWarm;
      uniform vec3 uGreen;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float fade = 1.0 - smoothstep(0.12, 1.0, d);
        gl_FragColor = vec4(mix(uGreen, uWarm, 0.6), 0.28 * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1.25, 24), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -3.94;
  marker.add(pillar, core, halo);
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
