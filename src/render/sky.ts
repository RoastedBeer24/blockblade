// 본부 지구의 하늘과 빛. 하루의 시각을 따라 해와 달이 돌고, 빛의 색과 그림자의 방향, 하늘의 색이 이어서 바뀐다.
// 동쪽이 +X, 남쪽이 +Z다. 해는 6시에 동쪽에서 떠서 남쪽 하늘을 지나 19시에 서쪽으로 진다.

import * as THREE from "three";

/** 그 시각의 색과 밝기. 사이의 시각은 앞뒤를 섞는다. */
interface Tone { at: number; top: string; rim: string; light: string; power: number; sky: string; ground: string; fill: number }
const TONES: Tone[] = [
  { at: 0, top: "#0a0f24", rim: "#1c2644", light: "#8fa8ff", power: 0.42, sky: "#4c5c9c", ground: "#16161f", fill: 0.6 },
  { at: 4.6, top: "#0e1430", rim: "#26304e", light: "#8fa8ff", power: 0.4, sky: "#4c5c9c", ground: "#16161f", fill: 0.6 },
  { at: 6.2, top: "#33487e", rim: "#f0a070", light: "#ffb070", power: 1.2, sky: "#9aa4d8", ground: "#4a3c40", fill: 1.25 },
  { at: 8, top: "#4a8ce0", rim: "#bfe0f8", light: "#fff0d8", power: 2.4, sky: "#b8d0f4", ground: "#5a5a50", fill: 1.8 },
  { at: 12.5, top: "#3c84e6", rim: "#c8e6fa", light: "#fff8ea", power: 2.8, sky: "#c0d8f8", ground: "#606458", fill: 2.0 },
  { at: 16.5, top: "#4886d8", rim: "#f4dcb0", light: "#ffe2b0", power: 2.5, sky: "#c0cce8", ground: "#5e5848", fill: 1.8 },
  { at: 18.6, top: "#3a4884", rim: "#ff8850", light: "#ff9050", power: 1.3, sky: "#a8a0d0", ground: "#4a3a3c", fill: 1.2 },
  { at: 20, top: "#121834", rim: "#2a2c50", light: "#8fa8ff", power: 0.42, sky: "#4c5c9c", ground: "#16161f", fill: 0.65 },
  { at: 24, top: "#0a0f24", rim: "#1c2644", light: "#8fa8ff", power: 0.42, sky: "#4c5c9c", ground: "#16161f", fill: 0.6 },
];
const RISE = 6, SET = 19, FAR = 420;

/** 해가 있는 쪽 (단위 벡터). 밤에는 땅 밑으로 내려간다. */
export function sunDir(clock: number): THREE.Vector3 {
  const a = ((clock - RISE) / (SET - RISE)) * Math.PI;
  return new THREE.Vector3(Math.cos(a) * 0.9, Math.sin(a) + 0.02, 0.38).normalize();
}
/** 달이 있는 쪽. 해가 진 뒤에 떠서 해가 뜨기 전에 진다. */
export function moonDir(clock: number): THREE.Vector3 {
  const a = (((clock < RISE ? clock + 24 : clock) - SET) / (24 - SET + RISE)) * Math.PI;
  return new THREE.Vector3(Math.cos(a) * 0.8, Math.sin(a) * 0.9 + 0.04, -0.3).normalize();
}

export class Sky {
  /** 하늘의 둥근 천장, 해와 달, 별. 카메라를 따라다닌다. */
  readonly group = new THREE.Group();
  readonly hemi = new THREE.HemisphereLight("#ffffff", "#444444", 1);
  readonly sun = new THREE.DirectionalLight("#ffffff", 1);
  /** 안개의 색 (하늘의 가장자리 색). */
  readonly haze = new THREE.Color();
  /** 밤인 정도 (0이 낮, 1이 한밤). 가로등과 창의 불이 이것을 따른다. */
  night = 0;
  private dome: THREE.Mesh;
  private disc: THREE.Mesh;
  private moon: THREE.Mesh;
  private stars: THREE.Points;

