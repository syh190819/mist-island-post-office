import * as THREE from 'three';
import { PALETTE, clamp01 } from '../palette';
import type { NightLight } from './props';

export interface SkySystem {
  update(hour: number): void;
  /** 送完全部信件后雾减淡（呼应“信送到雾散”的设定） */
  setFogRelief(f: number): void;
}

/**
 * 昼夜循环 + 黄昏起雾 + 夜间暖黄灯光。
 * hour ∈ [0,24)：6 点日出、18 点日落、18~20 点雾最浓。
 */
export function buildSky(
  scene: THREE.Scene,
  glowMat: THREE.MeshStandardMaterial,
  nightLights: NightLight[],
): SkySystem {
  const sun = new THREE.DirectionalLight(0xfff3dd, 1.1);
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
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0x9fb6c2, 0x8a7f66, 0.6);
  scene.add(hemi);

  const fog = new THREE.FogExp2(PALETTE.fogBlue, 0.004);
  scene.fog = fog;
  scene.background = new THREE.Color(PALETTE.fogBlue);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 16, 12),
    new THREE.MeshBasicMaterial({ color: PALETTE.cream, transparent: true, opacity: 0 }),
  );
  scene.add(moon);

  const nightSky = new THREE.Color(PALETTE.deepSea).multiplyScalar(0.32);
  const daySky = new THREE.Color(PALETTE.fogBlue).lerp(new THREE.Color(0xffffff), 0.3);
  const duskWarm = new THREE.Color(PALETTE.fogBlue).lerp(new THREE.Color(PALETTE.warmYellow), 0.55);
  const sunWarm = new THREE.Color(PALETTE.warmYellow);
  const sunDay = new THREE.Color(0xfff6e6);
  const white = new THREE.Color(0xffffff);
  const cur = new THREE.Color();

  let fogRelief = 1;

  return {
    update(hour: number): void {
      const ang = ((hour - 6) / 12) * Math.PI;
      const elev = Math.sin(ang);
      const dayF = clamp01(elev * 1.7);
      const nightF = clamp01((-elev + 0.06) / 0.36);
      const duskG =
        Math.exp(-((hour - 18.7) ** 2) / 1.1) + Math.exp(-((hour - 5.3) ** 2) / 1.1);

      // 太阳
      sun.position.set(Math.cos(ang) * 44, Math.max(elev, -0.25) * 40 + 3, -16);
      sun.intensity = dayF * 1.3 + 0.04;
      sun.color.copy(sunDay).lerp(sunWarm, clamp01(1 - elev * 2.2));

      // 天空与雾（黄昏起雾：duskG 项主导）
      cur.copy(nightSky).lerp(daySky, dayF).lerp(duskWarm, clamp01(duskG) * 0.55);
      (scene.background as THREE.Color).copy(cur);
      fog.color.copy(cur);
      fog.density = (0.0038 + duskG * 0.013 + nightF * 0.005) * fogRelief;

      // 半球环境光
      hemi.color.copy(cur).lerp(white, 0.3);
      hemi.intensity = 0.18 + dayF * 0.55;

      // 月亮
      moon.position.set(-Math.cos(ang) * 72, Math.max(-elev, -0.2) * 55 + 8, 34);
      (moon.material as THREE.MeshBasicMaterial).opacity = nightF * 0.9;

      // 夜灯与发光材质
      glowMat.emissiveIntensity = 0.12 + nightF * 1.55;
      for (const nl of nightLights) nl.light.intensity = nl.base * nightF;
    },
    setFogRelief(f: number): void {
      fogRelief = f;
    },
  };
}
