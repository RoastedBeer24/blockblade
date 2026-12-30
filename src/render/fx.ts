// 이펙트 레이어: pixelfx 이펙트를 카메라를 마주 보는 판에 실시간으로 그린다. alles의 src/render/fx.ts를 3인칭 화면에 맞게 줄였다.
// 이펙트마다 색 버퍼와 빛 버퍼를 텍스처로 올리고, 빛은 더해서 그린다.

import * as THREE from "three";
import { clearFrame, createFrame, createFx, type Frame, type FxInstance, type FxModule } from "pixelfx";
import * as critHit from "pixelfx/fx/impacts/crit-hit";
import * as groundSlam from "pixelfx/fx/impacts/ground-slam";
import * as hitSpark from "pixelfx/fx/impacts/hit-spark";
import * as parry from "pixelfx/fx/impacts/parry";
import * as doubleSlash from "pixelfx/fx/melee/double-slash";
import * as plasma from "pixelfx/fx/explosions/plasma-explosion";
import * as dustPuff from "../art/fx/dust-puff";
import * as lockMark from "../art/fx/lock-mark";
import * as shards from "../art/fx/shards";
import * as summon from "../art/fx/summon";
import * as trace from "../art/fx/trace";
import * as absorb from "../art/fx/absorb";
import * as warn from "../art/fx/warn";
import * as erupt from "../art/fx/erupt";
import * as shardfly from "../art/fx/shardfly";
import * as stuck from "../art/fx/stuck";
import * as spellCharge from "pixelfx/fx/arcane/spell-charge";
import * as bluntHit from "pixelfx/fx/impacts/blunt-hit";
import * as rockSpike from "../art/fx/rock-spike";
import * as rubble from "../art/fx/rubble";
import * as crackMark from "../art/fx/crack-mark";
import * as bolt from "../art/fx/bolt";

const REGISTRY: Record<string, FxModule> = { bolt: bolt as FxModule, "rock-spike": rockSpike as FxModule, rubble: rubble as FxModule, "crack-mark": crackMark as FxModule, shardfly: shardfly as FxModule, stuck: stuck as FxModule, "impacts/hit-spark": hitSpark, "impacts/crit-hit": critHit, "impacts/parry": parry, "impacts/ground-slam": groundSlam, "dust-puff": dustPuff as FxModule, summon: summon as FxModule, shards: shards as FxModule, "lock-mark": lockMark as FxModule, trace: trace as FxModule, absorb: absorb as FxModule, warn: warn as FxModule, "impacts/blunt-hit": bluntHit, "melee/double-slash": doubleSlash, "explosions/plasma-explosion": plasma, erupt: erupt as FxModule, "arcane/spell-charge": spellCharge };
/** 이펙트의 한 픽셀 (칸). 인물의 텍스처보다 조금 굵다. */
export const PX = 1 / 56;

export const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = vec2(uv.x, 1.0 - uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
export const FRAG = /* glsl */ `
  uniform sampler2D tColor;
  uniform sampler2D tLight;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tColor, vUv);
    vec3 l = texture2D(tLight, vUv).rgb;
    if (c.a + l.r + l.g + l.b < 0.004) discard;
    // 색은 덮어 그리고 빛은 더한다 (미리 곱한 알파)
    gl_FragColor = vec4(c.rgb * c.a * 1.1 + l * 1.15, c.a) * uFade;
    #include <colorspace_fragment>
  }`;
export const asTexture = (buf: Uint32Array, w: number, h: number) => {
  const t = new THREE.DataTexture(new Uint8Array(buf.buffer as ArrayBuffer), w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};
interface Live { fx: FxInstance; frame: Frame; mesh: THREE.Mesh; texC: THREE.DataTexture; texL: THREE.DataTexture; acc: number; step: number; left: number; follow?: () => THREE.Vector3; pin?: number }

export class FxLayer {
  readonly group = new THREE.Group();
  private live: Live[] = [];

  /** at은 이펙트의 기준점이 놓일 자리. flip이면 좌우를 뒤집는다. follow를 주면 이펙트가 그 자리를 따라다닌다.
   * hold면 거두라고 할 때까지 남고(돌려준 것을 부르면 거둔다), pin이면 멀어져도 화면에서 같은 크기로 보인다. */
  spawn(name: string, at: THREE.Vector3, o: { seed?: number; flip?: boolean; scale?: number; with?: Record<string, unknown>; follow?: () => THREE.Vector3; hold?: boolean; pin?: boolean } = {}): () => void {
    const mod = REGISTRY[name];
    if (!mod) return () => {};
    const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, k = PX * (o.scale ?? 1);
    const fx = createFx(mod, { ...o.with, ...(o.seed === undefined ? {} : { seed: o.seed }) });
    // 이펙트는 자기 기준점을 (0, 0)으로 두고 그린다. 프레임의 왼쪽 위를 그만큼 당겨 둔다
    const frame = createFrame(w, h, -ox, -oy), texC = asTexture(frame.color, w, h), texL = asTexture(frame.light, w, h);
    const mat = new THREE.ShaderMaterial({ uniforms: { tColor: { value: texC }, tLight: { value: texL }, uFade: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
    // 기준점이 판의 원점에 오도록 판을 옮긴다
    const geo = new THREE.PlaneGeometry(w * k, h * k).translate((w / 2 - ox) * k, (oy - h / 2) * k, 0), mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(at);
    if (o.flip) mesh.scale.x = -1;
    mesh.renderOrder = 5;
    this.group.add(mesh);
    const it: Live = { fx, frame, mesh, texC, texL, acc: 1, step: 1 / (mod.meta.fps || 30), left: o.hold ? Infinity : mod.meta.duration + 0.3, follow: o.follow, pin: o.pin ? (o.flip ? -1 : 1) : 0 };
    this.live.push(it);
    // 되풀이되는 이펙트를 붙들어 둔 쪽이 이것을 불러 거둔다
    return () => void (it.left = Math.min(it.left, 0.12));
  }

  update(dt: number, camera: THREE.Camera): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i];
      it.fx.update(dt);
      it.acc += dt;
      it.left -= dt;
      it.mesh.quaternion.copy(camera.quaternion);
      if (it.follow) it.mesh.position.copy(it.follow());
      // 멀리 있어도 화면에서 같은 크기로 보이게 한다 (표적의 표시)
      if (it.pin) it.mesh.scale.setScalar(Math.max(0.6, camera.position.distanceTo(it.mesh.position) / 6));
      if (it.left < 0.2) (it.mesh.material as THREE.ShaderMaterial).uniforms.uFade.value = Math.max(0, it.left / 0.2);
      // 되풀이되는 이펙트는 스스로 끝나지 않는다. 수명을 정해 거둔다
      if ((it.fx.done() && it.left !== Infinity) || it.left <= 0) {
        this.group.remove(it.mesh);
        it.mesh.geometry.dispose();
        (it.mesh.material as THREE.Material).dispose();
        it.texC.dispose();
        it.texL.dispose();
        this.live.splice(i, 1);
        continue;
      }
      if (it.acc >= it.step) {
        it.acc %= it.step;
        clearFrame(it.frame);
        it.fx.draw(it.frame);
        it.texC.needsUpdate = it.texL.needsUpdate = true;
      }
    }
  }
}
