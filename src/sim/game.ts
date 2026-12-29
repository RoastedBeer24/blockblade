// 훈련장의 규칙: 주인공의 이동, 뛰어오르기, 구르기, 다섯 번 이어지는 베기, 공중 내려찍기, 받아치기 자세, 맞으면 흔들리는 허수아비.
// 화면과 떼어 둔 순수 로직이다. 한 틱씩 돌리고, 그 틱에 일어난 일을 돌려준다.

import { AIM, ARMED, CLOSE, COMBO, JUMP, MOVE, PARRY, PLUNGE, ROLL } from "./rules";
import { DT, type Dummy, type Event, type Fighter, type Input, type World } from "./types";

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
    hero: { x: 0, z: 3.5, y: 0, vy: 0, yaw: 0, speed: 0, mode: "free", t: 0, combo: 0, queued: false, armed: 0, rollYaw: 0, landed: -1, lunge: 0 },
    dummies: [dummy(0, -1.5), dummy(-3.2, -3.2), dummy(3.2, -3.2)],
    bounds: { x0: -13.4, x1: 13.4, z0: -10.4, z1: 10.4 },
  };
}

function move(w: World, h: Fighter, dx: number, dz: number): void {
  h.x = Math.max(w.bounds.x0, Math.min(w.bounds.x1, h.x + dx));
  h.z = Math.max(w.bounds.z0, Math.min(w.bounds.z1, h.z + dz));
  // 허수아비는 밀고 지나갈 수 없다 (머리 위로는 넘어간다)
  if (h.y > 1.1) return;
  for (const d of w.dummies) {
    const ox = h.x - d.x, oz = h.z - d.z, dist = Math.hypot(ox, oz), min = d.r + 0.3;
    if (dist < min && dist > 1e-6) (h.x = d.x + (ox / dist) * min), (h.z = d.z + (oz / dist) * min);
  }
}

/** 공격이 향할 방향과 표적까지의 거리: 누른 쪽, 그쪽에 가까운 표적이 있으면 그 표적. 누르지 않았으면 보는 쪽에서 가까운 표적. */
function aim(w: World, h: Fighter, i: Input): { yaw: number; dist: number | null } {
  const pressed = Math.hypot(i.mx, i.mz) > 0.3, want = pressed ? yawOf(i.mx, i.mz) : h.yaw;
  let best = { yaw: want, dist: null as number | null }, score = Infinity;
  for (const d of w.dummies) {
    const ox = d.x - h.x, oz = d.z - h.z, dist = Math.hypot(ox, oz), off = Math.abs(turn(want, yawOf(ox, oz)));
    if (dist > AIM || off > (pressed ? 0.9 : 1.9)) continue;
    const s = dist + off * 1.5;
    if (s < score) (score = s), (best = { yaw: yawOf(ox, oz), dist: dist - d.r });
  }
  return best;
}

