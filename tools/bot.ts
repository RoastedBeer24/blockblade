// 자동으로 싸우는 봇으로 어려움을 잰다. 화면 없이 규칙만 돌린다 (한 판에 1초쯤).
//   npx tsx tools/bot.ts            훈련 과제, 한 대와의 맞대결, 허수아비에게 낸 피해를 모두 잰다 (판 수는 기본값)
//   npx tsx tools/bot.ts trial 200  훈련 과제만 200판씩
//   npx tsx tools/bot.ts duel 60    기계 한 대와의 맞대결만
//   npx tsx tools/bot.ts dps        가만히 선 기계에게 20초 동안 낸 피해
//
// 봇은 사람이 아니다. 카메라도 손의 피로도 모른다. 재는 것은 "같은 봇에게 얼마나 달라졌는가"다 (숫자를 바꾸기 전과 뒤를 견준다).
// 봇의 솜씨는 셋이다: 신호를 알아채는 확률(see)과 알아채고 손이 나가기까지의 틱(lag).
// 손이 나갈 수 있을 때: 서 있으면 받아치고, 이어 베는 중이면 대시로 흘린다. 스킬을 쓰는 중이면 맞는다.

import { createWorld, fatalTarget, setFoeLevel, setFoes, setLevel, startTrial, step } from "../src/sim/game";
import { MAX_LEVEL, STAGES, heroStats } from "../src/sim/growth";
import { BODY, BURST, CRACK, DASH, KITS, PARRY, RENE, SORTS, TRIAL, type FoeSort } from "../src/sim/rules";
import { DT, NO_INPUT, type Event, type Foe, type Input, type Who, type World } from "../src/sim/types";

/** pause는 한 번 휘두른 뒤 다음 손이 나가기까지 쉬는 틱의 한도다 (사람은 쉬지 않고 누르지 못한다. 그 틈에 서 있어서 받아칠 수도 있다). */
export interface Skill { name: string; see: number; lag: number; pause: number }
export const SKILLS: Skill[] = [{ name: "초보", see: 0.3, lag: 12, pause: 26 }, { name: "보통", see: 0.6, lag: 8, pause: 16 }, { name: "숙련", see: 0.9, lag: 5, pause: 7 }];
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

/** 봇 하나. tick마다 세계를 보고 누를 것을 돌려준다. see가 알아챈 공격만 막으려 든다. */
export function makeBot(skill: Skill, team: Team, seed: number) {
  const r = rng(seed);
  /** 알아챈 공격: 기계의 차례(탄은 100 + 쏜 기계) → 손이 나갈 수 있는 틱. 못 알아챈 것은 -1. */
  const seen = new Map<number, number>();
  let charge = 0, tick = 0, wait = 0, was = "free";
  return {
    /** 이번 틱에 일어난 일을 본다 (신호와 쏜 것). */
    watch(events: Event[]): void {
      for (const e of events) {
        if (e.kind === "warn") seen.set(e.foe, r() < skill.see ? tick + skill.lag : -1);
        else if (e.kind === "shot") seen.set(100 + e.foe, r() < skill.see ? tick + skill.lag : -1);
      }
    },
    act(w: World): Input {
      tick++;
      const h = w.hero, i: Input = { ...NO_INPUT }, kit = KITS[h.who], alive = w.foes.filter((f) => f.hp > 0 && f.mode !== "down" && f.mode !== "rise");
      if (h.mode === "down" || h.mode === "hurt" || !alive.length) return i;
      // ---- 막기: 곧 닿을 공격 가운데 가장 급한 것
      let left = Infinity, key = -1, from = { x: 0, z: 0 };
      w.foes.forEach((f, k) => {
        if (f.mode !== "attack" || SORTS[f.sort].shot) return;
        const a = SORTS[f.sort].attacks[f.kind], d = Math.hypot(h.x - f.x, h.z - f.z), off = Math.abs(turn(f.yaw, yawOf(h.x - f.x, h.z - f.z)));
        if (f.t >= a.wind || d > a.reach + BODY + a.lunge * 0.6 || off > a.arc + 0.25) return;
        if (a.wind - f.t < left) ((left = a.wind - f.t), (key = k), (from = f));
      });
      for (const b of w.bolts) {
        if (b.back || b.past) continue;
        const ox = h.x - b.x, oz = h.z - b.z, along = ox * b.dx + oz * b.dz, side = Math.abs(ox * -b.dz + oz * b.dx);
        if (along < 0 || side > 0.6) continue;
        const t = along / (b.speed * DT);
        if (t < left) ((left = t), (key = 100 + b.foe), (from = { x: b.x, z: b.z }));
      }
      const ready = key >= 0 && (seen.get(key) ?? -1) >= 0 && tick >= (seen.get(key) ?? 0);
      if (ready) {
        // 서 있으면 받아친다 (닿기 직전에). 이어 베는 중이면 대시로 흘린다 (옆으로)
        if (h.mode === "free" && !h.air && left <= PARRY.window - 2) return { ...i, parry: true };
        if (h.mode === "attack" && h.move === "combo" && h.dashes > 0 && left <= DASH.safe - 2) {
          const ox = h.x - from.x, oz = h.z - from.z, d = Math.hypot(ox, oz) || 1;
          return { ...i, dodge: true, mx: -oz / d, mz: ox / d };
        }
        // 기다린다: 서 있을 때는 새 공격을 시작하지 않는다 (받아칠 틈을 남긴다)
        if (h.mode === "free" && left <= PARRY.window + 6) return i;
      }
      // 한 번 휘두르고 나면 잠깐 쉰다 (그동안은 걷기만 한다)
      if (was !== "free" && h.mode === "free") wait = Math.floor(r() * skill.pause);
      was = h.mode;
      const rest = h.mode === "free" && wait-- > 0;
      // ---- 끝내기와 교대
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
      if (gap > 1.5) {
        // 멀리서 쏘는 스킬 (프리마의 스킬 2)
        if (h.who === "prima" && h.cool2 === 0 && gap < 4 && h.mode === "free") return { ...i, skill2: true };
        return { ...i, run: gap > 2.6 };
      }
      const front = Math.abs(turn(t.yaw, yawOf(-ox, -oz))) < SORTS[t.sort].guard, shielded = SORTS[t.sort].guard > 0 && front && (t.mode === "chase" || t.mode === "attack" || t.mode === "idle");
      if (h.burst >= BURST.max) return { ...i, burst: true };
      if (h.cool === 0) return { ...i, skill: true };
      if (h.cool2 === 0 && (h.who === "rene" || gap < 4)) return { ...i, skill2: true };
      if (h.who === "rene" && h.cool3 === 0 && gap > 0.8) return { ...i, weapon: true };
      // 방패에는 강공격. 르네는 굳은 상대와 균열이 다 찬 상대에게도 모은다
      if (shielded || (h.who === "rene" && (t.mode === "stun" || t.crack >= CRACK.max) && h.mode === "free")) return { ...i, heavy: true, heavyHeld: true };
      void kit;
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
  bot.watch(startTrial(w));
  let mark = 0;
  for (let k = 0; k < 18000 && w.trial && (w.trial.state === "run" || w.trial.state === "gap"); k++) {
    const ev = step(w, bot.act(w));
    bot.watch(ev);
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
    bot.watch(ev);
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
    bot.watch(ev);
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