  constructor() {
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(FAR, 24, 12),
      new THREE.ShaderMaterial({
        uniforms: { uTop: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGlow: { value: new THREE.Color() } },
        vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        // 위로 갈수록 하늘의 색, 가장자리는 지평선의 색. 해가 낮게 뜬 쪽의 지평선이 더 붉게 탄다
        fragmentShader: `uniform vec3 uTop, uRim, uGlow; uniform vec3 uSun; varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0), k = pow(h, 0.55);
            vec3 c = mix(uRim, uTop, k);
            float near = max(0.0, dot(normalize(vec3(vDir.x, 0.0, vDir.z)), normalize(vec3(uSun.x, 0.0, uSun.z))));
            c += uGlow * pow(near, 6.0) * (1.0 - k) * 0.6;
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
        side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      }),
    );
    this.dome.renderOrder = -10;
    const orb = (r: number, color: string) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color, fog: false, depthWrite: false, depthTest: false, transparent: true }));
      m.renderOrder = -8;
      return m;
    };
    this.disc = orb(15, "#fff6d8");
    this.moon = orb(10, "#dfe6ff");
    // 별: 위쪽 하늘에 흩뿌린다. 밤에만 보인다
    const n = 420, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12543.123) % 1, a = Math.abs(u) * Math.PI * 2, y = 0.08 + Math.abs(v) * 0.9, r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * r * (FAR - 10), y * (FAR - 10), Math.sin(a) * r * (FAR - 10)], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#e8eeff", size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false, depthTest: false }));
    this.stars.renderOrder = -9;
    this.group.add(this.dome, this.stars, this.disc, this.moon);

    this.sun.castShadow = true;
    this.cover(38, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 260;
  }
  /** 그림자가 드리우는 넓이(가운데에서 사방으로 half칸)와 그림자 그림의 크기. 넓이가 클수록 그림자가 무디므로 어긋남을 막는 값도 함께 키운다. */
  cover(half: number, size: number): void {
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -half;
    c.right = c.top = half;
    c.updateProjectionMatrix();
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    const texel = (half * 2) / size;
    this.sun.shadow.bias = -0.0006 - texel * 0.01;
    this.sun.shadow.normalBias = 0.02 + texel * 1.1;
  }

  /** clock은 시각(0..24), focus는 그림자가 드리우는 넓이의 가운데 (움직이지 않는 자리여야 그림자가 일렁이지 않는다), eye는 카메라의 자리. */
  update(clock: number, focus: THREE.Vector3, eye: THREE.Vector3): void {
    let k = 0;
    while (k < TONES.length - 2 && TONES[k + 1].at <= clock) k++;
    const a = TONES[k], b = TONES[k + 1], u = Math.max(0, Math.min(1, (clock - a.at) / (b.at - a.at))), mixC = (p: string, q: string) => new THREE.Color(p).lerp(new THREE.Color(q), u);
    const top = mixC(a.top, b.top), rim = mixC(a.rim, b.rim), s = sunDir(clock), m = moonDir(clock);
    const day = Math.max(0, Math.min(1, (s.y + 0.02) / 0.22));
    this.night = 1 - Math.max(0, Math.min(1, (s.y + 0.08) / 0.3));
    this.haze.copy(rim).lerp(top, 0.25);
    const mat = this.dome.material as THREE.ShaderMaterial;
    mat.uniforms.uTop.value.copy(top);
    mat.uniforms.uRim.value.copy(rim);
    mat.uniforms.uSun.value.copy(s);
    // 해가 낮을 때만 지평선이 탄다
    mat.uniforms.uGlow.value.set("#ff9a50").multiplyScalar(Math.max(0, 1 - Math.abs(s.y) / 0.3) * (s.y > -0.12 ? 1 : 0));
    this.group.position.copy(eye);
    for (const [orb, dir, show] of [[this.disc, s, day], [this.moon, m, this.night * Math.max(0, Math.min(1, m.y / 0.1))]] as const) {
      orb.position.copy(dir).multiplyScalar(FAR - 20);
      orb.lookAt(0, 0, 0);
      (orb.material as THREE.MeshBasicMaterial).opacity = show;
      orb.visible = show > 0.01;
    }
    (this.disc.material as THREE.MeshBasicMaterial).color.copy(mixC(a.light, b.light)).lerp(new THREE.Color("#ffffff"), 0.4);
    (this.stars.material as THREE.PointsMaterial).opacity = this.night * 0.9;
    // 빛은 해가 떠 있으면 해에서, 아니면 달에서 온다. 지평선 가까이에서는 약해져서 바뀌는 순간이 눈에 띄지 않는다
    const from = day > 0 ? s : m, low = Math.max(0, Math.min(1, from.y / 0.16));
    this.sun.color.copy(mixC(a.light, b.light));
    this.sun.intensity = (a.power + (b.power - a.power) * u) * (0.25 + 0.75 * low);
    this.sun.target.position.copy(focus);
    // 낮게 뜬 빛은 그림자가 끝없이 길어진다. 조금 들어 올려 길이를 묶는다
    this.sun.position.copy(focus).addScaledVector(new THREE.Vector3(from.x, Math.max(from.y, 0.22), from.z).normalize(), 130);
    this.hemi.color.copy(mixC(a.sky, b.sky));
    this.hemi.groundColor.copy(mixC(a.ground, b.ground));
    this.hemi.intensity = a.fill + (b.fill - a.fill) * u;
  }
}
