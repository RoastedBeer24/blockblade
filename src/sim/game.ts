// 훈련 기계는 다가와서 휘두른다. 신호가 뜬 뒤에 받아치기 자세를 잡으면 받아쳐서 멈춰 세우고, 대시의 처음으로는 흘린다.
// 훈련장의 규칙: 주인공의 이동, 뛰어오르기, 대시(두 번까지 모아 쓴다)와 대시 공격, 다섯 번 이어지는 베기, 강공격, 무기 스킬, 공중 내려찍기, 받아치기 자세, 맞으면 흔들리는 허수아비.
// 화면과 떼어 둔 순수 로직이다. 한 틱씩 돌리고, 그 틱에 일어난 일을 돌려준다.
// 답답하지 않게: 지금 할 수 없는 조작은 잠깐 기억했다가 할 수 있게 되면 하고, 대시는 거의 모든 동작을 끊고 나간다.

import { BLOCKS, BOUNDS, EMITTERS, ENTER, EXIT, TERMINAL_STAND } from "./arena";
import { ARRIVE, DISTRICT_BLOCKS, DISTRICT_BOUNDS, DISTRICT_DOORS, type Door } from "./district";
import { armCap, BOOST, RBOOST, damage, foeStats, heroStats, MAX_LEVEL, STAGES, unlocked, xpFor, xpNeed } from "./growth";
import { PACK, SORTS, type FoeSort, CHAIN, AIM, ARMED, BODY, BUFF, BUFFER, CLOSE, COAGULA, BURST, COUNTER, CRACK, DASH, DAWN, DAY_MINUTES, EMIT, STEP_UP, TURNBACK, FOE, HERO, JUMP, KITS, LOCK, MELT, MOVE, PARRY, PLUNGE, RENE, SOLVE, SWAP, TRACE, TRANS, WALK_OUT, type Blow, TRIAL, DEN } from "./rules";
/** 주인공의 키. 이보다 높이 뜬 덩어리 밑으로는 지나간다. */
const TALL = 1;
import { DT, TICK_HZ, type Dummy, type Element, type Event, type Fighter, type Foe, type Input, type Kept, type Move, type Who, type World, type Zone } from "./types";

/** 보는 방향을 벡터로. */
export const facing = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawOf = (x: number, z: number) => Math.atan2(-x, -z);
/** 각도의 차이를 -π..π로. */
export const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** 지금 하고 있는 공격의 숫자. */
export const blowOf = (h: Fighter): Blow => {
  // 캐릭터마다 기술 한 벌이 다르다 (rules.ts의 KITS). 무기 스킬은 무기(마테리아)의 것이다
  const kit = KITS[h.who];
  return h.move === "combo" ? kit.combo[Math.min(h.combo, kit.combo.length - 1)] : h.move === "solve" ? SOLVE : h.move === "coagula" ? COAGULA : h.move === "lance" ? RENE.LANCE : kit[h.move];
};

/** 벨 수 있는 것들: 허수아비 다음에 훈련 기계. 고정한 표적의 번호가 이 차례다. */
export const targets = (w: World): (Dummy | Foe)[] => (w.zone === "hall" ? [...w.dummies, ...w.foes] : NONE);
const NONE: (Dummy | Foe)[] = [];
/** 훈련장의 문 (나가는 문 하나). */
const HALL_DOORS: Door[] = [{ id: "exit", name: "본부 지구", x: EXIT.x, z: EXIT.z, r: 1.6, to: "district" }, { id: "trial", name: "훈련 과제", x: TERMINAL_STAND.x, z: TERMINAL_STAND.z, r: 1.3, to: null, act: "trial" }];
/** 전투 중인가: 기계가 하나라도 주인공을 쫓거나 공격하거나, 맞아서 굳거나 흐트러져 있거나, 탄이 날아가는 중이다. 전투 중에는 문과 단말을 쓸 수 없다. */
export const fighting = (w: World): boolean => w.zone === "hall" && (w.bolts.length > 0 || w.foes.some((f) => f.mode === "chase" || f.mode === "attack" || f.mode === "hurt" || f.mode === "stun" || f.mode === "broken"));
/** 가까이 선 문. 없으면 null. */
export function doorNear(w: World): Door | null {
  const h = w.hero;
  let best: Door | null = null, d = Infinity;
  for (const q of w.doors) {
    const dist = Math.hypot(q.x - h.x, q.z - h.z);
    if (dist < q.r && dist < d) (d = dist), (best = q);
  }
  return best;
}
/** 다른 곳으로 넘어간다. 벽과 덩어리와 문이 그곳의 것으로 바뀌고, 싸우던 것은 모두 걷힌다. */
export function travel(w: World, zone: Zone, out: Event[] = []): Event[] {
  const h = w.hero, at = zone === "hall" ? ENTER : ARRIVE;
  Object.assign(w, { zone, bounds: { ...(zone === "hall" ? BOUNDS : DISTRICT_BOUNDS) }, blocks: zone === "hall" ? BLOCKS : DISTRICT_BLOCKS, doors: zone === "hall" ? HALL_DOORS : DISTRICT_DOORS, peace: zone !== "hall", lock: -1, stop: 0, shard: null, traces: [], bolts: [], trial: null, warned: 0 });
  if (h.armed > 0) out.push({ kind: "sheathe" });
  Object.assign(h, { x: at.x, z: at.z, yaw: at.yaw, y: 0, vy: 0, air: false, speed: 0, mode: "free", t: 0, combo: 0, queued: false, armed: 0, counter: 0, rushOk: 0, landed: -1, safe: 30 });
  for (const k of Object.keys(h.buf) as (keyof Fighter["buf"])[]) h.buf[k] = 0;
  // 훈련 기계는 제자리로 돌아가 다시 켜진다
  for (const f of w.foes) Object.assign(f, { x: f.homeX, z: f.homeZ, mode: "idle", t: 0, hp: foeHp(f), poise: SORTS[f.sort].poise, melt: 0, crack: 0, kick: 0, slide: 0, flinch: 0 });
  out.push({ kind: "enter", zone });
  return out;
}
const isFoe = (t: Dummy | Foe): t is Foe => "hp" in t;
/** 쓰러졌거나 다시 켜지는 중인 기계는 벨 수 없다. */
export const standing = (t: Dummy | Foe): boolean => !isFoe(t) || (t.mode !== "down" && t.mode !== "rise");

export function createWorld(): World {
  const dummy = (x: number, z: number): Dummy => ({ x, z, r: 0.24, flinch: 0, pushX: 0, pushZ: 0, power: 1, hits: 0 });
  const foe = (x: number, z: number): Foe => ({ sort: "sword", x, z, yaw: Math.PI / 2, r: FOE.r, hp: foeStats(1).hp, level: 1, poise: FOE.poise, calm: FOE.calm, melt: 0, burn: 0, hold: 0, crack: 0, crackT: 0, kick: 0, mode: "idle", t: 0, kind: 0, rest: 0, keen: 0, steady: 0, open: 0, homeX: x, homeZ: z, flinch: 0, power: 1, pushX: 0, pushZ: 0, slide: 0 });
  return {
    tick: 0,
    zone: "hall",
    clock: DAWN,
    doors: HALL_DOORS,
    peace: false,
    warned: 0,
    stop: 0,
    lock: -1,
    team: ["prima", "rene"],
    bench: {},
    swapCool: 0,
    want: { slot: 0, t: 0 },
    chainOk: 0,
    hero: { who: "prima", exact: false, x: 0, z: 3.5, y: 0, vy: 0, air: false, coyote: 0, cut: false, yaw: 0, speed: 0, mode: "free", t: 0, move: "combo", combo: 0, queued: false, armed: 0, dashYaw: 0, back: false, pierce: false, fromX: 0, fromZ: 0, dashes: DASH.charges, dashFill: 0, rushOk: 0, lunge: 0, landed: -1, cool: 0, cool2: 0, cool3: 0, spent: [], tone: "ether", burst: 0, hp: heroStats({ grow: { level: 1, xp: 0, stage: 0 } } as World).hp, safe: 0, kx: 0, kz: 0, counter: 0, buffs: { fire: 0, water: 0, air: 0, earth: 0, ether: 0 }, infuse: null, buf: { dodge: 0, jump: 0, heavy: 0, skill: 0, attack: 0, fatal: 0, skill2: 0, burst: 0, weapon: 0 } },
    dummies: [dummy(0, -1.5), dummy(-3.2, -3.2), dummy(3.2, -3.2)],
    foes: [foe(7.5, -2)],
    grow: { level: 1, xp: 0, stage: 0 },
    arms: { prima: { level: 1, stage: 0 }, rene: { level: 1, stage: 0 } },
    shard: null,
    traces: [],
    bolts: [],
    trial: null,
    emitters: EMITTERS.map((e, k) => ({ ...e, t: 40 + k * 50 })),
    traceGap: { fire: 0, water: 0, air: 0, earth: 0, ether: 0 },
    seed: 20260101,
    bounds: { ...BOUNDS },
    blocks: BLOCKS,
  };
}

/** 팀 모두의 체력을 다 채운다 (물러나 있는 사람도). */
function refill(w: World): void {
  w.hero.hp = heroStats(w).hp;
  for (const who of Object.keys(w.bench) as Who[]) w.bench[who]!.hp = heroStats(w, who).hp;
}
/** 경험치를 얻는다. 단계의 최대 레벨에 이르면 더 쌓이지 않는다 (승급해야 한다). 레벨이 오르면 체력이 다 찬다. */
export function gainXp(w: World, n: number, out: Event[] = []): Event[] {
  const g = w.grow, cap = STAGES[g.stage].cap;
  g.xp += n;
  while (g.level < cap && g.xp >= xpNeed(g.level)) ((g.xp -= xpNeed(g.level)), g.level++, refill(w), out.push({ kind: "levelUp", level: g.level }));
  if (g.level >= cap) g.xp = 0;
  return out;
}
/** 최대 레벨에 이르렀으면 승급한다. 재료는 아직 없다. 열린 것과 강해진 것은 growth.ts의 UNLOCK과 BOOST다. */
export function ascend(w: World, out: Event[] = []): Event[] {
  const g = w.grow;
  if (g.stage >= STAGES.length - 1 || g.level < STAGES[g.stage].cap) return out;
  g.stage++;
  refill(w);
  out.push({ kind: "ascend", stage: g.stage });
  return out;
}
/** 기계의 체력의 최대 (종류마다 다르다). */
export const foeHp = (f: Foe): number => Math.round(foeStats(f.level).hp * SORTS[f.sort].hp);
/** 훈련장의 기계를 정한다: 종류를 차례로 주면 정해 둔 자리에 그만큼 선다. 레벨은 지금의 것을 잇는다. */
export function setFoes(w: World, sorts: FoeSort[]): void {
  const level = w.foes[0]?.level ?? 1;
  w.foes = sorts.slice(0, PACK.spots.length).map((sort, k) => {
    const [x, z] = PACK.spots[k], f: Foe = { sort, x, z, yaw: Math.PI / 2, r: SORTS[sort].r, hp: 0, level, poise: SORTS[sort].poise, calm: FOE.calm, melt: 0, burn: 0, hold: 0, crack: 0, crackT: 0, kick: 0, mode: "idle", t: 0, kind: 0, rest: 0, keen: 0, steady: 0, open: 0, homeX: x, homeZ: z, flinch: 0, power: 1, pushX: 0, pushZ: 0, slide: 0 };
    f.hp = foeHp(f);
    return f;
  });
  w.lock = -1;
  w.chainOk = 0;
  w.bolts = [];
  if (w.shard) w.shard.on = -1;
}
/** 훈련장에서 레벨을 바로 정한다. 그 단계의 최대 레벨을 넘지 못한다. */
export function setLevel(w: World, level: number): void {
  w.grow.level = Math.max(1, Math.min(STAGES[w.grow.stage].cap, Math.round(level)));
  w.grow.xp = 0;
  refill(w);
}
/** 무기의 레벨을 바로 정한다. 그 단계의 최대 레벨을 넘지 못한다. */
export function setArmLevel(w: World, level: number, who: Who = w.hero.who): void {
  const arm = w.arms[who];
  arm.level = Math.max(1, Math.min(armCap(arm.stage), Math.round(level)));
}
/** 무기가 최대 레벨에 이르렀으면 승급한다. 최대 레벨만 오른다. 재료는 아직 없다. */
export function ascendArm(w: World, out: Event[] = [], who: Who = w.hero.who): Event[] {
  const arm = w.arms[who];
  if (arm.stage >= STAGES.length - 1 || arm.level < armCap(arm.stage)) return out;
  arm.stage++;
  out.push({ kind: "armAscend", stage: arm.stage });
  return out;
}
/** 훈련 기계의 레벨을 정한다. 체력이 그 레벨의 것으로 다 찬다. */
export function setFoeLevel(w: World, level: number): void {
  for (const f of w.foes) ((f.level = Math.max(1, Math.min(MAX_LEVEL, Math.round(level)))), (f.hp = foeHp(f)));
}

