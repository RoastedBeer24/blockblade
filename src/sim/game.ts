// 훈련장의 규칙: 주인공의 이동, 뛰어오르기, 대시(두 번까지 모아 쓴다)와 대시 공격, 다섯 번 이어지는 베기, 강공격, 무기 스킬, 공중 내려찍기, 받아치기 자세, 맞으면 흔들리는 허수아비.
// 화면과 떼어 둔 순수 로직이다. 한 틱씩 돌리고, 그 틱에 일어난 일을 돌려준다.
// 답답하지 않게: 지금 할 수 없는 조작은 잠깐 기억했다가 할 수 있게 되면 하고, 대시는 거의 모든 동작을 끊고 나간다.

import { BLOCKS, BOUNDS } from "./arena";
import { AIM, ARMED, BODY, BUFFER, CLOSE, COMBO, DASH, HEAVY, JUMP, LOCK, MOVE, PARRY, PLUNGE, RUSH, SKILL, WALK_OUT, type Blow } from "./rules";
/** 주인공의 키. 이보다 높이 뜬 덩어리 밑으로는 지나간다. */
const TALL = 1;
import { DT, type Dummy, type Event, type Fighter, type Input, type Move, type World } from "./types";

/** 보는 방향을 벡터로. */
export const facing = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawOf = (x: number, z: number) => Math.atan2(-x, -z);
/** 각도의 차이를 -π..π로. */
export const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** 지금 하고 있는 공격의 숫자. */
export const blowOf = (h: Fighter): Blow => (h.move === "heavy" ? HEAVY : h.move === "skill" ? SKILL : h.move === "rush" ? RUSH : COMBO[h.combo]);

export function createWorld(): World {
  const dummy = (x: number, z: number): Dummy => ({ x, z, r: 0.24, flinch: 0, pushX: 0, pushZ: 0, power: 1, hits: 0 });
  return {
    tick: 0,
    stop: 0,
    lock: -1,
    hero: { x: 0, z: 3.5, y: 0, vy: 0, air: false, coyote: 0, cut: false, yaw: 0, speed: 0, mode: "free", t: 0, move: "combo", combo: 0, queued: false, armed: 0, dashYaw: 0, back: false, dashes: DASH.charges, dashFill: 0, rushOk: 0, lunge: 0, landed: -1, cool: 0, buf: { dodge: 0, jump: 0, heavy: 0, skill: 0, attack: 0 } },
    dummies: [dummy(0, -1.5), dummy(-3.2, -3.2), dummy(3.2, -3.2)],
    bounds: { ...BOUNDS },
    blocks: BLOCKS,
  };
}

/** 발밑에서 디딜 수 있는 가장 높은 면: 바닥(0)이거나, 발이 걸친 상자의 윗면. */
function floorAt(w: World, h: Fighter, y = h.y): number {
  let top = 0;
  for (const b of w.blocks) if (b.top <= y + 0.05 && Math.abs(h.x - b.x) <= b.hw + BODY * 0.7 && Math.abs(h.z - b.z) <= b.hd + BODY * 0.7) top = Math.max(top, b.top);
  return top;
}

function move(w: World, h: Fighter, dx: number, dz: number): void {
  h.x = Math.max(w.bounds.x0, Math.min(w.bounds.x1, h.x + dx));
  h.z = Math.max(w.bounds.z0, Math.min(w.bounds.z1, h.z + dz));
  // 상자와 기둥: 몸통(원)이 덩어리(네모)에 겹치면 가장 가까운 면 밖으로 밀어낸다. 윗면에 올라서 있거나 밑면보다 아래에 있으면 지나간다
  for (const b of w.blocks) {
    if (h.y >= b.top - 0.02 || h.y + TALL <= b.base) continue;
    const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, h.x)), cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, h.z)), ox = h.x - cx, oz = h.z - cz, dist = Math.hypot(ox, oz);
    if (dist >= BODY) continue;
    if (dist > 1e-6) (h.x = cx + (ox / dist) * BODY), (h.z = cz + (oz / dist) * BODY);
    else {
      // 가운데가 덩어리 안에 들어왔다: 가장 얕게 박힌 쪽으로 뺀다
      const px = b.hw - Math.abs(h.x - b.x), pz = b.hd - Math.abs(h.z - b.z);
      if (px < pz) h.x = b.x + Math.sign(h.x - b.x || 1) * (b.hw + BODY);
      else h.z = b.z + Math.sign(h.z - b.z || 1) * (b.hd + BODY);
    }
  }
  // 허수아비는 밀고 지나갈 수 없다 (머리 위로는 넘어간다)
  if (h.y > 1.1) return;
  for (const d of w.dummies) {
    const ox = h.x - d.x, oz = h.z - d.z, dist = Math.hypot(ox, oz), min = d.r + BODY;
    if (dist < min && dist > 1e-6) (h.x = d.x + (ox / dist) * min), (h.z = d.z + (oz / dist) * min);
  }
}