function startAttack(w: World, h: Fighter, n: number, i: Input, out: Event[]): void {
  const to = aim(w, h, i), b = COMBO[n];
  // 표적이 있으면 칼이 닿는 거리까지 파고든다. 이미 가까우면 제자리에서 벤다
  const lunge = to.dist === null ? b.lunge : Math.max(0, Math.min(b.lunge + CLOSE.more, to.dist - (b.slam ? CLOSE.slam : CLOSE.keep)));
  if (h.armed === 0) out.push({ kind: "draw" });
  Object.assign(h, { mode: "attack", t: 0, combo: n, queued: false, armed: ARMED, speed: 0, yaw: to.yaw, lunge });
  out.push({ kind: "swing", n });
}
function startRoll(h: Fighter, i: Input, out: Event[]): void {
  Object.assign(h, { mode: "roll", t: 0, rollYaw: Math.hypot(i.mx, i.mz) > 0.3 ? yawOf(i.mx, i.mz) : h.yaw, speed: 0, queued: false });
  h.yaw = h.rollYaw;
  out.push({ kind: "roll" });
}
function startJump(h: Fighter, out: Event[]): void {
  Object.assign(h, { mode: "free", t: 0, combo: 0, queued: false, vy: JUMP.v, y: 0.001 });
  out.push({ kind: "jump" });
}
function strike(w: World, h: Fighter, n: number, heavy: boolean, reach: number, arc: number, stop: number, out: Event[]): void {
  w.dummies.forEach((d, k) => {
    const ox = d.x - h.x, oz = d.z - h.z, dist = Math.hypot(ox, oz);
    if (dist > reach + d.r || Math.abs(turn(h.yaw, yawOf(ox, oz))) > arc) return;
    Object.assign(d, { flinch: 14, pushX: ox / (dist || 1), pushZ: oz / (dist || 1), hits: d.hits + 1 });
    w.stop = Math.max(w.stop, stop);
    out.push({ kind: "hit", n, heavy, dummy: k, x: d.x, z: d.z });
  });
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
    const len = Math.hypot(i.mx, i.mz), air = h.y > 0;
    if (air && i.attack && h.y > 0.35) {
      if (h.armed === 0) out.push({ kind: "draw" });
      Object.assign(h, { mode: "plunge", t: 0, armed: ARMED, vy: 0, speed: 0, landed: -1, yaw: aim(w, h, i).yaw });
      out.push({ kind: "plunge" });
      return out;
    }
    if (!air && i.dodge) return startRoll(h, i, out), out;
    if (!air && i.jump) startJump(h, out);
    else if (!air && i.attack) return startAttack(w, h, 0, i, out), out;
    else if (!air && i.parry) {
      if (h.armed === 0) out.push({ kind: "draw" });
      Object.assign(h, { mode: "parry", t: 0, armed: ARMED, speed: 0 });
      out.push({ kind: "parry" });
      return out;
    }
    const want = len > 0.1 ? (i.run ? MOVE.run : MOVE.walk) * Math.min(1, len) : 0;
    // 공중에서는 빠르기와 방향이 천천히 바뀐다
    h.speed += (want - h.speed) * MOVE.gain * (h.y > 0 ? 0.25 : 1);
    if (h.speed < 0.05) h.speed = 0;
    if (len > 0.1) {
      const d = turn(h.yaw, yawOf(i.mx, i.mz)), max = MOVE.turn * DT * (h.y > 0 ? 0.5 : 1);
      h.yaw += Math.max(-max, Math.min(max, d));
    }
    const [fx, fz] = facing(h.yaw);
    move(w, h, fx * h.speed * DT, fz * h.speed * DT);
    if (h.y > 0) {
      h.t++;
      h.vy -= JUMP.g * DT;
      h.y += h.vy * DT;
      if (h.y <= 0) (h.y = 0), (h.vy = 0), (h.t = 0), out.push({ kind: "land" });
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
  } else if (h.mode === "plunge") {
    if (h.landed < 0 && h.t > PLUNGE.hang) {
      const [fx, fz] = facing(h.yaw);
      move(w, h, fx * 2.4 * DT, fz * 2.4 * DT);
      h.y -= PLUNGE.fall * DT;
      if (h.y <= 0) {
        h.y = 0;
        h.landed = h.t;
        out.push({ kind: "slam", x: h.x + fx * 0.7, z: h.z + fz * 0.7, power: 1 });
        strike(w, h, -1, true, PLUNGE.radius, Math.PI, PLUNGE.stop, out);
      }
    } else if (h.landed >= 0 && h.t - h.landed >= PLUNGE.rise) Object.assign(h, { mode: "free", t: 0, landed: -1 });
    else if (h.landed >= 0 && h.t - h.landed >= 8 && i.dodge) startRoll(h, i, out);
  } else {
    const b = COMBO[h.combo], [fx, fz] = facing(h.yaw);
    if (i.attack) h.queued = true;
    // 정해진 틱 동안 조금씩 내딛는다
    if (h.t >= b.step[0] && h.t <= b.step[1]) {
      const v = h.lunge / (b.step[1] - b.step[0] + 1);
      move(w, h, fx * v, fz * v);
    }
    if (b.hits.includes(h.t)) {
      const last = h.t === b.hits[b.hits.length - 1], heavy = last && h.combo >= 2;
      if (b.slam) out.push({ kind: "slam", x: h.x + fx * 1.1, z: h.z + fz * 1.1, power: 1 });
      strike(w, h, h.combo, heavy, b.reach, b.arc, last ? b.stop : 1, out);
    }
    if (h.t >= b.chain && h.queued && h.combo < COMBO.length - 1) startAttack(w, h, h.combo + 1, i, out);
    else if (h.t >= b.chain && i.dodge) startRoll(h, i, out);
    else if (h.t >= b.chain && i.jump) startJump(h, out);
    else if (h.t >= b.len) Object.assign(h, { mode: "free", t: 0, combo: 0, queued: false });
  }
  return out;
}
