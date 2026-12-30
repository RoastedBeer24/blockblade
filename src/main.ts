// 훈련장: 등 뒤에서 따라가는 카메라로 주인공을 움직여 본다.
// 규칙(src/sim)은 1초에 30번 돌고, 화면은 그 사이를 이어 그린다.
//   ?shot으로 열면 스스로 돌지 않는다. __game으로 한 틱씩 돌리며 찍는다 (tools/play.mjs).

import { PAL } from "pixelfx";
import * as THREE from "three";
import { Actor, openModel } from "./render/actor";
import { Chase } from "./render/chase";
import { FxLayer, PX as FX_PX } from "./render/fx";
import type { Model } from "./render/models";
import { addLights, buildStage, emblem } from "./render/stage";
import { ELEMENTS } from "./render/elements";
import { FoeActor } from "./render/foe";
import { AimLines, BoltTrails } from "./render/shots";
import { ascend, ascendArm, createWorld, facing, fatalTarget, fighting, setArmLevel, setFoeLevel, setFoes, setLevel, standing, startTrial, step, stopTrial, targets, turn, yawOf, doorNear, travel } from "./sim/game";
import { mountTouch, type Pad } from "./touch";
import { Hud, icon, type Tone } from "./hud";
import { CAST, rowsOf, tagsOf } from "./skills";
import { Waves } from "./render/wave";
import { buildDistrict, type District } from "./render/district";
import { Sky } from "./render/sky";
import { BUILDINGS, COVERS, DD, DW, GATE, HX, HZ, LOTS, PAVED, placeAt, PLAZA } from "./sim/district";
import { ARM_STAGES, armAtk, armCap, BOOST, foeStats, heroStats, MAX_LEVEL, STAGES, UNLOCK, unlocked, xpNeed } from "./sim/growth";
import { BURST, COAGULA, CRACK, DASH, FOE, KITS, LOCK, RENE, SOLVE, SORTS, SWAP, TRACE, TRIAL, type FoeSort } from "./sim/rules";
import { DT, NO_INPUT, type Element, type Event, type Input, type Trace, type Who } from "./sim/types";

/** 모델의 이름. 프리마는 두 모습(리피르, 리프) 가운데 고른 것으로 나온다. */
type Prima = "lifir" | "lif";
type Kind = Prima | "rene";
const canvas = document.getElementById("view") as HTMLCanvasElement, shot = new URLSearchParams(location.search).has("shot");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: "high-performance", preserveDrawingBuffer: shot });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), chase = new Chase(), fx = new FxLayer(), world = createWorld(), hud = new Hud();
// 훈련장의 시험 기준은 최대 단계다 (사용자): 60레벨 루베도, 훈련 기계도 60레벨로 시작한다. 성장의 창에서 낮출 수 있다
const toMax = (): void => { world.grow.stage = STAGES.length - 1; world.arms = { prima: { level: MAX_LEVEL, stage: STAGES.length - 1 }, rene: { level: MAX_LEVEL, stage: STAGES.length - 1 } }; setLevel(world, MAX_LEVEL); setFoeLevel(world, MAX_LEVEL); };
toMax();
// 장소마다 제 묶음과 제 빛이 있다. 있는 곳의 것만 보인다
const hallLights = addLights(scene), hall = new THREE.Group(), sky = new Sky(), CENTER = new THREE.Vector3(0, 0, 0), SEEN = new THREE.Vector3(), INDOOR = new THREE.Color("#151a26"), fog = new THREE.Fog("#c8e6fa", 110, 400);
let district: District | null = null;
hall.add(buildStage());
scene.add(sky.group, sky.hemi, sky.sun, sky.sun.target);
const waves = new Waves(), aims = new AimLines(), boltTrails = new BoltTrails();
scene.add(hall, fx.group, waves.group);
hall.add(aims.group, boltTrails.group);
/** 지금 있는 곳에 맞춰 보이는 것과 빛, 카메라가 보는 거리, HUD를 바꾼다. */
function applyZone(): void {
  const out = world.zone === "district";
  hall.visible = !out;
  for (const l of hallLights) l.visible = !out;
  if (district) district.group.visible = out;
  sky.group.visible = sky.hemi.visible = sky.sun.visible = out;
  scene.fog = out ? fog : null;
  if (!out) scene.background = INDOOR;
  Object.assign(chase.camera, { near: out ? 0.25 : 0.1, far: out ? 900 : 120 });
  chase.camera.updateProjectionMatrix();
  document.body.classList.toggle("outdoor", out);
  pad?.zone(out);
}

// ---- 모델
const actors = new Map<Kind, Actor>();
let kind: Prima = "lifir", hero: Actor | null = null;
const dummies: Model[] = [], foes: FoeActor[] = [];
/** 훈련장에 세울 기계의 짜임 (만드는 동안의 도구에서 바꾼다). */
const pack = { n: 3, shield: true, gun: false };
/** 뒤에서부터 사격 기계, 방패 기계의 차례로 자리를 준다. 남는 자리는 검 기계다. */
const packSorts = (): FoeSort[] => {
  const list: FoeSort[] = Array.from({ length: pack.n }, () => "sword"), g = pack.gun ? pack.n - 1 : -1, s = pack.shield ? pack.n - (pack.gun ? 2 : 1) : -1;
  if (g >= 0) list[g] = "gun";
  if (s >= 0) list[s] = "shield";
  return list;
};
const kindOf = (who: Who = world.hero.who): Kind => (who === "prima" ? kind : who);
const nameOf = (who: Who = world.hero.who): string => (who === "prima" ? (kind === "lifir" ? "리피르" : "리프") : CAST[who].name);
/** 프리마의 모습을 고른다. */
function pick(k: Prima): void {
  kind = k;
  const face = faces.get(k);
  if (face) hud.setFace("prima", face);
  show();
}
/** 나와 있는 사람의 모델을 장면에 올린다 (교대하면 바뀐다). */
function show(): void {
  if (hero) scene.remove(hero.root, ...hero.trails, hero.ghosts);
  const k = kindOf(), a = (hero = actors.get(k)!);
  a.tick(world.hero, true);
  scene.add(a.root, ...a.trails, a.ghosts);
  // 초상: 화면 왼쪽 아래와 캐릭터의 창에 쓴다
  const face = faces.get(k);
  if (face) (hud.face(face), sheetFace(face));
  // 칼날이 흩어지는 순간, 화면에 놓인 칼날을 따라 조각이 나온다
  a.onScatter = () => {
    const b = bladeOnScreen(a);
    if (b) fx.spawn("shards", b.at, { seed: world.tick, scale: 0.75, with: { tilt: b.tilt, len: b.len } });
  };
}
/** 주인공의 얼굴을 찍는다: 모델만 남기고 다른 것은 잠깐 감춘 뒤, 얼굴 앞에 카메라를 놓고 따로 그린다. */
const faces = new Map<Kind, HTMLCanvasElement>();
function portrait(a: Actor): HTMLCanvasElement {
  const S = 384, rt = new THREE.WebGLRenderTarget(S, S, { stencilBuffer: true, colorSpace: THREE.SRGBColorSpace }), cam = new THREE.PerspectiveCamera(17, 1, 0.1, 30);
  const still = { x: 0, z: 0, y: 0, yaw: 0, mode: "free", t: 0, speed: 0, air: false, armed: 0 } as unknown as typeof world.hero, here = !!a.root.parent;
  if (!here) scene.add(a.root);
  a.tick({ ...world.hero, ...still }, true);
  a.draw({ ...world.hero, ...still }, 0, 1, false);
  a.root.updateMatrixWorld(true);
  const at = a.faceAt(), seen = new Map<THREE.Object3D, boolean>(), bg = scene.background, fogWas = scene.fog;
  // 얼굴의 조금 옆, 조금 위에서 본다 (모델은 -Z를 본다)
  cam.position.set(at.x + 0.75, at.y + 0.12, at.z - 2.6);
  cam.lookAt(at.x, at.y - 0.03, at.z);
  for (const o of scene.children) (seen.set(o, o.visible), (o.visible = o === a.root || hallLights.includes(o as never)));
  scene.background = null;
  scene.fog = null;
  const color = new THREE.Color(), alpha = renderer.getClearAlpha();
  renderer.getClearColor(color);
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, cam);
  const px = new Uint8Array(S * S * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, S, S, px);
  renderer.setRenderTarget(null);
  renderer.setClearColor(color, alpha);
  for (const [o, v] of seen) o.visible = v;
  scene.background = bg;
  scene.fog = fogWas;
  if (!here) scene.remove(a.root);
  rt.dispose();
  // 읽은 그림은 위아래가 뒤집혀 있다
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d")!, img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) img.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
  g.putImageData(img, 0, 0);
  return cv;
}
function sheetFace(src: HTMLCanvasElement): void {
  const cv = document.getElementById("face2") as HTMLCanvasElement, g = cv.getContext("2d")!;
  g.clearRect(0, 0, cv.width, cv.height);
  g.drawImage(src, 0, 0, cv.width, cv.height);
}
const ready = (async () => {
  for (const k of ["lifir", "lif", "rene"] as Kind[]) actors.set(k, new Actor(await openModel(k)));
  actors.get("rene")!.ghostColor = "#ffd9a0";
  // 르네의 검은 호박빛으로 나타나고 빛난다
  actors.get("rene")!.glow(1.0, 0.86, 0.55);
  for (const d of world.dummies) {
    const m = await openModel("dummy");
    m.scene.position.set(d.x, 0, d.z);
    m.scene.scale.setScalar(1.15);
    // 허수아비는 훈련장의 가운데를 본다
    m.scene.rotation.y = Math.atan2(-(0 - d.x), -(3.5 - d.z));
    hall.add(m.scene);
    dummies.push(m);
  }
  // 훈련장의 기본은 세 대(검 둘, 방패 하나). 찍는 도구에서는 한 대로 시작하고, 장면이 필요한 만큼 부른다
  if (!shot) setFoes(world, packSorts());
  await raiseFoes();
  // 그림자는 지구 전체에 한 번에 드리운다 (주인공을 따라 움직이면 걸을 때마다 그림자의 가장자리가 일렁이고, 넓이의 끝에서 그림자가 나타났다 사라진다)
  sky.cover(Math.hypot(HX, HZ, 16) + 2, new URLSearchParams(location.search).has("touch") || matchMedia("(hover: none) and (pointer: coarse)").matches || renderer.capabilities.maxTextureSize < 8192 ? 2048 : 4096);
  // 본부 지구: 소품의 모델을 읽어 자리마다 놓는다
  const [tree, lamp, bench, sign, post, hedge, planter, dummy] = await Promise.all(["tree", "lamp", "bench", "sign", "post", "hedge", "planter", "dummy"].map((n) => openModel(n)));
  district = buildDistrict({ tree, lamp, bench, sign, post, hedge, planter, dummy });
  scene.add(district.group);
  // 지구의 재질과 그림을 미리 올려 둔다. 처음 문을 나설 때 화면이 멎지 않게 한다
  world.zone = "district";
  applyZone();
  sky.update(world.clock, CENTER, chase.camera.position);
  renderer.compile(scene, chase.camera);
  district.group.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | THREE.MeshLambertMaterial[] | undefined;
    for (const q of Array.isArray(m) ? m : m ? [m] : []) for (const t of [q.map, q.emissiveMap]) if (t) renderer.initTexture(t);
  });
  world.zone = "hall";
  applyZone();
  // 두 사람의 초상을 찍어 둔다 (시작 화면의 고르는 칸에도 쓴다)
  for (const k of ["lifir", "lif", "rene"] as Kind[]) {
    faces.set(k, portrait(actors.get(k)!));
    const cv = document.querySelector<HTMLCanvasElement>(`#pick [data-kind="${k}"] canvas`);
    cv?.getContext("2d")!.drawImage(faces.get(k)!, 0, 0, cv.width, cv.height);
  }
  hud.setFace("rene", faces.get("rene")!);
  pick(kind);
  chase.update(world.hero.x, 0, world.hero.z, 0, world.bounds, true);
})();

// ---- 조작
/** 전체 화면을 켜고 끈다 (Alt + Enter, 시작 화면의 단추). 브라우저의 탭 하나에서 열었을 때 쓴다.
 *  전체 화면에서는 Esc, Tab, Alt 같은 글쇠를 브라우저가 가져가지 않게 붙잡는다 (Chrome과 Edge에서 된다. 다른 브라우저에서는 전체 화면만 된다).
 *  붙잡힌 동안 전체 화면에서 나가려면 Alt + Enter를 다시 누르거나 Esc를 길게 누른다. */
