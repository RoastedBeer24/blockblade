// 훈련장: 등 뒤에서 따라가는 카메라로 주인공을 움직여 본다.
// 규칙(src/sim)은 1초에 30번 돌고, 화면은 그 사이를 이어 그린다.
//   ?shot으로 열면 스스로 돌지 않는다. __game으로 한 틱씩 돌리며 찍는다 (tools/play.mjs).

import * as THREE from "three";
import { Actor, openModel } from "./render/actor";
import { Chase } from "./render/chase";
import { FxLayer, PX as FX_PX } from "./render/fx";
import type { Model } from "./render/models";
import { addLights, buildStage } from "./render/stage";
import { createWorld, facing, step } from "./sim/game";
import { DT, NO_INPUT, type Event, type Input } from "./sim/types";

type Kind = "lifir" | "lif";
const canvas = document.getElementById("view") as HTMLCanvasElement, shot = new URLSearchParams(location.search).has("shot");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, powerPreference: "high-performance", preserveDrawingBuffer: shot });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), chase = new Chase(), fx = new FxLayer(), world = createWorld();
addLights(scene);
scene.add(buildStage(), fx.group);

// ---- 모델
const actors = new Map<Kind, Actor>();
let kind: Kind = "lifir", hero: Actor | null = null;
const dummies: Model[] = [];
function pick(k: Kind): void {
  if (hero) scene.remove(hero.root, hero.trail.mesh);
  kind = k;
  const a = (hero = actors.get(k)!);
  a.tick(world.hero, true);
  scene.add(a.root, a.trail.mesh);
  // 칼날이 흩어지는 순간, 화면에 놓인 칼날을 따라 조각이 나온다
  a.onScatter = () => {
    const b = bladeOnScreen(a);
    if (b) fx.spawn("shards", b.at, { seed: world.tick, scale: 0.75, with: { tilt: b.tilt, len: b.len } });
  };
}
const ready = (async () => {
  for (const k of ["lifir", "lif"] as Kind[]) actors.set(k, new Actor(await openModel(k)));
  for (const d of world.dummies) {
    const m = await openModel("dummy");
    m.scene.position.set(d.x, 0, d.z);
    m.scene.scale.setScalar(1.15);
    // 허수아비는 훈련장의 가운데를 본다
    m.scene.rotation.y = Math.atan2(-(0 - d.x), -(3.5 - d.z));
    scene.add(m.scene);
    dummies.push(m);
  }
  pick(kind);
  chase.update(world.hero.x, 0, world.hero.z, 0, world.bounds, true);
})();

// ---- 조작
/** 마우스를 잡는다. 막힌 페이지에서는 거절되므로 조용히 넘어간다 (그때는 단추를 누른 채 끌어서 돈다). */
const grab = () => void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
const held = new Set<string>(), tapped = { attack: false, dodge: false, parry: false, jump: false };
/** Shift를 이보다 짧게 눌렀다 떼면 회피, 이보다 길게 누르고 있으면 달리기다 (초). */
const TAP = 0.2;
let hits = 0, shiftAt = -1;
function readInput(): Input {
  const f = (held.has("KeyW") ? 1 : 0) - (held.has("KeyS") ? 1 : 0), r = (held.has("KeyD") ? 1 : 0) - (held.has("KeyA") ? 1 : 0);
  // 카메라가 보는 쪽이 앞이다
  const [fx, fz] = facing(chase.yaw), rx = Math.cos(chase.yaw), rz = -Math.sin(chase.yaw);
  let mx = fx * f + rx * r, mz = fz * f + rz * r;
  const len = Math.hypot(mx, mz);
  if (len > 1) (mx /= len), (mz /= len);
  const i: Input = { mx, mz, run: shiftAt >= 0 && performance.now() / 1000 - shiftAt >= TAP, ...tapped };
  tapped.attack = tapped.dodge = tapped.parry = tapped.jump = false;
  return i;
}
if (!shot) {
  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    held.add(e.code);
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") shiftAt = performance.now() / 1000;
    if (e.code === "Space") (tapped.jump = true), e.preventDefault();
    if (e.code === "KeyQ" && hero) pick(kind === "lifir" ? "lif" : "lifir");
  });
  addEventListener("keyup", (e) => {
    held.delete(e.code);
    if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && shiftAt >= 0) {
      if (performance.now() / 1000 - shiftAt < TAP) tapped.dodge = true;
      shiftAt = -1;
    }
  });
  addEventListener("blur", () => (held.clear(), (shiftAt = -1)));
  // 단추를 여럿 함께 누르면 pointerdown은 처음 하나에만 온다. mousedown으로 받는다
  canvas.addEventListener("mousedown", (e) => {
    if (document.pointerLockElement !== canvas) grab();
    if (e.button === 0) tapped.attack = true;
    if (e.button === 2) tapped.parry = true;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => (chase.zoom(e.deltaY), e.preventDefault()), { passive: false });
  addEventListener("mousemove", (e) => {
    // 마우스를 잡지 못하는 곳(막힌 페이지)에서는 단추를 누른 채 끌어서 돈다
    if (document.pointerLockElement === canvas || e.buttons) chase.look(e.movementX, e.movementY);
  });
}

