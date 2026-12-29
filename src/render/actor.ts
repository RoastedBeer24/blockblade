// 주인공의 모델을 세우고, 규칙의 상태에 맞는 동작을 섞어 튼다.
// 베기, 구르기, 받아치기는 규칙의 진행(틱)에 맞춰 튼다. 그림과 판정이 어긋나지 않는다.

import * as THREE from "three";
import { ARMED } from "../sim/rules";
import { DT, type Fighter } from "../sim/types";
import { loadModel, type Model } from "./models";

const sources = import.meta.glob("../art/model/*.gltf", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;
/** 외곽선의 굵기: 모델의 0.7단위. */
export const OUTLINE = 0.7 / 32;
export const openModel = async (name: string): Promise<Model> => loadModel(await sources[`../art/model/${name}.gltf`](), OUTLINE);

/** 한 걸음 한 바퀴가 제 속도로 도는 이동 속도. 이보다 빠르면 동작도 그만큼 빨라진다. */
const PACE = { walk: 2.2, run: 4.2 };

export class Actor {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private weight = new Map<string, number>();
  private loopT = 0;
  private blink = 2;
  private prev = { x: 0, z: 0, yaw: 0 };
  private now = { x: 0, z: 0, yaw: 0 };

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
  }

  /** 규칙이 한 틱 돈 뒤에 부른다. 틱 사이는 draw가 이어 그린다. */
  tick(h: Fighter, jump = false): void {
    this.prev = jump ? { x: h.x, z: h.z, yaw: h.yaw } : this.now;
    this.now = { x: h.x, z: h.z, yaw: h.yaw };
  }

  /** alpha는 지난 틱에서 이번 틱으로 가는 정도 (0..1). frozen이면 맞는 순간의 멈춤이라 동작이 흐르지 않는다. */
  draw(h: Fighter, dt: number, alpha: number, frozen: boolean): void {
    const p = this.prev, n = this.now, turn = Math.atan2(Math.sin(n.yaw - p.yaw), Math.cos(n.yaw - p.yaw));
    this.root.position.set(p.x + (n.x - p.x) * alpha, 0, p.z + (n.z - p.z) * alpha);
    this.root.rotation.y = p.yaw + turn * alpha;

    // 무엇을 틀 것인가
    const sec = (h.t + (frozen ? 0 : alpha)) * DT;
    let clip = h.armed > 0 ? "guard" : "idle", at: number | null = null;
    if (h.mode === "attack") (clip = `attack${h.combo + 1}`), (at = sec);
    else if (h.mode === "roll") (clip = "roll"), (at = sec);
    else if (h.mode === "parry") (clip = "parry"), (at = sec);
    else if (h.speed > 0.3) clip = h.speed > 3 ? "run" : "walk";
    if (!frozen) this.loopT += dt * (clip === "run" ? h.speed / PACE.run : clip === "walk" ? h.speed / PACE.walk : 1);
    for (const [name, a] of this.actions) {
      const want = name === clip ? 1 : 0, rate = at === null && want ? 10 : 22;
      const w = this.weight.get(name)! + (want - this.weight.get(name)!) * Math.min(1, dt * rate);
      this.weight.set(name, w);
      a.setEffectiveWeight(w);
      if (w < 0.001) continue;
      const len = a.getClip().duration;
      a.time = name === clip && at !== null ? Math.min(at, len - 0.001) : name === clip || !/^(attack|roll|parry)/.test(name) ? this.loopT % len : a.time;
    }
    this.mixer.update(0);

    // 표정: 싸울 때는 눈매가 매섭고, 가끔 눈을 깜빡인다
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 2.4 + Math.random() * 2.5;
    const mood = h.mode === "attack" || h.mode === "parry" ? "fight" : this.blink < 0 ? "blink" : "calm";
    for (const [name, bone] of this.model.bones) if (name.startsWith("face_")) bone.visible = name === `face_${mood}`;
    // 검: 싸울 때 손에 나타나고, 한동안 쓰지 않으면 사라진다
    const blade = this.model.bones.get("blade");
    if (blade) {
      blade.visible = h.armed > 0;
      blade.scale.setScalar(Math.min(1, 0.3 + (ARMED - h.armed + 1) * 0.35, 0.2 + h.armed * 0.14));
    }
  }
}