const keyboard = (navigator as Navigator & { keyboard?: { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void } }).keyboard;
function toggleFull(): void {
  if (document.fullscreenElement) return void document.exitFullscreen?.().catch(() => {});
  void Promise.resolve(document.documentElement.requestFullscreen?.({ navigationUI: "hide" }))
    .then(() => keyboard?.lock?.())
    .catch(() => {});
}
document.addEventListener("fullscreenchange", () => {
  document.body.classList.toggle("full", !!document.fullscreenElement);
  if (!document.fullscreenElement) keyboard?.unlock?.();
});
// (다른 페이지의 틀 안에서 열렸으면 전체 화면이 막혀 있을 수 있다. 그때는 단추를 치운다)
if (!document.fullscreenEnabled) document.getElementById("full")?.remove();
document.getElementById("full")?.addEventListener("click", (e) => (toggleFull(), (e.currentTarget as HTMLElement).blur()));
/** 마우스를 잡는다. 막힌 페이지에서는 거절되므로 조용히 넘어간다 (그때는 단추를 누른 채 끌어서 돈다). */
const grab = () => void (pad || Promise.resolve(canvas.requestPointerLock?.()).catch(() => {}));
const held = new Set<string>(), tapped = { dodge: false, parry: false, jump: false, heavy: false, skill: false, fatal: false, skill2: false, burst: false, use: false, weapon: false };
/** 이보다 짧게 눌렀다 떼면 짧게 누른 것이다 (초): 제자리의 Shift는 뒤로 물러나기, Q는 표적 고르기. Q를 이보다 길게 누르면 표적을 푼다. */
const TAP = 0.22, HOLD = 0.4;
/** 스틱을 옆으로 끝까지 밀었을 때 카메라가 따라 도는 빠르기 (라디안/초). */
const FOLLOW = 0.75;
const now = () => performance.now() / 1000, moving = () => ["KeyW", "KeyA", "KeyS", "KeyD"].some((k) => held.has(k));
let hits = 0, shiftAt = -1, qAt = -1, attacking = false;
/** 교대로 부른 자리(1~4, 없으면 0)와, 강공격의 단추를 누르고 있는가 (르네는 누르는 동안 모은다). */
let swapTo = 0, heavyDown = false;
/** 손가락으로 하는 조작. 손가락이 처음 닿을 때(또는 손가락만 있는 기기에서 열 때) 생긴다. */
let pad: Pad | null = null;
function touchOn(): void {
  if (pad) return;
  // 마우스를 잡은 채로는 손가락을 붙잡을 수 없다 (setPointerCapture가 거절된다)
  document.exitPointerLock?.();
  document.body.classList.add("touch");
  document.querySelector('#grow [data-act="close"]')!.textContent = "닫기";
  pad = mountTouch(canvas, {
    look: (dx, dy) => chase.look(world.lock >= 0 ? 0 : dx, dy),
    pinch: (ratio) => chase.zoom(-Math.log(ratio) / 0.0012),
    lockTap: () => nextLock(),
    unlock: () => setLock(-1),
    grow: () => toggleGrow(),
    swap: () => hero && pick(kind === "lifir" ? "lif" : "lifir"),
  });
}
function readInput(): Input {
  const f = (held.has("KeyW") ? 1 : 0) - (held.has("KeyS") ? 1 : 0) + (pad?.y ?? 0), r = (held.has("KeyD") ? 1 : 0) - (held.has("KeyA") ? 1 : 0) + (pad?.x ?? 0);
  // 카메라가 보는 쪽이 앞이다
  const [fx, fz] = facing(chase.yaw), rx = Math.cos(chase.yaw), rz = -Math.sin(chase.yaw);
  let mx = fx * f + rx * r, mz = fz * f + rz * r;
  const len = Math.hypot(mx, mz);
  if (len > 1) (mx /= len), (mz /= len);
  const i: Input = { mx, mz, run: shiftAt >= 0 || !!pad?.run, attack: attacking || !!pad?.attack, jumpHeld: held.has("Space") || !!pad?.jumpHeld, ...tapped, swap: swapTo, heavyHeld: heavyDown };
  swapTo = 0;
  tapped.dodge = tapped.parry = tapped.jump = tapped.heavy = tapped.skill = tapped.fatal = tapped.skill2 = tapped.burst = tapped.use = tapped.weapon = false;
  // F는 치명 스킬이면서 문을 여는 단추다. 치명 스킬을 쓸 수 있을 때는 문을 열지 않는다
  if (i.use && fatalTarget(world)) i.use = false;
  if (pad) for (const k of Object.keys(pad.taps) as (keyof Pad["taps"])[]) (pad.taps[k] && (i[k] = true), (pad.taps[k] = false));
  return i;
}

// ---- 표적 고정
let unmark: (() => void) | null = null;
function setLock(k: number): void {
  if (world.lock === k) return;
  world.lock = k;
  unmark?.();
  unmark = null;
  const d = targets(world)[k];
  // 표시는 표적을 따라다닌다 (훈련 기계는 움직인다)
  if (d) unmark = fx.spawn("lock-mark", new THREE.Vector3(d.x, 0.78, d.z), { hold: true, pin: true, scale: 0.55, follow: () => new THREE.Vector3(d.x, 0.78, d.z) });
}
/** 화면 가운데에 가까운 표적부터 차례로 고른다. 이미 고정했으면 다음 표적으로 넘어간다. */
function nextLock(): void {
  const h = world.hero, list = targets(world)
    .map((d, k) => ({ k, up: standing(d), dist: Math.hypot(d.x - h.x, d.z - h.z), off: Math.abs(turn(chase.yaw, yawOf(d.x - h.x, d.z - h.z))) }))
    .filter((q) => q.up && q.dist <= LOCK + 3 && q.off < 1.3)
    .sort((a, b) => a.off * 3 + a.dist * 0.15 - (b.off * 3 + b.dist * 0.15));
  if (!list.length) return setLock(-1);
  const at = list.findIndex((q) => q.k === world.lock);
  setLock(list[(at + 1) % list.length].k);
}
const params = new URLSearchParams(location.search);
// 손가락 조작을 시험하는 도구(tools/touch.mjs)가 규칙의 상태를 읽는다
if (params.has("probe")) Object.assign(window, { __world: world, __chase: chase });
if (params.has("touch") || (!shot && matchMedia("(hover: none) and (pointer: coarse)").matches)) touchOn();
if (!shot) {
  // 손가락이 처음 닿으면 손가락 조작을 켠다 (기기를 잘못 알아봤을 때를 위해)
  addEventListener("pointerdown", (e) => e.pointerType === "touch" && touchOn(), true);
  addEventListener("keydown", (e) => {
    // Alt만 눌렀다 떼면 브라우저의 메뉴로 초점이 넘어간다. 막는다
    if (e.code === "AltLeft" || e.code === "AltRight") e.preventDefault();
    if (e.repeat) return;
    // Alt + Enter: 전체 화면
    if (e.code === "Enter" && e.altKey) return void (e.preventDefault(), toggleFull());
    held.add(e.code);
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      // 캐릭터 창이 열려 있으면 Shift는 세부 설명을 보는 글쇠다 (대시하지 않는다)
      if (growEl.classList.contains("on")) ((detail.held = true), paintDetail());
      else {
        shiftAt = now();
        // 움직이는 중에 누르면 곧바로 그쪽으로 대시한다. 기다리지 않는다
        if (moving()) tapped.dodge = true;
      }
    }
    if (e.code === "Space") (tapped.jump = true), e.preventDefault();
    if (e.code === "KeyQ") qAt = now();
    if (e.code === "KeyF") tapped.fatal = tapped.use = true;
    // 스킬1은 E, 스킬2는 G. Alt + 오른쪽 단추는 무기 스킬이다
    if (e.code === "KeyE") tapped.skill = true;
    if (e.code === "KeyG") tapped.skill2 = true;
    if (e.code === "KeyR") tapped.burst = true;
    if (e.code === "Tab") (e.preventDefault(), hud.toggleHelp(false), toggleGrow());
    if (e.code === "KeyH" || e.code === "F1") (e.preventDefault(), hud.toggleHelp());
    if (e.code === "Escape") {
      hud.toggleHelp(false);
      // 전체 화면에서 글쇠를 붙잡고 있으면 Esc가 마우스를 놓아 주지 않는다. 여기서 놓는다 (화면을 누르면 다시 잡는다)
      if (document.fullscreenElement) document.exitPointerLock?.();
    }
    if (e.code === "Enter") closeResult(false);
    if (e.code === "KeyC" && hero) pick(kind === "lifir" ? "lif" : "lifir");
    // 교대: 숫자 글쇠 1~4가 팀의 그 자리를 부른다
    const digit = /^(Digit|Numpad)([1-4])$/.exec(e.code);
    if (digit && !growEl.classList.contains("on")) swapTo = Number(digit[2]);
  });
  addEventListener("keyup", (e) => {
    if (e.code === "AltLeft" || e.code === "AltRight") e.preventDefault();
    held.delete(e.code);
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") ((detail.held = false), paintDetail());
    if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && shiftAt >= 0) {
      // 제자리에서 짧게 눌렀다 떼면 뒤로 물러난다 (누르고 있다가 걸음을 떼면 대시 없이 달린다)
      if (now() - shiftAt < TAP && !moving()) tapped.dodge = true;
      shiftAt = -1;
    }
    if (e.code === "KeyQ" && qAt >= 0) (nextLock(), (qAt = -1));
  });
  addEventListener("blur", () => ((detail.held = false), paintDetail(), held.clear(), (shiftAt = qAt = -1), (attacking = heavyDown = false)));
  // 단추를 여럿 함께 누르면 pointerdown은 처음 하나에만 온다. mousedown으로 받는다
  canvas.addEventListener("mousedown", (e) => {
    if (document.pointerLockElement !== canvas) grab();
    // Alt와 함께 누르면 왼쪽은 강공격, 오른쪽은 무기 스킬이다
    if (e.button === 0) e.altKey ? (tapped.heavy = heavyDown = true) : (attacking = true);
    if (e.button === 2) e.altKey ? (tapped.weapon = true) : (tapped.parry = true);
    e.preventDefault();
  });
  addEventListener("mouseup", (e) => e.button === 0 && (attacking = heavyDown = false));
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => (chase.zoom(e.deltaY), e.preventDefault()), { passive: false });
  addEventListener("mousemove", (e) => {
    // 마우스를 잡지 못하는 곳(막힌 페이지)에서는 단추를 누른 채 끌어서 돈다. 표적을 고정한 동안은 좌우는 카메라가 맡는다
    if (document.pointerLockElement === canvas || e.buttons) chase.look(world.lock >= 0 ? 0 : e.movementX, e.movementY);
  });
}

