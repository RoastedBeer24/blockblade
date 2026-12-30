// 자동으로 싸우는 봇으로 어려움을 잰다. 화면 없이 규칙만 돌린다 (한 판에 1초쯤).
//   npx tsx tools/bot.ts            훈련 과제, 한 대와의 맞대결, 허수아비에게 낸 피해를 모두 잰다 (판 수는 기본값)
//   npx tsx tools/bot.ts trial 200  훈련 과제만 200판씩
//   npx tsx tools/bot.ts duel 60    기계 한 대와의 맞대결만
//   npx tsx tools/bot.ts dps        가만히 선 기계에게 20초 동안 낸 피해
//
// 봇은 사람이 아니다. 카메라도 손의 피로도 모른다. 재는 것은 "같은 봇에게 얼마나 달라졌는가"다 (숫자를 바꾸기 전과 뒤를 견준다).
// 봇의 솜씨는 셋이다: 신호를 알아채는 확률(see)과 알아채고 손이 나가기까지의 틱(lag).
// 손이 나갈 수 있을 때: 서 있으면 받아치고, 이어 베는 중이면 대시로 흘린다. 스킬을 쓰는 중이면 맞는다.

import { blowOf, createWorld, fatalTarget, setFoeLevel, setFoes, setLevel, startTrial, step } from "../src/sim/game";
import { MAX_LEVEL, STAGES, heroStats } from "../src/sim/growth";
import { BODY, BURST, CRACK, DASH, FOE, KITS, PARRY, RENE, SORTS, TRIAL, type FoeSort } from "../src/sim/rules";
import { DT, NO_INPUT, type Event, type Foe, type Input, type Who, type World } from "../src/sim/types";

/** pause는 한 번 휘두른 뒤 다음 손이 나가기까지 쉬는 틱의 한도다 (사람은 쉬지 않고 누르지 못한다. 그 틈에 서 있어서 받아칠 수도 있다). */
export interface Skill { name: string; see: number; lag: number; pause: number }
export const SKILLS: Skill[] = [{ name: "초보", see: 0.3, lag: 12, pause: 26 }, { name: "보통", see: 0.6, lag: 8, pause: 16 }, { name: "숙련", see: 0.9, lag: 5, pause: 7 }, { name: "실수 없음", see: 1, lag: 2, pause: 0 }];
/** 누구로 싸우는가: 프리마만, 르네만, 둘이 교대하며. */
export type Team = "prima" | "rene" | "both";

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const yawOf = (x: number, z: number) => Math.atan2(-x, -z), turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** 최대 단계의 세계 (게임이 시작하는 상태와 같다). */
function fresh(team: Team, seed = 1): World {
  const w = createWorld();
  // 판마다 기계의 주사위도 달리 굴린다
  w.seed = (20260101 + seed * 2654435761) >>> 0;
  w.dummies = [];
  w.grow.stage = STAGES.length - 1;
  w.arms = { prima: { level: MAX_LEVEL, stage: STAGES.length - 1 }, rene: { level: MAX_LEVEL, stage: STAGES.length - 1 } };
  setLevel(w, MAX_LEVEL);
  setFoeLevel(w, MAX_LEVEL);
  if (team === "rene") (step(w, { ...NO_INPUT, swap: 2 }), (w.swapCool = 0));
  w.hero.hp = heroStats(w).hp;
  return w;
}

/** 봇 하나. tick마다 세계를 보고 누를 것을 돌려준다. 알아챈(see) 공격만 막으려 든다.
 *  사람처럼 막는다: 휘두르려는 기계를 알아채면 새 공격을 시작하지 않고 기다렸다가 받아친다. 베는 중이었으면 손을 떼고, 늦었으면 대시로 흘린다.
 *  스킬처럼 도중에 끊을 수 없는 수는 알아챈 공격이 없을 때만 쓴다. */