/** 발밑에서 디딜 수 있는 가장 높은 면: 바닥(0)이거나, 발이 걸친 상자의 윗면. */
function floorAt(w: World, h: Fighter, y = h.y): number {
  let top = 0;
  for (const b of w.blocks) if (b.top <= y + 0.05 && Math.abs(h.x - b.x) <= b.hw + BODY * 0.7 && Math.abs(h.z - b.z) <= b.hd + BODY * 0.7) top = Math.max(top, b.top);
  return top;
}

/** 상자와 기둥: 몸통(원)이 덩어리(네모)에 겹치면 가장 가까운 면 밖으로 밀어낸다. 윗면에 올라서 있거나 밑면보다 아래에 있으면 지나간다. */
function unblock(w: World, h: Fighter): void {
  for (const b of w.blocks) {
    // 발을 딛고 있을 때는 낮은 단에 막히지 않는다 (디디고 오른다)
    if (h.y >= b.top - 0.02 - (h.air ? 0 : STEP_UP) || h.y + TALL <= b.base) continue;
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
}
function move(w: World, h: Fighter, dx: number, dz: number): void {
  const x0 = h.x, z0 = h.z;
  h.x = Math.max(w.bounds.x0, Math.min(w.bounds.x1, h.x + dx));
  h.z = Math.max(w.bounds.z0, Math.min(w.bounds.z1, h.z + dz));
  unblock(w, h);
  // 허수아비와 훈련 기계는 밀고 지나갈 수 없다 (머리 위로는 넘어간다)
  if (h.y <= 1.1 && !(h.pierce && h.mode === "attack")) {
    for (const d of targets(w)) {
      if (!standing(d)) continue;
      const ox = h.x - d.x, oz = h.z - d.z, dist = Math.hypot(ox, oz), min = d.r + BODY;
      if (dist < min && dist > 1e-6) (h.x = d.x + (ox / dist) * min), (h.z = d.z + (oz / dist) * min);
    }
    // 밀려난 끝에 상자에 박히거나 벽을 넘지 않는다 (구석에서 훈련 기계에 밀릴 때)
    unblock(w, h);
  }
  h.x = Math.max(w.bounds.x0, Math.min(w.bounds.x1, h.x));
  h.z = Math.max(w.bounds.z0, Math.min(w.bounds.z1, h.z));
  // 맞붙은 덩어리 사이의 구석에서는 서로 반대로 밀어 끝내 한쪽에 박힌다. 그럴 때는 이번 걸음을 없던 것으로 한다
  if (w.blocks.some((b) => h.y < b.top - 0.02 - (h.air ? 0 : STEP_UP) && h.y + TALL > b.base && Math.abs(h.x - b.x) < b.hw && Math.abs(h.z - b.z) < b.hd)) (h.x = x0), (h.z = z0);
  // 낮은 단은 그대로 디디고 오른다
  if (!h.air) {
    const up = floorAt(w, h, h.y + STEP_UP);
    if (up > h.y) h.y = up;
  }
}

/** 공격이 향할 방향과 표적까지의 거리: 고정한 표적이 있으면 그 표적. 없으면 누른 쪽(누르지 않았으면 보는 쪽)에서 가까운 표적. */
/** (x, z)에 주인공이 설 수 있는가: 벽 안이고, 덩어리에 박히지 않고, 누구와도 겹치지 않는다. */
function clear(w: World, h: Fighter, x: number, z: number): boolean {
  if (x < w.bounds.x0 + BODY || x > w.bounds.x1 - BODY || z < w.bounds.z0 + BODY || z > w.bounds.z1 - BODY) return false;
  for (const b of w.blocks) if (b.top > h.y + STEP_UP && b.base < h.y + TALL && Math.abs(x - b.x) < b.hw + BODY && Math.abs(z - b.z) < b.hd + BODY) return false;
  return targets(w).every((d) => !standing(d) || Math.hypot(d.x - x, d.z - z) >= d.r + BODY);
}
function aim(w: World, h: Fighter, i: Input, far = AIM): { yaw: number; dist: number | null; r?: number } {
  const locked = targets(w)[w.lock];
  if (locked && standing(locked)) {
    const ox = locked.x - h.x, oz = locked.z - h.z, dist = Math.hypot(ox, oz);
    if (dist <= LOCK) return { yaw: yawOf(ox, oz), dist: dist - locked.r, r: locked.r };
  }
  const pressed = Math.hypot(i.mx, i.mz) > 0.3, want = pressed ? yawOf(i.mx, i.mz) : h.yaw;
  let best: { yaw: number; dist: number | null; r?: number } = { yaw: want, dist: null }, score = Infinity;
  for (const d of targets(w)) {
    const ox = d.x - h.x, oz = d.z - h.z, dist = Math.hypot(ox, oz), off = Math.abs(turn(want, yawOf(ox, oz)));
    // 칼이 닿는 거리 밖(멀리 쏘는 스킬만 본다)에서는 거의 정면에 있는 것만 향한다
    if (!standing(d) || dist > far || off > (dist > AIM ? 0.55 : pressed ? 0.9 : 1.9)) continue;
    const s = dist + off * 1.5;
    if (s < score) (score = s), (best = { yaw: yawOf(ox, oz), dist: dist - d.r, r: d.r });
  }
  return best;
}

/** 치명 스킬을 쓸 수 있는 상대: 거리 안의 흐트러진 기계. 고정한 표적이 그렇다면 그것부터. */
export function fatalTarget(w: World): Foe | null {
  const h = w.hero, near = (f: Foe) => f.mode === "broken" && Math.hypot(f.x - h.x, f.z - h.z) <= KITS[h.who].fatal.range, locked = targets(w)[w.lock];
  if (locked && isFoe(locked) && near(locked)) return locked;
  return w.foes.filter(near).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0] ?? null;
}
function startStrike(w: World, h: Fighter, kind: Move, n: number, i: Input, out: Event[]): void {
  // 받아치거나 흘린 직후의 공격은 반격 스킬로 나간다
  if (h.counter > 0 && (kind === "combo" || kind === "rush")) kind = "counter";
  if (kind !== "chain") h.buf[kind === "combo" || kind === "rush" || kind === "counter" ? "attack" : kind === "trans" ? "skill2" : kind === "solve" || kind === "coagula" || kind === "lance" ? "weapon" : kind] = 0;
  h.rushOk = h.counter = 0;
  Object.assign(h, { move: kind, combo: n });
  const prey = kind === "fatal" ? fatalTarget(w) : null, b = blowOf(h);
  // 조각을 되모을 때는 조각이 박힌 쪽을 본다
  const to = prey ? { yaw: yawOf(prey.x - h.x, prey.z - h.z), dist: Math.hypot(prey.x - h.x, prey.z - h.z) - prey.r } : kind === "coagula" && w.shard && Math.hypot(w.shard.x - h.x, w.shard.z - h.z) > 0.3 ? { yaw: yawOf(w.shard.x - h.x, w.shard.z - h.z), dist: null } : aim(w, h, i, kind === "solve" ? SOLVE.reach : AIM);
  // 치명 스킬은 멀리서도 단숨에 붙고, 쓰는 동안은 맞지 않는다
  if (kind === "fatal") h.safe = Math.max(h.safe, b.len + 12);
  // 표적이 있으면 칼이 닿는 거리까지 파고든다. 이미 가까우면 제자리에서 벤다
  // 멀리 닿는 공격은 바짝 붙지 않는다: 스킬2는 제 걸음만큼만 가고, 버스트는 솟구치는 자리에 상대가 오도록 거리를 둔다
  // (프리마의 스킬2는 파동이고 버스트는 앞으로 솟구친다. 르네의 스킬2는 돌진이고 버스트는 제자리에서 터진다)
  const prima = h.who === "prima", wave = kind === "trans" && prima;
  const more = kind === "fatal" ? KITS[h.who].fatal.range : wave || kind === "solve" || kind === "coagula" ? 0 : CLOSE.more, keep = kind === "burst" && prima ? CLOSE.far : wave ? CLOSE.far * 0.7 : b.slam && kind !== "fatal" ? CLOSE.slam : CLOSE.keep;
  let lunge = to.dist === null ? b.lunge : Math.max(0, Math.min(b.lunge + more, to.dist - keep));
  // 픽사티오는 상대를 베며 지나가 그 뒤에 선다. 거기까지가 너무 멀거나 그 자리가 막혀 있으면(벽, 상자, 다른 상대) 앞에서 벤다
  h.pierce = false;
  if (kind === "counter" && prima) {
    Object.assign(h, { fromX: h.x, fromZ: h.z });
    const [fx, fz] = facing(to.yaw), far = to.dist === null ? Infinity : to.dist + 2 * (to.r ?? 0) + COUNTER.past;
    if (far <= COUNTER.through && clear(w, h, h.x + fx * far, h.z + fz * far)) ((lunge = far), (h.pierce = true));
  }
  if (h.armed === 0) out.push({ kind: "draw" });
  Object.assign(h, { mode: "attack", t: 0, queued: false, armed: ARMED, speed: 0, yaw: to.yaw, lunge });
  if (kind === "skill") h.cool = KITS[h.who].skill.cool;
  if (kind === "solve") h.cool3 = SOLVE.cool;
  if (kind === "lance") h.cool3 = RENE.LANCE.cool;
  if (kind !== "heavy") h.exact = false;
  if (kind === "trans" && !prima) Object.assign(h, { cool2: KITS[h.who].trans.cool, spent: [], tone: KITS[h.who].el });
  if (kind === "trans" && prima) {
    // 지닌 속성의 강화를 모두 태운다. 파동은 마지막에 흡수한 속성의 것이고, 태울 것이 없으면 에테르다
    const spent = (Object.keys(h.buffs) as Element[]).filter((el) => h.buffs[el] > 0);
    Object.assign(h, { cool2: TRANS.cool, spent, tone: h.infuse && spent.includes(h.infuse) ? h.infuse : (spent[0] ?? "ether"), infuse: null });
    for (const el of spent) h.buffs[el] = 0;
  }
  // 버스트: 게이지를 다 쓰고, 쓰는 동안은 맞지 않는다. 시작하는 순간 잠깐 모든 것이 멈춘다
  if (kind === "burst") {
    // 지닌 속성이 있으면 버스트도 그 속성으로 바뀐다 (마지막에 흡수한 것). 트란스무타티오와 달리 강화를 태우지는 않는다
    const on = (Object.keys(h.buffs) as Element[]).filter((el) => h.buffs[el] > 0);
    h.tone = !prima ? KITS[h.who].el : h.infuse && on.includes(h.infuse) ? h.infuse : (on[0] ?? "ether");
    ((h.burst = 0), (h.safe = Math.max(h.safe, b.len + 10)), (w.stop = Math.max(w.stop, 6)));
  }
  // 치트리니타스: 수블리마티오가 둘레의 속성흔을 한꺼번에 끌어온다
  if (kind === "rush" && prima) for (const t of w.traces) if (Math.hypot(t.x - h.x, t.z - h.z) < BOOST.sweep(w.grow.stage)) ((t.x = h.x), (t.z = h.z));
  out.push({ kind: "swing", move: kind, n });
}
/** 강공격을 시작한다. 프리마는 곧바로 치켜들어 내리쪼개고, 르네는 먼저 모은다 (누르고 있는 동안). */
function startHeavy(w: World, h: Fighter, i: Input, out: Event[]): void {
  if (h.who !== "rene") return startStrike(w, h, "heavy", 0, i, out);
  // 패시브2 (루베도): 균열이 다 쌓인 상대가 앞에 있으면 모으지 않고 곧바로 때를 맞춘 일격이 나간다
  const yaw = aim(w, h, i).yaw;
  if (unlocked(w.grow.stage, "passive2") && w.foes.some((f) => f.crack >= CRACK.max && standing(f) && f.mode !== "broken" && Math.hypot(f.x - h.x, f.z - h.z) <= AIM + f.r && Math.abs(turn(yaw, yawOf(f.x - h.x, f.z - h.z))) < 1.0)) {
    startStrike(w, h, "heavy", 0, i, out);
    h.exact = true;
    out.push({ kind: "exact" });
    return;
  }
  if (h.armed === 0) out.push({ kind: "draw" });
  Object.assign(h, { mode: "charge", t: 0, armed: ARMED, speed: 0, queued: false, combo: 0, exact: false, rushOk: 0, counter: 0, yaw: aim(w, h, i).yaw });
  h.buf.heavy = 0;
  out.push({ kind: "charge" });
}
/** 물러나는 사람이 간직하는 것. */
const keep = (h: Fighter): Kept => ({ hp: h.hp, cool: h.cool, cool2: h.cool2, cool3: h.cool3, burst: h.burst, infuse: h.infuse, buffs: { ...h.buffs } });
/** 교대: who가 들어온다. 흐트러뜨린 직후라면 연계 스킬로 들어오고, 상대의 공격이 닿기 직전이라면 받아치는 자세로 들어온다. 바꿨으면 참. */
function swap(w: World, who: Who | undefined, i: Input, out: Event[]): boolean {
  const h = w.hero, from = h.who;
  if (!who || who === from) return false;
  const next: Kept = w.bench[who] ?? { hp: heroStats(w, who).hp, cool: 0, cool2: 0, cool3: 0, burst: 0, infuse: null, buffs: { fire: 0, water: 0, air: 0, earth: 0, ether: 0 } };
  if (next.hp <= 0) return false;
  // 프리마가 물러나면 나가 있던 칼날의 조각은 베지 않고 돌아온다 (무기 스킬은 프리마의 검의 것이다)
  if (w.shard) coagula(w, h, false, out);
  w.bench[from] = keep(h);
  delete w.bench[who];
  Object.assign(h, { ...next, buffs: { ...next.buffs }, who, mode: "free", t: 0, combo: 0, queued: false, exact: false, pierce: false, speed: 0, landed: -1, rushOk: 0, counter: 0, armed: w.peace ? 0 : ARMED, safe: Math.max(h.safe, SWAP.safe) });
  for (const k of Object.keys(h.buf) as (keyof Fighter["buf"])[]) h.buf[k] = 0;
  w.swapCool = SWAP.cool;
  // 흐트러뜨린 직후: 흐트러진 상대가 닿을 거리에 있으면 연계 스킬로 들어온다
  const prey = w.chainOk > 0 && !w.peace ? fatalTarget(w) : null;
  // 상대의 공격이 닿기 직전(신호가 뜬 뒤): 받아치는 자세로 들어온다
  const guard = !prey && !w.peace && w.foes.some((f) => f.mode === "attack" && f.t >= SORTS[f.sort].attacks[f.kind].cue && f.t <= SORTS[f.sort].attacks[f.kind].wind && Math.hypot(f.x - h.x, f.z - h.z) < SORTS[f.sort].attacks[f.kind].reach + 1.2);
  const fromX = h.x, fromZ = h.z, fromYaw = h.yaw;
  if (prey) {
    // 연계로 들어오는 사람은 나간 사람의 자리가 아니라 상대의 옆 먼 데에서 달려든다 (나간 사람의 왼쪽, 막혀 있으면 오른쪽, 그것도 막혀 있으면 그 자리에서).
    // 잠깐 모든 것이 멈췄다가(이름이 뜬다) 달려든다. 그동안과 달려드는 동안은 맞지 않는다
    const back = yawOf(h.x - prey.x, h.z - prey.z);
    for (const side of [SWAP.side, -SWAP.side]) {
      const [bx, bz] = facing(back + side), x = prey.x + bx * (SWAP.from + prey.r), z = prey.z + bz * (SWAP.from + prey.r);
      if (!clear(w, h, x, z)) continue;
      ((h.x = x), (h.z = z));
      break;
    }
    w.chainOk = 0;
    h.yaw = yawOf(prey.x - h.x, prey.z - h.z);
  }
  out.push({ kind: "swap", who, from, chain: prey !== null, guard, x: fromX, z: fromZ, yaw: fromYaw });
  if (prey) {
    startStrike(w, h, "chain", 0, { ...i, mx: 0, mz: 0 }, out);
    // (프리마의 연계는 첫 줄을 나간 동료의 속성으로, 둘째 줄을 들어오는 순간 검에 깃들어 있던 속성으로 벤다.
    //  둘째 줄의 속성은 여기서 정해 둔다. 첫 줄이 남긴 흔을 곧바로 흡수해 둘째 줄까지 같은 속성이 되어 버리지 않게)
    h.tone = KITS[from].el;
    h.spent = [h.infuse && h.buffs[h.infuse] > 0 ? h.infuse : "ether"];
    w.stop = Math.max(w.stop, SWAP.freeze);
    h.safe = Math.max(h.safe, SWAP.freeze + blowOf(h).hits[0] + 4);
  } else if (guard) (Object.assign(h, { mode: "parry", t: 0 }), out.push({ kind: "parry" }));
  return true;
}
function startDash(h: Fighter, i: Input, out: Event[]): void {
  // 누른 쪽으로 나간다. 누르지 않았으면 보는 방향을 둔 채 뒤로 물러난다
  const pressed = Math.hypot(i.mx, i.mz) > 0.3;
  Object.assign(h, { fromX: h.x, fromZ: h.z });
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
const rand = (w: World): number => ((w.seed = (w.seed * 1664525 + 1013904223) >>> 0), w.seed / 4294967296);
/** 속성 피해가 난 자리의 곁에 속성흔을 남긴다. 같은 속성은 잠깐 동안 다시 남지 않는다. */
function leave(w: World, el: Element, x: number, z: number, out: Event[], force = false): void {
  if (!force && (w.traceGap[el] > 0 || w.traces.length >= TRACE.max)) return;
  w.traceGap[el] = TRACE.gap;
  const a = rand(w) * Math.PI * 2, d = 0.7 + rand(w) * 0.5;
  const t = { x: Math.max(w.bounds.x0, Math.min(w.bounds.x1, x + Math.cos(a) * d)), z: Math.max(w.bounds.z0, Math.min(w.bounds.z1, z + Math.sin(a) * d)), el, life: TRACE.life };
  w.traces.push(t);
  out.push({ kind: "trace", el, x: t.x, z: t.z });
}
function strike(w: World, h: Fighter, kind: Move | "plunge", n: number, heavy: boolean, last: boolean, reach: number, arc: number, stop: number, base: number, wear: number, el: Element | null, out: Event[], only = -1): boolean {
  // 스킬의 자리에 있는 공격들 (기본기가 아닌 것)
  const art = kind === "skill" || kind === "rush" || kind === "counter" || kind === "fatal" || kind === "trans" || kind === "burst" || kind === "solve" || kind === "coagula" || kind === "chain" || kind === "lance";
  const prima = h.who === "prima", rene = h.who === "rene";
  let any = false;
  // 맞은 세기: 가벼운 베기 1, 묵직한 타격 1.6, 강공격과 무기 스킬의 마지막과 내려찍기 2.3
  const power = !heavy ? 1 : kind === "combo" ? 1.6 : 2.3;
  targets(w).forEach((d, k) => {
    const ox = d.x - h.x, oz = d.z - h.z, dist = Math.hypot(ox, oz);
    // only를 주면 그 하나만 맞는다 (날아가 박히는 조각, 돌아오는 조각). 거리와 방향은 부른 쪽이 이미 가렸다
    if (only >= 0 ? k !== only || !standing(d) : !standing(d) || dist > reach + d.r || Math.abs(turn(h.yaw, yawOf(ox, oz))) > arc) return;
    Object.assign(d, { flinch: Math.round(14 + (power - 1) * 8), pushX: ox / (dist || 1), pushZ: oz / (dist || 1), power });
    // 르네의 밀어차기: 맞은 상대가 찬 쪽으로 곧게 밀려간다
    if (rene && kind === "trans" && isFoe(d)) (([d.pushX, d.pushZ] = facing(h.yaw)), (d.kick = RENE.TRANS.push), (d.open = RENE.TRANS.open));
    w.stop = Math.max(w.stop, stop);
    any = true;
    let dmg = 0;
    if (!isFoe(d)) d.hits++;
    else {
      // 흐트러진 기계는 더 아프게 맞는다
      const f = k - w.dummies.length, a = SORTS[d.sort].attacks[d.kind];
      // 피해 = 세기 × 공격력 ÷ 10, 거기서 상대의 방어력만큼 막힌다. 용해는 방어력을 깎는다.
      // 흐트러진 상대는 더 아프게 맞고, 불의 강화는 모든 피해를, 에테르의 강화는 스킬의 피해를 올린다. 검에 깃든 속성은 기본기에 피해를 더한다
      // 프로이엑티오의 마지막 타격은 걸려 있는 상태(용해, 굳음)를 터뜨려 그만큼 더 아프다
      // 프리마의 연계(코니웅크티오)의 둘째 줄: 첫 줄의 속성(나간 동료의 것)과 같으면 더 아프다
      const join = kind === "chain" && prima && last;
      // 방패 기계: 서 있거나 다가오거나 휘두르는 중에, 앞쪽에서 들어온 가벼운 베기는 방패로 막는다
      const sort = SORTS[d.sort], blocked = sort.guard > 0 && d.open === 0 && kind === "combo" && !heavy && (d.mode === "idle" || d.mode === "chase" || d.mode === "attack") && Math.abs(turn(d.yaw, yawOf(h.x - d.x, h.z - d.z))) < sort.guard;
      if (blocked) (out.push({ kind: "blocked", foe: f, x: d.x, z: d.z }), (d.flinch = 4));
      const states = kind === "burst" && last && prima ? (d.melt > 0 ? 1 : 0) + (d.mode === "stun" ? 1 : 0) : 0;
      if (states > 0) ((d.melt = 0), out.push({ kind: "detonate", foe: f, n: states, x: d.x, z: d.z }));
      // 르네의 버스트는 마지막에 남아 있는 균열을 모두 터뜨려 그만큼 더 아프다
      const cracks = kind === "burst" && last && rene ? d.crack : 0;
      if (cracks > 0) ((d.crack = 0), out.push({ kind: "shatter", foe: f, n: cracks, dmg: 0, x: d.x, z: d.z }));
      const me = heroStats(w), them = foeStats(d.level), more = (d.mode === "broken" ? FOE.weak : 1) * (h.buffs.fire > 0 ? BUFF.fire : 1) * (art && h.buffs.ether > 0 ? BUFF.ether : 1) * (!art && h.infuse ? 1 + BOOST.infuse(w.grow.stage) : 1) * (1 + BOOST.pop(w.grow.stage) * states) * (1 + CRACK.pop * cracks) * (join && h.tone === el ? 1 + CHAIN.same : 1) * (blocked ? sort.block.dmg : 1);
      dmg = damage(base, me.atk, them.def * (d.melt > 0 ? 1 - MELT.shred : 1), more, w.grow.level);
      d.hp = Math.max(0, d.hp - dmg);
      if (d.hp === 0) (Object.assign(d, { mode: "down", t: 0, slide: 3, poise: SORTS[d.sort].poise, melt: 0 }), out.push({ kind: "foeDown", foe: f }), gainXp(w, xpFor(d.level), out));
      else if (d.mode === "broken") {
        // 치명 스킬의 마지막 타격이 흐트러짐을 끝낸다
        d.slide = heavy ? 1.2 : 0.3;
        if (kind === "fatal" && last) (Object.assign(d, { mode: "hurt", t: 0, slide: 5, poise: SORTS[d.sort].poise, calm: 0 }), out.push({ kind: "recovered", foe: f }));
        // 루베도: 르네의 치명 스킬은 마무리한 상대에게 균열을 남긴다 (다시 흐트러뜨리기가 쉬워진다)
        if (kind === "fatal" && last && rene && RBOOST.coup(w.grow.stage) > 0) ((d.crack = RBOOST.coup(w.grow.stage)), (d.crackT = RBOOST.life(w.grow.stage)), out.push({ kind: "crack", foe: f, n: d.crack, x: d.x, z: d.z }));
        // 루베도: 카푸트 모르투움이 마무리한 자리에 속성흔을 남긴다
        if (kind === "fatal" && last && prima && BOOST.residue(w.grow.stage)) leave(w, "ether", d.x, d.z, out, true);
      } else {
        // 강인도가 다하면 흐트러진다
        // 균열이 쌓인 상대는 강인도가 더 잘 깎인다 (누가 때려도)
        d.poise = Math.max(0, d.poise - wear * (blocked ? sort.block.wear : 1) * (h.buffs.earth > 0 ? BUFF.earth.wear : 1) * (1 + CRACK.per * d.crack));
        d.calm = 0;
        if (d.poise === 0) (Object.assign(d, { mode: "broken", t: 0, hold: 0, slide: heavy ? 2.4 : 1 }), out.push({ kind: "broken", foe: f }), shatter(w, d, f, out));
        // 픽사티오는 맞은 상대를 잠깐 굳혀 세운다
        else if (kind === "counter" && prima) Object.assign(d, { mode: "stun", t: 0, hold: BOOST.fix(w.grow.stage), slide: 0.4 });
        // 흙을 태운 트란스무타티오도 굳힌다
        else if (kind === "trans" && prima && h.spent.includes("earth")) Object.assign(d, { mode: "stun", t: 0, hold: TRANS.hold, slide: 1.2 });
        // 흙의 프로이엑티오는 마지막 폭발이 굳힌다
        else if (kind === "burst" && prima && last && h.tone === "earth") Object.assign(d, { mode: "stun", t: 0, hold: TRANS.hold, slide: 1.2 });
        else if (d.mode === "stun") d.slide = heavy ? 1.6 : 0.5;
        // 신호가 뜬 뒤의 공격은 가벼운 베기로는 끊기지 않는다. 묵직한 타격은 무엇이든 끊는다
        else if (blocked) d.slide = 0.4;
        // 가벼운 베기에 한 번 휘청인 기계는 한동안 가벼운 베기에 다시 휘청이지 않는다 (이어 베기만으로 묶어 둘 수 없다)
        else if (heavy || (d.steady === 0 && (d.mode !== "attack" || d.t < a.cue))) (Object.assign(d, { mode: "hurt", t: 0, slide: heavy ? 3.4 : 1.3 }), heavy || (d.steady = FOE.hurt + FOE.steady));
      }
    }
    // 디솔루티오는 용해를 건다. 불을 태운 트란스무타티오와, 불의 프로이엑티오의 마지막 폭발도 건다 (걸려 있던 상태를 터뜨린 뒤에 새로 건다)
    // 르네의 묵직한 타격과 스킬은 균열을 쌓는다 (한 점을 찍는 스킬1과, 때를 맞춘 강공격은 둘씩)
    // (무기 스킬은 무기의 것이라 균열을 쌓지 않는다)
    if (rene && isFoe(d) && d.hp > 0 && d.mode !== "broken" && (art || heavy) && kind !== "lance" && kind !== "fatal") {
      d.crack = Math.min(CRACK.max, d.crack + (kind === "skill" || (kind === "heavy" && h.exact) ? 2 : 1));
      d.crackT = RBOOST.life(w.grow.stage);
      charge(w, CRACK.gain.stack);
      out.push({ kind: "crack", foe: k - w.dummies.length, n: d.crack, x: d.x, z: d.z });
    }
    if (prima && (kind === "skill" || (kind === "trans" && h.spent.includes("fire")) || (kind === "burst" && last && h.tone === "fire")) && isFoe(d) && d.hp > 0) ((d.melt = Math.round(MELT.ticks * BOOST.melt(w.grow.stage))), (d.burn = heroStats(w).atk), out.push({ kind: "melt", foe: k - w.dummies.length }));
    // 검에 속성이 깃들어 있으면 기본기도 그 속성의 피해를 낸다 (마그눔 오푸스)
    const tone = el ?? (BOOST.infuse(w.grow.stage) > 0 ? h.infuse : null);
    out.push({ kind: "hit", move: kind, n, heavy, last, dummy: k, x: d.x, z: d.z, foe: isFoe(d), dmg, el: tone });
    // 깃든 속성의 피해는 흔을 남기지 않는다. 남기면 흡수한 흔 하나가 저 스스로를 끝없이 잇는다
    // 무기 스킬도 같다: 제 속성(에테르)으로 낸 피해만 흔을 남기고, 검에 깃든 속성을 빌려 낸 피해는 남기지 않는다
    if (el && !((kind === "solve" || kind === "coagula") && el !== OWN)) leave(w, el, d.x, d.z, out);
    // 코니웅크티오의 둘째 줄이 닿으면: 두 줄의 속성이 다르면 두 속성의 속성흔이 반드시 하나씩 남고, 같으면 그 속성의 강화가 다시 채워진다
    if (kind === "chain" && prima && last && el && isFoe(d)) {
      if (h.tone !== el) (leave(w, h.tone, d.x, d.z, out, true), leave(w, el, d.x, d.z, out, true));
      else if (h.buffs[el] > 0) h.buffs[el] = TRACE.buff;
    }
  });
  // 닿으면 버스트가 찬다 (버스트 자신은 채우지 않는다). 한 번의 타격에 한 번만 센다
  if (any && kind !== "burst") charge(w, art ? BURST.gain.art : heavy ? BURST.gain.heavy : BURST.gain.hit);
  return any;
}
/** 무기 스킬의 속성: 든 사람의 속성(프리마는 에테르)이고, 검에 속성이 깃들어 있으면 그 속성이다. */
const OWN: Element = "ether";
const armTone = (w: World, h: Fighter): Element => (BOOST.infuse(w.grow.stage) > 0 && h.infuse ? h.infuse : OWN);
/** 솔베: 칼날의 조각이 보는 쪽으로 곧게 날아가, 길 위의 첫 상대에게 박힌다. 없으면 닿는 거리의 끝 바닥에 박힌다. */
function solve(w: World, h: Fighter, out: Event[]): void {
  const [fx, fz] = facing(h.yaw), el = armTone(w, h);
  let on = -1, best = Infinity;
  targets(w).forEach((d, k) => {
    // 앞으로 얼마나 나가 있는가(along)와, 길에서 옆으로 얼마나 벗어났는가(off)
    const along = (d.x - h.x) * fx + (d.z - h.z) * fz, off = Math.abs((d.x - h.x) * fz - (d.z - h.z) * fx);
    if (standing(d) && along > 0.2 && along <= SOLVE.reach + d.r && off <= d.r + SOLVE.aim && along < best) ((best = along), (on = k));
  });
  const d = targets(w)[on], x = d ? d.x : Math.max(w.bounds.x0, Math.min(w.bounds.x1, h.x + fx * SOLVE.reach)), z = d ? d.z : Math.max(w.bounds.z0, Math.min(w.bounds.z1, h.z + fz * SOLVE.reach));
  w.shard = { x, z, on, life: SOLVE.stay, el };
  out.push({ kind: "solve", x0: h.x + fx * 0.9, z0: h.z + fz * 0.9, x, z, on, el });
  if (d) strike(w, h, "solve", 0, false, true, SOLVE.reach, Math.PI, SOLVE.stop, SOLVE.dmg[0], SOLVE.poise[0], el, out, on);
}
/** 코아굴라: 조각이 박힌 자리에서 주인공에게 돌아온다. cut이면 지나는 길의 상대를 베고, 박혀 있던 상대를 끌어온다. (속성흔은 건드리지 않는다: 속성흔은 프리마의 패시브이지 무기의 것이 아니다.) */
function coagula(w: World, h: Fighter, cut: boolean, out: Event[]): void {
  const s = w.shard;
  if (!s) return;
  w.shard = null;
  out.push({ kind: "coagula", x0: s.x, z0: s.z, x: h.x, z: h.z, el: s.el, cut });
  if (!cut) return;
  const dx = h.x - s.x, dz = h.z - s.z, len2 = dx * dx + dz * dz || 1e-6;
  /** 조각이 지나는 길에서 (x, z)까지의 거리. */
  const off = (x: number, z: number) => {
    const u = Math.max(0, Math.min(1, ((x - s.x) * dx + (z - s.z) * dz) / len2));
    return Math.hypot(s.x + dx * u - x, s.z + dz * u - z);
  };
  targets(w).forEach((d, k) => {
    if (!standing(d) || (k !== s.on && off(d.x, d.z) > d.r + COAGULA.width)) return;
    strike(w, h, "coagula", 0, true, true, 99, Math.PI, COAGULA.stop, COAGULA.dmg[0], COAGULA.poise[0], s.el, out, k);
    // 박혀 있던 상대는 조각에 끌려온다 (허수아비는 박혀 있어 끌리지 않는다). 주인공의 코앞에서 멈춘다
    if (k === s.on && isFoe(d) && d.mode !== "down") {
      const ox = h.x - d.x, oz = h.z - d.z, dist = Math.hypot(ox, oz), go = Math.max(0, Math.min(COAGULA.pull, dist - COAGULA.keep));
      // 한 번에 옮기지 않고 미끄러져 온다 (밀려나는 것과 같은 길을 거꾸로 쓴다: 속도가 틱마다 0.8배로 줄어 모두 go만큼 간다)
      Object.assign(d, dist > 1e-6 ? { pushX: ox / dist, pushZ: oz / dist, slide: go / (DT * 5) } : { slide: 0 });
    }
  });
}
/** 버스트의 게이지를 채운다. 버스트가 열린 단계(알베도)부터다. */
function charge(w: World, n: number): void {
  if (unlocked(w.grow.stage, "burst")) w.hero.burst = Math.min(BURST.max, w.hero.burst + n);
}

/** 훈련 기계가 움직인다. 벽 안에 머물고 주인공을 밀고 들어가지 않는다. */
function shove(w: World, f: Foe, dx: number, dz: number): void {
  const h = w.hero;
  f.x = Math.max(w.bounds.x0 + 0.3, Math.min(w.bounds.x1 - 0.3, f.x + dx));
  f.z = Math.max(w.bounds.z0 + 0.3, Math.min(w.bounds.z1 - 0.3, f.z + dz));
  const ox = f.x - h.x, oz = f.z - h.z, dist = Math.hypot(ox, oz), min = f.r + BODY;
  // (주인공이 베며 지나가는 동안은 비켜 주지 않는다. 비키면 주인공의 앞에서 함께 밀려간다)
  if (h.y < 1.1 && dist < min && dist > 1e-6 && !(h.pierce && h.mode === "attack")) (f.x = h.x + (ox / dist) * min), (f.z = h.z + (oz / dist) * min);
  // 기계끼리도 겹치지 않는다 (서 있는 것끼리. 걷어차여 날아가는 것은 부딪히는 판정이 따로 있다)
  for (const o of w.foes) {
    if (o === f || !standing(o) || f.kick > 0) continue;
    const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz), need = f.r + o.r + PACK.gap;
    if (d < need && d > 1e-6) ((f.x = o.x + (dx / d) * need), (f.z = o.z + (dz / d) * need));
  }
}
/** 균열이 터진다: 흐트러지는 순간, 쌓인 균열 하나마다 흙 피해를 주고 흐트러진 시간을 늘린다. 피해는 르네의 공격력으로 세고, 이 피해로는 쓰러지지 않는다. 흐트러뜨린 직후에는 교대가 연계 스킬로 나간다. */
function shatter(w: World, d: Foe, f: number, out: Event[]): void {
  w.chainOk = SWAP.chain;
  if (d.crack === 0) return;
  const n = d.crack, dmg = Math.min(d.hp - 1, damage(CRACK.burst * n, heroStats(w, "rene").atk, foeStats(d.level).def, 1, w.grow.level));
  d.hp -= dmg;
  d.hold = CRACK.stay * n;
  d.crack = 0;
  // 터진 균열은 르네의 버스트를 채운다 (르네가 나와 있을 때)
  if (w.hero.who === "rene") charge(w, CRACK.gain.pop * n);
  out.push({ kind: "shatter", foe: f, n, dmg, x: d.x, z: d.z });
  leave(w, "earth", d.x, d.z, out, true);
}
/** 훈련 기계의 공격이 닿는 순간: 받아쳤는가, 흘렸는가, 맞았는가. */
function foeHit(w: World, f: Foe, k: number, out: Event[]): void {
  // 대시의 처음이면, 대시로 빠져나오기 전의 자리에서 맞았을지를 본다 (맞았을 것을 빠져나왔으면 흘린 것이다)
  const h = w.hero, a = SORTS[f.sort].attacks[f.kind], slip = h.mode === "dash" && h.t <= DASH.safe, ox = (slip ? h.fromX : h.x) - f.x, oz = (slip ? h.fromZ : h.z) - f.z, dist = Math.hypot(ox, oz) || 1;
  if (h.mode === "down" || h.y > 1.3 || dist > a.reach + BODY || Math.abs(turn(f.yaw, yawOf(ox, oz))) > a.arc) return;
  if (h.mode === "parry" && h.t <= PARRY.window) {
    // 받아쳤다: 기계는 튕겨 나가 멈추고 강인도가 크게 깎인다. 주인공은 곧바로 움직일 수 있고, 다음 공격이 반격 스킬로 나간다
    f.poise = Math.max(0, f.poise - FOE.parried);
    Object.assign(f, { mode: f.poise === 0 ? "broken" : "stun", t: 0, hold: FOE.stun, calm: 0, flinch: 20, power: 2, pushX: -ox / dist, pushZ: -oz / dist, slide: 3 });
    Object.assign(h, { mode: "free", t: 0, armed: ARMED, counter: COUNTER.window, safe: Math.max(h.safe, 10), yaw: yawOf(-ox, -oz) });
    w.stop = Math.max(w.stop, 7);
    charge(w, BURST.gain.parry);
    out.push({ kind: "parried", foe: k, x: h.x - (ox / dist) * 0.45, z: h.z - (oz / dist) * 0.45 });
    if (f.mode === "broken") ((f.hold = 0), out.push({ kind: "broken", foe: k }), shatter(w, f, k, out));
  } else if (slip) {
    // 흘렸다: 잠깐 시간이 멈추고, 다음 공격이 반격 스킬로 나간다
    h.counter = COUNTER.window;
    h.safe = Math.max(h.safe, 8);
    w.stop = Math.max(w.stop, 4);
    charge(w, BURST.gain.dodge);
    out.push({ kind: "dodged", foe: k });
  }
  else if (h.safe === 0) wound(w, a.dmg, f.level, ox / dist, oz / dist, f.kind === 0, out);
}
/** 주인공이 맞았다. (kx, kz)는 밀려나는 쪽이다. light는 가벼운 공격인가 (기계마다 첫 번째 공격과 탄).
 *  르네가 강공격을 모으는 중이면 가벼운 공격에는 밀리지 않는다: 피해는 그대로 받고 모으기는 이어진다. */