// ---- 한 틱과 한 장
const countEl = document.getElementById("count")!;
const feet = () => new THREE.Vector3(world.hero.x, 0.02, world.hero.z);
/** 칼날이 화면에서 놓인 각도와 길이 (이펙트의 픽셀). 흩어지는 조각이 칼날을 따라 나오게 한다. */
function bladeOnScreen(a: Actor): { at: THREE.Vector3; tilt: number; len: number } | null {
  const b = a.bladeAt();
  if (!b) return null;
  const m = b.mid.clone().applyMatrix4(chase.camera.matrixWorldInverse), t = b.tip.clone().applyMatrix4(chase.camera.matrixWorldInverse);
  return { at: b.mid, tilt: Math.atan2(-(t.y - m.y), t.x - m.x), len: Math.max(14, (Math.hypot(t.x - m.x, t.y - m.y) * 2) / FX_PX / 0.75) };
}
function onEvents(events: Event[]): void {
  const h = world.hero, [fx0, fz0] = facing(h.yaw);
  for (const e of events) {
    if (e.kind === "hit") {
      hits++;
      countEl.textContent = `명중 ${hits}`;
      // 불꽃은 허수아비의 몸통, 주인공 쪽 면에서 튄다
      const ox = e.x - h.x, oz = e.z - h.z, d = Math.hypot(ox, oz) || 1;
      fx.spawn(e.heavy ? "impacts/crit-hit" : "impacts/hit-spark", new THREE.Vector3(e.x - (ox / d) * 0.35, e.heavy ? 0.55 : 0.66, e.z - (oz / d) * 0.35), { seed: hits * 7 + 1, flip: e.n % 2 === 1, scale: e.heavy ? 0.8 : 0.7 });
      chase.jolt(e.heavy ? 0.07 : 0.03, e.heavy);
    } else if (e.kind === "slam") {
      fx.spawn("impacts/ground-slam", new THREE.Vector3(e.x, 0.02, e.z), { seed: world.tick, scale: 0.5 });
      chase.jolt(0.12, true);
    } else if (e.kind === "jump" || e.kind === "roll") fx.spawn("dust-puff", feet(), { seed: world.tick, scale: 0.6 });
    else if (e.kind === "land") (hero?.land(), fx.spawn("dust-puff", feet(), { seed: world.tick, scale: 0.7, with: { power: 1.5 } }));
    else if (e.kind === "draw" && hero) {
      const a = hero;
      a.summon();
      fx.spawn("summon", new THREE.Vector3(h.x + fx0 * 0.2, 0.6 + h.y, h.z + fz0 * 0.2), { seed: world.tick, scale: 0.6, follow: () => a.bladeAt()?.mid ?? feet() });
    } else if (e.kind === "sheathe") hero?.sheathe();
  }
}
function tick(input: Input): void {
  const events = step(world, input);
  hero?.tick(world.hero);
  onEvents(events);
}
function draw(dt: number, alpha: number): void {
  const w = innerWidth, h = innerHeight;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    chase.camera.aspect = w / h;
    chase.camera.updateProjectionMatrix();
  }
  const turn = (held.has("ArrowLeft") ? 1 : 0) - (held.has("ArrowRight") ? 1 : 0);
  if (turn) chase.look(-turn * dt * 700, 0);
  hero?.draw(world.hero, dt, alpha, world.stop > 0);
  // 허수아비: 맞은 쪽으로 기울었다가 몇 번 흔들리며 돌아온다
  world.dummies.forEach((d, i) => {
    const sway = dummies[i]?.bones.get("sway");
    if (!sway) return;
    const t = (14 - d.flinch + (d.flinch > 0 && world.stop === 0 ? alpha : 0)) * DT, a = d.flinch > 0 ? 0.34 * Math.exp(-t * 5) * Math.cos(t * 22) : 0;
    // 허수아비가 돌아서 있으므로 밀린 방향을 그 몸의 방향으로 옮긴다
    const yaw = dummies[i].scene.rotation.y, lx = d.pushX * Math.cos(yaw) - d.pushZ * Math.sin(yaw), lz = d.pushX * Math.sin(yaw) + d.pushZ * Math.cos(yaw);
    sway.rotation.set(a * lz, 0, -a * lx);
  });
  const p = hero?.root.position;
  chase.update(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0, dt, world.bounds);
  fx.update(dt, chase.camera);
  renderer.render(scene, chase.camera);
}

// ---- 시작 화면
const start = document.getElementById("start")!, buttons = [...start.querySelectorAll("button")];
for (const b of buttons) b.disabled = true;
void ready.then(() => {
  document.getElementById("loading")!.textContent = "누구로 시작할지 고르세요";
  for (const b of buttons) {
    b.disabled = false;
    b.addEventListener("click", () => {
      pick(b.dataset.kind as Kind);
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
      step: (n: number, i: Partial<Input> = {}) => { for (let k = 0; k < n; k++) (tick({ ...NO_INPUT, ...i }), draw(DT, 1)); },
      look: (yaw?: number, pitch?: number, dist?: number) => { if (yaw !== undefined) chase.yaw = yaw; if (pitch !== undefined) chase.pitch = pitch; if (dist) chase.dist = dist; chase.update(world.hero.x, world.hero.y, world.hero.z, 0, world.bounds, true); draw(0, 1); },
    },
  });
} else {
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  let last = performance.now(), acc = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= DT) (tick(readInput()), (acc -= DT));
    draw(dt, acc / DT);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