export function makeBot(skill: Skill, team: Team, seed: number) {
  const r = rng(seed);
  /** 알아챈 공격: 기계의 차례(쏘는 것은 100 + 기계의 차례) → 손이 나갈 수 있는 틱. 못 알아챈 것은 -1. */
  const seen = new Map<number, number>();
  let charge = 0, tick = 0, wait = 0, was = "free";
  return {
    /** 이번 틱에 일어난 일을 본다: 기계가 휘두르거나 겨누기 시작했다 (몸이 먼저 움직이므로 신호보다 일찍 보인다). */
    watch(events: Event[], w: World): void {
      for (const e of events) if (e.kind === "foeSwing") seen.set((SORTS[w.foes[e.foe].sort].shot ? 100 : 0) + e.foe, r() < skill.see ? tick + skill.lag : -1);
    },
    act(w: World): Input {
      tick++;
      const h = w.hero, i: Input = { ...NO_INPUT }, kit = KITS[h.who], alive = w.foes.filter((f) => f.hp > 0 && f.mode !== "down" && f.mode !== "rise");
      if (h.mode === "down" || h.mode === "hurt" || !alive.length) return i;
      // ---- 곧 닿을 공격 가운데 가장 급한 것: 휘두르는 기계, 겨누는 기계, 날아오는 탄
      let left = Infinity, key = -1, from = { x: 0, z: 0 }, heavy = false;
      w.foes.forEach((f, k) => {
        if (f.mode !== "attack") return;
        const a = SORTS[f.sort].attacks[f.kind], shot = SORTS[f.sort].shot, d = Math.hypot(h.x - f.x, h.z - f.z), off = Math.abs(turn(f.yaw, yawOf(h.x - f.x, h.z - f.z)));
        if (f.t >= a.wind) return;
        if (shot) {
          // 겨누는 중: 쏘기까지 남은 틱에 탄이 날아오는 틱을 더한다
          const t = a.wind - f.t + d / (shot.speed * DT);
          if (t < left) ((left = t), (key = 100 + k), (from = f), (heavy = false));
        } else if (d <= a.reach + BODY + a.lunge * 0.6 && off <= a.arc + 0.25 && a.wind - f.t < left) ((left = a.wind - f.t), (key = k), (from = f), (heavy = f.kind === 1));
      });
      for (const b of w.bolts) {
        if (b.back || b.past) continue;
        const ox = h.x - b.x, oz = h.z - b.z, along = ox * b.dx + oz * b.dz, side = Math.abs(ox * -b.dz + oz * b.dx);
        if (along < 0 || side > 0.6) continue;
        const t = along / (b.speed * DT);
        if (t < left) ((left = t), (key = 100 + b.foe), (from = { x: b.x, z: b.z }), (heavy = false));
      }
      // 끊을 수 없는 수를 써도 되는 틈인가: 기계마다 "지금부터 가장 빨리 나를 칠 수 있는 틱"을 몸짓으로 읽는다
      // (막 휘두르고 난 기계, 굳은 기계, 멀리 있는 기계는 한동안 치지 못한다. 눈치가 없으면 읽지 않고 쓴다)
      const soon = Math.min(...alive.map((f) => {
        const sort = SORTS[f.sort], d = Math.hypot(h.x - f.x, h.z - f.z), first = Math.min(...sort.attacks.map((a) => a.wind));
        if (sort.shot) return f.mode === "attack" && f.t < sort.attacks[0].wind ? sort.attacks[0].wind - f.t + d / (sort.shot.speed * DT) : sort.attacks[0].wind + d / (sort.shot.speed * DT);
        const a = sort.attacks[f.kind];
        if (f.mode === "attack") return f.t < a.wind ? a.wind - f.t : a.len - f.t + FOE.rest[0] + first;
        if (f.mode === "chase") return (Math.max(0, d - FOE.range - 0.6) / sort.speed) * 30 + first;
        if (f.mode === "hurt") return FOE.hurt - f.t + 14 + first;
        if (f.mode === "stun") return f.hold - f.t + 22 + first;
        return 999;
      }));
      const reads = r() < skill.see, room = (lock: number): boolean => !reads || soon > lock + 3;
      const aware = key >= 0 && (seen.get(key) ?? -1) >= 0 && tick >= (seen.get(key) ?? 0);
      const away = (): Input => { const ox = h.x - from.x, oz = h.z - from.z, d = Math.hypot(ox, oz) || 1; return { ...i, dodge: true, mx: -oz / d, mz: ox / d }; };
      if (aware) {
        // 서 있으면 닿기 직전에 받아친다
        if (h.mode === "free" && !h.air && left <= PARRY.window - 2) return { ...i, parry: true };
        // 베는 중이면 손을 뗀다 (다음 베기로 넘어가지 않는다). 그래도 늦으면 대시로 흘린다
        if (h.mode === "attack" && h.move === "combo") return left <= DASH.safe - 2 && h.dashes > 0 ? away() : { ...i, mx: (from.x - h.x) * 0.01, mz: (from.z - h.z) * 0.01 };
        // 스킬의 뒤쪽(끊을 수 있게 된 뒤): 더 누르지 않고, 늦으면 대시로 흘린다
        if (h.mode === "attack" && h.move !== "combo" && h.move !== "fatal" && h.t >= blowOf(h).chain) return left <= DASH.safe - 2 && h.dashes > 0 ? away() : { ...i, mx: (from.x - h.x) * 0.01, mz: (from.z - h.z) * 0.01 };
        // 르네가 모으는 중: 가벼운 공격은 버틴다. 내려치기는 대시로 피한다
        if (h.mode === "charge" && heavy && left <= DASH.safe - 2 && h.dashes > 0) return away();
      }
      // 한 번 휘두르고 나면 잠깐 쉰다 (그동안은 걷기만 한다)
      if (was !== "free" && h.mode === "free") wait = Math.floor(r() * skill.pause);
      was = h.mode;
      const rest = h.mode === "free" && wait-- > 0;
      // ---- 끝내기와 교대 (치명 스킬을 쓰는 동안은 맞지 않는다)
      if (fatalTarget(w)) {
        const mate = w.team.findIndex((q) => q !== h.who);
        if (team === "both" && w.chainOk > 0 && w.swapCool === 0 && mate >= 0) return { ...i, swap: mate + 1 };
        return { ...i, fatal: true };
      }
      if (team === "both" && w.swapCool === 0 && h.mode === "free") {
        const mate = w.team.find((q) => q !== h.who) as Who, mine = h.hp / heroStats(w).hp, theirs = (w.bench[mate]?.hp ?? heroStats(w, mate).hp) / heroStats(w, mate).hp;
        if (mine < 0.35 && theirs > mine + 0.15) return { ...i, swap: w.team.indexOf(mate) + 1 };
      }
      // ---- 치기: 가장 가까운 기계에게 다가가 벤다
      const t = alive.reduce((a, b) => (Math.hypot(a.x - h.x, a.z - h.z) < Math.hypot(b.x - h.x, b.z - h.z) ? a : b)), ox = t.x - h.x, oz = t.z - h.z, d = Math.hypot(ox, oz) || 1, gap = d - t.r;
      i.mx = ox / d;
      i.mz = oz / d;
      // 르네의 모으는 강공격: 번쩍이는 때까지 누르고 있다가 뗀다
      if (h.mode === "charge") return { ...i, mx: 0, mz: 0, heavyHeld: ++charge < RENE.HEAVY.flash + 1 };
      charge = 0;
      if (rest) return gap > 1.5 ? { ...i, run: gap > 2.6 } : { ...i, mx: 0, mz: 0 };
      // 알아챈 공격이 곧 닿는다: 끊을 수 없는 수는 쓰지 않는다. 한 번 벨 틈이 있으면 베고, 없으면 그 자리에서 기다린다
      if (aware && left <= 40) {
        // 르네의 밀어차기는 가장 빠르다: 휘두르려는 기계를 차서 끊는다
        if (h.who === "rene" && key < 100 && h.cool2 === 0 && h.mode === "free" && gap < 1.5 && left > RENE.TRANS.hits[0] + 2) return { ...i, skill2: true };
        if (gap > 1.5) return key >= 100 || left > 14 ? { ...i, run: gap > 2.6 } : { ...i, mx: 0, mz: 0 };
        return left > kit.combo[0].chain + PARRY.window ? { ...i, attack: h.mode === "free" } : { ...i, mx: 0, mz: 0 };
      }
      if (gap > 1.5) {
        // 멀리서 쓰는 수: 프리마의 스킬 2 (파동), 르네의 무기 스킬 (돌진)
        if (h.who === "prima" && h.cool2 === 0 && gap < 4 && h.mode === "free" && room(kit.trans.chain)) return { ...i, skill2: true };
        if (h.who === "rene" && h.cool3 === 0 && gap > 2 && gap < 4.2 && h.mode === "free" && room(RENE.LANCE.chain)) return { ...i, weapon: true };
        return { ...i, run: gap > 2.6 };
      }
      const front = Math.abs(turn(t.yaw, yawOf(-ox, -oz))) < SORTS[t.sort].guard, shielded = SORTS[t.sort].guard > 0 && front && (t.mode === "chase" || t.mode === "attack" || t.mode === "idle");
      // 르네는 방패를 밀어차기로 연다 (차인 방패 기계는 한동안 막지 못한다)
      if (h.who === "rene" && shielded && t.open === 0 && h.cool2 === 0 && h.mode === "free") return { ...i, skill2: true };
      if (h.burst >= BURST.max) return { ...i, burst: true };
      if (h.cool === 0 && room(kit.skill.chain)) return { ...i, skill: true };
      if (h.who === "prima" && h.cool2 === 0 && room(kit.trans.chain)) return { ...i, skill2: true };
      // 프리마는 방패에 강공격을 쓴다. 르네는 굳은 상대와 균열이 다 찬 상대에게 모은다 (이어 베기의 뒤쪽 타격이 묵직해서 방패에는 그대로 벤다)
      if (((h.who === "prima" && shielded) || (h.who === "rene" && (t.mode === "stun" || t.crack >= CRACK.max) && h.mode === "free")) && room(kit.heavy.chain)) return { ...i, heavy: true, heavyHeld: true };
      return { ...i, attack: true };
    },
  };
}

