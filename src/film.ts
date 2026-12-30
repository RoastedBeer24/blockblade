// 영상을 찍을 때만 쓰는 것 (tools/intro.mjs). 게임 화면에는 들어가지 않는다 (개발 서버에서 ?shot으로 열었을 때만 읽는다).
// 인물 뒤에서 드는 테두리 빛, 먼 벽을 가라앉히는 안개, 밝은 이펙트의 번짐을 얹는다.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

export interface CineLook {
  /** 테두리 빛의 색과 세기. */
  tint: string;
  rim: number;
  /** 테두리 빛이 인물의 허리보다 얼마나 높은 데서 드는가 (칸). 낮을수록 바닥에 덜 닿는다. */
  lift: number;
  /** 인물의 머리 위에서 내려 비추는 빛의 세기와 퍼지는 각도. 둘레는 어둡고 싸우는 자리만 밝다. */
  pool: number;
  cone: number;
  /** 훈련장의 하늘빛과 햇빛에 곱하는 값 (1이면 게임과 같다). */
  hemi: number;
  sun: number;
  /** 안개의 색, 시작하는 거리와 다 덮이는 거리. */
  fog: string;
  near: number;
  far: number;
  /** 번짐의 세기, 퍼지는 넓이, 번지기 시작하는 밝기. */
  bloom: number;
  radius: number;
  threshold: number;
}
export const LOOK: CineLook = { tint: "#ffd9a0", rim: 2.4, lift: 1.2, pool: 2.2, cone: 0.5, hemi: 0.62, sun: 0.55, fog: "#0d1220", near: 7, far: 40, bloom: 0.26, radius: 0.35, threshold: 0.9 };

export class Cine {
  private readonly rim = new THREE.DirectionalLight("#ffffff", 0);
  private readonly spot = new THREE.SpotLight("#fff4e2", 0, 0, 0.5, 0.85, 0);
  private readonly fog = new THREE.Fog("#000000", 1, 100);
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly base: number[];
  private readonly dir = new THREE.Vector3();
  private lift = 1.2;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, camera: THREE.Camera, private lights: THREE.Light[]) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    // 모델의 외곽선이 스텐실을 쓴다. 가장자리도 게임처럼 다듬는다
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true });
    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(size.clone(), 0.4, 0.5, 0.85);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.base = lights.map((l) => l.intensity);
    scene.add(this.rim, this.rim.target, this.spot, this.spot.target);
    this.look(LOOK);
  }

  look(o: Partial<CineLook>): void {
    const k = { ...LOOK, ...o };
    this.rim.color.set(k.tint);
    this.rim.intensity = k.rim;
    this.lift = k.lift;
    this.spot.intensity = k.pool;
    this.spot.angle = k.cone;
    this.lights[0].intensity = this.base[0] * k.hemi;
    this.lights[1].intensity = this.base[1] * k.sun;
    this.fog.color.set(k.fog);
    this.fog.near = k.near;
    this.fog.far = k.far;
    this.scene.fog = this.fog;
    (this.scene.background as THREE.Color | null)?.set?.(k.fog);
    this.bloom.strength = k.bloom;
    this.bloom.radius = k.radius;
    this.bloom.threshold = k.threshold;
  }

  /** 테두리 빛을 놓는다: 카메라의 맞은편 옆에서 낮게 든다. 블록의 옆면을 긁어 인물의 가장자리가 밝아지고, 바닥에는 거의 닿지 않는다. */
  aim(cam: THREE.Vector3, x: number, y: number, z: number): void {
    this.dir.set(x - cam.x, 0, z - cam.z).normalize();
    this.rim.target.position.set(x, y + 0.7, z);
    this.rim.position.set(x + this.dir.x * 3.2 - this.dir.z * 5, y + 0.7 + this.lift, z + this.dir.z * 3.2 + this.dir.x * 5);
    // 머리 위의 빛은 카메라 쪽으로 조금 당겨, 카메라를 보는 면이 밝다
    this.spot.target.position.set(x, 0, z);
    this.spot.position.set(x - this.dir.x * 3.5, 10, z - this.dir.z * 3.5);
  }

  render(): void {
    this.composer.render();
  }
}
