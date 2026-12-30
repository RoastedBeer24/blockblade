// 훈련 기계를 세우고, 규칙의 상태에 맞는 동작을 튼다. 공격은 규칙의 틱에 맞춰 튼다 (신호와 닿는 순간이 그림과 어긋나지 않는다).
// 휘두르는 칼에는 주황 궤적이 남고, 맞으면 몸이 하얗게 번쩍이며 떨린다.

import * as THREE from "three";
import { SORTS } from "../sim/rules";
import { DT, type Foe } from "../sim/types";
import type { Model } from "./models";
import { Trail } from "./trail";

const CLIP: Record<Foe["mode"], string> = { idle: "idle", chase: "move", back: "move", attack: "attack", hurt: "hurt", stun: "stun", broken: "broken", down: "down", rise: "rise" };
const LOOPS = new Set(["idle", "move", "stun", "broken"]);

export class FoeActor {
  readonly root = new THREE.Group();
  readonly trail = new Trail(0.2, { hot: "#fff2c0", mid: "#ffae35", cool: "#f2701f", deep: "#7a2a10" });
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private weight = new Map<string, number>();
  private loopT = 0;
  private prev = { x: 0, z: 0, yaw: 0 };
  private now = { x: 0, z: 0, yaw: 0 };
  private blade: THREE.Object3D | null;
  private ends: [THREE.Vector3, THREE.Vector3] | null = null;
  private skin: THREE.MeshLambertMaterial | null;
  private swinging = false;

  constructor(private model: Model) {
    this.root.add(model.scene);
    this.mixer = new THREE.AnimationMixer(model.scene);
    for (const clip of model.clips) {
      const a = this.mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(0);
      this.actions.set(clip.name, a);
      this.weight.set(clip.name, 0);
    }
    this.skin = (model.bodies[0]?.material as THREE.MeshLambertMaterial) ?? null;
    this.blade = model.bones.get("blade") ?? null;
    const mesh = this.blade?.children.find((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh);
    if (mesh) {
      // 가장 긴 축이 칼날이고, 원점(손)에서 먼 쪽 끝이 칼끝이다
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!, size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const k = size.x > size.y && size.x > size.z ? 0 : size.y > size.z ? 1 : 2, lo = box.min.getComponent(k), hi = box.max.getComponent(k), far = Math.abs(hi) > Math.abs(lo) ? hi : lo, near = far === hi ? lo : hi;
      this.ends = [mid.clone().setComponent(k, near + (far - near) * 0.3), mid.clone().setComponent(k, far)];
    }
  }

  /** 머리 위의 자리 (체력 표시와 신호가 뜨는 곳). */
  head(): THREE.Vector3 {
    return new THREE.Vector3(this.root.position.x, 0.95, this.root.position.z);
  }
  /** 화면에서 치운다 (몸은 버리지 않는다. 같은 종류의 기계가 다시 설 때 쓴다). */
  drop(): void {
    this.root.removeFromParent();
    this.trail.mesh.removeFromParent();
  }
  /** 다시 세우기 전에: 틀던 동작과 궤적, 몸의 빛을 비운다. */
  reset(): void {
    for (const [name, a] of this.actions) (this.weight.set(name, 0), a.setEffectiveWeight(0));
    this.trail.cut();
    this.swinging = false;
    this.skin?.emissive.setScalar(0);
  }
  tick(f: Foe, jump = false): void {
    this.prev = jump ? { x: f.x, z: f.z, yaw: f.yaw } : this.now;
    this.now = { x: f.x, z: f.z, yaw: f.yaw };
    // 쓰러졌다가 제자리에서 다시 켜질 때처럼 멀리 옮겨지면 미끄러지지 않고 곧바로 옮긴다
    if (Math.hypot(this.now.x - this.prev.x, this.now.z - this.prev.z) > 1.5) this.prev = this.now;
  }

  draw(f: Foe, dt: number, alpha: number, frozen: boolean): void {
    const p = this.prev, n = this.now, turn = Math.atan2(Math.sin(n.yaw - p.yaw), Math.cos(n.yaw - p.yaw));
    // 맞으면 잠깐 떨린다. 세게 맞을수록 크게
    const shake = f.flinch > 0 && f.mode !== "down" ? Math.min(0.05, 0.012 * f.power) * (f.flinch / 14) : 0, s = performance.now() * 0.09;
    this.root.position.set(p.x + (n.x - p.x) * alpha + Math.sin(s * 1.7) * shake, 0, p.z + (n.z - p.z) * alpha + Math.cos(s * 2.3) * shake);
    this.root.rotation.y = p.yaw + turn * alpha;
    const clip = f.mode === "attack" ? `attack${f.kind + 1}` : CLIP[f.mode], sec = (f.t + (frozen ? 0 : alpha)) * DT, timed = !LOOPS.has(clip);
    if (!frozen) this.loopT += dt;
    for (const [name, a] of this.actions) {
      const want = name === clip ? 1 : 0, w = this.weight.get(name)! + (want - this.weight.get(name)!) * Math.min(1, dt * (timed ? 24 : 10));
      this.weight.set(name, w);
      a.setEffectiveWeight(w);
      if (w < 0.001) continue;
      const len = a.getClip().duration;
      a.time = name !== clip ? a.time : timed ? Math.min(sec, len - 0.001) : this.loopT % len;
    }
    this.mixer.update(0);
    if (this.skin) {
      // 맞은 순간 하얗게 번쩍이고, 용해된 동안은 달아오른 듯 붉게 일렁인다
      const hit = f.flinch > Math.round(14 + (f.power - 1) * 8) - 3 && f.mode !== "down", glow = f.melt > 0 ? 0.16 + 0.08 * Math.sin(performance.now() * 0.012) : 0;
      if (hit) this.skin.emissive.setScalar(0.28);
      else this.skin.emissive.setRGB(glow * 1.6, glow * 0.5, glow * 0.1);
    }
    // 휘두르는 동안 칼의 궤적을 남긴다
    // (사격 기계의 포신은 휘두르지 않는다)
    const a = SORTS[f.sort].attacks[f.kind], swing = !SORTS[f.sort].shot && f.mode === "attack" && f.t >= a.wind - 4 && f.t <= a.wind + 3;
    if (swing && this.blade && this.ends && !frozen) {
      if (!this.swinging) this.trail.cut();
      this.root.updateMatrixWorld(true);
      this.trail.add(this.blade.localToWorld(this.ends[0].clone()), this.blade.localToWorld(this.ends[1].clone()));
    }
    this.swinging = swing;
    this.trail.update(frozen ? 0 : dt);
  }
}
