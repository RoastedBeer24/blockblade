// 주인공의 모델을 세우고, 규칙의 상태에 맞는 동작을 섞어 튼다.
// 베기, 구르기, 내려찍기는 규칙의 진행(틱)에 맞춰 튼다. 그림과 판정이 어긋나지 않는다.
// 검은 싸울 때 손잡이부터 칼끝까지 빛으로 채워지며 나타나고, 거둘 때 칼끝부터 조각으로 흩어진다.

import * as THREE from "three";
import { blowOf } from "../sim/game";
import { COAGULA, DISMISS, KITS, PLUNGE, RENE, SOLVE } from "../sim/rules";
import { DT, TICK_HZ, type Element, type Fighter } from "../sim/types";
import { ELEMENTS } from "./elements";
import { loadModel, type Model } from "./models";
import { Trail } from "./trail";

const sources = import.meta.glob("../art/model/*.gltf", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;
/** 외곽선의 굵기: 모델의 0.7단위. */
export const OUTLINE = 0.7 / 32;
export const openModel = async (name: string): Promise<Model> => loadModel(await sources[`../art/model/${name}.gltf`](), OUTLINE);

/** 한 걸음 한 바퀴가 제 속도로 도는 이동 속도. 이보다 빠르면 동작도 그만큼 빨라진다. */
const PACE = { walk: 2.2, run: 4.4 };
/** 규칙의 진행에 맞춰 트는 동작들. 나머지는 되풀이해 튼다. */
const TIMED = /^(attack|heavy$|chain|lance|skill|rush|counter|fatal|trans|burst|solve|coagula|deflect|dash|backstep|parry|plunge|jump|fall|land|hurt|down)/;
/** 한 팔에만 덮어씌우는 동작들. 온몸의 동작과 섞지 않고 따로 돌린다. */
const LAYERS = ["dismiss"];
const ARM = ["armR", "foreR", "blade"];
/** 검을 거두는 손짓에서 칼날이 흩어지기 시작하는 때와 다 흩어지는 때 (초). */
const SCATTER = [7 * DT, 13 * DT];
const SUMMON = 0.13;
interface Spot { x: number; y: number; z: number; yaw: number }
const spot = (h: Fighter): Spot => ({ x: h.x, y: h.y, z: h.z, yaw: h.yaw });

export class Actor {
  readonly root = new THREE.Group();
  /** 칼의 궤적. 장면에 따로 올린다 (세계의 자리에 남으므로). */
  readonly trail = new Trail(0.22);
  /** 디솔루티오의 달궈진 칼이 남기는 붉은 궤적. */
  readonly trailHot = new Trail(0.3, { hot: "#fff6d0", mid: "#ffb347", cool: "#f2561d", deep: "#7a1a10" });
  /** 마그눔 오푸스: 흡수한 속성이 검에 깃들면 기본기의 궤적이 그 속성의 색이 된다. 에테르는 본래의 색이다. */
  readonly trailOf = Object.fromEntries((["fire", "water", "air", "earth"] as const).map((el) => [el, new Trail(0.24, { hot: ELEMENTS[el].hot, mid: ELEMENTS[el].mid, cool: ELEMENTS[el].mid, deep: ELEMENTS[el].deep })])) as Record<"fire" | "water" | "air" | "earth", Trail>;
  /** 르네의 대검이 남기는 궤적: 기본기는 흰 돌빛이고, 스킬은 흙의 색(trailOf.earth)이다. */
  readonly trailStone = new Trail(0.3, { hot: "#ffffff", mid: "#f1e8d6", cool: "#cdbb96", deep: "#5e4a2a" });
  /** 지금 검에 깃든 속성 (main이 넣는다). */
  tint: Element | null = null;
  /** 손에 든 것이 검의 복제본인가 (무기 스킬로 칼날의 조각이 나가 있는 동안. main이 넣는다). 복제본은 빛으로 된 칼날이다. */
  replica = false;
  /** 복제본의 빛깔 (조각이 띤 속성. main이 넣는다). */
  replicaTone: Element = "ether";
  private wasReplica = false;
  get trails(): THREE.Object3D[] { return [this.trail.mesh, this.trailHot.mesh, this.trailStone.mesh, ...Object.values(this.trailOf).map((t) => t.mesh)]; }
  /** 검이 나타나거나 빛을 머금을 때의 빛깔 (화면 색 그대로. main이 캐릭터에 맞춰 넣는다). */
  glow(r: number, g: number, b: number): void {
    this.sword?.u.uGlow.value.setRGB(r, g, b);
  }
  /** 지금의 자세를 본뜬 빛의 허물을 돌려준다 (교대해 물러나는 사람이 선 자리에 잠깐 남는다). 장면에 올리고 지우는 것은 부른 쪽이 한다. */
  shell(color: string): THREE.Group {
    this.root.updateMatrixWorld(true);
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const b of this.model.bodies) {
      let shown = true;
      for (let o: THREE.Object3D | null = b; o && o !== this.root; o = o.parent) shown &&= o.visible;
      if (!shown) continue;
      const m = new THREE.Mesh(b.geometry, mat);
      m.matrixAutoUpdate = false;
      m.matrix.copy(b.matrixWorld);
      g.add(m);
    }
    g.userData.mat = mat;
    return g;
  }
  /** 칼날이 흩어지기 시작하는 순간에 부른다. */
  onScatter?: () => void;
  /** 잔상의 빛깔 (main이 캐릭터에 맞춰 넣는다). */
  ghostColor = "#7fdcff";
  /** 대시의 잔상. 장면에 따로 올린다. */
  readonly ghosts = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private layers = new Map<string, { mixer: THREE.AnimationMixer; action: THREE.AnimationAction }>();
  private ghostT = 0;
  private actions = new Map<string, THREE.AnimationAction>();
  private weight = new Map<string, number>();
  private loopT = 0;
  private blink = 2;
  private prev: Spot = { x: 0, y: 0, z: 0, yaw: 0 };
  private now: Spot = { x: 0, y: 0, z: 0, yaw: 0 };
  private last = { clip: "", sec: 0, x: 0, y: 0, z: 0, yaw: 0, trail: false };
  private summonT = 9;
  private dismissT = -1;
  private landT = 9;
  private fallT = 0;
  /** 받아친 뒤 지난 시간 (초). 그 직후에 서 있으면 쳐내는 동작을 튼다. */
  private deflectT = 9;
  deflect(): void {
    this.deflectT = 0;
  }
  private sword: { bone: THREE.Object3D; root: THREE.Vector3; inner: THREE.Vector3; tip: THREE.Vector3; mid: THREE.Vector3; u: { uReveal: { value: number }; uFlash: { value: number }; uHeat: { value: number }; uGhost: { value: number }; uGhostLo: { value: THREE.Color }; uGhostHi: { value: THREE.Color }; uGlow: { value: THREE.Color } } } | null = null;

  constructor(private model: Model) {
    this.root.add(model.scene);
    this.mixer = new THREE.AnimationMixer(model.scene);
    for (const clip of model.clips) {
      if (LAYERS.includes(clip.name)) {
        const mixer = new THREE.AnimationMixer(model.scene), action = mixer.clipAction(clip);
        action.play();
        this.layers.set(clip.name, { mixer, action });
        continue;
      }
      const a = this.mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(0);
      this.actions.set(clip.name, a);
      this.weight.set(clip.name, 0);
    }
    this.fitSword();
  }

  /** 칼날의 몸과 외곽선에, 손잡이부터 칼끝까지 얼마나 드러났는가(uReveal)를 따르는 재질을 입힌다. */
  private fitSword(): void {
    const bone = this.model.bones.get("blade"), meshes = (bone?.children ?? []).filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh);
    if (!bone || !meshes.length) return;
    meshes[0].geometry.computeBoundingBox();
    const box = meshes[0].geometry.boundingBox!, size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    // 가장 긴 축이 칼날이고, 원점(손)에서 먼 쪽 끝이 칼끝이다
    const k = size.x > size.y && size.x > size.z ? "x" : size.y > size.z ? "y" : "z", far = Math.abs(box.max[k]) > Math.abs(box.min[k]) ? box.max[k] : box.min[k], near = far === box.max[k] ? box.min[k] : box.max[k];
    const axis = new THREE.Vector3().setComponent("xyz".indexOf(k), 1), at = (v: number) => mid.clone().setComponent("xyz".indexOf(k), v);
    const u = { uReveal: { value: 1 }, uFlash: { value: 0 }, uHeat: { value: 0 }, uGhost: { value: 0 }, uGhostLo: { value: new THREE.Color(0.42, 0.84, 1.0) }, uGhostHi: { value: new THREE.Color(0.92, 1.0, 1.0) }, uGlow: { value: new THREE.Color(0.7, 0.96, 1.0) }, uAxis: { value: axis }, uFrom: { value: near }, uLen: { value: far - near } };
    const HEAD = "#include <common>\nvarying vec3 vLocal;", CUT = "#include <clipping_planes_fragment>\nfloat along = floor((dot(vLocal, uAxis) - uFrom) / uLen * 40.0) / 40.0;\nif (along > uReveal) discard;";
    for (const mesh of meshes) {
      const m = (mesh.material as THREE.Material).clone(), lit = (m as THREE.MeshLambertMaterial).isMeshLambertMaterial;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", HEAD).replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = position;");
        if (lit) sh.vertexShader = sh.vertexShader.replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\ntransformedNormal = normalize(mix(normalize(transformedNormal), vec3(0.0, 0.0, 1.0), 0.6));");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", HEAD + "\nuniform float uReveal, uFlash, uHeat, uGhost, uFrom, uLen;\nuniform vec3 uAxis, uGhostLo, uGhostHi, uGlow;").replace("#include <clipping_planes_fragment>", CUT);
        // 드러나는 끝은 하얗게 달아 있고, 나타난 직후에는 칼날 전체가 빛난다
        if (lit) sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\nfloat edge = smoothstep(0.2, 0.0, uReveal - along) * step(uReveal, 0.999);\ngl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uGlow, vec3(1.0, 0.5, 0.16), uHeat), max(edge, uFlash));");
        // 복제본: 몸은 옅은 하늘빛으로 비치고(칼끝으로 갈수록 밝다), 외곽선은 하늘빛으로 빛난다
        sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", lit ? "#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uGhostLo, uGhostHi, along), 0.78 * uGhost);" : "#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uGhostLo * 0.72, uGhost);");
      };
      m.customProgramCacheKey = () => (lit ? "blade-body" : "blade-hull");
      mesh.material = m;
    }
    this.sword = { bone, root: at(near + (far - near) * 0.16), inner: at(near + (far - near) * 0.42), tip: at(far), mid: at(near + (far - near) * 0.55), u };
  }

  /** 검이 나타난다. */
  summon(): void {
    this.summonT = 0;
    this.dismissT = -1;
  }
  /** 검을 거둔다. */
  sheathe(): void {
    this.dismissT = 0;
  }
  /** 바닥에 내려섰다. */
  land(): void {
    this.landT = 0;
  }
  /** 칼날의 가운데와 칼끝 (세계의 자리). 방금 그린 자세의 것이다. */
  bladeAt(): { mid: THREE.Vector3; tip: THREE.Vector3 } | null {
    const s = this.sword;
    return s ? { mid: s.bone.localToWorld(s.mid.clone()), tip: s.bone.localToWorld(s.tip.clone()) } : null;
  }

  /** 규칙이 한 틱 돈 뒤에 부른다. 틱 사이는 draw가 이어 그린다. */
  /** 얼굴의 한가운데 (초상을 찍을 때 카메라가 보는 자리). */
  faceAt(): THREE.Vector3 {
    const head = this.model.bones.get("face_calm") ?? this.model.bones.get("head");
    return head ? new THREE.Box3().setFromObject(head).getCenter(new THREE.Vector3()) : this.root.position.clone().setY(1.5);
  }
  tick(h: Fighter, jump = false): void {
    this.prev = jump ? spot(h) : this.now;
    this.now = spot(h);
  }

  private place(x: number, y: number, z: number, yaw: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
  }
  private pose(clip: string, at: number | null): void {
    for (const [name, a] of this.actions) {
      if (this.weight.get(name)! < 0.001) continue;
      const len = a.getClip().duration;
      a.time = name === clip && at !== null ? Math.min(at, len - 0.001) : TIMED.test(name) ? a.time : this.loopT % len;
    }
    this.mixer.update(0);
  }
  /** 오른팔에만 동작 하나를 w만큼 덮어씌운다. */
  private layer(name: string, time: number, w: number): void {
    const l = this.layers.get(name);
    if (!l || w <= 0) return;
    const arm = ARM.map((b) => this.model.bones.get(b)).filter((b): b is THREE.Object3D => !!b), keep = arm.map((b) => b.quaternion.clone());
    l.action.time = time;
    l.mixer.update(0);
    arm.forEach((b, i) => b.quaternion.copy(keep[i].slerp(b.quaternion, Math.min(1, w))));
  }
  /** 지금의 자세를 빛나는 잔상으로 남긴다. */
  private ghost(): void {
    this.root.updateMatrixWorld(true);
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: this.ghostColor, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const b of this.model.bodies) {
      let shown = true;
      for (let o: THREE.Object3D | null = b; o && o !== this.root; o = o.parent) shown &&= o.visible;
      if (!shown) continue;
      const m = new THREE.Mesh(b.geometry, mat);
      m.matrixAutoUpdate = false;
      m.matrix.copy(b.matrixWorld);
      g.add(m);
    }
    Object.assign(g.userData, { life: 0.26, x: this.root.position.x, z: this.root.position.z });
    g.visible = false;
    this.ghosts.add(g);
  }

  /** alpha는 지난 틱에서 이번 틱으로 가는 정도 (0..1). frozen이면 맞는 순간의 멈춤이라 동작이 흐르지 않는다. */
  draw(h: Fighter, dt: number, alpha: number, frozen: boolean): void {
    const p = this.prev, n = this.now, turn = Math.atan2(Math.sin(n.yaw - p.yaw), Math.cos(n.yaw - p.yaw));
    const x = p.x + (n.x - p.x) * alpha, y = p.y + (n.y - p.y) * alpha, z = p.z + (n.z - p.z) * alpha, yaw = p.yaw + turn * alpha;
    if (!frozen) (this.summonT += dt), (this.landT += dt), (this.deflectT += dt);

    // 무엇을 틀 것인가
    const sec = (h.t + (frozen ? 0 : alpha)) * DT, air = h.mode === "free" && h.air;
    let clip = h.armed > 0 ? "guard" : "idle", at: number | null = null, window: [number, number] | null = null;
    if (h.mode === "attack") (clip = h.move === "combo" ? `attack${h.combo + 1}` : h.move), (at = sec), (window = blowOf(h).trail);
    // 르네의 강공격: 누르고 있는 동안은 검을 뒤로 끌어 두고 몸을 감은 채 머문다
    else if (h.mode === "charge") clip = "heavyCharge";
    else if (h.mode === "dash") (clip = h.back ? "backstep" : "dash"), (at = sec);
    else if (h.mode === "parry") (clip = "parry"), (at = sec);
    else if (h.mode === "hurt" || h.mode === "down") (clip = h.mode), (at = sec);
    else if (h.mode === "plunge") {
      // 떨어지는 동안은 내리꽂는 자세로 머물고, 닿은 틱부터 뒤의 동작을 튼다
      const land = PLUNGE.hang + 4;
      (clip = "plunge"), (at = h.landed < 0 ? Math.min(sec, (land - 1) * DT) : (land + h.t - h.landed + (frozen ? 0 : alpha)) * DT), (window = [PLUNGE.hang, land + 2]);
    } else if (air) (clip = h.vy > 0 ? "jump" : "fall"), (at = h.vy > 0 ? sec : this.fallT);
    // 검을 든 채 걷고 달리는 동작은 따로 있다: 검을 몸 뒤로 눕혀 끌고, 검을 든 팔은 흔들지 않는다
    // 받아친 직후에 가만히 서 있으면 상대의 무기를 쳐내는 동작이 나온다. 움직이거나 공격하면 그쪽이 앞선다
    else if (this.deflectT < 14 * DT && h.speed < 0.6) (clip = "deflect"), (at = this.deflectT);
    else if (h.speed > 0.3) clip = (h.speed > 3.6 ? "run" : "walk") + (h.armed > 0 && this.actions.has("runArmed") ? "Armed" : "");
    else if (this.landT < 7 * DT) (clip = "land"), (at = this.landT);
    // 무기를 든 몸놀림이 따로 있는 인물(대검의 르네)은 검을 들고 있는 동안 그것을 튼다
    if (h.armed > 0 && this.actions.has(clip + "Armed")) clip += "Armed";
    this.fallT = clip.startsWith("fall") ? this.fallT + (frozen ? 0 : dt) : 0;
    if (!frozen) this.loopT += dt * (clip.startsWith("run") ? h.speed / PACE.run : clip.startsWith("walk") ? h.speed / PACE.walk : 1);
    for (const [name, a] of this.actions) {
      const want = name === clip ? 1 : 0, rate = at === null ? 10 : 26;
      const w = this.weight.get(name)! + (want - this.weight.get(name)!) * Math.min(1, dt * rate);
      this.weight.set(name, w);
      a.setEffectiveWeight(w);
    }

    // 칼의 궤적: 화면 한 장 사이를 잘게 나눠 자세를 다시 잡고 칼날의 자리를 받는다. 빠른 베기도 둥글게 이어진다
    const s = this.sword, l = this.last, swinging = window !== null && at !== null && at * TICK_HZ >= window[0] && at * TICK_HZ <= window[1];
    // 같은 순간을 다시 그릴 때(멈춘 화면을 찍을 때)는 궤적에 더하지 않는다
    const again = l.clip === clip && at === l.sec;
    if (s && swinging && !frozen && !again) {
      const cont = l.trail && l.clip === clip && at! > l.sec, steps = cont ? Math.max(1, Math.min(6, Math.ceil((at! - l.sec) * 150))) : 1;
      // 디솔루티오는 달궈진 칼의 붉은 궤적을, 나머지는 푸른 궤적을 남긴다
      const prima = h.who === "prima", hot = prima && h.mode === "attack" && h.move === "skill";
      // 르네: 스킬은 흙의 색, 기본기는 흰 돌빛의 궤적이다
      const tone = !prima ? (h.mode === "attack" && h.move !== "combo" && h.move !== "heavy" ? ("earth" as const) : null) : h.mode === "attack" && h.move === "trans" ? h.tone : h.mode === "attack" && h.move === "chain" ? (h.t < blowOf(h).hits[0] + 2 ? h.tone : (h.spent[0] ?? "ether")) : !hot && (h.mode === "plunge" || h.move === "combo" || h.move === "heavy" || h.move === "solve" || h.move === "coagula") ? this.tint : null;
      const dyed = tone && tone !== "ether" ? this.trailOf[tone] : null, trail = hot ? this.trailHot : (dyed ?? (prima ? this.trail : this.trailStone));
      if (!cont) trail.cut();
      for (let k = 1; k <= steps; k++) {
        const f = k / steps, dy = Math.atan2(Math.sin(yaw - l.yaw), Math.cos(yaw - l.yaw));
        if (cont) this.place(l.x + (x - l.x) * f, l.y + (y - l.y) * f, l.z + (z - l.z) * f, l.yaw + dy * f);
        else this.place(x, y, z, yaw);
        this.pose(clip, cont ? l.sec + (at! - l.sec) * f : at);
        this.root.updateMatrixWorld(true);
        // 강공격은 칼날 전체가 굵은 띠를 남긴다
        trail.add(s.bone.localToWorld((!prima || ((h.move === "heavy" || h.move === "fatal" || h.move === "trans" || h.move === "burst" || hot) && h.mode === "attack") ? s.root : s.inner).clone()), s.bone.localToWorld(s.tip.clone()));
      }
    } else {
      this.place(x, y, z, yaw);
      this.pose(clip, at);
    }
    Object.assign(l, { clip, sec: at ?? 0, x, y, z, yaw, trail: swinging });
    this.trail.update(frozen ? 0 : dt);
    this.trailHot.update(frozen ? 0 : dt);
    this.trailStone.update(frozen ? 0 : dt);
    for (const t of Object.values(this.trailOf)) t.update(frozen ? 0 : dt);

    const going = this.dismissT >= 0;
    // 검을 거두는 손짓: 처음과 끝은 원래의 동작과 부드럽게 잇는다
    if (going) {
      const before = this.dismissT;
      this.dismissT += frozen ? 0 : dt;
      this.layer("dismiss", Math.min(this.dismissT, DISMISS * DT - 0.001), Math.min(1, this.dismissT / 0.08, (DISMISS * DT - this.dismissT) / 0.1));
      if (before < SCATTER[0] && this.dismissT >= SCATTER[0]) (this.root.updateMatrixWorld(true), this.onScatter?.());
      if (this.dismissT >= DISMISS * DT || h.armed > 0) this.dismissT = -1;
    }
    // 잔상: 대시하는 동안, 그리고 강공격과 무기 스킬로 파고드는 동안 남긴다
    const b = h.mode === "attack" ? blowOf(h) : null, rushing = h.mode === "dash" || (b !== null && h.move !== "combo" && h.t >= b.step[0] && h.t <= b.step[1] + 1);
    this.ghostT = rushing && !frozen ? this.ghostT + dt : 0.03;
    if (rushing && this.ghostT >= 0.045) (this.ghost(), (this.ghostT = 0));
    for (const g of [...this.ghosts.children]) {
      g.userData.life -= dt;
      const m = (g.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined;
      if (m) m.opacity = Math.max(0, g.userData.life / 0.26) * 0.4;
      // 몸과 겹친 잔상은 몸을 물들인다. 몸이 빠져나간 것만 보인다
      g.visible = Math.hypot(g.userData.x - this.root.position.x, g.userData.z - this.root.position.z) > 0.38;
      if (g.userData.life <= 0) (this.ghosts.remove(g), m?.dispose());
    }

    // 표정: 싸울 때는 눈매가 매섭고, 크게 내려칠 때는 소리친다. 가끔 눈을 깜빡인다
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 2.4 + Math.random() * 2.5;
    const big = (b !== null && (h.move === "combo" ? h.combo === KITS[h.who].combo.length - 1 : h.move !== "rush") && h.t > b.step[0]) || (h.mode === "plunge" && h.t > PLUNGE.hang);
    const mood = h.mode === "hurt" || h.mode === "down" ? "hurt" : big ? "shout" : h.mode === "attack" || h.mode === "parry" || h.mode === "plunge" ? "fight" : this.blink < 0 ? "blink" : "calm";
    for (const [name, bone] of this.model.bones) if (name.startsWith("face_")) bone.visible = name === `face_${mood}`;
    // 검: 싸울 때 손잡이부터 채워지며 나타나고, 거둘 때 칼끝부터 사라진다
    if (s) {
      // 스킬을 쓰는 동안과 강공격의 힘을 모으는 동안은 칼날이 빛을 머금는다 (공격의 틱은 캐릭터마다 다르다)
      const going = this.dismissT >= 0, h0 = b?.hits[0] ?? 0, charged = h.mode === "attack" && (h.move === "fatal" || h.move === "counter" || h.move === "burst" || h.move === "chain" || (h.move === "trans" && h.t < h0 + 6) || (h.move === "skill" && h.t < h0 + 8) || (h.move === "heavy" && h.t > 3 && h.t < h0 + 3));
      // 르네가 모으는 동안: 서서히 밝아지다가, 떼어야 할 때에 하얗게 번쩍인다
      const coil = h.mode === "charge" ? (Math.abs(h.t - RENE.HEAVY.flash) <= RENE.HEAVY.window ? 1 : h.t < RENE.HEAVY.flash ? 0.15 + 0.4 * (h.t / RENE.HEAVY.flash) : 0.3) : 0;
      s.bone.visible = h.armed > 0 || going;
      // 무기 스킬: 진짜 칼날이 풀려 나가고 복제본이 맺히는 것, 복제본이 흩어지고 진짜 칼날이 돌아와 굳는 것을 동작의 틱에 맞춘다
      const tt = h.t + (frozen ? 0 : alpha), SH = SOLVE.hits[0], [C0, C1] = SOLVE.copy, KH = COAGULA.hits[0];
      let ghost = this.replica ? 1 : 0, cut: number | null = null;
      if (h.mode === "attack" && h.move === "solve") {
        if (tt < SH) ghost = 0;
        else if (tt < C0) ((ghost = 0), (cut = Math.max(0, 1 - (tt - SH) / 2.5)));
        else ((ghost = 1), (cut = Math.max(0, Math.min(1, (tt - C0 - 1) / (C1 - C0 - 4)))));
      } else if (h.mode === "attack" && h.move === "coagula") {
        if (tt < KH - 4.5) ghost = 1;
        else if (tt < KH - 2) ((ghost = 1), (cut = Math.max(0, 1 - (tt - (KH - 4.5)) / 2)));
        else ((ghost = 0), (cut = Math.min(1, (tt - (KH - 2)) / 1.6)));
      } else if (this.wasReplica && !this.replica) this.summonT = 0;
      // (조각이 때가 다해 저절로 돌아왔을 때는 검이 새로 나타나듯 다시 채워진다)
      this.wasReplica = this.replica;
      s.u.uGhost.value = ghost;
      // 에테르는 본래의 옅은 하늘빛, 깃든 속성이 있으면 그 속성의 빛이다
      if (this.replicaTone === "ether") (s.u.uGhostLo.value.setRGB(0.42, 0.84, 1.0), s.u.uGhostHi.value.setRGB(0.92, 1.0, 1.0));
      // (셰이더의 맨 끝, 화면 색으로 바뀐 뒤에 섞으므로 화면 색 그대로 넣는다)
      else (s.u.uGhostLo.value.set(ELEMENTS[this.replicaTone].mid).convertLinearToSRGB(), s.u.uGhostHi.value.set(ELEMENTS[this.replicaTone].hot).convertLinearToSRGB());
      s.u.uReveal.value = cut ?? (going ? 1 - Math.max(0, Math.min(1, (this.dismissT - SCATTER[0]) / (SCATTER[1] - SCATTER[0]))) : Math.min(1, this.summonT / SUMMON));
      // 디솔루티오를 쓰는 동안은 칼날이 붉게 달아오른다 (준비하는 동안 점점 뜨거워진다)
      const heating = h.who === "prima" && h.mode === "attack" && h.move === "skill";
      s.u.uHeat.value += ((heating ? 1 : 0) - s.u.uHeat.value) * Math.min(1, dt * (heating ? 14 : 5));
      // 스킬을 쓰는 동안과 강공격의 힘을 모으는 동안은 칼날이 빛을 머금고 맥박처럼 뛴다
      s.u.uFlash.value = going ? Math.max(0, Math.min(0.9, (this.dismissT - SCATTER[0] + 0.1) / 0.1)) : Math.max(heating ? Math.min(0.95, 0.3 + h.t * 0.06) : charged ? 0.55 + 0.3 * Math.sin(h.t * 1.3) : coil, Math.max(0, 1 - this.summonT / 0.32) * 0.9, cut !== null && cut > 0 && cut < 1 ? 0.7 : 0);
    }
  }
}