interface Run { won: boolean; wave: number; ticks: number; waves: number[]; taken: number; by: Record<string, number>; parries: number; dodges: number; hits: number }
/** 맞은 것이 어느 기계의 무엇이었는가 (이번 틱에 닿는 틱이던 공격, 아니면 탄). */
function blame(w: World, events: Event[]): string {
  if (events.some((e) => e.kind === "boltEnd" && e.hit && !e.back)) return "사격: 탄";
  const f = w.foes.find((q) => q.mode === "attack" && !SORTS[q.sort].shot && q.t === SORTS[q.sort].attacks[q.kind].wind);
  return f ? `${SORTS[f.sort].name.replace(" 기계", "")}: ${f.kind === 0 ? "가벼운 공격" : "내려치기"}` : "그 밖";
}
/** 훈련 과제 한 판. 십 분이 넘으면 진 것으로 친다. */
export function trial(skill: Skill, team: Team, seed: number): Run {
  const w = fresh(team, seed), bot = makeBot(skill, team, seed), run: Run = { won: false, wave: 0, ticks: 0, waves: [], taken: 0, by: {}, parries: 0, dodges: 0, hits: 0 };
  bot.watch(startTrial(w), w);
  let mark = 0;
  for (let k = 0; k < 18000 && w.trial && (w.trial.state === "run" || w.trial.state === "gap"); k++) {
    const ev = step(w, bot.act(w));
    bot.watch(ev, w);
    for (const e of ev) {
      if (e.kind === "hurt") ((run.taken += e.dmg), run.hits++, (run.by[blame(w, ev)] = (run.by[blame(w, ev)] ?? 0) + e.dmg));
      else if (e.kind === "parried") run.parries++;
      else if (e.kind === "dodged") run.dodges++;
      else if (e.kind === "trial" && (e.state === "clear" || e.state === "won")) (run.waves.push(k - mark), (mark = k));
    }
    run.ticks = k + 1;
  }
  run.won = w.trial?.state === "won";
  run.wave = (w.trial?.wave ?? 0) + (run.won ? 1 : 0);
  return run;
}
/** 기계 한 대와의 맞대결: 쓰러뜨리기까지의 틱과 받은 피해. 주인공이 쓰러지면 진 것이다. */
export function duel(skill: Skill, who: "prima" | "rene", sort: FoeSort, seed: number): { won: boolean; ticks: number; taken: number } {
  const w = fresh(who, seed), bot = makeBot(skill, who, seed);
  setFoes(w, [sort]);
  const f = w.foes[0];
  Object.assign(w.hero, { x: f.x - 4, z: f.z });
  let taken = 0;
  for (let k = 0; k < 9000; k++) {
    const ev = step(w, bot.act(w));
    bot.watch(ev, w);
    for (const e of ev) if (e.kind === "hurt") taken += e.dmg;
    if (ev.some((e) => e.kind === "down")) return { won: false, ticks: k, taken };
    if (f.hp === 0) return { won: true, ticks: k, taken };
  }
  return { won: false, ticks: 9000, taken };
}
/** 가만히 선 기계에게 secs초 동안 낸 피해 (1초에 얼마). 기계는 쓰러지지 않게 체력을 채워 준다. */
export function dps(who: "prima" | "rene", secs = 20): number {
  const w = fresh(who), bot = makeBot(SKILLS[1], who, 1), f = w.foes[0] as Foe;
  Object.assign(w.hero, { x: f.x - 1.6, z: f.z });
  let dealt = 0;
  for (let k = 0; k < secs * 30; k++) {
    Object.assign(f, { mode: f.mode === "broken" || f.mode === "hurt" || f.mode === "stun" ? f.mode : "idle", rest: 9999 });
    const hp = f.hp, ev = step(w, bot.act(w));
    bot.watch(ev, w);
    dealt += hp - f.hp;
    f.hp = hp;
  }
  return dealt / secs;
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), sec = (t: number) => (t / 30).toFixed(0), pct = (v: number) => `${Math.round(v * 100)}%`;
const TEAMS: [Team, string][] = [["prima", "프리마만"], ["rene", "르네만"], ["both", "교대"]];

