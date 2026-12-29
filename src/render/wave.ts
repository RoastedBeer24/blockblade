// 참격의 파동 (트란스무타티오): 비스듬한 초승달 모양의 띠가 앞으로 날아가며 넓어지고, 끝에서부터 낱알로 흩어진다.
// 무늬는 칼의 궤적과 같은 한 장(src/art/fx/slash-trail.ts)을 속성의 색으로 칠해 쓴다.

import * as THREE from "three";
import { clearFrame, createFrame, createFx, type FxModule } from "pixelfx";
import * as pattern from "../art/fx/slash-trail";
import { asTexture, FRAG, VERT } from "./fx";

const N = 18, LIFE = 0.36;
interface Live { mesh: THREE.Mesh; t: number; x: number; z: number; yaw: number; reach: number }

export class Waves {
  readonly group = new THREE.Group();
  private live: Live[] = [];
  private mats = new Map<string, { c: THREE.DataTexture; l: THREE.DataTexture }>();

  /** (x, z)에서 yaw 쪽으로 reach만큼 날아간다. tones는 밝은 데서 어두운 데로 네 가지 색. */
  fire(x: number, z: number, yaw: number, reach: number, tones: { hot: string; mid: string; cool: string; deep: string }): void {
    const key = tones.mid;
    if (!this.mats.has(key)) {
      const [w, h] = pattern.meta.size, frame = createFrame(w, h, 0, 0), fx = createFx(pattern as FxModule, tones);
      clearFrame(frame);
      fx.draw(frame);
      this.mats.set(key, { c: asTexture(frame.color, w, h), l: asTexture(frame.light, w, h) });
    }
    const tex = this.mats.get(key)!;
    const mat = new THREE.ShaderMaterial({ uniforms: { tColor: { value: tex.c }, tLight: { value: tex.l }, uFade: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const geo = new THREE.BufferGeometry(), index: number[] = [];
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((N + 1) * 4), 2));
    for (let i = 0; i < N; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    this.group.add(mesh);
    const it = { mesh, t: 0, x, z, yaw, reach };
    this.live.push(it);
    this.shape(it);
  }

  private shape(it: Live): void {
    const k = Math.min(1, it.t / LIFE), go = 1 - (1 - k) ** 2, d = 0.9 + (it.reach - 1.2) * go, R = 1.5 + 0.9 * go, A = 1.05;
    const fx = -Math.sin(it.yaw), fz = -Math.cos(it.yaw), rx = Math.cos(it.yaw), rz = -Math.sin(it.yaw);
    const pos = it.mesh.geometry.attributes.position as THREE.BufferAttribute, uv = it.mesh.geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * 2 - 1, th = s * A, taper = Math.cos((s * Math.PI) / 2) ** 0.7;
      // 앞 가장자리: 앞으로 볼록한 호. 왼쪽 아래에서 오른쪽 위로 비스듬히 선다
      const f = d + R * (Math.cos(th) - 1), r = R * Math.sin(th), y = 0.95 - 0.55 * s, w = 0.75 * taper;
      pos.setXYZ(i * 2, it.x + fx * (f - w) + rx * r, y - 0.4 * taper, it.z + fz * (f - w) + rz * r);
      pos.setXYZ(i * 2 + 1, it.x + fx * f + rx * r, y, it.z + fz * f + rz * r);
      // 가운데가 가장 밝고, 시간이 갈수록 양 끝에서부터 흩어진다
      const u = Math.min(0.98, Math.abs(s) * 0.5 + k * 0.5);
      uv.setXY(i * 2, u, 1);
      uv.setXY(i * 2 + 1, u, 0);
    }
    pos.needsUpdate = uv.needsUpdate = true;
    (it.mesh.material as THREE.ShaderMaterial).uniforms.uFade.value = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i];
      it.t += dt;
      if (it.t >= LIFE) {
        this.group.remove(it.mesh);
        it.mesh.geometry.dispose();
        (it.mesh.material as THREE.Material).dispose();
        this.live.splice(i, 1);
      } else this.shape(it);
    }
  }
}