function wound(w: World, power: number, level: number, kx: number, kz: number, light: boolean, out: Event[]): void {
  const h = w.hero;
  // 흙의 강화가 있으면 덜 아프게 맞는다
  const dmg = damage(power, foeStats(level).atk, heroStats(w).def, h.buffs.earth > 0 ? BUFF.earth.guard : 1, level);
  h.hp = Math.max(0, h.hp - dmg);
  out.push({ kind: "hurt", dmg, x: h.x, z: h.z });
  const braced = h.mode === "charge" || (h.who === "rene" && h.mode === "attack" && ((h.move === "combo" && h.combo >= RENE.BRACE.from) || RENE.BRACE.moves.includes(h.move)));
  if (light && braced && h.hp > 0) {
    w.stop = Math.max(w.stop, 2);
    out.push({ kind: "braced", x: h.x, z: h.z });
    return;
  }
  Object.assign(h, { mode: h.hp === 0 ? "down" : "hurt", t: 0, safe: HERO.safe, kx, kz, speed: 0, queued: false, combo: 0, landed: -1, yaw: yawOf(-kx, -kz) });
  w.stop = Math.max(w.stop, 3);
  if (h.hp === 0) out.push({ kind: "down" });
}
/** 주인공이 기계의 구역 안에 있는가. more만큼 원을 넓혀(음수면 좁혀) 본다. */
const inDen = (h: Fighter, more = 0): boolean => Math.hypot(h.x - DEN.x, h.z - DEN.z) < DEN.r + more;
function stepFoe(w: World, f: Foe, k: number, out: Event[]): void {
  const h = w.hero, ox = h.x - f.x, oz = h.z - f.z, dist = Math.hypot(ox, oz), up = h.mode !== "down", face = (rate: number) => {
    const d = turn(f.yaw, yawOf(ox, oz)), max = rate * DT;
    f.yaw += Math.max(-max, Math.min(max, d));
  };
  if (f.flinch > 0) f.flinch--;
  if (f.crack > 0 && (f.mode === "down" || --f.crackT <= 0)) f.crack = 0;
  // 용해: 때마다 불 피해를 받는다. 불 피해이므로 속성흔이 남는다. 이 피해로는 쓰러지지 않는다 (마무리는 직접 한다)
  if (f.melt > 0 && f.mode !== "down" && f.mode !== "rise") {
    f.melt--;
    if (f.melt % MELT.every === 0) {
      const dmg = Math.min(damage(MELT.dmg, f.burn, foeStats(f.level).def * (1 - MELT.shred), 1, w.grow.level), f.hp - 1);
      f.hp -= dmg;
      out.push({ kind: "burn", foe: k, dmg, x: f.x, z: f.z });
      leave(w, "fire", f.x, f.z, out);
    }
  } else f.melt = 0;
  // 맞은 틱(calm이 0으로 돌아간 틱)부터 한동안은 주인공을 놓지 않는다
  if (f.steady > 0) f.steady--;
  if (f.open > 0) f.open--;
  const struck = f.calm === 0 && f.mode !== "idle";
  if (struck) f.keen = DEN.keen;
  else if (f.keen > 0) f.keen--;
  // 한동안 맞지 않으면 강인도가 되찬다
  if (f.mode !== "broken" && f.mode !== "down" && ++f.calm > FOE.calm) f.poise = Math.min(SORTS[f.sort].poise, f.poise + FOE.regen * (SORTS[f.sort].poise / FOE.poise));
  // 걷어차여 밀려가는 중: 벽이나 상자나 다른 상대에 부딪히면 거기서 멈추고, 강인도가 더 깎이고 굳는다 (균열도 하나 쌓인다)
  if (f.kick > 0 && f.mode !== "down") {
    const go = Math.min(f.kick, RENE.TRANS.speed * DT), x = f.x + f.pushX * go, z = f.z + f.pushZ * go, m = f.r * 0.6;
    const hit = x < w.bounds.x0 + m || x > w.bounds.x1 - m || z < w.bounds.z0 + m || z > w.bounds.z1 - m || w.blocks.some((b) => b.top > 0.3 && Math.abs(x - b.x) < b.hw + m && Math.abs(z - b.z) < b.hd + m) || targets(w).some((d) => d !== f && standing(d) && Math.hypot(d.x - x, d.z - z) < d.r + m);
    f.slide = 0;
    if (!hit) ((f.x = x), (f.z = z), (f.kick -= go));
    else {
      f.kick = 0;
      out.push({ kind: "crash", foe: k, x: f.x, z: f.z });
      Object.assign(f, { flinch: 22, power: 2.3, calm: 0 });
      if (f.mode !== "broken") {
        f.crack = Math.min(CRACK.max, f.crack + 1);
        f.crackT = RBOOST.life(w.grow.stage);
        out.push({ kind: "crack", foe: k, n: f.crack, x: f.x, z: f.z });
        f.poise = Math.max(0, f.poise - RENE.TRANS.crash * (1 + CRACK.per * (f.crack - 1)));
        if (f.poise === 0) (Object.assign(f, { mode: "broken", t: 0, hold: 0 }), out.push({ kind: "broken", foe: k }), shatter(w, f, k, out));
        else Object.assign(f, { mode: "stun", t: 0, hold: RENE.TRANS.hold * RBOOST.crash(w.grow.stage) });
      }
    }
  }
  if (f.slide > 0.05) (shove(w, f, f.pushX * f.slide * DT, f.pushZ * f.slide * DT), (f.slide *= 0.8));
  f.t++;
  if (f.mode === "idle") {
    // (여럿이 한꺼번에 깨어나도 덤비는 때가 겹치지 않게, 차례마다 쉬는 시간을 달리 준다)
    // 훈련 과제에서는 멀리 있어도 깨어난다 (진 뒤에는 가만히 있는다)
    if (up && (w.trial ? w.trial.state === "run" : dist < FOE.sight && inDen(h))) Object.assign(f, { mode: "chase", t: 0, rest: 24 + k * 20 });
  } else if (f.mode === "chase") {
    // 진 뒤의 과제에서는 그 자리에 선다. 자유 연습에서는 주인공이 쓰러졌거나 구역을 벗어나면 제자리로 돌아간다 (방금 맞았으면 놓지 않는다)
    if (w.trial ? !up || w.trial.state === "lost" : !up || (f.keen === 0 && !inDen(h))) return void Object.assign(f, { mode: w.trial ? "idle" : "back", t: 0 });
    face(7);
    const [fx, fz] = facing(f.yaw), speed = SORTS[f.sort].speed;
    // 한 번에 한 대만 덤빈다: 차례가 아닌 기계는 조금 떨어져서 둘레를 돌며 기다린다
    // 차례는 지금 휘두르는 기계에게, 없으면 쉬는 시간이 가장 적게 남은 기계에게 있다. 나머지는 한 걸음 밖에서 기다린다
    const shot = SORTS[f.sort].shot;
    if (shot) {
      // 사격 기계: 거리를 지킨다. 멀면 다가오고, 가까우면 물러나고, 그 사이에서는 천천히 옆으로 돈다
      const [near, far] = shot.keep;
      if (dist > far) shove(w, f, fx * speed * DT, fz * speed * DT);
      else if (dist < near) shove(w, f, -fx * speed * 0.8 * DT, -fz * speed * 0.8 * DT);
      else shove(w, f, -fz * PACK.strafe * DT * (k % 2 ? 1 : -1), fx * PACK.strafe * DT * (k % 2 ? 1 : -1));
      // 쏘는 차례는 덤비는 차례와 따로 센다. 다른 사격 기계가 겨누는 중이거나 사이에 상자가 있으면 기다린다
      const aiming = w.foes.some((o) => o !== f && SORTS[o.sort].shot && o.mode === "attack");
      if (--f.rest <= 0 && !aiming && dist > 2.4 && dist < far + 2.5 && Math.abs(turn(f.yaw, yawOf(ox, oz))) < 0.3 && sightClear(w, f.x, f.z, h.x, h.z)) (Object.assign(f, { mode: "attack", t: 0, kind: 0 }), out.push({ kind: "foeSwing", foe: k, heavy: false }));
      return;
    }
    const melee = (o: Foe): boolean => !SORTS[o.sort].shot;
    const lead = w.foes.find((o) => o.mode === "attack" && melee(o)) ?? w.foes.reduce<Foe | null>((best, o) => (o.mode === "chase" && melee(o) && (!best || o.rest < best.rest) ? o : best), null);
    const busy = lead !== f, range = FOE.range + (busy ? PACK.wait : 0);
    // 칼이 닿는 거리에서 선다. 너무 붙으면 물러난다
    if (dist > range) shove(w, f, fx * speed * DT, fz * speed * DT);
    else if (dist < range * 0.6) shove(w, f, -fx * speed * 0.5 * DT, -fz * speed * 0.5 * DT);
    if (busy) shove(w, f, -fz * PACK.strafe * DT * (k % 2 ? 1 : -1), fx * PACK.strafe * DT * (k % 2 ? 1 : -1));
    if (--f.rest <= 0 && !busy && dist < FOE.range + 0.6 && Math.abs(turn(f.yaw, yawOf(ox, oz))) < 0.5) (Object.assign(f, { mode: "attack", t: 0, kind: rand(w) < 0.35 ? 1 : 0 }), out.push({ kind: "foeSwing", foe: k, heavy: f.kind === 1 }));
  } else if (f.mode === "attack") {
    const a = SORTS[f.sort].attacks[f.kind], shot = SORTS[f.sort].shot;
    if (shot) {
      // 겨눈다: 쏘기 조금 전까지 주인공을 따라 돌고, 그 뒤로는 방향이 굳는다 (그때 옆으로 비키면 빗나간다)
      if (f.t <= a.wind - shot.lock) face(6);
      if (f.t === a.cue) out.push({ kind: "warn", foe: k, heavy: false });
      // 덤비는 기계의 공격이 닿는 순간과 겹치면 조금 미룬다 (두 신호에 한꺼번에 답할 수는 없다)
      if (f.t === a.wind - 1 && w.foes.some((o) => o !== f && o.mode === "attack" && !SORTS[o.sort].shot && Math.abs(SORTS[o.sort].attacks[o.kind].wind - o.t) <= 8)) f.t--;
      if (f.t === a.wind) {
        const [sx, sz] = facing(f.yaw), x = f.x + sx * 0.55, z = f.z + sz * 0.55;
        w.bolts.push({ x, z, dx: sx, dz: sz, speed: shot.speed, left: shot.life, foe: k, level: f.level, dmg: a.dmg, back: false, past: false });
        out.push({ kind: "shot", foe: k, x, z, yaw: f.yaw });
      }
      if (f.t >= a.len) Object.assign(f, { mode: "chase", t: 0, rest: Math.round(shot.rest[0] + rand(w) * (shot.rest[1] - shot.rest[0])) });
      return;
    }
    const [fx, fz] = facing(f.yaw);
    // 신호가 뜰 때까지는 주인공을 따라 돌고, 그 뒤로는 방향이 굳는다
    if (f.t <= a.cue) face(5);
    if (f.t === a.cue) out.push({ kind: "warn", foe: k, heavy: f.kind === 1 });
    if (f.t > a.wind - 4 && f.t <= a.wind) shove(w, f, (fx * a.lunge) / 4, (fz * a.lunge) / 4);
    if (f.t === a.wind) foeHit(w, f, k, out);
    if (f.t >= a.len && f.mode === "attack") Object.assign(f, { mode: "chase", t: 0, rest: Math.round(FOE.rest[0] + rand(w) * (FOE.rest[1] - FOE.rest[0])) });
  } else if (f.mode === "back") {
    // 제자리로 걸어 돌아간다. 주인공이 구역 안으로 다시 들어와 눈에 띄면 돌아선다
    const hx = f.homeX - f.x, hz = f.homeZ - f.z, left = Math.hypot(hx, hz), go = Math.min(left, SORTS[f.sort].speed * DT);
    if (up && ((inDen(h, -1) && dist < FOE.sight) || struck)) return void Object.assign(f, { mode: "chase", t: 0, rest: 24, keen: DEN.keen });
    if (left < 0.1) return void Object.assign(f, { mode: "idle", t: 0, yaw: Math.PI / 2 });
    const d = turn(f.yaw, yawOf(hx, hz)), max = 7 * DT;
    f.yaw += Math.max(-max, Math.min(max, d));
    shove(w, f, (hx / left) * go, (hz / left) * go);
  } else if (f.mode === "hurt") {
    if (f.t >= FOE.hurt) Object.assign(f, { mode: "chase", t: 0, rest: Math.max(f.rest, 14) });
  } else if (f.mode === "stun") {
    if (f.t >= f.hold) Object.assign(f, { mode: "chase", t: 0, rest: 22 });
  } else if (f.mode === "broken") {
    // 흐트러짐이 끝나면 강인도가 다 찬다
    if (f.t >= FOE.broken + f.hold) (Object.assign(f, { mode: "chase", t: 0, rest: 30, poise: SORTS[f.sort].poise, calm: 0, hold: 0 }), out.push({ kind: "recovered", foe: k }));
  } else if (f.mode === "down") {
    // 쓰러진 기계는 제자리로 돌아가 다시 켜진다
    // (훈련 과제에서는 다시 켜지지 않는다)
    if (f.t >= FOE.down && !w.trial) (Object.assign(f, { mode: "rise", t: 0, hp: foeHp(f), x: f.homeX, z: f.homeZ, slide: 0 }), out.push({ kind: "foeRise", foe: k }));
  } else if (f.t >= FOE.rise) Object.assign(f, { mode: "idle", t: 0 });
}
/** 두 자리 사이를 상자나 기둥이 가리지 않는가 (탄이 지나갈 수 있는가). */
function sightClear(w: World, x0: number, z0: number, x1: number, z1: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3));
  for (let i = 1; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
    if (w.blocks.some((b) => b.top > 0.6 && Math.abs(x - b.x) < b.hw + 0.1 && Math.abs(z - b.z) < b.hd + 0.1)) return false;
  }
  return true;
}
/** 탄이 날아간다. 벽과 상자에 막히고, 주인공에게 닿으면 받아쳤는가, 흘렸는가, 맞았는가를 본다. 받아쳐진 탄은 쏜 기계에게 되돌아가 기계를 맞힌다. */
function stepBolts(w: World, out: Event[]): void {
  const h = w.hero;
  w.bolts = w.bolts.filter((b) => {
    const shot = SORTS.gun.shot!, end = (hit: boolean): boolean => (out.push({ kind: "boltEnd", x: b.x, z: b.z, hit, back: b.back }), false);
    // 빠른 탄이 얇은 것을 건너뛰지 않게 한 틱을 둘로 나눠 간다
    for (let s = 0; s < 2; s++) {
      b.x += (b.dx * b.speed * DT) / 2;
      b.z += (b.dz * b.speed * DT) / 2;
      if (b.x < w.bounds.x0 || b.x > w.bounds.x1 || b.z < w.bounds.z0 || b.z > w.bounds.z1 || w.blocks.some((k) => k.top > 0.6 && Math.abs(b.x - k.x) < k.hw && Math.abs(b.z - k.z) < k.hd)) return end(false);
      if (b.back) {
        // 되돌아가는 탄: 길에 선 기계를 맞힌다
        const k = w.foes.findIndex((f) => standing(f) && f.hp > 0 && Math.hypot(f.x - b.x, f.z - b.z) < f.r + shot.r), f = w.foes[k];
        if (!f) continue;
        const dmg = damage(b.dmg * shot.back, foeStats(b.level).atk, foeStats(f.level).def, f.mode === "broken" ? FOE.weak : 1, b.level);
        f.hp = Math.max(0, f.hp - dmg);
        out.push({ kind: "boltHit", foe: k, dmg, x: f.x, z: f.z });
        Object.assign(f, { flinch: 20, power: 2, calm: 0, pushX: b.dx, pushZ: b.dz, slide: 2.4 });
        if (f.hp === 0) (Object.assign(f, { mode: "down", t: 0, slide: 3, poise: SORTS[f.sort].poise, melt: 0 }), out.push({ kind: "foeDown", foe: k }), gainXp(w, xpFor(f.level), out));
        else if (f.mode !== "broken") {
          f.poise = Math.max(0, f.poise - shot.wear);
          if (f.poise === 0) (Object.assign(f, { mode: "broken", t: 0, hold: 0 }), (w.chainOk = SWAP.chain), out.push({ kind: "broken", foe: k }), shatter(w, f, k, out));
          else Object.assign(f, { mode: "stun", t: 0, hold: FOE.stun });
        }
        return end(true);
      }
      if (b.past || h.mode === "down" || h.y > 1.2 || Math.hypot(h.x - b.x, h.z - b.z) > BODY + shot.r) continue;
      if (h.mode === "parry" && h.t <= PARRY.window) {
        // 받아쳤다: 탄은 쏜 기계 쪽으로 더 빠르게 되돌아간다 (그 기계가 없으면 온 길로)
        const f = w.foes[b.foe], to = f && standing(f) ? [f.x - b.x, f.z - b.z] : [-b.dx, -b.dz], d = Math.hypot(to[0], to[1]) || 1;
        Object.assign(h, { mode: "free", t: 0, armed: ARMED, counter: COUNTER.window, safe: Math.max(h.safe, 10), yaw: yawOf(-b.dx, -b.dz) });
        Object.assign(b, { dx: to[0] / d, dz: to[1] / d, speed: b.speed * 1.5, left: shot.life, back: true });
        w.stop = Math.max(w.stop, 5);
        charge(w, BURST.gain.parry);
        out.push({ kind: "parried", foe: b.foe, x: b.x, z: b.z });
        return true;
      }
      if (h.mode === "dash" && h.t <= DASH.safe) {
        // 대시로 흘렸다: 탄은 그대로 지나간다
        b.past = true;
        h.counter = COUNTER.window;
        h.safe = Math.max(h.safe, 8);
        w.stop = Math.max(w.stop, 3);
        charge(w, BURST.gain.dodge);
        out.push({ kind: "dodged", foe: b.foe });
        continue;
      }
      if (h.safe > 0) continue;
      wound(w, b.dmg, b.level, b.dx, b.dz, true, out);
      return end(true);
    }
    return --b.left > 0 || end(false);
  });
}
/** 떠 있는 동안의 높이. 내려서면 참을 돌려준다. */
function fall(w: World, h: Fighter, held: boolean): boolean {
  if (h.coyote > 0) h.coyote--;
  // 일찍 떼면 낮게 뛴다. 내려올 때는 더 빨리 떨어져서 뜬 느낌이 덜하다
  if (!held && !h.cut && h.vy > JUMP.cut) (h.vy = JUMP.cut), (h.cut = true);
  h.vy -= JUMP.g * (h.vy < 0 ? JUMP.fall : 1) * DT;
  // 이번 틱에 지나친 면도 디딘다: 내려오기 전의 높이에서 발밑을 본다
  const under = floorAt(w, h);
  h.y += h.vy * DT;
  if (h.vy > 0 || h.y > under) return false;
  Object.assign(h, { y: under, vy: 0, air: false, coyote: 0 });
  return true;
}