// ---- 한 틱과 한 장
const marks = new Map<Trace, () => void>();
const veilEl = document.getElementById("veil")!, mapEl = document.getElementById("map") as HTMLCanvasElement;
const barsEl = document.getElementById("foebars")!, edgesEl = document.getElementById("edges")!, popsEl = document.getElementById("pops")!, growEl = document.getElementById("grow")!, painEl = document.getElementById("pain")!;
/** 기계마다 하나씩: 머리 위의 체력 띠와, 화면 밖에서 칠 때 가장자리에 뜨는 쐐기. */
const bars: { el: HTMLElement; fill: HTMLElement; poise: HTMLElement; tag: HTMLElement; lv: HTMLElement; crack: HTMLElement; edge: HTMLElement }[] = [];
const FOE_NAME: Record<FoeSort, string> = { sword: "훈련 기계", shield: "방패 기계", gun: "사격 기계" }, FOE_MODEL: Record<FoeSort, string> = { sword: "sparbot", shield: "shieldbot", gun: "gunbot" };
let raising = 0;
/** 규칙의 기계들에 맞춰 몸과 체력 띠를 다시 세운다. */
/** 쉬고 있는 기계의 몸 (종류마다). 기계를 다시 세울 때 새로 읽지 않고 이것부터 쓴다. */
const spare: Record<FoeSort, FoeActor[]> = { sword: [], shield: [], gun: [] }, sortOf = new Map<FoeActor, FoeSort>();
async function raiseFoes(): Promise<void> {
  const mine = ++raising;
  // 서 있던 몸은 버리지 않고 쉬게 한다
  for (const a of foes) (a.drop(), spare[sortOf.get(a)!].push(a));
  for (const [, c] of cracks) c.stop();
  cracks.clear();
  foes.length = 0;
  bars.length = 0;
  barsEl.innerHTML = world.foes.map(() => `<div class="foehp"><i></i><b><i></i></b><span></span><em></em><u><i></i><i></i><i></i><i></i><i></i></u></div>`).join("");
  edgesEl.innerHTML = world.foes.map(() => "<i></i>").join("");
  [...barsEl.children].forEach((c, k) => bars.push({ el: c as HTMLElement, fill: c.children[0] as HTMLElement, poise: c.children[1].firstElementChild as HTMLElement, tag: c.children[2] as HTMLElement, lv: c.children[3] as HTMLElement, crack: c.children[4] as HTMLElement, edge: edgesEl.children[k] as HTMLElement }));
  // 모자라는 몸만 새로 읽는다
  const sorts = world.foes.map((f) => f.sort), lack = (Object.keys(spare) as FoeSort[]).flatMap((q) => Array.from({ length: Math.max(0, sorts.filter((x) => x === q).length - spare[q].length) }, () => q));
  const made = await Promise.all(lack.map((q) => openModel(FOE_MODEL[q])));
  lack.forEach((q, k) => { const a = new FoeActor(made[k]); sortOf.set(a, q); spare[q].push(a); });
  if (mine !== raising) return;
  world.foes.forEach((f) => {
    const a = spare[f.sort].pop()!;
    a.reset();
    a.tick(f, true);
    hall.add(a.root, a.trail.mesh);
    foes.push(a);
  });
}
/** 자유 연습의 기계를 다시 세운다. 훈련 과제를 하는 중이었으면 그만둔다 (그만두면서 이것이 다시 불린다). */
const repack = (): void => {
  if (world.trial) return void onEvents(stopTrial(world));
  trialFoes = false;
  setFoes(world, packSorts());
  void raiseFoes();
  paintGrow();
};
/** 서 있는 기계가 훈련 과제의 것인가 (과제가 끝나면 자유 연습의 짜임으로 되돌린다). */
let trialFoes = false;
const resultEl = document.getElementById("result")!;
/** 훈련 과제가 끝났다: 기록을 적어 보인다. */
function showResult(won: boolean): void {
  const t = world.trial!, sec = t.t * DT, n = (v: number) => Math.round(v).toLocaleString("en-US"), all = TRIAL.waves.flat().length;
  resultEl.classList.toggle("lost", !won);
  resultEl.querySelector("h2")!.textContent = won ? "과제 완료" : "과제 실패";
  resultEl.querySelector("p")!.textContent = won ? `${TRIAL.waves.length}차례의 기계 ${all}대를 모두 쓰러뜨렸다.` : `차례 ${t.wave + 1} / ${TRIAL.waves.length}에서 쓰러졌다.`;
  resultEl.querySelector("dl")!.innerHTML = ([["걸린 시간", `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, "0")}`, true], ["쓰러뜨린 기계", `${t.downs} / ${all}`], ["받은 피해", n(t.taken)], ["받아치기", `${t.parries}번`], ["대시로 흘리기", `${t.dodges}번`], ["연계 스킬", `${t.chains}번`], ["가장 큰 한 방", n(t.best)]] as [string, string, boolean?][]).map(([k, v, big]) => `<dt>${k}</dt><dd${big ? ' class="big"' : ""}>${v}</dd>`).join("");
  resultEl.classList.add("on");
  document.exitPointerLock?.();
}
/** 결과를 닫는다. again이면 곧바로 다시 시작한다. */
function closeResult(again: boolean): void {
  if (!resultEl.classList.contains("on")) return;
  resultEl.classList.remove("on");
  onEvents(stopTrial(world));
  if (again) onEvents(startTrial(world));
}
resultEl.addEventListener("click", (e) => {
  const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
  if (act) closeResult(act === "again");
});
const feet = () => new THREE.Vector3(world.hero.x, world.hero.y + 0.02, world.hero.z);
/** 버스트를 모으는 동안 검에 붙어 있는 이펙트를 거두는 손잡이, 에테르의 색. */
let gather: (() => void) | null = null;
const ETHER = ["#0a1428", "#16345c", "#2b6a9c", "#4aa8d8", "#8cecff", "#d8f8ff", "#ffffff"];
/** 칼날이 화면에서 놓인 각도와 길이 (이펙트의 픽셀). 흩어지는 조각이 칼날을 따라 나오게 한다. */
function bladeOnScreen(a: Actor): { at: THREE.Vector3; tilt: number; len: number } | null {
  const b = a.bladeAt();
  if (!b) return null;
  const m = b.mid.clone().applyMatrix4(chase.camera.matrixWorldInverse), t = b.tip.clone().applyMatrix4(chase.camera.matrixWorldInverse);
  return { at: b.mid, tilt: Math.atan2(-(t.y - m.y), t.x - m.x), len: Math.max(14, (Math.hypot(t.x - m.x, t.y - m.y) * 2) / FX_PX / 0.75) };
}
/** 박혀 있는 조각의 표시를 거두는 손잡이, 날아가는 조각들. */
let unstuck: (() => void) | null = null;
const flights: { t: number; sec: number; stop: () => void; done?: () => void }[] = [];
/** 칼날의 조각들이 from에서 to로 sec초 동안 날아간다. to는 움직이는 자리일 수 있다 (손, 상대). */
function fly(from: THREE.Vector3, to: () => THREE.Vector3, sec: number, el: Element, done?: () => void): void {
  const c = ELEMENTS[el], a = from.clone().project(chase.camera), b = to().clone().project(chase.camera), f = { t: 0, sec, stop: () => {}, done };
  // 화면에서 날아가는 방향 (오른쪽이 0, 아래가 양수)
  const tilt = Math.atan2(-(b.y - a.y) * innerHeight, (b.x - a.x) * innerWidth);
  f.stop = fx.spawn("shardfly", from, { seed: world.tick, scale: 0.8, hold: true, with: { tilt, hot: c.hot, mid: c.mid, deep: c.deep }, follow: () => from.clone().lerp(to(), Math.min(1, f.t / sec)) });
  flights.push(f);
}
/** 교대해 물러난 사람이 선 자리에 남는 빛의 허물들 (남은 초), 연계 스킬로 들어올 때 화면을 가로지르는 띠 (지난 초). */
const shells: { g: THREE.Group; life: number }[] = [], SHELL = 0.55, CUT = 0.85;
let cut: { who: Who; t: number } | null = null;
/** 주인공 곁에 세워 두는 사람들 (소개 영상의 함께 선 장면에만 쓴다). 규칙에는 없고 그림만 있다. */
const extras: { a: Actor; h: typeof world.hero }[] = [];
/** 영상 전용의 빛과 번짐 (찍는 도구가 켠다. src/film.ts). */
let cine: import("./film").Cine | null = null;
/** 르네가 강공격을 모으는 동안 검에 붙어 있는 이펙트를 거두는 손잡이. */
let coil: (() => void) | null = null;
/** 검이 나타나고 빛이 모일 때의 빛깔: 프리마는 본디의 하늘빛, 르네는 호박빛. */
const aura = (): Record<string, string> | undefined => (world.hero.who === "rene" ? { mid: "#ffd08a", edge: "#d0a060", deep: "#6a4420" } : undefined);
const tones = (el: Element) => ({ hot: ELEMENTS[el].hot, mid: ELEMENTS[el].mid, deep: ELEMENTS[el].deep });
const palOf = (el: Element): string[] => ["#0a0c14", ELEMENTS[el].deep, ELEMENTS[el].deep, ELEMENTS[el].mid, ELEMENTS[el].mid, ELEMENTS[el].hot, "#ffffff"];
function onEvents(events: Event[]): void {
  const h = world.hero, [fx0, fz0] = facing(h.yaw), cast = CAST[h.who], prima = h.who === "prima";
  for (const e of events) {
    if (e.kind === "hit") {
      hits++;
      if (e.dmg > 0) pop(String(e.dmg), new THREE.Vector3(e.x, 1.05, e.z), e.el ? ELEMENTS[e.el].mid : "#f4f6fa", e.heavy);
      // 불꽃은 허수아비의 몸통, 주인공 쪽 면에서 튄다
      const ox = e.x - h.x, oz = e.z - h.z, d = Math.hypot(ox, oz) || 1, at = (y: number) => new THREE.Vector3(e.x - (ox / d) * 0.3, y, e.z - (oz / d) * 0.3);
      if (e.move === "fatal" && e.last) (fx.spawn("explosions/plasma-explosion", at(0.6), { seed: hits, scale: 1.1, with: prima ? {} : { palette: palOf("earth"), accent: ["#0a0c14", ELEMENTS.earth.deep, ELEMENTS.earth.mid, ELEMENTS.earth.hot, "#ffffff"] } }), chase.jolt(0.3, true));
      // 강공격과 디솔루티오는 불꽃도 흔들림도 크다. 디솔루티오의 불꽃은 달궈진 칼의 색이다
      // (르네의 스킬은 불꽃이 흙의 색이다)
      const hot = e.move === "skill", big = e.move === "heavy" || hot || e.move === "trans" || e.move === "chain" || ((e.move === "fatal" || e.move === "burst") && e.last);
      fx.spawn(e.heavy ? "impacts/crit-hit" : "impacts/hit-spark", at(e.heavy ? 0.55 : 0.66), { seed: hits * 7 + 1, flip: e.n % 2 === 1, scale: big ? 1.15 : e.heavy ? 0.8 : 0.7, with: !prima && e.el ? { palette: palOf(e.el) } : hot ? { palette: PAL.fire } : undefined });
      // 르네의 밀어차기: 발바닥이 닿은 자리에서 둔탁하게 튄다
      if (e.move === "trans" && !prima) fx.spawn("impacts/blunt-hit", at(0.6), { seed: hits * 3 + 7, scale: 1.0 });
      // 연계 스킬: 프리마는 두 줄이 엇갈린 벤 자국이 남고, 르네는 올려 칠 때와 내리찍을 때 상대의 발밑에서 흙빛 기둥이 솟는다
      // (첫 줄은 나간 동료의 속성의 색, 둘째 줄은 프리마의 검에 깃든 속성의 색이다)
      if (e.move === "chain" && prima && !e.last && e.el) fx.spawn("impacts/hit-spark", at(0.7), { seed: hits * 3 + 4, scale: 1.2, with: { palette: e.el === "ether" ? ETHER : palOf(e.el) } });
      if (e.move === "chain" && prima && e.last) fx.spawn("melee/double-slash", new THREE.Vector3(e.x, 0.75, e.z), { seed: hits * 3 + 5, scale: 1.45, with: { palette: !e.el || e.el === "ether" ? ETHER : palOf(e.el) } });
      if (e.move === "chain" && !prima) fx.spawn("rock-spike", new THREE.Vector3(e.x, 0.02, e.z), { seed: hits * 5 + 1, scale: e.last ? 0.8 : 0.6, with: { big: e.last ? 1 : 0, ...tones("earth") } });
      // 픽사티오: 지나간 자리에 벤 자국이 겹쳐 그어진다
      if (e.move === "counter" && prima) fx.spawn("melee/double-slash", new THREE.Vector3(e.x, 0.75, e.z), { seed: hits * 3 + 2, scale: 1.25, with: { palette: ETHER } });
      chase.jolt(big ? 0.2 : e.move === "counter" ? 0.14 : e.heavy ? 0.07 : 0.03, e.heavy);
      if (big) pad?.buzz(15);
    } else if (e.kind === "slam") {
      fx.spawn("impacts/ground-slam", new THREE.Vector3(e.x, h.y + 0.02, e.z), { seed: world.tick, scale: 0.5 * e.power, with: prima ? undefined : { stone: "#8a6f52" } });
      chase.jolt(0.12 * e.power, true);
    } else if (e.kind === "jump" || e.kind === "dash") fx.spawn("dust-puff", feet(), { seed: world.tick, scale: 0.6 });
    else if (e.kind === "land") (hero?.land(), fx.spawn("dust-puff", feet(), { seed: world.tick, scale: 0.7, with: { power: 1.5 } }));
    else if (e.kind === "draw" && hero) {
      const a = hero;
      a.summon();
      fx.spawn("summon", new THREE.Vector3(h.x + fx0 * 0.2, 0.6 + h.y, h.z + fz0 * 0.2), { with: aura(), seed: world.tick, scale: 0.6, follow: () => a.bladeAt()?.mid ?? feet() });
    } else if (e.kind === "swing" && e.move === "heavy" && hero) {
      // 강공격: 치켜드는 검으로 빛이 모여든다
      const a = hero;
      fx.spawn("summon", feet(), { with: aura(), seed: world.tick + 5, scale: 0.85, follow: () => a.bladeAt()?.tip ?? feet() });
    } else if (e.kind === "swing" && e.move === "skill") toast(cast.skill1, "skill");
    else if (e.kind === "swing" && e.move === "trans" && hero) {
      const a = hero;
      if (prima) fx.spawn("summon", feet(), { with: aura(), seed: world.tick + 3, scale: 0.9, follow: () => a.bladeAt()?.tip ?? feet() });
      else fx.spawn("dust-puff", feet(), { seed: world.tick, scale: 0.9, with: { power: 1.5 } });
      toast(cast.skill2, "skill");
    } else if (e.kind === "swing" && e.move === "burst" && hero) {
      // 버스트: 세운 검으로 에테르가 모여든다. 내쏘기 직전까지 이어진다
      const a = hero;
      gather?.();
      // 지닌 속성이 있으면 그 색으로 모인다
      const tone = world.hero.tone, c = ELEMENTS[tone];
      gather = fx.spawn("arcane/spell-charge", feet(), { seed: world.tick, scale: 0.9, hold: true, with: { palette: tone === "ether" ? ETHER : palOf(tone) }, follow: () => a.bladeAt()?.mid ?? feet() });
      chase.jolt(0.05, true);
      toast(tone === "ether" || !prima ? cast.burst : `${cast.burst} · ${c.name}`, "skill");
    } else if (e.kind === "wave") {
      const c = ELEMENTS[e.el];
      waves.fire(e.x, e.z, e.yaw, e.reach, { hot: c.hot, mid: c.mid, cool: c.mid, deep: c.deep });
      chase.jolt(0.12, true);
      pad?.buzz(15);
      // 태운 속성마다 발밑에서 그 색이 타오른다
      e.els.forEach((el, k) => fx.spawn("absorb", feet(), { seed: world.tick + k, scale: 0.9, with: { hot: ELEMENTS[el].hot, mid: ELEMENTS[el].mid, deep: ELEMENTS[el].deep } }));
    } else if (e.kind === "erupt") {
      gather?.();
      gather = null;
      // 기둥과 마지막 폭발은 버스트의 속성의 색이다 (에테르는 본디의 하늘빛)
      const c = ELEMENTS[e.el], toned = e.el !== "ether";
      // 프리마는 빛의 기둥, 르네는 바닥을 뚫고 솟는 바위다
      if (prima) fx.spawn("erupt", new THREE.Vector3(e.x, h.y + 0.02, e.z), { seed: world.tick, scale: e.last ? 1.5 : 0.9 + e.n * 0.12, with: toned ? { big: e.last ? 1 : 0, hot: c.hot, mid: c.mid, deep: c.deep } : { big: e.last ? 1 : 0 } });
      else fx.spawn("rock-spike", new THREE.Vector3(e.x, h.y + 0.02, e.z), { seed: world.tick, scale: e.last ? 1.05 : 0.62 + e.n * 0.07, with: { big: e.last ? 1 : 0, hot: c.hot, mid: c.mid, deep: c.deep } });
      // 르네의 버스트는 검을 박은 자리에서 둘레로 퍼져 나간다: 같은 거리의 둘레에 다섯 기둥이 더 솟는다
      if (!prima && !e.last) {
        const r = Math.hypot(e.x - h.x, e.z - h.z), a0 = Math.atan2(e.x - h.x, e.z - h.z);
        for (let k = 1; k < 6; k++) fx.spawn("rock-spike", new THREE.Vector3(h.x + Math.sin(a0 + (k * Math.PI) / 3) * r, h.y + 0.02, h.z + Math.cos(a0 + (k * Math.PI) / 3) * r), { seed: world.tick + k, scale: 0.55 + e.n * 0.06, with: { big: 0, hot: c.hot, mid: c.mid, deep: c.deep } });
      }
      if (e.last && !prima) fx.spawn("rubble", new THREE.Vector3(e.x, h.y + 0.8, e.z), { seed: world.tick + 2, scale: 1.5, with: { n: 5, hot: c.hot, mid: c.mid, deep: c.deep } });
      if (e.last) fx.spawn("explosions/plasma-explosion", new THREE.Vector3(e.x, h.y + 0.7, e.z), { seed: world.tick, scale: prima ? 1.7 : 1.1, with: toned ? { palette: ["#0a0c14", c.deep, c.deep, c.mid, c.mid, c.hot, "#ffffff"], accent: ["#0a0c14", c.deep, c.mid, c.hot, "#ffffff"] } : {} });
      chase.jolt(e.last ? 0.4 : 0.1, true);
      pad?.buzz(e.last ? 45 : 12);
    } else if (e.kind === "detonate") {
      fx.spawn("explosions/plasma-explosion", new THREE.Vector3(e.x, 0.7, e.z), { seed: world.tick + 7, scale: 1.2, with: { palette: PAL.fire } });
      toast(e.n > 1 ? `상태 폭발 ×${e.n}` : "상태 폭발");
    }
    else if (e.kind === "swing" && e.move === "rush") (toast(cast.rush, "skill"), fx.spawn("dust-puff", feet(), { seed: world.tick, scale: 0.8 }));
    else if (e.kind === "swing" && e.move === "solve") toast("솔베", "skill");
    else if (e.kind === "swing" && e.move === "lance") (toast(cast.armSkill, "skill"), fx.spawn("dust-puff", feet(), { seed: world.tick, scale: 0.9, with: { power: 1.5 } }));
    else if (e.kind === "crash") {
      // 걷어차여 밀려가던 상대가 부딪혔다: 그 자리에서 크게 튀고 먼지가 인다
      fx.spawn("impacts/crit-hit", new THREE.Vector3(e.x, 0.7, e.z), { seed: world.tick + 3, scale: 1.2, with: { palette: palOf("earth") } });
      fx.spawn("dust-puff", new THREE.Vector3(e.x, 0.02, e.z), { seed: world.tick + 5, scale: 1.1, with: { power: 1.8 } });
      chase.jolt(0.2, true);
      toast("충돌!", "good");
    }
    else if (e.kind === "swing" && e.move === "coagula" && world.shard) {
      // 되모으기: 박혀 있던 조각이 먼저 떠나, 내리긋는 순간에 손으로 돌아온다
      toast("코아굴라", "skill");
      const sh = world.shard, a = hero;
      unstuck?.();
      unstuck = null;
      fly(new THREE.Vector3(sh.x, sh.on >= 0 ? 0.75 : 0.1, sh.z), () => a?.bladeAt()?.mid ?? feet().setY(h.y + 1), (COAGULA.hits[0] - 1) * DT, sh.el);
    } else if (e.kind === "solve") {
      // 내쏘기: 조각이 손에서 날아가 박힌다. 박힌 자리의 표시는 조각을 따라다닌다 (상대가 움직이면 함께 간다)
      const c = ELEMENTS[e.el], at = () => (world.shard ? new THREE.Vector3(world.shard.x, world.shard.on >= 0 ? 0.75 : 0.06, world.shard.z) : new THREE.Vector3(e.x, 0.06, e.z));
      unstuck?.();
      unstuck = null;
      fly(new THREE.Vector3(e.x0, h.y + 1, e.z0), at, 0.1, e.el, () => {
        if (world.shard) unstuck = fx.spawn("stuck", at(), { hold: true, scale: 0.85, with: { hot: c.hot, mid: c.mid, deep: c.deep }, follow: at });
      });
      chase.jolt(0.06, true);
    } else if (e.kind === "coagula") {
      const a = hero;
      // 때가 다해 저절로 돌아올 때는 여기서 떠난다 (베며 돌아올 때는 휘두르기 시작할 때 이미 떠났다)
      if (!e.cut) fly(new THREE.Vector3(e.x0, 0.6, e.z0), () => a?.bladeAt()?.mid ?? feet().setY(h.y + 1), 0.22, e.el);
      else (fx.spawn("summon", feet(), { with: aura(), seed: world.tick + 11, scale: 0.9, follow: () => a?.bladeAt()?.mid ?? feet() }), chase.jolt(0.14, true));
      unstuck?.();
      unstuck = null;
    } else if (e.kind === "armAscend") (toast(`무기 승급: ${ARM_STAGES[e.stage]}`), paintGrow());
    else if (e.kind === "absorb" && hero) {
      const a = hero, c = ELEMENTS[e.el];
      fx.spawn("absorb", feet(), { seed: world.tick, scale: 0.75, with: { hot: c.hot, mid: c.mid, deep: c.deep }, follow: () => a.root.position.clone() });
    } else if (e.kind === "melt") toast("용해");
    else if (e.kind === "levelUp") (toast(`레벨 ${e.level}`), paintGrow());
    else if (e.kind === "ascend") (toast(`승급: ${STAGES[e.stage].name}`), paintGrow());
    else if (e.kind === "burn") (pop(String(e.dmg), new THREE.Vector3(e.x, 0.95, e.z), ELEMENTS.fire.mid, false), fx.spawn("impacts/hit-spark", new THREE.Vector3(e.x, 0.6, e.z), { seed: world.tick, scale: 0.5, with: { palette: PAL.fire } })); else if (e.kind === "sheathe") hero?.sheathe();
    else if (e.kind === "warn") {
      // 곧 휘두른다는 신호: 기계의 눈에서 번쩍인다. 이때부터 받아치기 자세를 잡으면 된다
      const a = foes[e.foe];
      if (a) fx.spawn("warn", a.head(), { seed: world.tick, scale: 0.7, with: { heavy: e.heavy ? 1 : 0 }, follow: () => a.head() });
    } else if (e.kind === "parried") {
      fx.spawn("impacts/parry", new THREE.Vector3(e.x, 0.7, e.z), { seed: world.tick, scale: 0.85 });
      chase.jolt(0.16, true);
      pad?.buzz(25);
      hero?.deflect();
      toast("받아치기!", "good");
    } else if (e.kind === "dodged") toast("회피!", "good");
    else if (e.kind === "broken") {
      const a = foes[e.foe];
      if (a) fx.spawn("impacts/crit-hit", a.head().setY(0.7), { seed: world.tick, scale: 1.2 });
      chase.jolt(0.18, true);
      toast("흐트러짐!");
    } else if (e.kind === "swing" && e.move === "fatal" && hero) {
      const a = hero;
      fx.spawn("summon", feet(), { with: aura(), seed: world.tick + 9, scale: 1.3, follow: () => a.bladeAt()?.mid ?? feet() });
      toast(cast.fatal, "skill");
    } else if (e.kind === "swing" && e.move === "counter") toast(cast.counter, "skill");
    else if (e.kind === "swing" && e.move === "chain") fx.spawn("dust-puff", feet(), { seed: world.tick + 4, scale: 1.0, with: { power: 1.6 } });
    else if (e.kind === "swap") {
      // 교대: 물러나는 사람은 선 자리에 제 속성의 빛으로 된 허물을 남기고, 들어온 사람의 모델로 바꾼다. 선 자리에 그 사람의 속성의 빛이 인다
      if (hero) {
        const g = hero.shell(ELEMENTS[KITS[e.from].el].mid);
        scene.add(g);
        shells.push({ g, life: SHELL });
        fx.spawn("absorb", new THREE.Vector3(e.x, h.y + 0.02, e.z), { seed: world.tick + 2, scale: 0.9, with: tones(KITS[e.from].el) });
      }
      show();
      // 연계 스킬로 들어올 때: 얼굴과 이름의 띠가 화면을 가로지르고, 카메라가 잠깐 다가간다
      if (e.chain) ((cut = { who: e.who, t: 0 }), chase.focus());
      const a = hero!, el = KITS[e.who].el;
      a.summon();
      fx.spawn("absorb", feet(), { seed: world.tick, scale: 1.1, with: tones(el), follow: () => a.root.position.clone() });
      fx.spawn("dust-puff", feet(), { seed: world.tick + 1, scale: 0.8 });
      chase.jolt(0.06, true);
      slotsFor = "";
      paintGrow();
      if (!e.chain) toast(nameOf(e.who), e.guard ? "good" : "info");
    } else if (e.kind === "charge" && hero) {
      // 르네가 모으기 시작한다: 끌어 둔 검으로 흙빛이 모여든다
      const a = hero;
      coil?.();
      coil = fx.spawn("arcane/spell-charge", feet(), { seed: world.tick, scale: 0.55, hold: true, with: { palette: palOf("earth") }, follow: () => a.bladeAt()?.mid ?? feet() });
    } else if (e.kind === "flash" && hero) {
      // 떼어야 할 때: 칼끝에서 번쩍인다
      const a = hero;
      fx.spawn("warn", a.bladeAt()?.tip ?? feet(), { seed: world.tick, scale: 0.8, with: { heavy: 0 }, follow: () => a.bladeAt()?.tip ?? feet() });
    } else if (e.kind === "exact") (toast("정확!", "good"), chase.jolt(0.08, true));
    else if (e.kind === "crack") fx.spawn("impacts/hit-spark", new THREE.Vector3(e.x, 0.95, e.z), { seed: world.tick + e.n, scale: 0.6, with: { palette: palOf("earth") } });
    else if (e.kind === "shatter") {
      // 균열이 터진다: 상대의 발밑에서 바위가 솟고 흙빛으로 터진다
      fx.spawn("rock-spike", new THREE.Vector3(e.x, 0.02, e.z), { seed: world.tick + 3, scale: 0.5 + e.n * 0.06, with: { big: e.n >= CRACK.max ? 1 : 0, ...tones("earth") } });
      fx.spawn("rubble", new THREE.Vector3(e.x, 0.6, e.z), { seed: world.tick + 5, scale: 0.9 + e.n * 0.08, with: { n: e.n, ...tones("earth") } });
      if (e.dmg > 0) pop(String(e.dmg), new THREE.Vector3(e.x, 1.3, e.z), ELEMENTS.earth.mid, true);
      chase.jolt(0.1 + e.n * 0.03, true);
      toast(`균열 폭발 ×${e.n}`);
    }
    else if (e.kind === "hurt") {
      pad?.buzz(40);
      fx.spawn("impacts/blunt-hit", new THREE.Vector3(e.x, 0.6 + h.y, e.z), { seed: world.tick, scale: 0.7 });
      chase.jolt(0.1 + (e.dmg / heroStats(world).hp) * 0.4);
      pop(String(e.dmg), new THREE.Vector3(e.x, 1.1 + h.y, e.z), "#ff6a5a", true);
      // 화면 가장자리가 붉게 번쩍인다
      painEl.classList.remove("on");
      void painEl.offsetWidth;
      painEl.classList.add("on");
    } else if (e.kind === "down") toast("쓰러짐", "bad");
    else if (e.kind === "enter") {
      // 다른 곳으로 넘어갔다: 화면이 잠깐 어두워졌다 밝아지고, 카메라는 주인공의 등 뒤에 선다
      // (훈련 과제를 하다가 나갔으면 과제는 끝난 것이다. 결과 창을 닫고 자유 연습의 기계로 되돌린다)
      resultEl.classList.remove("on");
      if (trialFoes) repack();
      applyZone();
      hero?.tick(world.hero, true);
      hero?.tick(world.hero, true);
      chase.yaw = world.hero.yaw;
      chase.pitch = 0.26;
      chase.update(world.hero.x, world.hero.y, world.hero.z, 0, camBounds(), true, camBlocks());
      for (const [, stop] of marks) stop();
      marks.clear();
      setLock(-1);
      // 찍을 때는 어둠을 드리우지 않는다 (틱만 돌리므로 걷힐 시간이 흐르지 않는다)
      if (!shot) (veilEl.classList.remove("on"), void veilEl.offsetWidth, veilEl.classList.add("on"));
      hud.banner(e.zone === "hall" ? "훈련장" : "본부 지구", e.zone === "hall" ? "위그드라실 본부 · 훈련동" : "위그드라실");
    } else if (e.kind === "closed") toast(`${e.name} · ${e.note}`, "info");
    else if (e.kind === "turnback") toast("허가 없이 지구를 벗어날 수 없다", "info");
    else if (e.kind === "foeDown") toast(`${FOE_NAME[world.foes[e.foe]?.sort ?? "sword"]} 정지`);
    else if (e.kind === "foes") void raiseFoes();
    else if (e.kind === "trial") {
      const of = TRIAL.waves.length, names = (n: number) => TRIAL.waves[n].map((q) => FOE_NAME[q]).join(" · ");
      if (e.state === "start" || e.state === "wave") ((trialFoes = true), resultEl.classList.remove("on"), hud.banner(`차례 ${e.wave + 1} / ${of}`, names(e.wave)), paintGrow());
      else if (e.state === "clear") toast(`차례 ${e.wave + 1} 완료`, "good");
      else if (e.state === "won" || e.state === "lost") showResult(e.state === "won");
      // 그만뒀다 (결과를 닫은 것도): 자유 연습의 기계로 돌아간다. 곧바로 다시 시작했으면(끝난 뒤에 단말을 쓴 것) 그대로 둔다
      else if (!world.trial) (resultEl.classList.remove("on"), repack());
    }
    else if (e.kind === "shot") {
      // 쐈다: 포구에서 불똥이 튄다
      fx.spawn("impacts/hit-spark", new THREE.Vector3(e.x, BOLT_Y, e.z), { seed: world.tick, scale: 0.6 });
    } else if (e.kind === "boltEnd") fx.spawn("impacts/hit-spark", new THREE.Vector3(e.x, BOLT_Y, e.z), { seed: world.tick + 2, scale: e.hit ? 0.75 : 0.5, with: e.back ? { palette: ETHER } : undefined });
    else if (e.kind === "boltHit") {
      // 되돌아간 탄이 기계를 맞혔다
      fx.spawn("impacts/crit-hit", new THREE.Vector3(e.x, 0.7, e.z), { seed: world.tick + 4, scale: 1.1 });
      pop(String(e.dmg), new THREE.Vector3(e.x, 1.05, e.z), "#bfe9ff", true);
      chase.jolt(0.14, true);
    }
    else if (e.kind === "braced") {
      // 모으는 중에 버텼다: 흙빛 불똥이 튀고 머리 위에 알린다
      fx.spawn("impacts/hit-spark", new THREE.Vector3(e.x, 0.7 + h.y, e.z), { seed: world.tick + 6, scale: 0.8, with: { palette: palOf("earth") } });
      pop("버팀", new THREE.Vector3(e.x, 1.45 + h.y, e.z), ELEMENTS.earth.mid, false);
    }
    else if (e.kind === "blocked") {
      // 방패에 막혔다: 잿빛 불똥이 튀고, 머리 위에 짧게 알린다
      fx.spawn("impacts/hit-spark", new THREE.Vector3(e.x, 0.62, e.z), { seed: world.tick, scale: 0.55, with: { palette: ETHER } });
      if (world.tick - blockedAt > 20) (pop("막힘", new THREE.Vector3(e.x, 1.5, e.z), "#c9d2e0", false), (blockedAt = world.tick));
    }
  }
}
/** 피해의 숫자: 맞은 자리 위에 떠올랐다 사라진다. */
let blockedAt = -99;
/** 탄이 날아가는 높이, 탄마다 붙어 있는 빛의 알 (탄 → 거두는 손잡이와 색, 그리는 자리). */
const BOLT_Y = 0.75, boltFx = new Map<object, { stop: () => void; back: boolean; at: THREE.Vector3 }>();
/** 기계의 몸에 붙어 있는 균열의 표식 (기계의 차례 → 그린 수와 거두는 손잡이). */
const cracks = new Map<number, { n: number; stop: () => void }>();
const EDGE_V = new THREE.Vector3();
function pop(text: string, at: THREE.Vector3, color: string, big: boolean): void {
  const p = at.project(chase.camera);
  if (p.z > 1) return;
  const el = document.createElement("span");
  el.textContent = text;
  el.className = big ? "big" : "";
  el.style.cssText = `left:${((p.x + 1) / 2) * innerWidth + (Math.random() - 0.5) * 40}px;top:${((1 - p.y) / 2) * innerHeight}px;color:${color}`;
  popsEl.append(el);
  // 찍을 때는 멈춘 채로 남겨 둔다 (틱만 돌리므로 사라질 시간이 흐르지 않는다)
  if (shot) el.style.animation = "none";
  else setTimeout(() => el.remove(), 800);
}

