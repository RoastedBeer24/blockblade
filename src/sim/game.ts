// 훈련장의 규칙: 주인공의 이동, 구르기, 세 번 이어지는 베기, 받아치기 자세, 맞으면 흔들리는 허수아비.
// 화면과 떼어 둔 순수 로직이다. 한 틱씩 돌리고, 그 틱에 일어난 일을 돌려준다.

import { ARC, ARMED, MOVE, PARRY, REACH, ROLL, STATS } from "./rules";
import { DT, type Dummy, type Event, type Fighter, type Input, type World } from "./types";

const BLOWS = STATS.player.blows;
/** 보는 방향을 벡터로. */
export const facing = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
const yawOf = (x: number, z: number) => Math.atan2(-x, -z);
/** 각도의 차이를 -π..π로. */
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createWorld(): World {
  const dummy = (x: number, z: number): Dummy => ({ x, z, r: 0.42, flinch: 0, pushX: 0, pushZ: 0, hits: 0 });
  return {
    tick: 0,
    stop: 0,
    hero: { x: 0, z: 4, yaw: 0, speed: 0, mode: "free", t: 0, combo: 0, queued: false, armed: 0, rollYaw: 0 },
    dummies: [dummy(0, -1.5), dummy(-3.2, -3.2), dummy(3.2, -3.2)],
    bounds: { x0: -10.4, x1: 10.4, z0: -6.9, z1: 6.9 },
  };
}

function move(w: World, h: Fighter, dx: number, dz: number): void {
  h.x = Math.max(w.bounds.x0, Math.min(w.bounds.x1, h.x + dx));
  h.z = Math.max(w.bounds.z0, Math.min(w.bounds.z1, h.z + dz));
  // 허수아비는 밀고 지나갈 수 없다
  for (const d of w.dummies) {
    const ox = h.x - d.x, oz = h.z - d.z, dist = Math.hypot(ox, oz), min = d.r + 0.3;
    if (dist < min && dist > 1e-6) (h.x = d.x + (ox / dist) * min), (h.z = d.z + (oz / dist) * min);
  }
}

function startAttack(h: Fighter, n: number, i: Input, out: Event[]): void {
  // 베기 전에 누른 쪽으로 몸을 돌린다
  if (Math.hypot(i.mx, i.mz) > 0.3) h.yaw = yawOf(i.mx, i.mz);
  if (h.armed === 0) out.push({ kind: "draw" });
  Object.assign(h, { mode: "attack", t: 0, combo: n, queued: false, armed: ARMED, speed: 0 });
  out.push({ kind: "swing", n });
}

export function step(w: World, i: Input): Event[] {
  const out: Event[] = [], h = w.hero;
  w.tick++;
  for (const d of w.dummies) if (d.flinch > 0) d.flinch--;
  // 맞는 순간의 멈춤: 조작은 미리 받아 두되 시간은 흐르지 않는다
  if (w.stop > 0) {
    w.stop--;
    if (i.attack && h.mode === "attack") h.queued = true;
    return out;
  }
  if (h.armed > 0 && h.mode === "free" && --h.armed === 0) out.push({ kind: "sheathe" });

  if (h.mode === "free") {
    const len = Math.hypot(i.mx, i.mz);
    if (i.dodge) {
      Object.assign(h, { mode: "roll", t: 0, rollYaw: len > 0.3 ? yawOf(i.mx, i.mz) : h.yaw, speed: 0 });
      h.yaw = h.rollYaw;
      out.push({ kind: "roll" });
    } else if (i.attack) startAttack(h, 0, i, out);
    else if (i.parry) {
      if (h.armed === 0) out.push({ kind: "draw" });
      Object.assign(h, { mode: "parry", t: 0, armed: ARMED, speed: 0 });
      out.push({ kind: "parry" });
    } else {
      const want = len > 0.1 ? (i.walk ? MOVE.walk : MOVE.run) * Math.min(1, len) : 0;
      h.speed += (want - h.speed) * MOVE.gain;
      if (h.speed < 0.05) h.speed = 0;
      if (len > 0.1) {
        const d = turn(h.yaw, yawOf(i.mx, i.mz)), max = MOVE.turn * DT;
        h.yaw += Math.max(-max, Math.min(max, d));
      }
      const [fx, fz] = facing(h.yaw);
      move(w, h, fx * h.speed * DT, fz * h.speed * DT);
    }
    return out;
  }

  h.t++;
  if (h.mode === "roll") {
    const [fx, fz] = facing(h.rollYaw), v = ROLL.dist / ROLL.ticks;
    move(w, h, fx * v, fz * v);
    if (h.t >= ROLL.ticks) Object.assign(h, { mode: "free", t: 0, speed: MOVE.run * 0.6 });
  } else if (h.mode === "parry") {
    if (h.t >= PARRY.ticks) Object.assign(h, { mode: "free", t: 0 });
  } else {
    const b = BLOWS[h.combo], [fx, fz] = facing(h.yaw);
    if (i.attack) h.queued = true;
    // 닿기 전까지 조금씩 내딛는다
    if (h.t <= b.hit) move(w, h, (fx * b.lunge) / b.hit, (fz * b.lunge) / b.hit);
    if (h.t === b.hit) {
      w.dummies.forEach((d, n) => {
        const ox = d.x - h.x, oz = d.z - h.z, dist = Math.hypot(ox, oz);
        if (dist > REACH + d.r || Math.abs(turn(h.yaw, yawOf(ox, oz))) > ARC) return;
        Object.assign(d, { flinch: 14, pushX: ox / (dist || 1), pushZ: oz / (dist || 1), hits: d.hits + 1 });
        w.stop = Math.max(w.stop, b.stop);
        out.push({ kind: "hit", n: h.combo, dummy: n, x: d.x, z: d.z });
      });
    }
    if (h.t >= b.chain && h.queued && h.combo < 2) startAttack(h, h.combo + 1, i, out);
    else if (h.t >= b.chain && i.dodge) {
      Object.assign(h, { mode: "roll", t: 0, rollYaw: Math.hypot(i.mx, i.mz) > 0.3 ? yawOf(i.mx, i.mz) : h.yaw });
      h.yaw = h.rollYaw;
      out.push({ kind: "roll" });
    } else if (h.t >= b.len) Object.assign(h, { mode: "free", t: 0, combo: 0, queued: false });
  }
  return out;
}