/** 훈련 과제를 시작한다: 팀의 체력을 채우고, 첫 차례의 기계를 세운다. */
export function startTrial(w: World, out: Event[] = []): Event[] {
  if (w.zone !== "hall") return out;
  w.hero.hp = heroStats(w).hp;
  for (const who of Object.keys(w.bench) as Who[]) w.bench[who]!.hp = heroStats(w, who).hp;
  w.trial = { wave: 0, state: "run", t: 0, gap: 0, taken: 0, parries: 0, dodges: 0, chains: 0, best: 0, downs: 0 };
  wave(w, out);
  out.push({ kind: "trial", state: "start", wave: 0 });
  return out;
}
/** 훈련 과제를 그만둔다 (끝난 뒤에 닫는 것도 이것이다). 기계를 다시 세우는 것은 부른 쪽이 한다. */
export function stopTrial(w: World, out: Event[] = []): Event[] {
  if (!w.trial) return out;
  out.push({ kind: "trial", state: "stop", wave: w.trial.wave });
  w.trial = null;
  return out;
}
/** 지금 차례의 기계를 세운다. 켜지는 동작부터 시작한다. */
function wave(w: World, out: Event[]): void {
  setFoes(w, TRIAL.waves[w.trial!.wave]);
  for (const f of w.foes) Object.assign(f, { mode: "rise", t: 0 });
  out.push({ kind: "foes" });
}
/** 훈련 과제의 한 틱: 이번 틱에 일어난 일로 기록을 세고, 차례가 끝났는지 본다. */
function stepTrial(w: World, out: Event[]): void {
  const t = w.trial!;
  if (t.state === "won" || t.state === "lost") return;
  t.t++;
  for (const e of out) {
    if (e.kind === "hurt") t.taken += e.dmg;
    else if (e.kind === "parried") t.parries++;
    else if (e.kind === "dodged") t.dodges++;
    else if (e.kind === "swap" && e.chain) t.chains++;
    else if (e.kind === "foeDown") t.downs++;
    else if ((e.kind === "hit" && e.foe) || e.kind === "shatter" || e.kind === "boltHit") t.best = Math.max(t.best, e.dmg);
  }
  if (out.some((e) => e.kind === "down")) return void ((t.state = "lost"), out.push({ kind: "trial", state: "lost", wave: t.wave }));
  if (t.state === "run" && w.foes.every((f) => f.hp === 0)) {
    if (t.wave === TRIAL.waves.length - 1) ((t.state = "won"), out.push({ kind: "trial", state: "won", wave: t.wave }));
    else ((t.state = "gap"), (t.gap = TRIAL.gap), out.push({ kind: "trial", state: "clear", wave: t.wave }));
  } else if (t.state === "gap" && --t.gap <= 0) {
    t.wave++;
    t.state = "run";
    wave(w, out);
    out.push({ kind: "trial", state: "wave", wave: t.wave });
  }
}
export function step(w: World, i: Input): Event[] {
  const out = advance(w, i);
  if (w.trial) stepTrial(w, out);
  return out;
}
function advance(w: World, i: Input): Event[] {
  const out: Event[] = [], h = w.hero, buf = h.buf;
  w.tick++;
  w.clock = (w.clock + 24 / (DAY_MINUTES * 60 * TICK_HZ)) % 24;
  // 본부 지구에서는 검을 꺼내지 못한다. 걷고, 달리고, 대시하고, 뛰는 것만 된다
  if (w.peace) i = { ...i, attack: false, parry: false, heavy: false, skill: false, fatal: false, skill2: false, burst: false, weapon: false };
  if (w.warned > 0) w.warned--;
  // 문: 서 있을 때 가까이에서 쓰면 넘어간다. 아직 들어갈 수 없는 문은 그 까닭을 알린다
  // 전투 중에는 문도 단말도 듣지 않는다 (같은 글쇠의 치명 스킬만 나간다). 어그로가 풀려야 쓸 수 있다
  if (i.use && h.mode === "free" && !h.air && w.stop === 0 && !fighting(w)) {
    const q = doorNear(w);
    if (q?.to) return travel(w, q.to, out);
    // 훈련 과제의 단말: 쓰면 시작한다. 차례 사이에 쓰면 그만두고, 끝난 뒤에 쓰면 곧바로 다시 시작한다
    if (q?.act === "trial") {
      const ended = w.trial?.state === "won" || w.trial?.state === "lost";
      if (w.trial) stopTrial(w, out);
      return !w.trial && (ended || !out.some((e) => e.kind === "trial")) ? startTrial(w, out) : out;
    }
    if (q) out.push({ kind: "closed", name: q.name, note: q.note ?? "아직 들어갈 수 없다" });
  }
  for (const d of w.dummies) if (d.flinch > 0) d.flinch--;
  // 누른 조작은 잠깐 기억해 둔다
  for (const k of ["dodge", "jump", "heavy", "skill", "attack", "fatal", "skill2", "burst", "weapon"] as const) buf[k] = i[k] ? BUFFER : Math.max(0, buf[k] - 1);
  // (교대도 기억해 둔다. 상대를 흐트러뜨린 타격의 멈춤 동안 누르는 일이 많다)
  if (i.swap > 0) w.want = { slot: i.swap, t: SWAP.buffer };
  else if (w.want.t > 0) w.want.t--;
  // 물의 강화: 스킬을 다시 쓰는 시간이 빨리 간다. 공기의 강화: 대시가 빨리 찬다
  if (h.cool > 0) h.cool = Math.max(0, h.cool - (h.buffs.water > 0 ? BUFF.water : 1));
  if (h.cool2 > 0) h.cool2 = Math.max(0, h.cool2 - (h.buffs.water > 0 ? BUFF.water : 1));
  if (h.cool3 > 0) h.cool3 = Math.max(0, h.cool3 - (h.buffs.water > 0 ? BUFF.water : 1));
  // 박혀 있는 조각: 박힌 상대를 따라다닌다. 상대가 쓰러지면 그 자리의 바닥에 남고, 때가 다하면 베지 않고 돌아온다
  if (w.shard) {
    const d = targets(w)[w.shard.on];
    if (d && standing(d)) ((w.shard.x = d.x), (w.shard.z = d.z));
    else w.shard.on = -1;
    if (--w.shard.life <= 0 && !(h.mode === "attack" && h.move === "coagula")) coagula(w, h, false, out);
  }
  // 물러나 있는 사람의 스킬도 다시 차오르고, 걸려 있던 강화도 흘러간다
  for (const q of Object.values(w.bench)) {
    for (const c of ["cool", "cool2", "cool3"] as const) if (q[c] > 0) q[c]--;
    for (const el of Object.keys(q.buffs) as Element[]) if (q.buffs[el] > 0) q.buffs[el]--;
    if (q.infuse && q.buffs[q.infuse] === 0) q.infuse = null;
  }
  if (w.swapCool > 0) w.swapCool--;
  if (w.chainOk > 0) w.chainOk--;
  if (h.buffs.air > 0 && h.dashes < DASH.charges) h.dashFill -= BUFF.air.dash - 1;
  for (const el of Object.keys(h.buffs) as Element[]) (h.buffs[el] > 0 && h.buffs[el]--, w.traceGap[el] > 0 && w.traceGap[el]--);
  if (h.infuse && h.buffs[h.infuse] === 0) h.infuse = null;
  // 속성흔: 가까이 가면 끌려오고, 닿으면 흡수되어 그 속성의 강화가 걸린다
  for (const t of [...w.traces]) {
    const ox = h.x - t.x, oz = h.z - t.z, dist = Math.hypot(ox, oz);
    if (--t.life <= 0) w.traces.splice(w.traces.indexOf(t), 1);
    // 속성흔을 끌어오고 흡수하는 것은 속성흔을 볼 수 있는 사람이다 (지금은 프리마뿐이다). 다른 사람이 나와 있는 동안에는 남아 있기만 한다
    else if (!KITS[h.who].traces) continue;
    else if (dist < TRACE.reach && h.mode !== "down") {
      w.traces.splice(w.traces.indexOf(t), 1);
      h.buffs[t.el] = TRACE.buff;
      h.infuse = t.el;
      charge(w, t.el === "ether" ? BURST.gain.ether : BURST.gain.absorb);
      out.push({ kind: "absorb", el: t.el });
    } else if (dist < BOOST.pull(w.grow.stage)) ((t.x += (ox / dist) * 4.5 * DT), (t.z += (oz / dist) * 4.5 * DT));
  }
  // 속성 발생기: 제 곁에 속성흔이 없으면 때마다 하나를 만든다
  for (const e of w.zone === "hall" ? w.emitters : []) {
    if (--e.t > 0) continue;
    e.t = EMIT;
    if (!w.traces.some((t) => t.el === e.el && Math.hypot(t.x - e.x, t.z - e.z) < 2)) leave(w, e.el, e.x, e.z, out, true);
  }
  // 대시는 한 번씩 차례로 채워진다
  if (h.dashes < DASH.charges && --h.dashFill <= 0) (h.dashes++, (h.dashFill = DASH.fill));
  if (h.rushOk > 0 && h.mode === "free") h.rushOk--;
  // 맞는 순간의 멈춤: 조작은 미리 받아 두되 시간은 흐르지 않는다
  if (w.stop > 0) {
    w.stop--;
    if (i.attack && h.mode === "attack") h.queued = true;
    return out;
  }
  if (w.zone === "hall") (w.foes.forEach((f, k) => stepFoe(w, f, k, out)), stepBolts(w, out));
  if (h.safe > 0) h.safe--;
  if (h.counter > 0) h.counter--;
  // 맞았으면 이번 틱에는 다른 것을 하지 못한다
  if (w.stop > 0 && (h.mode === "hurt" || h.mode === "down")) return out;
  if (h.armed > 0 && h.mode === "free" && --h.armed === 0) out.push({ kind: "sheathe" });
  const canDash = buf.dodge > 0 && h.dashes > 0 && !h.air, canSkill = buf.skill > 0 && h.cool === 0;
  const canTrans = buf.skill2 > 0 && h.cool2 === 0 && unlocked(w.grow.stage, "skill2"), busy = h.mode === "attack" && (h.move === "fatal" || h.move === "burst");
  // 무기 스킬: 조각이 나가 있으면 되모으고(2단), 아니면 내쏜다(1단)
  // 교대: 숫자 글쇠로 그 자리의 사람을 부른다. 쓰러졌거나 떠 있거나 치명 스킬·버스트를 쓰는 중에는 바꾸지 못한다
  if (w.want.t > 0 && w.swapCool === 0 && !h.air && h.mode !== "down" && h.mode !== "plunge" && !busy && swap(w, w.team[w.want.slot - 1], i, out)) return (w.want.t = 0), out;
  // (프리마의 마테리아는 조각을 내쏘고 되모은다. 르네의 플랑베르주는 돌진해 꿰뚫는다)
  const arm: Move | null = buf.weapon === 0 ? null : h.who === "prima" ? (w.shard ? "coagula" : h.cool3 === 0 ? "solve" : null) : h.who === "rene" && h.cool3 === 0 ? "lance" : null;
  // 버스트: 게이지가 다 찼으면 서 있든 베는 중이든 곧바로 나간다
  if (buf.burst > 0 && h.burst >= BURST.max && unlocked(w.grow.stage, "burst") && !h.air && (h.mode === "free" || h.mode === "dash" || h.mode === "parry" || (h.mode === "attack" && !busy))) return startStrike(w, h, "burst", 0, i, out), out;
  // 치명 스킬: 흐트러진 상대가 거리 안에 있으면, 서 있든 베는 중이든 곧바로 나간다
  if (buf.fatal > 0 && !h.air && (h.mode === "free" || h.mode === "dash" || h.mode === "parry" || (h.mode === "attack" && !busy)) && fatalTarget(w)) return startStrike(w, h, "fatal", 0, i, out), out;

  if (h.mode === "free") {
    const len = Math.hypot(i.mx, i.mz), ground = floorAt(w, h);
    // 딛던 데서 벗어나면 떨어진다. 벗어난 직후에는 아직 뛰어오를 수 있다. 낮은 단은 그냥 내려선다
    if (!h.air && h.y > ground + 0.01 && h.y - ground <= STEP_UP) h.y = ground;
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
      if (canTrans) return startStrike(w, h, "trans", 0, i, out), out;
      if (arm) return startStrike(w, h, arm, 0, i, out), out;
      if (buf.heavy > 0) return startHeavy(w, h, i, out), out;
      if (buf.jump > 0) startJump(h, out);
      else if (buf.attack > 0) return startStrike(w, h, h.rushOk > 0 ? "rush" : "combo", 0, i, out), out;
      else if (i.parry) {
        if (h.armed === 0) out.push({ kind: "draw" });
        Object.assign(h, { mode: "parry", t: 0, armed: ARMED, speed: 0 });
        out.push({ kind: "parry" });
        return out;
      }
    } else if (h.coyote > 0 && buf.jump > 0) startJump(h, out);
    const want = len > 0.1 ? (i.run ? MOVE.run : MOVE.walk) * Math.min(1, len) * (h.buffs.air > 0 ? BUFF.air.speed : 1) : 0;
    // 공중에서는 빠르기와 방향이 천천히 바뀐다
    h.speed += (want - h.speed) * MOVE.gain * (h.air ? 0.45 : 1);
    if (h.speed < 0.05) h.speed = 0;
    if (len > 0.1) {
      const d = turn(h.yaw, yawOf(i.mx, i.mz)), max = MOVE.turn * DT * (h.air ? 0.5 : 1);
      h.yaw += Math.max(-max, Math.min(max, d));
    }
    const [fx, fz] = facing(h.yaw);
    move(w, h, fx * h.speed * DT, fz * h.speed * DT);
    // 지구의 경계: 선을 넘으려 하면 돌려보낸다 (장벽은 없다. 규칙이 막는다)
    if (w.peace && w.warned === 0 && h.speed > 0.5 && ((h.x <= w.bounds.x0 + 0.05 && fx < -0.3) || (h.x >= w.bounds.x1 - 0.05 && fx > 0.3) || (h.z <= w.bounds.z0 + 0.05 && fz < -0.3) || (h.z >= w.bounds.z1 - 0.05 && fz > 0.3))) ((w.warned = TURNBACK), out.push({ kind: "turnback" }));
    if (h.air) {
      h.t++;
      if (fall(w, h, i.jumpHeld)) ((h.t = 0), out.push({ kind: "land" }));
    } else if (h.y < ground) h.y = ground;
    return out;
  }

  h.t++;
  if (h.mode === "hurt" || h.mode === "down") {
    // 맞은 쪽의 반대로 밀리다가 선다. 공중에서 맞았으면 떨어진다
    const v = h.mode === "hurt" ? 4.2 * Math.max(0, 1 - h.t / HERO.hurt) : 3 * Math.max(0, 1 - h.t / 10);
    move(w, h, h.kx * v * DT, h.kz * v * DT);
    if (h.air || h.y > floorAt(w, h) + 0.01) ((h.air = true), fall(w, h, false));
    if (h.mode === "hurt" && h.t >= HERO.hurt) Object.assign(h, { mode: "free", t: 0 });
    // 훈련장에서는 쓰러져도 잠시 뒤 일어난다
    else if (h.mode === "down" && h.t >= HERO.down && !h.air) (Object.assign(h, { mode: "free", t: 0, hp: heroStats(w).hp, safe: 50 }), out.push({ kind: "revive" }));
  } else if (h.mode === "dash") {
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
  } else if (h.mode === "charge") {
    // 르네의 강공격: 누르고 있는 동안 모은다. 칼날이 번쩍이는 때(flash)의 앞뒤로 떼면 때를 맞춘 일격이 된다. 끝까지 누르고 있으면 저절로 나간다
    const hv = RENE.HEAVY;
    if (h.t === hv.flash) out.push({ kind: "flash" });
    if (canDash) startDash(h, i, out);
    else if ((!i.heavyHeld && h.t >= 4) || h.t >= hv.hold) {
      const exact = Math.abs(h.t - hv.flash) <= hv.window;
      startStrike(w, h, "heavy", 0, i, out);
      h.exact = exact;
      if (exact) out.push({ kind: "exact" });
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
        strike(w, h, "plunge", 0, true, true, PLUNGE.radius, Math.PI, PLUNGE.stop, PLUNGE.dmg, PLUNGE.poise, null, out);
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
      const last = k === b.hits.length - 1, heavy = last && (h.move !== "combo" ? h.move !== "rush" : h.combo >= 2);
      if (b.slam && last) out.push({ kind: "slam", x: h.x + fx * 1.1, z: h.z + fz * 1.1, power: h.move === "fatal" ? 1.8 : h.move === "heavy" ? 1.5 : 1 });
      if (h.move === "trans" && h.who === "prima") {
        // 파동이 나간다. 태운 속성마다 효과가 붙는다 (상대에게 닿아야 하는 것은 strike가 건다)
        const n = h.spent.length, has = (el: Element) => h.spent.includes(el), reach = b.reach + (has("air") ? TRANS.far : 0);
        if (has("water")) h.cool = 0;
        if (has("air")) ((h.dashes = DASH.charges), (h.dashFill = DASH.fill));
        if (has("ether")) charge(w, TRANS.ether);
        out.push({ kind: "wave", els: [...h.spent], el: h.tone, x: h.x, z: h.z, yaw: h.yaw, reach });
        strike(w, h, "trans", 0, true, true, reach, b.arc, b.stop, b.dmg[0] * (1 + TRANS.per * n), b.poise[0] * (has("earth") ? TRANS.wear : 1), h.tone, out);
      } else {
        // 버스트는 앞으로 줄지어 솟구친다. 지닌 속성을 따라 바뀐다: 공기는 더 멀리 닿고 대시를 채우고, 물은 스킬을 곧바로 다시 쓰게 한다 (불의 용해와 흙의 굳힘은 strike가 건다. 흙은 강화가 이미 강인도를 더 깎는다)
        // 르네의 버스트는 검을 박은 자리에서 둘레로 퍼져 나간다 (속성에 따라 바뀌지 않는다)
        const burst = h.move === "burst", prima = h.who === "prima", tone = burst ? h.tone : null, far = prima && tone === "air" ? TRANS.far : 0, spread = prima && tone === "air" ? 1.3 : 1;
        const at = prima ? (last ? 2.5 : 1.3 + 1.2 * k) * spread : last ? 0.7 : 1.3 + 1.2 * k;
        if (burst) out.push({ kind: "erupt", n: k, last, el: h.tone, x: h.x + fx * at, z: h.z + fz * at });
        if (burst && prima && last && tone === "water") h.cool = h.cool2 = 0;
        if (burst && prima && last && tone === "air") ((h.dashes = DASH.charges), (h.dashFill = DASH.fill));
        if (h.move === "counter" && h.pierce) {
          // 지나온 길의 양옆에 있던 상대가 맞는다 (주인공은 이미 등 뒤에 있다)
          const dx = h.x - h.fromX, dz = h.z - h.fromZ, len2 = dx * dx + dz * dz || 1e-6;
          targets(w).forEach((d, q) => {
            const u = Math.max(0, Math.min(1, ((d.x - h.fromX) * dx + (d.z - h.fromZ) * dz) / len2));
            if (standing(d) && Math.hypot(h.fromX + dx * u - d.x, h.fromZ + dz * u - d.z) <= d.r + COUNTER.width) strike(w, h, "counter", 0, true, true, 99, Math.PI, b.stop, b.dmg[0], b.poise[0], b.el ?? null, out, q);
          });
        } else if (h.move === "solve") solve(w, h, out);
        else if (h.move === "coagula") coagula(w, h, true, out);
        else
        strike(w, h, h.move, h.move === "combo" ? h.combo : k, heavy, last, b.reach + far, b.arc, last ? b.stop : h.move === "skill" || h.move === "fatal" || burst ? 2 : 1, b.dmg[k] * (h.move === "heavy" && h.exact ? RENE.HEAVY.exactDmg : 1), b.poise[k] * (h.move === "heavy" && h.exact ? RENE.HEAVY.exact : 1), h.move === "chain" && prima ? (k === 0 ? h.tone : (h.spent[0] ?? "ether")) : tone ?? b.el ?? (h.move === "lance" ? KITS[h.who].el : null), out);
      }
    }
    const open = h.t >= b.chain;
    // 대시는 베는 도중에도 끊고 나간다. 무기 스킬만은 다 쓰고 나서야 끊긴다
    if (canDash && ((h.move !== "skill" && h.move !== "fatal" && h.move !== "trans" && h.move !== "burst" && h.move !== "coagula") || open)) startDash(h, i, out);
    else if (open && canSkill && h.move !== "skill") startStrike(w, h, "skill", 0, i, out);
    else if (open && canTrans && h.move !== "trans") startStrike(w, h, "trans", 0, i, out);
    else if (open && arm && h.move !== "solve" && h.move !== "coagula" && h.move !== "lance") startStrike(w, h, arm, 0, i, out);
    else if (open && buf.heavy > 0 && h.move === "combo") startHeavy(w, h, i, out);
    else if (open && buf.jump > 0) startJump(h, out);
    // 대시 공격 뒤에는 이어 베기의 두 번째로 넘어간다
    else if (open && h.queued) startStrike(w, h, "combo", h.move === "rush" ? 1 : h.move === "combo" && h.combo < KITS[h.who].combo.length - 1 ? h.combo + 1 : 0, i, out);
    else if ((h.t >= b.chain + WALK_OUT && Math.hypot(i.mx, i.mz) > 0.3) || h.t >= b.len) Object.assign(h, { mode: "free", t: 0, combo: 0, queued: false });
  }
  return out;
}