// ---- 캐릭터의 창 (Tab): 능력치, 스킬, 승급. 만드는 동안 쓰는 시험 도구도 여기에 있다
/** 스킬의 칸: 열리는 단계의 이름표(없으면 처음부터), 그림, 갈래, 이름, 쓰는 법, 설명, 만들어졌는가. */
const byId = (id: string) => document.getElementById(id)!;
let slotsFor = "";
function paintGrow(): void {
  if (!growEl.classList.contains("on")) return;
  const g = world.grow, me = heroStats(world), cap = STAGES[g.stage].cap, f = world.foes[0], them = foeStats(f?.level ?? 1), top = g.level >= cap, n = (v: number) => Math.round(v).toLocaleString("en-US");
  const who = world.hero.who, cast = CAST[who], prima = who === "prima";
  byId("g-name").textContent = nameOf();
  byId("g-role").textContent = cast.role;
  // 무기의 갈피: 든 사람의 무기. 무기마다 레벨과 승급이 따로다
  byId("g-armname").textContent = cast.arm;
  byId("g-armkind").textContent = cast.armKind;
  byId("g-lv").textContent = `Lv.${g.level} / ${cap}`;
  byId("g-stage").textContent = STAGES[g.stage].name;
  (growEl.querySelector("aside .xp i") as HTMLElement).style.width = `${top ? 100 : (g.xp / xpNeed(g.level)) * 100}%`;
  byId("g-next").textContent = top ? (g.stage < 3 ? "최대 레벨이다. 승급할 수 있다" : "끝까지 자랐다") : `다음 레벨까지 ${n(xpNeed(g.level) - g.xp)}`;
  byId("g-hp").textContent = n(me.hp);
  byId("g-atk").textContent = n(me.atk);
  // 공격력의 속: 캐릭터의 몫과 무기의 몫
  const arm = world.arms[world.hero.who], mine = armAtk(arm.level, arm.stage), capA = armCap(arm.stage), topA = arm.level >= capA;
  byId("g-atk2").textContent = `(캐릭터 ${n(me.atk - mine)} + 무기 ${n(mine)})`;
  byId("g-armlv").textContent = `Lv.${arm.level} / ${capA}`;
  byId("g-armstage").textContent = ARM_STAGES[arm.stage];
  byId("g-armatk").textContent = n(mine);
  byId("g-armstages").innerHTML = ARM_STAGES.map((name, k) => `<li class="${k === arm.stage ? "now" : k < arm.stage ? "done" : ""}"><b>${name}</b><span>최대 Lv.${armCap(k)}${k === arm.stage ? " · 지금" : ""}</span></li>`).join("");
  (byId("g-armascend") as HTMLButtonElement).disabled = !(topA && arm.stage < ARM_STAGES.length - 1);
  if (!byId("g-armpic").firstChild) byId("g-armpic").append(icon("weapon", 64));
  byId("g-def").textContent = n(me.def);
  byId("g-stages").innerHTML = STAGES.map((q, k) => `<li class="${k === g.stage ? "now" : k < g.stage ? "done" : ""}"><b>${q.name}</b><span>최대 Lv.${q.cap}${k === g.stage ? " · 지금" : ""}</span><p>${k === 0 ? "첫 단계" : cast.boosts[k]}${(Object.keys(UNLOCK) as (keyof typeof UNLOCK)[]).filter((u) => UNLOCK[u] === k && k > 0).map((u) => ` <i>새로 열림 · ${cast.skills.find((q2) => q2.slot === u)?.name ?? ""}</i>`).join("")}</p></li>`).join("");
  // 스킬의 목록은 단계가 바뀔 때만 다시 짠다 (그림을 다시 그리지 않게)
  if (slotsFor !== `${who}${g.stage}`) {
    slotsFor = `${who}${g.stage}`;
    const list = byId("g-slots");
    list.innerHTML = (prima ? "" : `<li class="memo">르네의 수치는 모두 임시다.</li>`) + cast.skills.map((q) => {
      const open = q.slot ? unlocked(g.stage, q.slot) : true, state = !q.made ? "아직 만들지 않았다" : open ? "" : `${STAGES[UNLOCK[q.slot!]].name}에서 열린다`;
      return `<li class="${open && q.made ? "" : "off"}"><div class="pic"></div><div class="head"><b>${q.name}</b><em>${q.kind}</em>${tagsOf(q.tags)}<span class="state">${state}</span><span class="how">${q.keys.map((k) => `<kbd>${k}</kbd>`).join("+")}</span></div><div class="desc">${q.sum}</div>${rowsOf(q.rows(g.stage))}</li>`;
    }).join("");
    [...list.querySelectorAll(".pic")].forEach((pic, k) => pic.append(icon(cast.skills[k].ico, 48)));
    byId("g-armnote").textContent = cast.armNotes[0];
    byId("g-armhead").innerHTML = `무기 스킬 · ${cast.armSkill} <kbd>Alt</kbd>+<kbd>우클릭</kbd>${tagsOf(cast.armTags)}`;
    byId("g-armnote2").textContent = cast.armNotes[1];
    byId("g-armsteps").innerHTML = cast.armSteps().map((q) => `<li><b>${q.name}</b><span class="desc">${q.sum}</span>${rowsOf(q.rows())}</li>`).join("");
    byId("g-armcommon").innerHTML = rowsOf(cast.armCommon());
  }
  byId("g-foe").innerHTML = `<b>${world.foes.map((x) => FOE_NAME[x.sort]).join(", ")}</b> · Lv.${f?.level ?? 1} · 체력 ${[...new Set(world.foes.map((x) => x.sort))].map((q) => `${FOE_NAME[q].replace(" 기계", "")} ${n(them.hp * SORTS[q].hp)}`).join(" / ")} · 공격력 ${n(them.atk)} · 방어력 ${n(them.def)}`;
  byId("g-packshield").textContent = pack.shield ? "방패 기계 빼기" : "방패 기계 넣기";
  byId("g-packgun").textContent = pack.gun ? "사격 기계 빼기" : "사격 기계 넣기";
  // 지금의 짜임을 단추에 켜 둔다. 훈련 과제를 하는 동안에는 짜임을 바꿀 수 없다
  for (const b of growEl.querySelectorAll<HTMLButtonElement>("button.pk")) {
    const act = b.dataset.act!;
    b.classList.toggle("on", act === "packshield" ? pack.shield : act === "packgun" ? pack.gun : Number(act.slice(4)) === pack.n);
    b.disabled = !!world.trial;
  }
  growEl.classList.toggle("trial", !!world.trial);
  if (world.trial) byId("g-trial").firstElementChild!.textContent = world.trial.state === "won" || world.trial.state === "lost" ? "훈련 과제가 끝났다" : `훈련 과제 진행 중 · 차례 ${world.trial.wave + 1} / ${TRIAL.waves.length}`;
  (byId("g-ascend") as HTMLButtonElement).disabled = !(top && g.stage < 3);
}
// 스킬의 세부 설명(계수와 조건)은 Shift를 누르고 있는 동안 보인다. 창의 "자세히" 단추로 켜 둘 수도 있다
const detail = { held: false, kept: false };
const paintDetail = () => growEl.classList.toggle("detail", detail.held || detail.kept);
// Shift를 누른 채 굴리면 브라우저는 옆으로 굴린다. 세부를 보면서도 아래로 굴러가게 한다
growEl.addEventListener("wheel", (e) => {
  const page = growEl.querySelector<HTMLElement>("section.on");
  if (e.shiftKey && page) ((page.scrollTop += e.deltaY || e.deltaX), e.preventDefault());
}, { passive: false });
function toggleGrow(): void {
  growEl.classList.toggle("on");
  if (!growEl.classList.contains("on")) ((detail.held = false), paintDetail());
  if (growEl.classList.contains("on")) (document.exitPointerLock?.(), paintGrow());
}
growEl.addEventListener("click", (e) => {
  const hit = (e.target as HTMLElement).closest<HTMLElement>("[data-act], [data-tab]"), act = hit?.dataset.act, tab = hit?.dataset.tab, g = world.grow, f = world.foes[0];
  // 갈피를 누르면 그 쪽을 보인다
  if (tab) {
    for (const b of growEl.querySelectorAll<HTMLElement>("[data-tab]")) b.classList.toggle("on", b.dataset.tab === tab);
    for (const q of growEl.querySelectorAll<HTMLElement>("[data-page]")) q.classList.toggle("on", q.dataset.page === tab);
  }
  if (!act) return;
  if (act === "close") return toggleGrow();
  if (act === "detail") return void ((detail.kept = !detail.kept), paintDetail());
  if (act === "up1") setLevel(world, g.level + 1);
  if (act === "up10") setLevel(world, g.level + 10);
  if (act === "cap") setLevel(world, 99);
  if (act === "ascend") onEvents(ascend(world));
  if (act === "reset") ((g.stage = 0), setLevel(world, 1));
  if (act === "max") toMax();
  if (act === "burst") world.hero.burst = BURST.max;
  if (act.startsWith("clock")) world.clock = Number(act.slice(5));
  // (무기의 단추는 나와 있는 사람의 무기에 듣는다)
  if (act === "arm+1") setArmLevel(world, world.arms[world.hero.who].level + 1);
  if (act === "arm+10") setArmLevel(world, world.arms[world.hero.who].level + 10);
  if (act === "armcap") setArmLevel(world, 99);
  if (act === "armreset") world.arms[world.hero.who] = { level: 1, stage: 0 };
  if (act === "arm-ascend") onEvents(ascendArm(world));
  // 과제 포기: 과제를 그만두고 자유 연습으로 돌아간다 (싸우는 중에도 된다)
  if (act === "quit") (repack(), paintGrow());
  if (act?.startsWith("pack") && !world.trial) (act === "packshield" ? (pack.shield = !pack.shield) : act === "packgun" ? (pack.gun = !pack.gun) : (pack.n = Number(act.slice(4))), repack());
  if (act === "foe-1") setFoeLevel(world, (f?.level ?? 1) - 1);
  if (act === "foe+1") setFoeLevel(world, (f?.level ?? 1) + 1);
  if (act === "foe+10") setFoeLevel(world, (f?.level ?? 1) + 10);
  if (act === "foe=") setFoeLevel(world, g.level);
  paintGrow();
});

