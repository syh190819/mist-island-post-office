import * as THREE from 'three';
import { PALETTE } from '../palette';

export interface Cat {
  group: THREE.Group;
  /** dt：帧间隔；speed：0..1（0 静止，1 移动中） */
  update(dt: number, speed: number): void;
}

/** 程序化建模：戴邮局绿围巾、背小邮包的猫邮差（面朝 +z） */
export function buildCat(): Cat {
  const group = new THREE.Group();
  const inner = new THREE.Group(); // 颠簸容器（跑动起伏）
  group.add(inner);

  const greyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.fogBlue).lerp(new THREE.Color(PALETTE.cream), 0.58),
    flatShading: true,
    roughness: 0.85,
  });
  const creamMat = new THREE.MeshStandardMaterial({ color: PALETTE.cream, flatShading: true, roughness: 0.9 });
  const greenMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.postGreen).lerp(new THREE.Color(PALETTE.cream), 0.1),
    emissive: PALETTE.postGreen,
    emissiveIntensity: 0.28,
    flatShading: true,
    roughness: 0.65,
  });
  const terraMat = new THREE.MeshStandardMaterial({ color: PALETTE.terra, flatShading: true, roughness: 0.8 });
  const deepMat = new THREE.MeshStandardMaterial({ color: PALETTE.deepSea, flatShading: true, roughness: 0.6 });

  // 身体（胶囊沿 z 轴）
  const bodyGeo = new THREE.CapsuleGeometry(0.21, 0.36, 6, 12);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, greyMat);
  body.position.y = 0.36;
  inner.add(body);

  // 头
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), greyMat);
  head.position.set(0, 0.56, 0.33);
  inner.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), creamMat);
  muzzle.position.set(0, 0.5, 0.47);
  inner.add(muzzle);

  // 耳朵（锥）
  const earGeo = new THREE.ConeGeometry(0.075, 0.16, 5);
  const earL = new THREE.Mesh(earGeo, greyMat);
  earL.position.set(-0.105, 0.7, 0.28);
  earL.rotation.z = 0.28;
  const earR = earL.clone();
  earR.position.x = 0.105;
  earR.rotation.z = -0.28;
  inner.add(earL, earR);

  // 眼睛与鼻子
  const eyeGeo = new THREE.SphereGeometry(0.03, 8, 6);
  const eyeL = new THREE.Mesh(eyeGeo, deepMat);
  eyeL.position.set(-0.078, 0.6, 0.47);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.078;
  inner.add(eyeL, eyeR);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), terraMat);
  nose.position.set(0, 0.53, 0.545);
  inner.add(nose);

  // 绿围巾（颈环 + 垂尾）
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.085, 10, 16), greenMat);
  scarf.position.set(0, 0.44, 0.2);
  scarf.rotation.x = 1.05;
  inner.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.055, 0.32), greenMat);
  scarfTail.position.set(-0.06, 0.38, 0.06);
  scarfTail.rotation.x = 0.45;
  inner.add(scarfTail);

  // 小邮包 + 背带
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.12), terraMat);
  bag.position.set(-0.25, 0.34, 0.03);
  inner.add(bag);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), creamMat);
  strap.position.set(-0.02, 0.43, 0.1);
  strap.rotation.z = 0.55;
  inner.add(strap);

  // 四条腿（带摆动枢轴）
  const legGeo = new THREE.CapsuleGeometry(0.055, 0.14, 4, 8);
  const legPivots: THREE.Group[] = [];
  const legPos: [number, number][] = [
    [-0.14, 0.17],
    [0.14, 0.17],
    [-0.14, -0.17],
    [0.14, -0.17],
  ];
  for (const [lx, lz] of legPos) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.26, lz);
    const leg = new THREE.Mesh(legGeo, greyMat);
    leg.position.y = -0.12;
    pivot.add(leg);
    inner.add(pivot);
    legPivots.push(pivot);
  }

  // 尾巴（三段折线）
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.42, -0.28);
  const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 8), greyMat);
  seg1.position.set(0, 0.02, -0.08);
  seg1.rotation.x = -0.45;
  const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.1, 4, 8), greyMat);
  seg2.position.set(0, 0.1, -0.16);
  seg2.rotation.x = -0.75;
  const seg3 = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.08, 4, 8), greyMat);
  seg3.position.set(0, 0.2, -0.21);
  seg3.rotation.x = -1.0;
  tailPivot.add(seg1, seg2, seg3);
  inner.add(tailPivot);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });

  let t = 0;
  return {
    group,
    update(dt: number, speed: number): void {
      t += dt * (2 + speed * 7);
      inner.position.y = Math.abs(Math.sin(t)) * (0.008 + speed * 0.05);
      inner.rotation.z = Math.sin(t) * 0.03 * speed;
      for (let i = 0; i < 4; i++) {
        const phase = i === 0 || i === 3 ? 0 : Math.PI; // 对角步态
        legPivots[i].rotation.x = Math.sin(t + phase) * (0.08 + speed * 0.5);
      }
      tailPivot.rotation.y = Math.sin(t * 0.55) * 0.5;
      tailPivot.rotation.x = Math.sin(t * 0.35) * 0.12;
      scarfTail.rotation.x = 0.45 + Math.sin(t * 0.9) * (0.06 + speed * 0.12);
      earL.rotation.z = 0.28 + Math.sin(t * 1.3) * 0.05;
      earR.rotation.z = -0.28 - Math.sin(t * 1.15) * 0.05;
    },
  };
}
