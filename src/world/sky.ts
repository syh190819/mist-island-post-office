import * as THREE from 'three';
import { PALETTE, clamp01, mulberry32 } from '../palette';
import type { NightLight } from './props';
import { islandHeight } from './terrain';

export interface SkySystem {
  update(hour: number): void;
  /** 送完全部信件后雾减淡（呼应“信送到雾散”的设定） */
  setFogRelief(f: number): void;
  /** 逐封信减淡雾：0..7 档 */
  setFogStage(delivered: number): void;
  /** 灯塔点灯：雾散日出，灯常亮 */
  setLighthouseLit(lit: boolean): void;
  readonly fogDensity: number;
  readonly lighthouseLit: boolean;
}

function makeMistTexture(): THREE.CanvasTexture {
  const cnv = document.createElement('canvas');
  cnv.width = 128;
  cnv.height = 64;
  const ctx = cnv.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 32, 2, 64, 32, 62);
  gradient.addColorStop(0, 'rgba(255,255,255,0.7)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.34)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.scale(1, 0.5);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 昼夜、分层雾、星尘萤火虫与缓慢旋转的灯塔光束。 */
export function buildSky(
  scene: THREE.Scene,
  glowMat: THREE.MeshStandardMaterial,
  nightLights: NightLight[],
): SkySystem {
  const sun = new THREE.DirectionalLight(PALETTE.cream, 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = -42;
  cam.right = 42;
  cam.top = 42;
  cam.bottom = -42;
  cam.near = 2;
  cam.far = 160;
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(PALETTE.fogBlue, PALETTE.sand, 0.7);
  scene.add(hemi);

  const fog = new THREE.FogExp2(PALETTE.fogBlue, 0.0032);
  scene.fog = fog;
  scene.background = new THREE.Color(PALETTE.fogBlue);

  // 天空穹顶只混色板色：地平线轻暖，顶部保留深海蓝的夜色层次。
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(PALETTE.fogBlue) },
      uHorizon: { value: new THREE.Color(PALETTE.cream) },
    },
    vertexShader: /* glsl */ `
      varying float vHeight;
      void main() {
        vHeight = normalize(position).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      varying float vHeight;
      void main() {
        float f = smoothstep(-0.08, 0.72, vHeight);
        gl_FragColor = vec4(mix(uHorizon, uTop, f), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 16), domeMat);
  dome.renderOrder = -10;
  scene.add(dome);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 16, 12),
    new THREE.MeshBasicMaterial({ color: PALETTE.cream, transparent: true, opacity: 0 }),
  );
  scene.add(moon);

  const rng = mulberry32(12242026);
  const starPositions = new Float32Array(190 * 3);
  for (let i = 0; i < 190; i++) {
    const a = rng() * Math.PI * 2;
    const y = 24 + rng() * 116;
    const radial = Math.sqrt(170 * 170 - y * y);
    starPositions[i * 3] = Math.cos(a) * radial;
    starPositions[i * 3 + 1] = y;
    starPositions[i * 3 + 2] = Math.sin(a) * radial;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: PALETTE.cream,
    size: 0.68,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // 两处萤火虫栖息地：雾林与渔港。单个 Points 绘制，数量克制。
  const fireflyCount = 42;
  const fireflyBase = new Float32Array(fireflyCount * 3);
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const forest = i < 28;
    const cx = forest ? -12 : 6;
    const cz = forest ? -10 : 17;
    const x = cx + (rng() - 0.5) * (forest ? 11 : 8);
    const z = cz + (rng() - 0.5) * (forest ? 10 : 6);
    const y = Math.max(0.4, islandHeight(x, z)) + 0.65 + rng() * 2.0;
    fireflyBase.set([x, y, z], i * 3);
    fireflyPositions.set([x, y, z], i * 3);
  }
  const fireflyGeo = new THREE.BufferGeometry();
  const fireflyAttr = new THREE.BufferAttribute(fireflyPositions, 3);
  fireflyGeo.setAttribute('position', fireflyAttr);
  const fireflyMat = new THREE.PointsMaterial({
    color: PALETTE.warmYellow,
    size: 0.23,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(fireflyGeo, fireflyMat));

  // 低雾片采用柔边精灵，集中在雾林、礁石与渔港，和远景指数雾形成前后层次。
  const mistMat = new THREE.SpriteMaterial({
    map: makeMistTexture(),
    color: PALETTE.fogBlue,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mistBases = [
    new THREE.Vector3(-12, 2.2, -10),
    new THREE.Vector3(-16, 1.5, -3),
    new THREE.Vector3(16, 1.35, 2),
    new THREE.Vector3(4, 1.25, 17),
  ];
  const mists = mistBases.map((base, i) => {
    const sprite = new THREE.Sprite(mistMat);
    sprite.position.copy(base);
    sprite.scale.set(14 + i * 1.5, 3.4, 1);
    scene.add(sprite);
    return sprite;
  });

  // 灯塔光束：正常混合、低透明度的双层锥体，不用高亮加色“激光”。
  scene.updateMatrixWorld(true);
  const beaconEntry = nightLights.reduce((a, b) => (a.light.distance > b.light.distance ? a : b));
  const beaconPos = beaconEntry.light.getWorldPosition(new THREE.Vector3());
  const beamGroup = new THREE.Group();
  beamGroup.position.copy(beaconPos);
  const makeBeamMaterial = () => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(PALETTE.warmYellow) },
      uOpacity: { value: 0 },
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
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vAlong;
      void main() {
        float facing = abs(dot(normalize(vWorldNormal), normalize(cameraPosition - vWorldPos)));
        float feather = smoothstep(0.0, 0.72, facing);
        float endFade = smoothstep(0.0, 0.1, vAlong) * (1.0 - smoothstep(0.58, 1.0, vAlong));
        gl_FragColor = vec4(uColor, uOpacity * feather * endFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const beamOuterMat = makeBeamMaterial();
  const beamInnerMat = beamOuterMat.clone();
  const beamOuterGeo = new THREE.CylinderGeometry(3.6, 0.1, 28, 24, 1, true);
  beamOuterGeo.translate(0, 14, 0);
  const beamInnerGeo = new THREE.CylinderGeometry(1.65, 0.06, 27, 20, 1, true);
  beamInnerGeo.translate(0, 13.5, 0);
  const beamOuter = new THREE.Mesh(beamOuterGeo, beamOuterMat);
  const beamInner = new THREE.Mesh(beamInnerGeo, beamInnerMat);
  beamOuter.rotation.x = Math.PI / 2;
  beamInner.rotation.x = Math.PI / 2;
  beamGroup.add(beamOuter, beamInner);
  scene.add(beamGroup);

  const nightSky = new THREE.Color(PALETTE.deepSea).multiplyScalar(0.32);
  const daySky = new THREE.Color(PALETTE.fogBlue).lerp(new THREE.Color(PALETTE.cream), 0.3);
  const duskWarm = new THREE.Color(PALETTE.fogBlue).lerp(new THREE.Color(PALETTE.warmYellow), 0.55);
  const cur = new THREE.Color();
  const clock = new THREE.Clock();
  let skyTime = 0;
  let fogRelief = 1;
  let currentHour = 10;
  let lighthouseLit = false;

  const applyFog = () => {
    const ang = ((currentHour - 6) / 12) * Math.PI;
    const elev = Math.sin(ang);
    const duskG = Math.exp(-((currentHour - 18.7) ** 2) / 1.1) + Math.exp(-((currentHour - 5.3) ** 2) / 1.1);
    const nightF = clamp01((-elev - 0.02) / 0.42);
    fog.density = (0.0032 + duskG * 0.008 + nightF * 0.0035) * fogRelief;
    mistMat.opacity = (0.012 + clamp01(duskG) * 0.14 + nightF * 0.045) * (lighthouseLit ? 0.12 : fogRelief);
  };

  return {
    update(hour: number): void {
      currentHour = hour;
      const dt = Math.min(clock.getDelta(), 0.05);
      skyTime += dt;
      const ang = ((hour - 6) / 12) * Math.PI;
      const elev = Math.sin(ang);
      const dayF = clamp01(elev * 1.7);
      const nightF = clamp01((-elev - 0.02) / 0.42);
      const duskG = Math.exp(-((hour - 18.7) ** 2) / 1.1) + Math.exp(-((hour - 5.3) ** 2) / 1.1);
      const lampF = clamp01(nightF + duskG * 0.45);

      sun.position.set(Math.cos(ang) * 44, Math.max(elev, 0.015) * 40 + 3, -16);
      sun.intensity = dayF * 1.25 + duskG * 0.28 + nightF * 0.015 + (lighthouseLit ? 0.55 : 0);
      sun.color.copy(new THREE.Color(PALETTE.cream)).lerp(new THREE.Color(PALETTE.warmYellow), clamp01(1 - elev * 2.2));

      cur.copy(nightSky).lerp(daySky, dayF).lerp(duskWarm, clamp01(duskG) * 0.55);
      if (lighthouseLit) cur.lerp(new THREE.Color(PALETTE.cream), 0.18);
      (scene.background as THREE.Color).copy(cur);
      fog.color.copy(cur);
      applyFog();

      hemi.color.copy(cur).lerp(new THREE.Color(PALETTE.cream), 0.38);
      hemi.groundColor.copy(new THREE.Color(PALETTE.sand)).multiplyScalar(0.62 + dayF * 0.38);
      hemi.intensity = 0.28 + dayF * 0.5 + duskG * 0.16 - nightF * 0.06 + (lighthouseLit ? 0.22 : 0);

      domeMat.uniforms.uTop.value.copy(nightSky).lerp(daySky, dayF).lerp(duskWarm, clamp01(duskG) * 0.25);
      domeMat.uniforms.uHorizon.value.copy(cur).lerp(new THREE.Color(PALETTE.cream), 0.06);
      moon.position.set(-Math.cos(ang) * 72, Math.max(-elev, -0.2) * 55 + 8, 34);
      (moon.material as THREE.MeshBasicMaterial).opacity = nightF * 0.88;
      starMat.opacity = nightF * (0.9 - clamp01(duskG) * 0.25);
      fireflyMat.opacity = nightF * 0.82;

      for (let i = 0; i < fireflyCount; i++) {
        const phase = skyTime * (0.55 + (i % 5) * 0.08) + i * 1.73;
        fireflyPositions[i * 3] = fireflyBase[i * 3] + Math.sin(phase) * 0.42;
        fireflyPositions[i * 3 + 1] = fireflyBase[i * 3 + 1] + Math.sin(phase * 1.7) * 0.25;
        fireflyPositions[i * 3 + 2] = fireflyBase[i * 3 + 2] + Math.cos(phase * 0.83) * 0.36;
      }
      fireflyAttr.needsUpdate = true;

      for (let i = 0; i < mists.length; i++) {
        mists[i].position.x = mistBases[i].x + Math.sin(skyTime * 0.09 + i) * 1.2;
        mists[i].position.z = mistBases[i].z + Math.cos(skyTime * 0.07 + i) * 0.65;
      }

      glowMat.emissiveIntensity = Math.max(0.12 + lampF * 1.35, lighthouseLit ? 1.1 : 0);
      for (const nl of nightLights) {
        nl.light.intensity = lighthouseLit ? Math.max(nl.base * lampF, nl.base * 0.85) : nl.base * lampF;
      }
      beamOuterMat.uniforms.uOpacity.value = Math.max(nightF * 0.11, lighthouseLit ? 0.07 : 0);
      beamInnerMat.uniforms.uOpacity.value = Math.max(nightF * 0.07, lighthouseLit ? 0.045 : 0);
      beamGroup.rotation.y = skyTime * 0.16;
    },
    setFogRelief(f: number): void {
      fogRelief = f;
      applyFog();
    },
    setFogStage(delivered: number): void {
      // 每送达一封减淡 11%，7 档可感知，且保留昼夜基础雾形
      fogRelief = 1 - Math.max(0, Math.min(7, delivered)) * 0.11;
      applyFog();
    },
    setLighthouseLit(lit: boolean): void {
      lighthouseLit = lit;
      if (lit) fogRelief = Math.min(fogRelief, 0.03);
      applyFog();
    },
    get fogDensity(): number {
      return fog.density;
    },
    get lighthouseLit(): boolean {
      return lighthouseLit;
    },
  };
}