/** 화면 가운데에 잠깐 뜨는 글. */
const toast = (text: string, tone: Tone = "gold"): void => hud.toast(text, tone);
const OPEN = { x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4 };
const camBounds = () => (world.zone === "hall" ? world.bounds : OPEN);
let thick: typeof world.blocks = [], thickOf: typeof world.blocks | null = null;
/** 카메라가 비켜 서는 덩어리. 지구에서는 건물처럼 굵은 것만 센다 (나무 줄기와 가로등에 걸려 화면이 튀지 않게). */
function camBlocks(): typeof world.blocks {
  if (thickOf !== world.blocks) ((thickOf = world.blocks), (thick = world.zone === "hall" ? world.blocks : [...world.blocks.filter((b) => b.hw + b.hd > 2 && b.top > 2), ...COVERS]));
  return thick;
}
/** 방금 틱에 일어난 일 (찍는 도구가 본다). */
let lastEvents: ReturnType<typeof step> = [];
function tick(input: Input): void {
  const events = step(world, input);
  lastEvents = events;
  if (hero) ((hero.tint = BOOST.infuse(world.grow.stage) > 0 ? world.hero.infuse : null), (hero.replica = world.hero.who === "prima" && world.shard !== null), world.shard && (hero.replicaTone = world.shard.el));
  // 모으기를 그만두면(휘두르거나, 대시하거나, 맞으면) 모이던 빛을 거둔다
  if (coil && world.hero.mode !== "charge") (coil(), (coil = null));
  hero?.tick(world.hero);
  world.foes.forEach((f, k) => foes[k]?.tick(f));
  onEvents(events);
}
function draw(dt: number, alpha: number): void {
  const w = innerWidth, h = innerHeight;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    chase.fit(w / h);
  }
  const spin = (held.has("ArrowLeft") ? 1 : 0) - (held.has("ArrowRight") ? 1 : 0);
  if (spin && world.lock < 0) chase.look(-spin * dt * 700, 0);
  // 손가락 조작: 스틱을 옆으로 밀고 있으면 카메라가 그쪽으로 천천히 따라 돈다. 한 손가락으로도 방향을 틀 수 있다.
  // 화면을 끌어 둘러본 직후나 표적을 고정한 동안에는 돌지 않는다
  if (pad && world.lock < 0 && performance.now() - pad.looked > 800) chase.yaw -= pad.x * FOLLOW * dt;
  // Q를 길게 누르면 표적을 푼다. 표적에서 너무 멀어져도 풀린다
  if (qAt >= 0 && now() - qAt >= HOLD) (setLock(-1), (qAt = -1));
  const aim = targets(world)[world.lock];
  if (aim) {
    const ox = aim.x - world.hero.x, oz = aim.z - world.hero.z, dist = Math.hypot(ox, oz);
    // 너무 멀어지거나 표적이 쓰러지면 풀린다
    if (dist > LOCK + 5 || !standing(aim)) setLock(-1);
    // 카메라가 표적 쪽으로 돌아, 주인공 너머로 표적이 보이게 한다
    else if (dist > 1) chase.yaw += turn(chase.yaw, yawOf(ox, oz)) * Math.min(1, dt * 4.5);
  }
  const has2 = unlocked(world.grow.stage, "skill2"), hasB = unlocked(world.grow.stage, "burst");
  // 버스트를 모으다 끊기면(쓰러지거나 해서) 모이던 빛을 거둔다
  if (gather && !(world.hero.mode === "attack" && world.hero.move === "burst")) (gather(), (gather = null));
  // 속성흔: 규칙에 새로 생긴 것은 띄우고, 사라진 것은 거둔다. 끌려오는 흔을 이펙트가 따라간다
  // 속성흔은 볼 수 있는 사람이 나와 있을 때만 그린다 (지금은 프리마뿐이다). 다른 사람이 나와 있는 동안에도 남아는 있고, 볼 수 있는 사람으로 바꾸면 다시 보인다
  const seen = KITS[world.hero.who].traces;
  for (const t of world.traces) {
    if (!seen || marks.has(t)) continue;
    const c = ELEMENTS[t.el];
    marks.set(t, fx.spawn("trace", new THREE.Vector3(t.x, 0.5, t.z), { hold: true, scale: 0.85, with: { hot: c.hot, mid: c.mid, deep: c.deep }, follow: () => new THREE.Vector3(t.x, 0.5, t.z) }));
  }
  for (const [t, stop] of marks) if (!seen || !world.traces.includes(t)) (stop(), marks.delete(t));
  // 교대해 물러난 사람의 허물: 떠오르며 옅어진다. 연계의 띠도 제 시간만큼 흐른다
  for (let k = shells.length - 1; k >= 0; k--) {
    const q = shells[k];
    q.life -= dt;
    q.g.position.y += dt * 0.35;
    (q.g.userData.mat as THREE.MeshBasicMaterial).opacity = Math.max(0, q.life / SHELL) * 0.7;
    if (q.life <= 0) (scene.remove(q.g), (q.g.userData.mat as THREE.MeshBasicMaterial).dispose(), shells.splice(k, 1));
  }
  if (cut && (cut.t += dt) >= CUT) cut = null;
  pad?.paint({ cool: world.hero.cool * DT, dashes: world.hero.dashes, charges: DASH.charges, fatal: fatalTarget(world) !== null, counter: world.hero.counter > 0, locked: world.lock >= 0, cool2: has2 ? world.hero.cool2 * DT : -1, burst: hasB ? world.hero.burst / BURST.max : -1 });
  hero?.draw(world.hero, dt, alpha, world.stop > 0);
  // 영상에서 곁에 세워 두는 사람 (찍는 도구가 올린다)
  for (const e of extras) e.a.draw(e.h, dt, 1, false);
  world.foes.forEach((f, k) => foes[k]?.draw(f, dt, alpha, world.stop > 0));
  // 사격 기계의 조준선: 신호가 뜬 때부터 쏘기 직전까지. 상자나 벽에 닿는 데까지만 깐다
  aims.begin();
  world.foes.forEach((f, k) => {
    const shot = SORTS[f.sort].shot, a = SORTS[f.sort].attacks[f.kind], fa = foes[k];
    if (!shot || !fa || f.mode !== "attack" || f.t < a.cue || f.t >= a.wind) return;
    const yaw = fa.root.rotation.y, sx = -Math.sin(yaw), sz = -Math.cos(yaw), x0 = fa.root.position.x + sx * 0.55, z0 = fa.root.position.z + sz * 0.55, b = world.bounds;
    // 주인공을 조금 지난 데까지만 깐다 (훈련장을 가로지르는 긴 줄은 화면을 너무 차지한다)
    const far = Math.hypot(world.hero.x - x0, world.hero.z - z0) + 1.6;
    let len = 0;
    for (; len < far; len += 0.25) {
      const x = x0 + sx * len, z = z0 + sz * len;
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || world.blocks.some((o) => o.top > 0.6 && Math.abs(x - o.x) < o.hw && Math.abs(z - o.z) < o.hd)) break;
    }
    aims.put(x0, z0, yaw, Math.max(0.5, len), f.t > a.wind - shot.lock, (f.t - a.cue + alpha) / 6, performance.now() / 1000);
  });
  aims.end();
  // 탄: 빛의 알이 따라다니고, 지나온 길에 띠가 남는다
  for (const b of world.bolts) {
    const back = 1 - (world.stop > 0 ? 1 : alpha), x = b.x - b.dx * b.speed * DT * back, z = b.z - b.dz * b.speed * DT * back;
    let it = boltFx.get(b);
    if (it && it.back !== b.back) (it.stop(), boltFx.delete(b), (it = undefined));
    if (!it) {
      const at = new THREE.Vector3(x, BOLT_Y, z);
      it = { at, back: b.back, stop: fx.spawn("bolt", at, { seed: world.tick, scale: 0.8, hold: true, with: b.back ? { hot: "#ffffff", mid: "#8cd8ff", deep: "#2b4a9c" } : {}, follow: () => at }) };
      boltFx.set(b, it);
    }
    it.at.set(x, BOLT_Y, z);
    if (world.stop === 0) boltTrails.add(b, x, z, b.back);
  }
  for (const [b, it] of boltFx) if (!world.bolts.includes(b as never)) (it.stop(), boltFx.delete(b), boltTrails.drop(b));
  boltTrails.update(world.stop > 0 ? 0 : dt);
  // 허수아비: 맞은 쪽으로 기울었다가 몇 번 흔들리며 돌아온다
  world.dummies.forEach((d, i) => {
    const sway = dummies[i]?.bones.get("sway");
    if (!sway) return;
    const t = (Math.round(14 + (d.power - 1) * 8) - d.flinch + (d.flinch > 0 && world.stop === 0 ? alpha : 0)) * DT, a = d.flinch > 0 ? 0.34 * Math.min(2, d.power) * Math.exp(-t * (5 / Math.sqrt(d.power))) * Math.cos(t * 22) : 0;
    // 허수아비가 돌아서 있으므로 밀린 방향을 그 몸의 방향으로 옮긴다
    const yaw = dummies[i].scene.rotation.y, lx = d.pushX * Math.cos(yaw) - d.pushZ * Math.sin(yaw), lz = d.pushX * Math.sin(yaw) + d.pushZ * Math.cos(yaw);
    sway.rotation.set(a * lz, 0, -a * lx);
  });
  const p = hero?.root.position;
  chase.update(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0, dt, camBounds(), false, camBlocks());
  // 날아가는 조각: 다 가면 거두고, 닿은 뒤의 일을 한다
  for (let k = flights.length - 1; k >= 0; k--) {
    const f = flights[k];
    if ((f.t += dt) >= f.sec) (f.stop(), f.done?.(), flights.splice(k, 1));
  }
  if (!world.shard && unstuck && !flights.length) (unstuck(), (unstuck = null));
  fx.update(dt, chase.camera);
  waves.update(world.stop > 0 ? 0 : dt);
  const outdoor = world.zone === "district";
  if (outdoor && hero) {
    // 하늘과 빛은 시각을 따른다. 밤이 되면 창과 가로등에 불이 들어온다
    sky.update(world.clock, CENTER, chase.camera.position);
    fog.color.copy(sky.haze);
    scene.background = fog.color;
    district?.light(sky.night, world.hero.x, world.hero.z);
    district?.see(chase.camera.position, SEEN.set(world.hero.x, world.hero.y + 1.4, world.hero.z), shot);
  }
  if (cine) (cine.aim(chase.camera.position, world.hero.x, world.hero.y, world.hero.z), cine.render());
  else renderer.render(scene, chase.camera);
  // 문 앞에 서면 들어가는 법을 알린다
  const door = world.hero.mode === "free" && !world.hero.air ? doorNear(world) : null, busy = !!door && fighting(world), over = world.trial?.state === "won" || world.trial?.state === "lost", hint = !door ? "" : busy ? `${door.name} · 전투 중에는 ${door.act ? "쓸" : "나갈"} 수 없다` : door.act === "trial" ? (!world.trial ? "훈련 과제를 시작한다" : over ? "훈련 과제를 다시 시작한다" : "훈련 과제를 그만둔다") : door.to ? `${door.name}${door.to === "hall" ? "의 훈련장으로 들어간다" : "로 나간다"}` : `${door.name} · ${door.note ?? "들어갈 수 없다"}`;
  pad?.door(hint && !busy ? (door!.act ? (world.trial && !over ? "그만두기" : "시작하기") : door!.to ? "들어가기" : "살펴보기") : "");
  if (outdoor) paintMap();
  // 화면 위의 표시에 지금의 상태를 넘긴다
  const me = heroStats(world), g = world.grow, hb = world.hero.buffs, on = (Object.keys(hb) as Element[]).filter((el) => hb[el] > 0), who = world.hero.who, kit = KITS[who], cast = CAST[who];
  // 버스트가 따를 속성: 프리마는 지닌 속성(없으면 에테르), 다른 사람은 제 속성
  const tone = who !== "prima" ? kit.el : world.hero.infuse && on.includes(world.hero.infuse) ? world.hero.infuse : (on[0] ?? "ether");
  // 지금 교대하면 연계 스킬이 나가는가: 흐트러뜨린 직후이고, 흐트러진 상대가 닿을 거리에 있고, 부를 사람이 있다
  const mate = world.team.findIndex((q) => q !== who), chainTo = !outdoor && world.chainOk > 0 && world.swapCool === 0 && mate >= 0 && fatalTarget(world) ? { key: String(mate + 1), name: CAST[world.team[mate]].chain } : null;
  const aimed = targets(world)[world.lock], aimFoe = aimed && world.foes.includes(aimed as never) ? (aimed as (typeof world.foes)[number]) : null, fatal = fatalTarget(world);
  hud.paint({
    peace: outdoor,
    place: outdoor ? placeAt(world.hero.x, world.hero.z) : "훈련장",
    region: outdoor ? "위그드라실 본부 지구" : "위그드라실 본부 · 훈련동",
    clock: world.clock,
    name: nameOf(),
    level: g.level,
    icons: who === "rene" ? { skill1: "r-skill1", skill2: "r-skill2", weapon: "r-armskill" } : { skill1: "skill1", skill2: "skill2", weapon: "armskill" },
    names: { skill1: cast.skill1, skill2: cast.skill2, burst: tone === "ether" || who !== "prima" ? cast.burst : `${cast.burst} · ${ELEMENTS[tone].name}`, fatal: cast.fatal, counter: cast.counter },
    party: world.team.map((q, k) => ({ id: q, key: String(k + 1), name: nameOf(q), hp: q === who ? world.hero.hp / me.hp : (world.bench[q]?.hp ?? heroStats(world, q).hp) / heroStats(world, q).hp, on: q === who, el: KITS[q].el })),
    swapWait: world.swapCool / SWAP.cool,
    charge: world.hero.mode === "charge" ? { v: world.hero.t / RENE.HEAVY.hold, from: (RENE.HEAVY.flash - RENE.HEAVY.window) / RENE.HEAVY.hold, to: (RENE.HEAVY.flash + RENE.HEAVY.window) / RENE.HEAVY.hold } : null,
    chain: chainTo,
    cutin: cut ? { id: cut.who, name: CAST[cut.who].chain, who: nameOf(cut.who), el: KITS[cut.who].el, u: cut.t / CUT } : null,
    stage: STAGES[g.stage].name,
    xp: g.level >= STAGES[g.stage].cap ? 1 : g.xp / xpNeed(g.level),
    hp: world.hero.hp,
    hpMax: me.hp,
    burst: hasB ? world.hero.burst / BURST.max : -1,
    tone,
    buffs: on.map((el) => ({ el, left: hb[el] * DT, of: TRACE.buff * DT, infused: BOOST.infuse(g.stage) > 0 && world.hero.infuse === el })),
    dash: { have: world.hero.dashes, max: DASH.charges, fill: 1 - Math.max(0, world.hero.dashFill) / DASH.fill },
    skill1: { left: world.hero.cool * DT, of: kit.skill.cool * DT },
    skill2: { left: world.hero.cool2 * DT, of: kit.trans.cool * DT, locked: has2 ? null : STAGES[UNLOCK.skill2].name },
    weapon: who === "prima" ? { left: world.hero.cool3 * DT, of: SOLVE.cool * DT, out: world.shard ? world.shard.life / SOLVE.stay : -1, name: world.shard ? "코아굴라" : "솔베" } : { left: world.hero.cool3 * DT, of: RENE.LANCE.cool * DT, out: -1, name: cast.armSkill },
    counter: world.hero.counter > 0,
    fatal: fatal !== null,
    door: hint ? { text: hint, open: !busy && (!!door!.to || !!door!.act) } : null,
    trial: world.trial && world.trial.state !== "won" && world.trial.state !== "lost" ? { wave: world.trial.wave + 1, of: TRIAL.waves.length, time: world.trial.t * DT, left: world.foes.filter((f) => f.hp > 0).length, gap: world.trial.state === "gap" } : null,
    target: !aimed ? null : aimFoe ? { name: FOE_NAME[aimFoe.sort], level: aimFoe.level, hp: aimFoe.hp, hpMax: foeStats(aimFoe.level).hp * SORTS[aimFoe.sort].hp, poise: aimFoe.mode === "broken" ? 1 - aimFoe.t / (FOE.broken + aimFoe.hold) : aimFoe.poise / SORTS[aimFoe.sort].poise, broken: aimFoe.mode === "broken", stun: aimFoe.mode === "stun", melt: aimFoe.melt * DT, crack: aimFoe.crack, note: "" } : { name: "허수아비", level: 0, hp: 0, hpMax: 0, poise: 0, broken: false, stun: false, melt: 0, crack: 0, note: `맞은 횟수 ${(aimed as { hits?: number }).hits ?? 0}` },
    hits,
  }, performance.now() / 1000);
  const cam = chase.camera, hx = world.hero.x, hz = world.hero.z;
  // 겨눈 기계(없으면 가장 가까운 기계)의 띠만 크게 두고, 나머지는 작게 줄인다: 몰려 있어도 겹쳐서 가리지 않는다
  const near = aimFoe ?? world.foes.reduce<(typeof world.foes)[number] | null>((best, f) => (f.hp > 0 && (!best || Math.hypot(f.x - hx, f.z - hz) < Math.hypot(best.x - hx, best.z - hz)) ? f : best), null);
  world.foes.forEach((f, k) => {
    const fa = foes[k], b = bars[k];
    if (!fa || !b) return;
    const at = fa.head().setY(f.sort === "shield" ? 1.34 : 1.26).project(cam), inView = at.z < 1 && Math.abs(at.x) < 1.02 && Math.abs(at.y) < 1.02, shown = at.z < 1 && f.mode !== "idle" && f.mode !== "down" && f.mode !== "rise", sort = SORTS[f.sort];
    b.el.style.display = shown ? "block" : "none";
    if (shown) {
      b.el.style.left = `${((at.x + 1) / 2) * w}px`;
      b.el.style.top = `${((1 - at.y) / 2) * h}px`;
      b.el.classList.toggle("far", near !== f);
      b.fill.style.width = `${(f.hp / (foeStats(f.level).hp * sort.hp)) * 100}%`;
      b.lv.textContent = `Lv.${f.level}`;
      // 강인도: 흐트러진 동안에는 남은 시간이 줄어든다
      const broken = f.mode === "broken";
      b.poise.style.width = `${(broken ? 1 - f.t / (FOE.broken + f.hold) : f.poise / sort.poise) * 100}%`;
      // 균열: 쌓인 만큼 마름모가 켜진다
      b.el.classList.toggle("cracked", f.crack > 0);
      [...b.crack.children].forEach((c, n) => c.classList.toggle("on", n < f.crack));
      b.el.classList.toggle("stun", f.mode === "stun");
      b.el.classList.toggle("broken", broken);
      b.tag.textContent = broken ? (fatal === f ? `흐트러짐 · F ${CAST[world.hero.who].fatal}` : "흐트러짐") : f.open > 0 ? `방패 열림 ${Math.ceil(f.open * DT)}초` : f.melt > 0 ? `용해 ${(f.melt * DT).toFixed(0)}초` : "";
      b.el.classList.toggle("melt", !broken && f.melt > 0);
    }
    // 균열의 표식: 쌓인 만큼 몸에 금이 간다. 수가 바뀌면 새로 그린다
    const want = f.mode === "down" || f.mode === "rise" ? 0 : f.crack, had = cracks.get(k);
    if ((had?.n ?? 0) !== want) {
      had?.stop();
      cracks.delete(k);
      if (want > 0) cracks.set(k, { n: want, stop: fx.spawn("crack-mark", fa.head().setY(0.55), { seed: 1, scale: f.sort === "shield" ? 1.05 : 0.9, hold: true, with: { n: want, full: want >= CRACK.max ? 1 : 0, ...tones("earth") }, follow: () => fa.head().setY(0.55) }) });
    }
    // 화면 밖에서 칠 채비를 하면, 그쪽 가장자리에 쐐기가 뜬다 (닿는 순간까지)
    const a = sort.attacks[f.kind], coming = f.mode === "attack" && f.t <= a.wind && !inView;
    b.edge.style.display = coming ? "block" : "none";
    if (coming) {
      // 카메라가 보는 방향을 위로 놓고, 주인공에서 기계로 가는 방향을 화면의 각으로 옮긴다
      const fwd = cam.getWorldDirection(EDGE_V), fl = Math.hypot(fwd.x, fwd.z) || 1, fx0 = fwd.x / fl, fz0 = fwd.z / fl, dx = f.x - hx, dz = f.z - hz, up = dx * fx0 + dz * fz0, right = dx * -fz0 + dz * fx0, ang = Math.atan2(right, up);
      const ex = Math.sin(ang), ey = -Math.cos(ang), s = Math.min(0.44 / Math.max(Math.abs(ex), 1e-3), 0.4 / Math.max(Math.abs(ey), 1e-3));
      b.edge.style.left = `${(0.5 + ex * s) * w}px`;
      b.edge.style.top = `${(0.5 + ey * s) * h}px`;
      b.edge.style.transform = `rotate(${ang}rad)`;
      b.edge.classList.toggle("heavy", f.kind === 1);
    }
  });
}