/** 공격이 향할 방향과 표적까지의 거리: 고정한 표적이 있으면 그 표적. 없으면 누른 쪽(누르지 않았으면 보는 쪽)에서 가까운 표적. */
function aim(w: World, h: Fighter, i: Input): { yaw: number; dist: number | null } {
  const locked = w.dummies[w.lock];
  if (locked) {
    const ox = locked.x - h.x, oz = locked.z - h.z, dist = Math.hypot(ox, oz);
    if (dist <= LOCK) return { yaw: yawOf(ox, oz), dist: dist - locked.r };
  }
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

function startStrike(w: World, h: Fighter, kind: Move, n: number, i: Input, out: Event[]): void {
  h.buf[kind === "combo" || kind === "rush" ? "attack" : kind] = 0;
  h.rushOk = 0;
  Object.assign(h, { move: kind, combo: n });
  const to = aim(w, h, i), b = blowOf(h);
  // 표적이 있으면 칼이 닿는 거리까지 파고든다. 이미 가까우면 제자리에서 벤다
  const lunge = to.dist === null ? b.lunge : Math.max(0, Math.min(b.lunge + CLOSE.more, to.dist - (b.slam ? CLOSE.slam : CLOSE.keep)));
  if (h.armed === 0) out.push({ kind: "draw" });
  Object.assign(h, { mode: "attack", t: 0, queued: false, armed: ARMED, speed: 0, yaw: to.yaw, lunge });
  if (kind === "skill") h.cool = SKILL.cool;
  out.push({ kind: "swing", move: kind, n });
}
function startDash(h: Fighter, i: Input, out: Event[]): void {
  // 누른 쪽으로 나간다. 누르지 않았으면 보는 방향을 둔 채 뒤로 물러난다
  const pressed = Math.hypot(i.mx, i.mz) > 0.3;
  Object.assign(h, { mode: "dash", t: 0, back: !pressed, dashYaw: pressed ? yawOf(i.mx, i.mz) : h.yaw, speed: 0, queued: false, combo: 0 });
  if (pressed) h.yaw = h.dashYaw;
  h.buf.dodge = 0;
  // 한 번을 쓰고, 채우는 중이 아니었으면 채우기 시작한다
  if (h.dashes === DASH.charges) h.dashFill = DASH.fill;
  h.dashes--;
  out.push({ kind: "dash", back: h.back });
}
function startJump(h: Fighter, out: Event[]): void {
  Object.assign(h, { mode: "free", t: 0, combo: 0, queued: false, vy: JUMP.v, air: true, coyote: 0, cut: false });
  h.buf.jump = 0;
  out.push({ kind: "jump" });
}
function strike(w: World, h: Fighter, kind: Move | "plunge", n: number, heavy: boolean, last: boolean, reach: number, arc: number, stop: number, out: Event[]): void {
  // 맞은 세기: 가벼운 베기 1, 묵직한 타격 1.6, 강공격과 무기 스킬의 마지막과 내려찍기 2.3
  const power = !heavy ? 1 : kind === "combo" ? 1.6 : 2.3;
  w.dummies.forEach((d, k) => {
    const ox = d.x - h.x, oz = d.z - h.z, dist = Math.hypot(ox, oz);
    if (dist > reach + d.r || Math.abs(turn(h.yaw, yawOf(ox, oz))) > arc) return;
    Object.assign(d, { flinch: Math.round(14 + (power - 1) * 8), pushX: ox / (dist || 1), pushZ: oz / (dist || 1), power, hits: d.hits + 1 });
    w.stop = Math.max(w.stop, stop);
    out.push({ kind: "hit", move: kind, n, heavy, last, dummy: k, x: d.x, z: d.z });
  });
}

export function step(w: World, i: Input): Event[] {
  const out: Event[] = [], h = w.hero, buf = h.buf;
  w.tick++;
  for (const d of w.dummies) if (d.flinch > 0) d.flinch--;
  // 누른 조작은 잠깐 기억해 둔다
  for (const k of ["dodge", "jump", "heavy", "skill", "attack"] as const) buf[k] = i[k] ? BUFFER : Math.max(0, buf[k] - 1);
  if (h.cool > 0) h.cool--;
  // 대시는 한 번씩 차례로 채워진다
  if (h.dashes < DASH.charges && --h.dashFill <= 0) (h.dashes++, (h.dashFill = DASH.fill));
  if (h.rushOk > 0 && h.mode === "free") h.rushOk--;
  // 맞는 순간의 멈춤: 조작은 미리 받아 두되 시간은 흐르지 않는다
  if (w.stop > 0) {
    w.stop--;
    if (i.attack && h.mode === "attack") h.queued = true;
    return out;
  }
  if (h.armed > 0 && h.mode === "free" && --h.armed === 0) out.push({ kind: "sheathe" });
  const canDash = buf.dodge > 0 && h.dashes > 0 && !h.air, canSkill = buf.skill > 0 && h.cool === 0;

  if (h.mode === "free") {
    const len = Math.hypot(i.mx, i.mz), ground = floorAt(w, h);
    // 딛던 데서 벗어나면 떨어진다. 벗어난 직후에는 아직 뛰어오를 수 있다
    if (!h.air && h.y > ground + 0.01) Object.assign(h, { air: true, vy: 0, t: 0, cut: true, coyote: JUMP.coyote });
    if (h.air && buf.attack > 0 && h.y - ground > 0.35) {
      if (h.armed === 0) out.push({ kind: "draw" });
      Object.assign(h, { mode: "plunge", t: 0, armed: ARMED, vy: 0, speed: 0, landed: -1, yaw: aim(w, h, i).yaw });
      buf.attack = 0;
      out.push({ kind: "plunge" });
      return out;
    }
    if (!h.air) {
      if (canDash) return startDash(h, i, out), out;
      if (canSkill) return startStrike(w, h, "skill", 0, i, out), out;
      if (buf.heavy > 0) return startStrike(w, h, "heavy", 0, i, out), out;
      if (buf.jump > 0) startJump(h, out);
      else if (buf.attack > 0) return startStrike(w, h, h.rushOk > 0 ? "rush" : "combo", 0, i, out), out;
      else if (i.parry) {
        if (h.armed === 0) out.push({ kind: "draw" });
        Object.assign(h, { mode: "parry", t: 0, armed: ARMED, speed: 0 });
        out.push({ kind: "parry" });
        return out;
      }
    } else if (h.coyote > 0 && buf.jump > 0) startJump(h, out);
    const want = len > 0.1 ? (i.run ? MOVE.run : MOVE.walk) * Math.min(1, len) : 0;
    // 공중에서는 빠르기와 방향이 천천히 바뀐다
    h.speed += (want - h.speed) * MOVE.gain * (h.air ? 0.45 : 1);
    if (h.speed < 0.05) h.speed = 0;
    if (len > 0.1) {
      const d = turn(h.yaw, yawOf(i.mx, i.mz)), max = MOVE.turn * DT * (h.air ? 0.5 : 1);
      h.yaw += Math.max(-max, Math.min(max, d));
    }
    const [fx, fz] = facing(h.yaw);
    move(w, h, fx * h.speed * DT, fz * h.speed * DT);
    if (h.air) {
      h.t++;
      if (h.coyote > 0) h.coyote--;
      // 일찍 떼면 낮게 뛴다. 내려올 때는 더 빨리 떨어져서 뜬 느낌이 덜하다
      if (!i.jumpHeld && !h.cut && h.vy > JUMP.cut) (h.vy = JUMP.cut), (h.cut = true);
      h.vy -= JUMP.g * (h.vy < 0 ? JUMP.fall : 1) * DT;
      // 이번 틱에 지나친 면도 디딘다: 내려오기 전의 높이에서 발밑을 본다
      const under = floorAt(w, h);
      h.y += h.vy * DT;
      if (h.vy <= 0 && h.y <= under) (Object.assign(h, { y: under, vy: 0, t: 0, air: false, coyote: 0 }), out.push({ kind: "land" }));
    } else h.y = ground;
    return out;
  }

  h.t++;
  if (h.mode === "dash") {
    // 처음이 빠르고 끝이 느리다
    const p = (u: number) => 1 - (1 - u) * (1 - u), dist = (h.back ? DASH.back : DASH.dist) * (p(h.t / DASH.ticks) - p((h.t - 1) / DASH.ticks));
    const [fx, fz] = facing(h.dashYaw), s = h.back ? -1 : 1;
    move(w, h, fx * dist * s, fz * dist * s);
    // 대시 중에 공격을 누르면 그 기세 그대로 대시 공격이 나간다
    if (buf.attack > 0 && h.t >= 3) startStrike(w, h, "rush", 0, i, out);
    else if (h.t >= DASH.ticks) {
      // 대시가 끝나면 달리던 기세가 남는다. 달리기를 누르고 있으면 그대로 달린다
      const moving = Math.hypot(i.mx, i.mz) > 0.1;
      Object.assign(h, { mode: "free", t: 0, rushOk: DASH.rush, speed: h.back || !moving ? 0 : i.run ? MOVE.run : MOVE.walk });
    }
  } else if (h.mode === "parry") {
    if (canDash) startDash(h, i, out);
    else if (h.t >= PARRY.ticks) Object.assign(h, { mode: "free", t: 0 });
  } else if (h.mode === "plunge") {
    if (h.landed < 0 && h.t > PLUNGE.hang) {
      const [fx, fz] = facing(h.yaw);
      move(w, h, fx * 2.4 * DT, fz * 2.4 * DT);
      const under = floorAt(w, h);
      h.y -= PLUNGE.fall * DT;
      if (h.y <= under) {
        Object.assign(h, { y: under, air: false, vy: 0 });
        h.landed = h.t;
        out.push({ kind: "slam", x: h.x + fx * 0.7, z: h.z + fz * 0.7, power: 1 });
        strike(w, h, "plunge", 0, true, true, PLUNGE.radius, Math.PI, PLUNGE.stop, out);
      }
    } else if (h.landed >= 0 && h.t - h.landed >= PLUNGE.rise) Object.assign(h, { mode: "free", t: 0, landed: -1 });
    else if (h.landed >= 0 && h.t - h.landed >= 6 && canDash) (h.landed = -1), startDash(h, i, out);
  } else {
    const b = blowOf(h), [fx, fz] = facing(h.yaw);
    if (i.attack) h.queued = true;
    // 정해진 틱 동안 내딛는다
    if (h.t >= b.step[0] && h.t <= b.step[1]) {
      const v = h.lunge / (b.step[1] - b.step[0] + 1);
      move(w, h, fx * v, fz * v);
    }
    const k = b.hits.indexOf(h.t);
    if (k >= 0) {
      const last = k === b.hits.length - 1, heavy = last && (h.move === "heavy" || h.move === "skill" || (h.move === "combo" && h.combo >= 2));
      if (b.slam) out.push({ kind: "slam", x: h.x + fx * 1.1, z: h.z + fz * 1.1, power: h.move === "heavy" ? 1.5 : 1 });
      strike(w, h, h.move, h.move === "combo" ? h.combo : k, heavy, last, b.reach, b.arc, last ? b.stop : h.move === "skill" ? 2 : 1, out);
    }
    const open = h.t >= b.chain;
    // 대시는 베는 도중에도 끊고 나간다. 무기 스킬만은 다 쓰고 나서야 끊긴다
    if (canDash && (h.move !== "skill" || open)) startDash(h, i, out);
    else if (open && canSkill && h.move !== "skill") startStrike(w, h, "skill", 0, i, out);
    else if (open && buf.heavy > 0 && h.move === "combo") startStrike(w, h, "heavy", 0, i, out);
    else if (open && buf.jump > 0) startJump(h, out);
    // 대시 공격 뒤에는 이어 베기의 두 번째로 넘어간다
    else if (open && h.queued) startStrike(w, h, "combo", h.move === "rush" ? 1 : h.move === "combo" && h.combo < COMBO.length - 1 ? h.combo + 1 : 0, i, out);
    else if ((h.t >= b.chain + WALK_OUT && Math.hypot(i.mx, i.mz) > 0.3) || h.t >= b.len) Object.assign(h, { mode: "free", t: 0, combo: 0, queued: false });
  }
  return out;
}