function main(): void {
  const [what = "all", nArg] = process.argv.slice(2), all = what === "all";
  if (all || what === "dps") {
    console.log("\n## 가만히 선 기계에게 낸 피해 (1초에, 20초 동안)\n");
    for (const who of ["prima", "rene"] as const) console.log(`- ${who === "prima" ? "프리마" : "르네"}: ${Math.round(dps(who)).toLocaleString("en-US")}`);
  }
  if (all || what === "duel") {
    const n = Number(nArg ?? 40);
    console.log(`\n## 기계 한 대와의 맞대결 (${n}판씩. 이긴 판의 걸린 시간, 모든 판의 받은 피해)\n`);
    console.log("| 봇 | 누구 | " + (Object.keys(SORTS) as FoeSort[]).map((s) => SORTS[s].name).join(" | ") + " |\n|---|---|" + (Object.keys(SORTS) as FoeSort[]).map(() => "---|").join(""));
    for (const skill of SKILLS) for (const who of ["prima", "rene"] as const) {
      const cells = (Object.keys(SORTS) as FoeSort[]).map((sort) => {
        const runs = Array.from({ length: n }, (_, k) => duel(skill, who, sort, 1000 + k * 37));
        return `${pct(runs.filter((q) => q.won).length / n)} · ${sec(avg(runs.filter((q) => q.won).map((q) => q.ticks)))}초 · ${Math.round(avg(runs.map((q) => q.taken)))}`;
      });
      console.log(`| ${skill.name} | ${who === "prima" ? "프리마" : "르네"} | ${cells.join(" | ")} |`);
    }
  }
  if (all || what === "trial") {
    const n = Number(nArg ?? 60), blameAll: Record<string, number> = {};
    console.log(`\n## 훈련 과제 (${n}판씩)\n`);
    const W = TRIAL.waves.map((_, k) => k);
    console.log(`| 봇 | 누구 | 이긴 판 | 걸린 시간 (이긴 판) | 차례마다 걸린 시간 | 진 차례 ${W.map((k) => k + 1).join("/")} | 받은 피해 | 맞은 수 | 받아침 | 흘림 |\n|---|---|---|---|---|---|---|---|---|---|`);
    for (const skill of SKILLS) for (const [team, label] of TEAMS) {
      const runs = Array.from({ length: n }, (_, k) => trial(skill, team, 5000 + k * 53)), won = runs.filter((q) => q.won);
      const ends = W.map((v) => runs.filter((q) => !q.won && q.wave === v).length);
      if (skill.name === "보통") for (const q of runs) for (const [k, v] of Object.entries(q.by)) blameAll[k] = (blameAll[k] ?? 0) + v;
      console.log(`| ${skill.name} | ${label} | ${pct(won.length / n)} | ${sec(avg(won.map((q) => q.ticks)))}초 | ${W.map((v) => sec(avg(runs.filter((q) => q.waves.length > v).map((q) => q.waves[v])))).join(" / ")}초 | ${ends.join(" / ")} | ${Math.round(avg(runs.map((q) => q.taken)))} | ${avg(runs.map((q) => q.hits)).toFixed(1)} | ${avg(runs.map((q) => q.parries)).toFixed(1)} | ${avg(runs.map((q) => q.dodges)).toFixed(1)} |`);
    }
    const total = Object.values(blameAll).reduce((a, b) => a + b, 0) || 1;
    console.log("\n### 보통 봇이 받은 피해가 어디서 왔는가\n");
    for (const [k, v] of Object.entries(blameAll).sort((a, b) => b[1] - a[1])) console.log(`- ${k}: ${pct(v / total)}`);
    console.log(`\n(과제의 차례: ${TRIAL.waves.map((q) => q.map((s) => SORTS[s].name.replace(" 기계", "")).join("·")).join(" → ")})`);
  }
}
if (process.argv[1]?.endsWith("bot.ts")) main();