// ---- 지구의 지도: 오른쪽 위의 작은 그림. 바탕은 한 번만 그리고, 주인공의 자리만 그때그때 얹는다
const MAP = 2.5, mapBase = document.createElement("canvas");
function paintMap(): void {
  const W = Math.round(DW * MAP), H = Math.round(DD * MAP), at = (x: number, z: number): [number, number] => [(x + DW / 2) * MAP, (z + DD / 2) * MAP];
  if (mapBase.width !== W) {
    mapBase.width = mapEl.width = W;
    mapBase.height = mapEl.height = H;
    const g = mapBase.getContext("2d")!, rect = (p: { x0: number; x1: number; z0: number; z1: number }, color: string) => ((g.fillStyle = color), g.fillRect(...at(p.x0, p.z0), (p.x1 - p.x0) * MAP, (p.z1 - p.z0) * MAP));
    // 찻길(바탕), 터의 풀밭, 포장한 바닥, 건물
    rect({ x0: -HX, x1: HX, z0: -HZ, z1: HZ }, "#4a515dd8");
    for (const l of LOTS) rect(l, "#3f6a48");
    for (const p of PAVED) rect(p, p.kind === "walk" ? "#9aa0a8" : p.kind === "path" ? "#b8a078" : p.kind === "court" ? "#8a5a4a" : "#a8b0bc");
    for (const b of BUILDINGS) for (const p of b.parts) rect({ x0: p.x - p.hw, x1: p.x + p.hw, z0: p.z - p.hd, z1: p.z + p.hd }, b.id === "training" ? "#6fe3f5" : b.style === "shop" ? "#d8a878" : b.style === "dorm" ? "#c8b89c" : "#e0e6ee");
    rect({ x0: PLAZA.x - 2.5, x1: PLAZA.x + 2.5, z0: PLAZA.z - 2.5, z1: PLAZA.z + 2.5 }, "#8a2030");
    rect({ x0: GATE.x - GATE.span - 2, x1: GATE.x + GATE.span + 2, z0: GATE.z - 1, z1: GATE.z + 1 }, "#edc866");
    g.strokeStyle = "#6fe3f5";
    g.setLineDash([3, 3]);
    g.strokeRect(0.5, 0.5, W - 1, H - 1);
  }
  const g = mapEl.getContext("2d")!, [x, y] = at(world.hero.x, world.hero.z), a = world.hero.yaw;
  g.clearRect(0, 0, W, H);
  g.drawImage(mapBase, 0, 0);
  // 주인공: 보는 쪽으로 뾰족한 세모
  g.fillStyle = "#ffffff";
  g.strokeStyle = "#151a26";
  g.setLineDash([]);
  g.beginPath();
  for (const [d, r] of [[0, 5], [2.5, 3.6], [-2.5, 3.6]]) g.lineTo(x - Math.sin(a + d) * r, y - Math.cos(a + d) * r);
  g.closePath();
  g.fill();
  g.stroke();
}

