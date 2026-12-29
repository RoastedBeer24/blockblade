// 칼이 지나간 자리에 남는 띠. 칼날의 두 점(안쪽, 칼끝)을 화면보다 잘게 받아 이어 붙인다.
// 무늬는 pixelfx로 그린 한 장(src/art/fx/slash-trail.ts)이고, 가로가 시간이다: 방금 지난 자리가 가장 밝다.

import * as THREE from "three";
import { clearFrame, createFrame, createFx, type FxModule } from "pixelfx";
import * as pattern from "../art/fx/slash-trail";
import { asTexture, FRAG, VERT } from "./fx";

const MAX = 120;
interface Sample { a: THREE.Vector3; b: THREE.Vector3; born: number; cut: number }

export class Trail {
  readonly mesh: THREE.Mesh;
  private pts: Sample[] = [];
  private now = 0;
  private cutId = 0;
  private pos = new Float32Array(MAX * 6);
  private uv = new Float32Array(MAX * 4);
  private index = new Uint16Array(MAX * 6);

  /** life는 띠가 남는 시간(초). */
  /** tones로 띠의 색을 바꾼다 (밝은 데서 어두운 데로 네 가지). */
  constructor(private life = 0.2, tones?: { hot: string; mid: string; cool: string; deep: string }) {
    const [w, h] = pattern.meta.size, frame = createFrame(w, h, 0, 0), fx = createFx(pattern as FxModule, tones);
    clearFrame(frame);
    fx.draw(frame);
    const mat = new THREE.ShaderMaterial({ uniforms: { tColor: { value: asTexture(frame.color, w, h) }, tLight: { value: asTexture(frame.light, w, h) }, uFade: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("uv", new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  /** 칼날의 안쪽 점과 칼끝 (세계의 자리). */
  add(a: THREE.Vector3, b: THREE.Vector3): void {
    this.pts.push({ a: a.clone(), b: b.clone(), born: this.now, cut: this.cutId });
    if (this.pts.length > MAX) this.pts.shift();
  }
  /** 다음에 받는 점은 앞의 것과 잇지 않는다 (새로운 베기). */
  cut(): void {
    this.cutId++;
  }

  update(dt: number): void {
    this.now += dt;
    while (this.pts.length && this.now - this.pts[0].born > this.life) this.pts.shift();
    const n = this.pts.length, geo = this.mesh.geometry;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const q = this.pts[i], u = (this.now - q.born) / this.life;
      this.pos.set([q.a.x, q.a.y, q.a.z, q.b.x, q.b.y, q.b.z], i * 6);
      this.uv.set([u, 1, u, 0], i * 4);
      // 다른 베기의 점과는 잇지 않는다
      if (i + 1 < n && this.pts[i + 1].cut === q.cut) (this.index.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], k), (k += 6));
    }
    geo.setDrawRange(0, k);
    geo.index!.needsUpdate = true;
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
  }
}