// ---- 시작 화면
const start = document.getElementById("start")!, buttons = [...start.querySelectorAll<HTMLButtonElement>("#pick button")];
{
  // 기구의 문장
  const g = (document.getElementById("crest") as HTMLCanvasElement).getContext("2d")!;
  g.fillStyle = "#6e1523";
  g.beginPath(), g.arc(48, 48, 46, 0, 7), g.fill();
  emblem(g, 48, 48, 33, "#f2cf7a");
}
for (const b of buttons) b.disabled = true;
void ready.then(() => {
  paintGrow();
  document.getElementById("loading")!.textContent = "누구로 시작할지 고르세요";
  for (const b of buttons) {
    b.disabled = false;
    b.addEventListener("click", () => {
      pick(b.dataset.kind as Prima);
      start.classList.add("gone");
      grab();
    });
  }
});

if (shot) {
  start.classList.add("gone");
  renderer.setPixelRatio(1);
  // 찍는 도구가 쓰는 손잡이: 한 틱씩 돌리고, 카메라를 놓고, 한 장 그린다
  Object.assign(window, {
    __game: {
      ready,
      world,
      cam: () => ({ p: chase.camera.position.toArray(), fov: chase.camera.fov, dist: chase.dist }),
      pick,
      // 훈련 기계가 휘두르기 시작할 때까지 돌리고, 닿는 틱까지 남은 틱을 돌려준다
      untilFoe: () => {
        let f = world.foes[0];
        for (let k = 0; k < 600 && !world.foes.some((x) => x.mode === "attack"); k++) (tick({ ...NO_INPUT }), draw(DT, 1));
        f = world.foes.find((x) => x.mode === "attack") ?? f;
        return SORTS[f.sort].attacks[f.kind].wind - f.t;
      },
      grow: (level: number, stage: number, foe: number) => { world.grow.stage = stage; setLevel(world, level); setFoeLevel(world, foe); paintGrow(); },
      panel: toggleGrow,
      // 기계의 짜임을 바꾼다 (장면마다 필요한 만큼)
      foes: async (sorts: FoeSort[]) => { setFoes(world, sorts); await raiseFoes(); },
      // 훈련 과제를 시작한다 (몸이 다 설 때까지 기다린다)
      trial: async () => { onEvents(startTrial(world)); await raiseFoes(); },
      help: () => hud.toggleHelp(),
      detail: (on: boolean) => ((detail.kept = on), paintDetail()),
      tab: (name: string) => growEl.querySelector<HTMLElement>(`[data-tab="${name}"]`)?.click(),
      lock: (k: number) => (k < 0 ? setLock(-1) : k === 9 ? nextLock() : setLock(k)),
      step: (n: number, i: Partial<Input> = {}) => { for (let k = 0; k < n; k++) (tick({ ...NO_INPUT, ...i }), draw(DT, 1)); },
      look: (yaw?: number, pitch?: number, dist?: number) => { if (yaw !== undefined) chase.yaw = yaw; if (pitch !== undefined) chase.pitch = pitch; if (dist) chase.dist = dist; chase.update(world.hero.x, world.hero.y, world.hero.z, 0, camBounds(), true, camBlocks()); draw(0, 1); },
      go: (zone: "hall" | "district", x?: number, z?: number, yaw?: number) => { onEvents(travel(world, zone)); if (x !== undefined) (Object.assign(world.hero, { x, z, yaw: yaw ?? world.hero.yaw }), (chase.yaw = world.hero.yaw)); hero?.tick(world.hero, true); hero?.tick(world.hero, true); },
      info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
      // 영상에서 주인공 곁에 한 사람을 더 세운다 (kind가 없으면 모두 거둔다). arm은 세워 둔 사람들이 검을 꺼내게 한다
      extra: (k: Kind | null, x = 0, z = 0, yaw = 0) => {
        if (!k) return void extras.splice(0).forEach((e) => scene.remove(e.a.root, ...e.a.trails, e.a.ghosts));
        const a = actors.get(k)!;
        if (a === hero || extras.some((e) => e.a === a)) return;
        const h = { ...world.hero, who: k === "rene" ? "rene" : "prima", x, z, y: 0, yaw, mode: "free", t: 0, speed: 0, air: false, armed: 0, move: "combo", combo: 0 } as typeof world.hero;
        a.tick(h, true);
        a.tick(h, true);
        scene.add(a.root, ...a.trails, a.ghosts);
        extras.push({ a, h });
      },
      extraArm: () => extras.forEach((e) => { e.h.armed = 9999; e.a.summon(); fx.spawn("summon", e.a.root.position.clone().setY(0.6), { seed: world.tick + 2, scale: 0.6, follow: () => e.a.bladeAt()?.mid ?? e.a.root.position.clone().setY(0.6) }); }),
      // 영상을 찍는 도구(tools/intro.mjs)가 쓴다: 입력을 주면 한 틱을 돌리고(없으면 틱 사이를 이어 그린다), 카메라를 붙박아 한 장 그린다
      // (snap이면 자리를 옮긴 직후라, 모델이 옛 자리에서 미끄러져 오지 않게 곧바로 새 자리에 세운다)
      film: (o: { input?: Partial<Input> | "drive" | null; dt: number; alpha: number; cam?: { p: number[]; t: number[]; fov: number } | null; snap?: boolean }) => {
        // (input이 "drive"면 찍는 도구가 걸어 둔 손(drive)이 이번 틱의 조작을 정한다: 규칙을 읽고 스스로 싸우는 봇)
        const g = (window as unknown as { __game: { drive?: (w: typeof world, ev: typeof lastEvents) => Partial<Input> } }).__game;
        if (o.input) tick({ ...NO_INPUT, ...(o.input === "drive" ? g.drive!(world, lastEvents) : o.input) });
        if (o.snap) (hero?.tick(world.hero, true), world.foes.forEach((f, k) => foes[k]?.tick(f, true)));
        chase.fixed = o.cam ?? null;
        draw(o.dt, o.alpha);
        const h = world.hero, f = world.foes[0];
        // (자리는 화면에 그려진 자리다: 틱 사이를 이어 그리므로, 규칙의 자리를 쓰면 카메라가 틱마다 끊겨 따라간다)
        const hp = hero?.root.position ?? h, fp = foes[0]?.root.position ?? f;
        return { x: hp.x, y: h.y, z: hp.z, yaw: h.yaw, who: h.who, mode: h.mode, move: h.move, combo: h.combo, t: h.t, life: h.hp, stop: world.stop, fx: fp.x, fz: fp.z, fmode: f.mode, fhp: f.hp, fpoise: f.poise, fcrack: f.crack, foes: world.foes.map((q) => ({ x: q.x, z: q.z, mode: q.mode, t: q.t, hp: q.hp, sort: q.sort })), bolts: world.bolts.map((b) => ({ x: b.x, z: b.z, back: b.back })), ev: lastEvents.map((e) => e.kind) };
      },
      clock: (h: number) => void (world.clock = h),
      // 영상 전용: 빛과 안개와 번짐을 켠다 (개발 서버에서만. 게임의 묶음에는 들어가지 않는다)
      cine: async (o: Partial<import("./film").CineLook> = {}) => {
        if (!import.meta.env.DEV) return;
        const { Cine } = await import("./film");
        cine ??= new Cine(renderer, scene, chase.camera, hallLights);
        cine.look(o);
      },
      // 영상 전용: 허수아비를 치우거나 다시 세운다
      props: (o: { dummies?: boolean }) => { if (o.dummies !== undefined) for (const d of dummies) d.scene.visible = o.dummies; },
    },
  });
} else {
  let ratio = Math.min(2, devicePixelRatio), slow = 0, seen = 0;
  renderer.setPixelRatio(ratio);
  let last = performance.now(), acc = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    // 느린 기기에서는 화면을 덜 촘촘하게 그린다: 2초 동안 절반 넘게 한 장에 24ms를 넘기면 한 단계 낮춘다
    if (!start.classList.contains("gone")) seen = slow = 0;
    else if ((seen++, dt > 0.024 && slow++, seen >= 120)) {
      if (slow > 60 && ratio > 1) renderer.setPixelRatio((ratio = Math.max(1, ratio - 0.5)));
      seen = slow = 0;
    }
    // 결과 창이 떠 있는 동안에는 조작이 듣지 않는다 (누른 것은 읽어서 버린다)
    while (acc >= DT) (tick(resultEl.classList.contains("on") ? (readInput(), { ...NO_INPUT }) : readInput()), (acc -= DT));
    draw(dt, acc / DT);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
