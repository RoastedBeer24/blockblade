import { describe, expect, it } from "vitest";
import { ascend, ascendArm, createWorld, doorNear, fighting, foeHp, gainXp, setArmLevel, setFoeLevel, setFoes, setLevel, startTrial, step, stopTrial, travel } from "../src/sim/game";
import { ENTER, EXIT, TERMINAL_STAND } from "../src/sim/arena";
import { ARRIVE, BENCHES, BUILDINGS, CROWN, CURB, DISTRICT_BLOCKS, DISTRICT_BOUNDS, DISTRICT_DOORS, doorSpot, HEDGES, HX, LAMPS, LOTS, PAVED, PLANTERS, PLAZA, SIGNS, STREET, TERRACE, TREES } from "../src/sim/district";
import { armAtk, armCap, damage, foeStats, grown, heroStats, PRIMA, STAGES, unlocked, xpNeed } from "../src/sim/growth";
import { BODY, BUFF, BURST, COMBO, COUNTER, CRACK, DASH, DEN, FATAL, FOE, DAY_MINUTES, HEAVY, HERO, JUMP, MELT, MOVE, PACK, PARRY, RENE, SKILL, SOLVE, SORTS, SWAP, TRACE, TRANS, TRIAL } from "../src/sim/rules";
import { NO_INPUT, TICK_HZ, type Element, type Event, type Input } from "../src/sim/types";

const run = (w: ReturnType<typeof createWorld>, n: number, i: Partial<Input> = {}): Event[] => Array.from({ length: n }, () => step(w, { ...NO_INPUT, ...i })).flat();

describe("훈련장의 규칙", () => {
  it("앞으로 누르면 걷고, 달리기를 누르고 있으면 달린다", () => {
    const w = createWorld();
    w.dummies = [];
    run(w, TICK_HZ, { mz: -1 });
    expect(w.hero.speed).toBeCloseTo(MOVE.walk, 1);
    run(w, TICK_HZ, { mz: -1, run: true });
    expect(w.hero.speed).toBeCloseTo(MOVE.run, 1);
  });
  it("벽 밖으로 나가지 않는다", () => {
    const w = createWorld();
    run(w, TICK_HZ * 10, { mx: 1, run: true });
    expect(w.hero.x).toBeLessThanOrEqual(w.bounds.x1);
  });
  it("대시는 누른 쪽으로 정해진 거리를 가고, 누르지 않으면 뒤로 물러난다", () => {
    const w = createWorld();
    w.dummies = [];
    const z = w.hero.z;
    step(w, { ...NO_INPUT, dodge: true, mz: -1 });
    run(w, DASH.ticks, { mz: -1 });
    expect(z - w.hero.z).toBeCloseTo(DASH.dist, 1);
    expect(w.hero.mode).toBe("free");
    run(w, 20);
    const z2 = w.hero.z;
    step(w, { ...NO_INPUT, dodge: true });
    run(w, DASH.ticks);
    expect(w.hero.z - z2).toBeCloseTo(DASH.back, 1);
    expect(w.hero.yaw).toBeCloseTo(0);
  });
  it("대시는 두 번까지 모아 쓰고, 다 쓰면 채워질 때까지 못 쓴다", () => {
    const w = createWorld();
    w.dummies = [];
    const dash = () => step(w, { ...NO_INPUT, dodge: true, mx: 1 }).some((e) => e.kind === "dash");
    expect(dash()).toBe(true);
    run(w, DASH.ticks);
    expect(dash()).toBe(true);
    run(w, DASH.ticks);
    expect(w.hero.dashes).toBe(0);
    expect(dash()).toBe(false);
    run(w, DASH.fill);
    expect(w.hero.dashes).toBeGreaterThanOrEqual(1);
    run(w, DASH.fill);
    expect(w.hero.dashes).toBe(DASH.charges);
  });
  it("대시 중이나 직후에 공격하면 대시 공격이 나가고, 이어 베기의 두 번째로 넘어간다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 2.6 });
    step(w, { ...NO_INPUT, dodge: true, mz: -1 });
    run(w, 3, { mz: -1 });
    const ev = [...run(w, 40, { attack: true })];
    const swings = ev.filter((e) => e.kind === "swing") as { move: string; n: number }[];
    expect(swings[0]).toMatchObject({ move: "rush" });
    expect(swings[1]).toMatchObject({ move: "combo", n: 1 });
    expect(ev.some((e) => e.kind === "hit" && e.move === "rush")).toBe(true);
    const w2 = createWorld();
    w2.dummies = [];
    step(w2, { ...NO_INPUT, dodge: true, mz: -1 });
    run(w2, DASH.ticks + 2);
    expect(step(w2, { ...NO_INPUT, attack: true })).toContainEqual({ kind: "swing", move: "rush", n: 0 });
  });
  it("대시는 베는 도중에도 끊고 나간다", () => {
    const w = createWorld();
    w.dummies = [];
    step(w, { ...NO_INPUT, attack: true });
    run(w, 3);
    step(w, { ...NO_INPUT, dodge: true, mx: 1 });
    expect(w.hero.mode).toBe("dash");
  });
  it("대시 중에 누른 뛰어오르기는 대시가 끝나자마자 나간다", () => {
    const w = createWorld();
    w.dummies = [];
    step(w, { ...NO_INPUT, dodge: true, mz: -1 });
    run(w, DASH.ticks - 4);
    step(w, { ...NO_INPUT, jump: true });
    expect(run(w, 6).some((e) => e.kind === "jump")).toBe(true);
  });
  it("상자를 뚫고 지나가지 못하고, 허수아비에는 몸이 닿을 만큼 다가간다", () => {
    const w = createWorld(), c = w.blocks[0];
    Object.assign(w.hero, { x: c.x + 3, z: c.z });
    run(w, 90, { mx: -1, run: true });
    expect(w.hero.x).toBeGreaterThan(c.x + c.hw);
    Object.assign(w.hero, { x: 0, z: 1, yaw: 0 });
    run(w, 90, { mz: -1 });
    expect(w.hero.z - w.dummies[0].z).toBeLessThan(0.5);
    expect(w.hero.z).toBeGreaterThan(w.dummies[0].z);
  });
  it("누르고 있으면 높이 뛰고, 일찍 떼면 낮게 뛴다", () => {
    const peak = (held: boolean) => {
      const w = createWorld();
      let top = 0;
      const ev = [...step(w, { ...NO_INPUT, jump: true, jumpHeld: held })];
      for (let k = 0; k < TICK_HZ; k++) (ev.push(...step(w, { ...NO_INPUT, jumpHeld: held })), (top = Math.max(top, w.hero.y)));
      expect(w.hero.y).toBe(0);
      expect(ev.map((e) => e.kind)).toEqual(["jump", "land"]);
      return top;
    };
    const high = peak(true), low = peak(false);
    expect(high).toBeGreaterThan((JUMP.v * JUMP.v) / (2 * JUMP.g) - 0.15);
    expect(low).toBeLessThan(high * 0.6);
  });
  it("상자 위에 뛰어올라 서고, 걸어 나가면 떨어져 내려선다", () => {
    const w = createWorld(), c = w.blocks.find((b) => b.top < 0.7)!;
    w.dummies = [];
    // 제자리에서도, 걸어오다가도 뛰어오르면 윗면에 선다
    for (const walk of [0, 5]) {
      Object.assign(w.hero, { x: c.x, z: c.z + c.hd + 0.9, y: 0, yaw: 0, speed: 0 });
      run(w, walk, { mz: -1 });
      step(w, { ...NO_INPUT, jump: true, jumpHeld: true, mz: -1 });
      run(w, walk ? 9 : 14, { jumpHeld: true, mz: -1 });
      run(w, 30);
      expect(w.hero.y).toBeCloseTo(c.top);
    }
    Object.assign(w.hero, { x: c.x, z: c.z, y: c.top, air: false, vy: 0, speed: 0 });
    run(w, 5);
    expect(w.hero.y).toBeCloseTo(c.top);
    expect(w.hero.air).toBe(false);
    const ev = run(w, 40, { mz: 1 });
    expect(ev.some((e) => e.kind === "land")).toBe(true);
    expect(w.hero.y).toBe(0);
  });
  it("허수아비 앞에서 베면 닿는 순간에 맞는다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 0 });
    const ev = [...step(w, { ...NO_INPUT, attack: true }), ...run(w, COMBO[0].hits[0])];
    expect(ev.filter((e) => e.kind === "hit")).toHaveLength(1);
    expect(w.dummies[0].hits).toBe(1);
    expect(w.stop).toBeGreaterThan(0);
  });
  it("비스듬히 서 있어도 가까운 허수아비를 향해 벤다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 1.2, z: 0, yaw: 0 });
    step(w, { ...NO_INPUT, attack: true });
    expect(run(w, 12).some((e) => e.kind === "hit")).toBe(true);
  });
  it("등 뒤의 허수아비는 맞지 않는다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 0, yaw: Math.PI });
    step(w, { ...NO_INPUT, attack: true });
    expect(run(w, 14).some((e) => e.kind === "hit")).toBe(false);
  });
  it("이어서 누르면 다섯 번까지 베고, 회전 베기는 두 번 닿는다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 0.4 });
    const ev = run(w, 112, { attack: true });
    expect(ev.filter((e) => e.kind === "swing").map((e) => (e as { n: number }).n).slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(ev.filter((e) => e.kind === "hit" && e.move === "combo" && e.n === 2 && e.dummy === 0)).toHaveLength(2);
    expect(ev.some((e) => e.kind === "slam")).toBe(true);
  });
  it("공중에서 베면 내려찍고, 둘레의 허수아비가 맞는다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: -0.3 });
    step(w, { ...NO_INPUT, jump: true, jumpHeld: true });
    run(w, 8, { jumpHeld: true });
    const ev = [...step(w, { ...NO_INPUT, attack: true }), ...run(w, 40)];
    expect(ev.some((e) => e.kind === "slam")).toBe(true);
    expect(ev.some((e) => e.kind === "hit" && e.move === "plunge")).toBe(true);
    expect(w.hero.mode).toBe("free");
    expect(w.hero.y).toBe(0);
  });
  it("고정한 표적은 멀리 있어도 그쪽으로 벤다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 0, yaw: Math.PI });
    w.lock = 2;
    step(w, { ...NO_INPUT, attack: true });
    const d = w.dummies[2];
    expect(Math.abs(Math.atan2(Math.sin(w.hero.yaw - Math.atan2(-(d.x - 0), -(d.z - 0))), 1))).toBeLessThan(0.01);
  });
  it("강공격은 멀리서 파고들어 한 번 크게 맞힌다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 1.6 });
    const ev = [...step(w, { ...NO_INPUT, heavy: true }), ...run(w, HEAVY.len + 16)];
    const hit = ev.filter((e) => e.kind === "hit");
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({ move: "heavy", heavy: true });
    expect(w.hero.mode).toBe("free");
  });
  it("디솔루티오는 한 번 크게 맞히고, 다시 쓰려면 기다려야 한다", () => {
    const w = createWorld();
    w.foes = [];
    Object.assign(w.hero, { x: 0, z: 1 });
    const ev = [...step(w, { ...NO_INPUT, skill: true }), ...run(w, SKILL.len + 20)];
    expect(ev.filter((e) => e.kind === "hit" && e.move === "skill" && e.dummy === 0)).toHaveLength(1);
    // 속성 피해이므로 속성흔이 남는다
    expect(ev.find((e) => e.kind === "trace")).toMatchObject({ el: "ether" });
    expect(w.hero.cool).toBeGreaterThan(0);
    expect(step(w, { ...NO_INPUT, skill: true }).some((e) => e.kind === "swing")).toBe(false);
    run(w, SKILL.cool);
    expect(step(w, { ...NO_INPUT, skill: true }).some((e) => e.kind === "swing")).toBe(true);
  });
  it("기본기는 속성흔을 남기지 않는다", () => {
    const w = createWorld();
    w.emitters = [];
    Object.assign(w.hero, { x: 0, z: 0.4 });
    expect(run(w, 60, { attack: true }).some((e) => e.kind === "trace")).toBe(false);
  });
  it("속성흔에 다가가면 흡수되어 그 속성의 강화가 걸린다", () => {
    const w = createWorld();
    w.dummies = [];
    w.emitters = [];
    w.traces = [{ x: 0, z: 1.5, el: "air", life: TRACE.life }];
    const ev = run(w, 40, { mz: -1 });
    expect(ev).toContainEqual({ kind: "absorb", el: "air" });
    expect(w.traces).toHaveLength(0);
    expect(w.hero.buffs.air).toBeGreaterThan(0);
    // 공기의 강화: 빨리 걷는다
    run(w, 20, { mz: -1 });
    expect(w.hero.speed).toBeCloseTo(MOVE.walk * BUFF.air.speed, 1);
    run(w, TRACE.buff);
    expect(w.hero.buffs.air).toBe(0);
  });
  it("속성 발생기는 제 속성의 속성흔을 만들어 낸다", () => {
    const w = createWorld();
    const ev = run(w, 400);
    expect(new Set(ev.filter((e) => e.kind === "trace").map((e) => (e as { el: string }).el))).toEqual(new Set(["water", "air", "earth"]));
  });
  it("검은 한동안 쓰지 않으면 사라진다", () => {
    const w = createWorld();
    w.dummies = [];
    step(w, { ...NO_INPUT, parry: true });
    expect(w.hero.armed).toBeGreaterThan(0);
    expect(run(w, 400).some((e) => e.kind === "sheathe")).toBe(true);
    expect(w.hero.armed).toBe(0);
  });
});

describe("훈련 기계", () => {
  /** 기계 앞에 서서, 기계가 휘두르기 시작할 때까지 돌린다. 닿는 틱까지 남은 틱을 돌려준다. */
  const face = () => {
    const w = createWorld(), f = w.foes[0];
    Object.assign(w.hero, { x: f.x - 1.4, z: f.z, yaw: -Math.PI / 2 });
    w.dummies = [];
    for (let k = 0; k < 400 && f.mode !== "attack"; k++) step(w, NO_INPUT);
    expect(f.mode).toBe("attack");
    return { w, f, left: () => FOE.attacks[f.kind].wind - f.t };
  };
  it("가만히 서 있으면 신호를 보이고 나서 때린다", () => {
    const { w, f, left } = face(), a = FOE.attacks[f.kind];
    const ev = run(w, left() + 4);
    expect(ev.findIndex((e) => e.kind === "warn")).toBeGreaterThanOrEqual(0);
    expect(ev.findIndex((e) => e.kind === "warn")).toBeLessThan(ev.findIndex((e) => e.kind === "hurt"));
    expect(w.hero.hp).toBe(heroStats(w).hp - damage(a.dmg, foeStats(1).atk, heroStats(w).def));
    run(w, 30);
    expect(w.hero.mode).toBe("free");
  });
  it("닿기 직전에 받아치기 자세를 잡으면 받아치고, 기계가 멈춰 선다", () => {
    const { w, f, left } = face();
    run(w, left() - 4);
    const ev = [...step(w, { ...NO_INPUT, parry: true }), ...run(w, 12)];
    expect(ev.some((e) => e.kind === "parried")).toBe(true);
    expect(ev.some((e) => e.kind === "hurt")).toBe(false);
    expect(w.hero.hp).toBe(heroStats(w).hp);
    expect(f.mode).toBe("stun");
    expect(f.poise).toBe(FOE.poise - FOE.parried);
    // 받아친 뒤의 공격은 반격 스킬로 나간다
    const after = run(w, 30, { attack: true });
    expect(after.find((e) => e.kind === "swing")).toMatchObject({ move: "counter" });
    expect(after.find((e) => e.kind === "hit")).toMatchObject({ move: "counter", dmg: damage(COUNTER.dmg[0], PRIMA.atk, foeStats(1).def) });
    expect(f.poise).toBeLessThanOrEqual(FOE.poise - FOE.parried - COUNTER.poise[0]);
  });
  it("픽사티오는 상대를 베며 지나가 그 등 뒤에 선다", () => {
    const { w, f, left } = face();
    // 훈련장의 가운데로 옮긴다 (뒤에 설 자리가 넉넉하다)
    Object.assign(f, { x: 0, z: 0 });
    Object.assign(w.hero, { x: -1.4, z: 0 });
    for (let k = 0; k < 400 && !(f.mode === "attack" && left() <= 4); k++) step(w, NO_INPUT);
    step(w, { ...NO_INPUT, parry: true });
    run(w, 12);
    const ev = run(w, 16, { attack: true });
    expect(ev.find((e) => e.kind === "hit")).toMatchObject({ move: "counter", heavy: true });
    expect(w.hero.x).toBeGreaterThan(f.x + f.r + 0.5);
    expect(f.mode).toBe("stun");
  });
  it("픽사티오: 상대의 뒤가 막혀 있으면 지나가지 않고 앞에서 벤다. 표적이 없으면 제 걸음만큼 나간다", () => {
    const { w, f, left } = face();
    // 기계를 벽에 붙여 세운다 (뒤에 설 자리가 없다)
    Object.assign(f, { x: w.bounds.x1 - 0.5 });
    w.hero.x = f.x - 1.4;
    for (let k = 0; k < 400 && !(f.mode === "attack" && left() <= 4); k++) step(w, NO_INPUT);
    step(w, { ...NO_INPUT, parry: true });
    run(w, 12);
    const ev = run(w, 16, { attack: true });
    expect(ev.find((e) => e.kind === "hit")).toMatchObject({ move: "counter" });
    expect(w.hero.x).toBeLessThan(f.x);
    // 허공에 쓰면 보는 쪽으로 제 걸음만큼
    const lone = createWorld();
    lone.dummies = [];
    lone.foes = [];
    Object.assign(lone.hero, { x: 0, z: 0, yaw: -Math.PI / 2, counter: COUNTER.window });
    const x0 = lone.hero.x;
    expect(run(lone, 16, { attack: true }).find((e) => e.kind === "swing")).toMatchObject({ move: "counter" });
    expect(lone.hero.x - x0).toBeCloseTo(COUNTER.lunge, 1);
  });
  it("너무 일찍 자세를 잡으면 받아치지 못하고 맞는다", () => {
    const { w, left } = face();
    run(w, left() - PARRY.window - 3);
    const ev = [...step(w, { ...NO_INPUT, parry: true }), ...run(w, 16)];
    expect(ev.some((e) => e.kind === "parried")).toBe(false);
    expect(ev.some((e) => e.kind === "hurt")).toBe(true);
  });
  it("대시의 처음으로는 흘린다", () => {
    const { w, left } = face();
    run(w, left() - 3);
    const ev = [...step(w, { ...NO_INPUT, dodge: true, mz: 1 }), ...run(w, 12, { mz: 1 })];
    expect(ev.some((e) => e.kind === "hurt")).toBe(false);
    expect(ev.some((e) => e.kind === "dodged")).toBe(true);
    expect(w.hero.hp).toBe(heroStats(w).hp);
    // 흘린 뒤의 공격도 반격 스킬로 나간다
    expect(run(w, 20, { attack: true }).find((e) => e.kind === "swing")).toMatchObject({ move: "counter" });
  });
  it("강인도가 다하면 흐트러지고, 그때 치명 스킬을 쓸 수 있다", () => {
    const { w, f } = face();
    // 흐트러지기 전에는 치명 스킬이 나가지 않는다
    expect(step(w, { ...NO_INPUT, fatal: true }).some((e) => e.kind === "swing")).toBe(false);
    f.poise = 5;
    const ev = run(w, 30, { attack: true });
    expect(ev.some((e) => e.kind === "broken")).toBe(true);
    expect(f.mode).toBe("broken");
    // 흐트러진 동안에는 더 아프게 맞는다 (속성흔의 강화가 끼지 않게 흔이 남지 않도록 해 둔다)
    w.traceGap.ether = 99999;
    w.hero.safe = 999;
    const hp = f.hp, out = [...step(w, { ...NO_INPUT, fatal: true }), ...run(w, FATAL.len + 40)];
    expect(out.find((e) => e.kind === "swing")).toMatchObject({ move: "fatal" });
    const hits = out.filter((e) => e.kind === "hit" && e.move === "fatal") as { dmg: number }[];
    expect(hits).toHaveLength(FATAL.hits.length);
    expect(hits[3].dmg).toBe(damage(FATAL.dmg[3], PRIMA.atk, foeStats(1).def, FOE.weak));
    expect(hp - f.hp).toBe(hits.reduce((a, e) => a + e.dmg, 0));
    // 마지막 타격이 흐트러짐을 끝내고 강인도가 다 찬다
    expect(out.some((e) => e.kind === "recovered")).toBe(true);
    expect(f.mode).not.toBe("broken");
    expect(f.poise).toBeGreaterThan(FOE.poise - 1);
  });
  it("흐트러짐은 저절로도 끝나고, 한동안 맞지 않으면 강인도가 되찬다", () => {
    const { w, f } = face();
    w.hero.safe = 99999;
    Object.assign(f, { mode: "broken", t: 0, poise: 0 });
    const ev = run(w, FOE.broken + 2);
    expect(ev.some((e) => e.kind === "recovered")).toBe(true);
    expect(f.poise).toBe(FOE.poise);
    f.poise = 50;
    f.calm = 0;
    run(w, FOE.calm + 100);
    expect(f.poise).toBeGreaterThan(55);
  });
  it("디솔루티오에 맞으면 용해된다: 불 피해가 이어지고 불의 속성흔이 남으며, 피해를 더 받는다", () => {
    const { w, f } = face();
    w.hero.safe = 99999;
    w.emitters = [];
    const ev = [...step(w, { ...NO_INPUT, skill: true }), ...run(w, SKILL.len + 4)];
    expect(ev.some((e) => e.kind === "melt")).toBe(true);
    expect(f.melt).toBeGreaterThan(0);
    const later = run(w, MELT.every * 3);
    expect(later.filter((e) => e.kind === "burn").length).toBeGreaterThanOrEqual(2);
    expect(later.find((e) => e.kind === "trace")).toMatchObject({ el: "fire" });
    Object.assign(f, { mode: "stun", t: 0, hold: 999 });
    // 용해된 동안은 방어력이 깎여 더 아프게 맞는다
    const hit = run(w, 20, { attack: true }).find((e) => e.kind === "hit" && e.foe) as { dmg: number };
    expect(hit.dmg).toBe(damage(COMBO[0].dmg[0], PRIMA.atk, foeStats(1).def * (1 - MELT.shred), w.hero.buffs.fire > 0 ? BUFF.fire : 1));
    expect(hit.dmg).toBeGreaterThan(damage(COMBO[0].dmg[0], PRIMA.atk, foeStats(1).def));
    run(w, MELT.ticks);
    expect(f.melt).toBe(0);
  });
  it("체력이 다하면 쓰러졌다가 제자리에서 다시 켜진다", () => {
    const { w, f } = face();
    f.hp = 5;
    const ev = run(w, 40, { attack: true });
    expect(ev.some((e) => e.kind === "foeDown")).toBe(true);
    expect(f.mode).toBe("down");
    let rose = false;
    for (let k = 0; k < FOE.down + 10 && !rose; k++) rose = step(w, NO_INPUT).some((e) => e.kind === "foeRise");
    expect(rose).toBe(true);
    expect(f.hp).toBe(foeHp(f));
    expect([f.x, f.z]).toEqual([f.homeX, f.homeZ]);
  });
  it("주인공이 쓰러지면 잠시 뒤 체력을 되찾고 일어난다", () => {
    const { w } = face();
    w.hero.hp = 3;
    const ev = run(w, 200);
    expect(ev.some((e) => e.kind === "down")).toBe(true);
    expect(ev.some((e) => e.kind === "revive")).toBe(true);
    expect(w.hero.hp).toBeGreaterThan(0);
  });
});

describe("레벨과 승급", () => {
  it("단계마다 최대 레벨이 10씩 오른다: 30, 40, 50, 60", () => {
    expect(STAGES.map((q) => q.cap)).toEqual([30, 40, 50, 60]);
    const w = createWorld();
    setLevel(w, 99);
    expect(w.grow.level).toBe(30);
    // 최대 레벨이 아니면 승급하지 못한다
    setLevel(w, 29);
    expect(ascend(w)).toHaveLength(0);
    setLevel(w, 30);
    expect(ascend(w)).toEqual([{ kind: "ascend", stage: 1 }]);
    setLevel(w, 99);
    expect(w.grow.level).toBe(40);
    ascend(w);
    setLevel(w, 99);
    ascend(w);
    setLevel(w, 99);
    expect(w.grow).toMatchObject({ level: 60, stage: 3 });
    // 루베도가 끝이다
    expect(ascend(w)).toHaveLength(0);
  });
  it("자리는 정해진 단계에서 열린다", () => {
    expect([0, 1, 2, 3].map((q) => unlocked(q, "burst"))).toEqual([false, true, true, true]);
    expect([0, 1, 2, 3].map((q) => unlocked(q, "skill2"))).toEqual([false, false, true, true]);
    expect([0, 1, 2, 3].map((q) => unlocked(q, "passive2"))).toEqual([false, false, false, true]);
    expect(unlocked(0, "skill1") && unlocked(0, "passive1") && unlocked(0, "fatal") && unlocked(0, "counter") && unlocked(0, "dash") && unlocked(0, "chain")).toBe(true);
  });
  it("경험치가 차면 레벨이 오르고, 최대 레벨에서는 멈춘다", () => {
    const w = createWorld();
    expect(gainXp(w, xpNeed(1) + xpNeed(2))).toEqual([{ kind: "levelUp", level: 2 }, { kind: "levelUp", level: 3 }]);
    gainXp(w, 1e9);
    expect(w.grow).toMatchObject({ level: 30, xp: 0 });
    // 훈련 기계를 쓰러뜨리면 경험치를 얻는다
    const v = createWorld(), f = v.foes[0];
    Object.assign(v.hero, { x: f.x - 1.2, z: f.z, yaw: -Math.PI / 2, safe: 99999 });
    f.hp = 5;
    expect(run(v, 30, { attack: true }).some((e) => e.kind === "levelUp")).toBe(true);
  });
  it("레벨이 오르면 능력치가 오르고, 같은 공격이 더 아프다", () => {
    expect(grown(PRIMA, 1)).toEqual(PRIMA);
    expect(grown(PRIMA, 21).atk).toBe(PRIMA.atk * 2);
    expect(grown(PRIMA, 60, 3).hp).toBeGreaterThan(PRIMA.hp * 4.5);
    const hit = (level: number) => {
      const w = createWorld(), f = w.foes[0];
      setLevel(w, level);
      Object.assign(w.hero, { x: f.x - 1.2, z: f.z, yaw: -Math.PI / 2, safe: 99999 });
      return (run(w, 12, { attack: true }).find((e) => e.kind === "hit" && e.foe) as { dmg: number }).dmg;
    };
    expect(hit(30)).toBeGreaterThan(hit(1) * 2);
    // 상대의 레벨이 오르면 덜 아프다
    const w = createWorld();
    setFoeLevel(w, 40);
    expect(w.foes[0].hp).toBe(foeStats(40).hp * SORTS.sword.hp);
    expect(damage(10, 100, foeStats(40).def)).toBeLessThan(damage(10, 100, foeStats(1).def));
  });
  it("승급하면 스킬이 강해진다: 용해가 길어지고, 픽사티오가 오래 굳히고, 루베도에서는 검에 속성이 깃든다", () => {
    const melt = (stage: number) => {
      const w = createWorld(), f = w.foes[0];
      w.grow.stage = stage;
      Object.assign(w.hero, { x: f.x - 1.4, z: f.z, yaw: -Math.PI / 2, safe: 99999 });
      step(w, { ...NO_INPUT, skill: true });
      run(w, SKILL.hits[0] + 1);
      return f.melt;
    };
    expect(melt(1)).toBeGreaterThan(melt(0) * 1.3);
    // 루베도: 속성흔을 흡수하면 기본기에 그 속성이 깃든다. 깃든 피해는 흔을 남기지 않는다 (남기면 흔 하나가 스스로를 끝없이 잇는다)
    const w = createWorld();
    w.grow.stage = 3;
    w.emitters = [];
    w.foes = [];
    Object.assign(w.hero, { x: 0, z: 0.4 });
    w.traces = [{ x: 0, z: 0.4, el: "air", life: TRACE.life }];
    const ev = run(w, 30, { attack: true });
    expect(w.hero.infuse).toBe("air");
    expect(ev.find((e) => e.kind === "hit")).toMatchObject({ el: "air" });
    expect(ev.some((e) => e.kind === "trace" && e.el === "air")).toBe(false);
  });
});

describe("스킬2와 버스트", () => {
  /** 최대 단계의 주인공과 60레벨의 기계가 마주 선다. 기계는 멈춰 있다. */
  const duel = () => {
    const w = createWorld();
    w.grow.stage = 3;
    setLevel(w, 60);
    setFoeLevel(w, 60);
    w.dummies = [];
    w.emitters = [];
    const f = w.foes[0];
    Object.assign(f, { mode: "stun", t: 0, hold: 99999 });
    Object.assign(w.hero, { x: f.x - 2.2, z: f.z, yaw: -Math.PI / 2, safe: 99999 });
    return { w, f };
  };
  it("스킬2는 치트리니타스에서, 버스트는 알베도에서 열린다", () => {
    const w = createWorld();
    w.hero.burst = BURST.max;
    expect(run(w, 3, { skill2: true }).some((e) => e.kind === "swing")).toBe(false);
    expect(run(w, 3, { burst: true }).some((e) => e.kind === "swing")).toBe(false);
    // 니그레도에서는 게이지도 차지 않는다
    w.hero.burst = 0;
    run(w, 40, { attack: true });
    expect(w.hero.burst).toBe(0);
    w.grow.stage = 1;
    w.hero.burst = BURST.max;
    expect(run(w, 3, { skill2: true }).some((e) => e.kind === "swing")).toBe(false);
    expect(run(w, 3, { burst: true }).some((e) => e.kind === "swing" && e.move === "burst")).toBe(true);
    const w2 = createWorld();
    w2.grow.stage = 2;
    expect(run(w2, 3, { skill2: true }).some((e) => e.kind === "swing" && e.move === "trans")).toBe(true);
  });
  it("트란스무타티오는 지닌 속성을 모두 태우고, 태운 만큼 아프다", () => {
    const hit = (buffs: Partial<Record<"fire" | "water" | "air" | "earth" | "ether", number>>) => {
      const { w, f } = duel();
      Object.assign(w.hero.buffs, buffs);
      // 불의 강화는 피해도 올리므로, 여기서는 불을 빼고 견준다
      step(w, { ...NO_INPUT, skill2: true });
      const ev = run(w, TRANS.hits[0] + 1);
      return { w, f, ev, dmg: (ev.find((e) => e.kind === "hit") as { dmg: number }).dmg };
    };
    const none = hit({}), two = hit({ water: 100, earth: 100 });
    expect(two.dmg / none.dmg).toBeCloseTo(1 + TRANS.per * 2, 1);
    expect(two.w.hero.buffs.water + two.w.hero.buffs.earth).toBe(0);
    expect(two.w.hero.cool2).toBeGreaterThan(0);
    // 태울 것이 없으면 에테르의 파동이다
    expect(none.ev.find((e) => e.kind === "wave")).toMatchObject({ el: "ether", els: [] });
    expect(two.ev.find((e) => e.kind === "wave")).toMatchObject({ els: ["water", "earth"] });
  });
  it("태운 속성마다 효과가 붙는다: 불은 용해, 물은 스킬1, 공기는 대시, 흙은 굳힘, 에테르는 버스트", () => {
    const { w, f } = duel();
    Object.assign(f, { mode: "chase", t: 0, rest: 9999 });
    Object.assign(w.hero.buffs, { fire: 100, water: 100, air: 100, earth: 100, ether: 100 });
    Object.assign(w.hero, { cool: 200, dashes: 0, burst: 0 });
    step(w, { ...NO_INPUT, skill2: true });
    const ev = run(w, TRANS.hits[0] + 1), wave = ev.find((e) => e.kind === "wave") as { reach: number };
    expect(f.melt).toBeGreaterThan(0);
    expect(w.hero.cool).toBe(0);
    expect(w.hero.dashes).toBe(DASH.charges);
    expect(wave.reach).toBeCloseTo(TRANS.reach + TRANS.far);
    expect(f.mode).toBe("stun");
    expect(f.hold).toBe(TRANS.hold);
    expect(w.hero.burst).toBeGreaterThanOrEqual(TRANS.ether);
  });
  it("지닌 속성이 있으면 버스트도 그 속성으로 바뀐다 (강화는 태우지 않는다)", () => {
    const fire = (buffs: Partial<Record<Element, number>>, infuse: Element | null = null) => {
      const { w, f } = duel();
      Object.assign(f, { mode: "chase", t: 0, rest: 9999, hp: 1e9 });
      for (const el of Object.keys(w.traceGap) as Element[]) w.traceGap[el] = 99999;
      Object.assign(w.hero.buffs, buffs);
      Object.assign(w.hero, { burst: BURST.max, infuse, cool: 200, cool2: 200, dashes: 0 });
      // 타격마다 잠깐 멈추므로 틱을 세지 않고 마지막 폭발이 날 때까지 돌린다
      const ev = run(w, 2, { burst: true });
      for (let k = 0; k < 300 && !ev.some((e) => e.kind === "erupt" && e.last); k++) ev.push(...run(w, 1));
      return { w, f, ev };
    };
    // 지닌 것이 없으면 에테르다
    const plain = fire({});
    expect(plain.w.hero.tone).toBe("ether");
    expect(plain.ev.filter((e) => e.kind === "erupt").every((e) => e.kind === "erupt" && e.el === "ether")).toBe(true);
    expect(plain.f.melt).toBe(0);
    // 불: 기둥과 피해가 불이 되고, 마지막 폭발이 용해를 건다. 강화는 남는다
    const hot = fire({ fire: 400 });
    expect(hot.ev.filter((e) => e.kind === "erupt").every((e) => e.kind === "erupt" && e.el === "fire")).toBe(true);
    expect(hot.ev.filter((e) => e.kind === "hit").every((e) => e.kind === "hit" && e.el === "fire")).toBe(true);
    expect(hot.f.melt).toBeGreaterThan(0);
    expect(hot.w.hero.buffs.fire).toBeGreaterThan(0);
    // 흙: 마지막 폭발이 굳힌다
    const hard = fire({ earth: 400 });
    expect(hard.f.mode).toBe("stun");
    expect(hard.f.hold).toBe(TRANS.hold);
    // 물: 두 스킬을 곧바로 다시 쓸 수 있다. 공기: 대시가 차고 더 멀리 솟는다
    expect(fire({ water: 400 }).w.hero).toMatchObject({ cool: 0, cool2: 0 });
    const wind = fire({ air: 400 }), reach = (r: { ev: Event[] }) => Math.max(...r.ev.filter((e) => e.kind === "erupt").map((e) => (e.kind === "erupt" ? Math.hypot(e.x, e.z - 3.5) : 0)));
    expect(wind.w.hero.dashes).toBe(DASH.charges);
    expect(reach(wind)).toBeGreaterThan(reach(plain));
    // 여럿을 지녔으면 마지막에 흡수한 것을 따른다
    expect(fire({ fire: 400, earth: 400 }, "earth").w.hero.tone).toBe("earth");
  });
  it("버스트의 게이지는 때리고, 받아치고, 속성흔을 흡수하면 찬다", () => {
    const { w } = duel();
    run(w, COMBO[0].hits[0] + 2, { attack: true });
    expect(w.hero.burst).toBeCloseTo(BURST.gain.hit);
    const before = w.hero.burst;
    w.traces = [{ x: w.hero.x, z: w.hero.z, el: "ether", life: TRACE.life }];
    step(w, NO_INPUT);
    expect(w.hero.burst).toBeCloseTo(before + BURST.gain.ether);
    // 다 차지 않으면 나가지 않는다
    expect(run(w, 20, { burst: true }).some((e) => e.kind === "swing" && e.move === "burst")).toBe(false);
  });
  it("프로이엑티오는 게이지를 다 쓰고, 네 번 닿고, 쓰는 동안은 맞지 않는다", () => {
    const { w, f } = duel();
    w.hero.burst = BURST.max;
    w.hero.safe = 0;
    // 에테르의 속성흔이 남으면 흡수해서 게이지가 찬다. 여기서는 남지 않게 한다
    w.traceGap.ether = 99999;
    const hp = f.hp, ev = [...run(w, 2, { burst: true }), ...run(w, BURST.len + 30)];
    expect(w.hero.burst).toBe(0);
    expect(ev.filter((e) => e.kind === "hit" && e.move === "burst").length).toBe(BURST.hits.length);
    expect(ev.filter((e) => e.kind === "erupt").length).toBe(BURST.hits.length);
    expect(hp - f.hp).toBeGreaterThan(0);
    expect(w.hero.mode).toBe("free");
    // 버스트 자신은 게이지를 채우지 않는다
    expect(w.hero.burst).toBe(0);
  });
  it("프로이엑티오의 마지막 타격은 용해를 터뜨려 더 아프다", () => {
    const last = (melt: number) => {
      const { w, f } = duel();
      // 굳어 있는 것도 터지는 상태다. 여기서는 용해만 본다
      Object.assign(f, { mode: "chase", t: 0, rest: 99999, melt, burn: 1 });
      w.hero.burst = BURST.max;
      const ev = [...run(w, 2, { burst: true }), ...run(w, BURST.len)];
      const hits = ev.filter((e) => e.kind === "hit") as { dmg: number }[];
      return { dmg: hits[hits.length - 1].dmg, f, ev };
    };
    const plain = last(0), molten = last(9999);
    // 용해의 방어력 감소(45%)에 더해 터뜨린 만큼(루베도 60%) 더 아프다
    expect(molten.dmg / plain.dmg).toBeGreaterThan(1.6);
    expect(molten.f.melt).toBe(0);
    expect(molten.ev.some((e) => e.kind === "detonate")).toBe(true);
    expect(plain.ev.some((e) => e.kind === "detonate")).toBe(false);
  });
});

describe("무기 스킬과 무기의 성장", () => {
  /** 최대 단계의 주인공이 최대로 기른 무기를 들고, 앞으로 dist칸 떨어진 60레벨의 기계를 본다. 기계는 서 있기만 한다. */
  const field = (dist = 4) => {
    const w = createWorld();
    w.grow.stage = 3;
    setLevel(w, 60);
    w.arms.prima = { level: 60, stage: 3 };
    setFoeLevel(w, 60);
    w.dummies = [];
    w.emitters = [];
    for (const el of Object.keys(w.traceGap) as Element[]) w.traceGap[el] = 99999;
    const f = w.foes[0];
    Object.assign(f, { mode: "stun", t: 0, hold: 99999, hp: 1e9 });
    Object.assign(w.hero, { x: f.x - dist, z: f.z, yaw: -Math.PI / 2, safe: 99999 });
    return { w, f };
  };
  /** 조작을 한 번 넣고, 그 일이 일어날 때까지 돌린다 (타격마다 잠깐 멈추므로 틱을 세지 않는다). */
  const until = (w: ReturnType<typeof createWorld>, i: Partial<Input>, kind: Event["kind"]): Event[] => {
    const ev = run(w, 2, i);
    for (let k = 0; k < 200 && !ev.some((e) => e.kind === kind); k++) ev.push(...run(w, 1));
    return ev;
  };
  it("공격력은 캐릭터의 몫과 무기의 몫을 더한 것이고, 둘 다 다 기르면 490이다", () => {
    const { w } = field();
    expect(heroStats(w).atk).toBe(490);
    expect(armAtk(60, 3)).toBe(196);
    // 무기만 처음으로 돌리면 그 몫만큼 빠진다. 체력과 방어력은 무기와 상관없다
    const full = heroStats(w);
    w.arms.prima = { level: 1, stage: 0 };
    expect(heroStats(w)).toMatchObject({ atk: full.atk - 196 + armAtk(1, 0), hp: full.hp, def: full.def });
    expect(armAtk(1, 0)).toBe(40);
  });
  it("무기는 단계마다의 최대 레벨까지만 자라고, 승급은 최대 레벨만 올린다", () => {
    const w = createWorld();
    setArmLevel(w, 99);
    expect(w.arms.prima).toEqual({ level: 30, stage: 0 });
    setArmLevel(w, 29);
    expect(ascendArm(w)).toEqual([]);
    setArmLevel(w, 30);
    expect(ascendArm(w)).toEqual([{ kind: "armAscend", stage: 1 }]);
    expect(armCap(w.arms.prima.stage)).toBe(40);
    for (let k = 0; k < 5; k++) (setArmLevel(w, 99), ascendArm(w));
    expect(w.arms.prima).toEqual({ level: 60, stage: 3 });
    // 무기의 승급은 스킬을 열지 않는다 (캐릭터의 단계가 그대로다)
    expect(w.grow.stage).toBe(0);
    expect(unlocked(w.grow.stage, "burst")).toBe(false);
  });
  it("솔베: 칼날의 조각이 앞의 첫 상대에게 날아가 박히고, 그 상대를 따라다닌다", () => {
    const { w, f } = field(), from = w.hero.x;
    const ev = until(w, { weapon: true }, "solve"), hit = ev.find((e) => e.kind === "hit");
    expect(ev.find((e) => e.kind === "solve")).toMatchObject({ on: 0, el: "ether", x: f.x, z: f.z });
    expect(hit).toMatchObject({ move: "solve", el: "ether" });
    expect(w.shard).toMatchObject({ on: 0, el: "ether" });
    expect(w.hero.cool3).toBeGreaterThan(SOLVE.cool - 40);
    // 주인공은 다가가지 않는다 (멀리서 거는 스킬이다)
    expect(w.hero.x).toBeCloseTo(from, 5);
    // 상대가 움직이면 조각도 따라간다
    f.x += 1.5;
    run(w, 1);
    expect(w.shard).toMatchObject({ x: f.x, z: f.z });
  });
  it("솔베는 길 위의 첫 상대에게만 박히고, 맞은 것이 없으면 닿는 거리의 끝 바닥에 박힌다", () => {
    const { w, f } = field(5);
    w.dummies = [{ x: w.hero.x + 2, z: w.hero.z, r: 0.24, flinch: 0, pushX: 0, pushZ: 0, power: 1, hits: 0 }];
    const hp = f.hp;
    until(w, { weapon: true }, "solve");
    expect(w.shard!.on).toBe(0);
    expect(w.dummies[0].hits).toBe(1);
    expect(f.hp).toBe(hp);
    // 아무도 없는 쪽으로 쏘면 바닥에 박힌다
    const lone = field();
    lone.w.hero.yaw = Math.PI / 2;
    const ev = until(lone.w, { weapon: true }, "solve");
    expect(ev.some((e) => e.kind === "hit")).toBe(false);
    expect(lone.w.shard).toMatchObject({ on: -1 });
    expect(Math.hypot(lone.w.shard!.x - lone.w.hero.x, lone.w.shard!.z - lone.w.hero.z)).toBeCloseTo(SOLVE.reach, 1);
  });
  it("코아굴라: 조각이 돌아오며 박혀 있던 상대를 베고 끌어온다. 속성흔은 건드리지 않는다", () => {
    const { w, f } = field();
    until(w, { weapon: true }, "solve");
    run(w, SOLVE.len);
    const hp = f.hp, far = f.x - w.hero.x;
    // 조각이 돌아오는 길 위에 속성흔을 하나 둔다 (패시브가 끌어오는 거리의 바깥이다)
    const { w: far6, f: f6 } = field(6);
    until(far6, { weapon: true }, "solve");
    run(far6, SOLVE.len);
    far6.traces = [{ x: far6.hero.x + 5, z: far6.hero.z + 0.2, el: "fire", life: 999 }];
    until(far6, { weapon: true }, "coagula");
    expect(far6.traces.find((t) => t.el === "fire")).toMatchObject({ x: far6.hero.x + 5 });
    expect(far6.hero.buffs.fire).toBe(0);
    expect(f6.hp).toBeLessThan(1e9);
    const ev = until(w, { weapon: true }, "coagula");
    expect(ev.find((e) => e.kind === "coagula")).toMatchObject({ cut: true, el: "ether" });
    expect(ev.find((e) => e.kind === "hit")).toMatchObject({ move: "coagula", heavy: true });
    expect(f.hp).toBeLessThan(hp);
    expect(w.shard).toBeNull();
    // 끌려왔다 (미끄러져 온다. 정해진 만큼, 주인공의 코앞은 넘지 않는다)
    f.hold = 99999;
    run(w, 20);
    expect(far - (f.x - w.hero.x)).toBeGreaterThan(1);
    expect(f.x - w.hero.x).toBeGreaterThan(1.2);
    // 2단이 1단보다 아프다
    const dmg = (kind: string) => (ev.concat(evSolve).find((e) => e.kind === "hit" && e.move === kind) as { dmg: number }).dmg, evSolve = until(field().w, { weapon: true }, "solve");
    expect(dmg("coagula")).toBeGreaterThan(dmg("solve"));
  });
  it("솔베는 닿는 거리 안의 거의 정면에 있는 상대를 스스로 향한다", () => {
    // 칼이 닿는 거리 밖, 조금 비껴 선 상대
    const { w, f } = field(5);
    w.hero.yaw += 0.3;
    until(w, { weapon: true }, "solve");
    expect(w.shard).toMatchObject({ on: w.dummies.length });
    expect(f.hp).toBeLessThan(1e9);
    // 크게 비껴 있으면 향하지 않는다 (보는 쪽의 바닥에 박힌다)
    const wide = field(5);
    wide.w.hero.yaw += 1.2;
    until(wide.w, { weapon: true }, "solve");
    expect(wide.w.shard).toMatchObject({ on: -1 });
  });
  it("되모으지 않으면 때가 다해 베지 않고 돌아온다. 다시 쓰려면 기다려야 한다", () => {
    const { w, f } = field();
    until(w, { weapon: true }, "solve");
    const hp = f.hp, ev = run(w, SOLVE.stay + 2);
    expect(ev.find((e) => e.kind === "coagula")).toMatchObject({ cut: false });
    expect(f.hp).toBe(hp);
    expect(w.shard).toBeNull();
    // 아직 다시 쓸 수 없다
    expect(w.hero.cool3).toBeGreaterThan(0);
    expect(run(w, 10, { weapon: true }).some((e) => e.kind === "swing")).toBe(false);
    w.hero.cool3 = 0;
    expect(run(w, 3, { weapon: true }).some((e) => e.kind === "swing" && e.move === "solve")).toBe(true);
  });
  it("조각의 속성은 든 사람의 속성이고, 검에 속성이 깃들어 있으면 그 속성이다. 지구에서는 쓰지 못한다", () => {
    const { w } = field();
    Object.assign(w.hero, { infuse: "fire" });
    w.hero.buffs.fire = 9999;
    const ev = until(w, { weapon: true }, "solve");
    expect(ev.find((e) => e.kind === "hit")).toMatchObject({ el: "fire" });
    expect(w.shard!.el).toBe("fire");
    // 깃든 속성을 빌려 낸 피해는 속성흔을 남기지 않는다 (제 속성인 에테르로 낸 피해는 남긴다)
    for (const el of Object.keys(w.traceGap) as Element[]) w.traceGap[el] = 0;
    run(w, SOLVE.len);
    expect(until(w, { weapon: true }, "coagula").some((e) => e.kind === "trace")).toBe(false);
    const own = field();
    for (const el of Object.keys(own.w.traceGap) as Element[]) own.w.traceGap[el] = 0;
    expect(until(own.w, { weapon: true }, "solve").find((e) => e.kind === "trace")).toMatchObject({ el: "ether" });
    // 다른 곳으로 넘어가면 조각은 거둬진다
    travel(w, "district");
    expect(w.shard).toBeNull();
    w.hero.cool3 = 0;
    expect(run(w, 10, { weapon: true }).some((e) => e.kind === "swing")).toBe(false);
  });
});

describe("본부 지구", () => {
  it("훈련장의 문 앞에서 쓰면 지구의 훈련동 앞으로 나가고, 그 문으로 다시 들어온다", () => {
    const w = createWorld();
    expect(run(w, 2, { use: true }).some((e) => e.kind === "enter")).toBe(false);
    Object.assign(w.hero, { x: EXIT.x, z: EXIT.z - 0.8 });
    expect(doorNear(w)?.to).toBe("district");
    const ev = run(w, 1, { use: true });
    expect(ev).toContainEqual({ kind: "enter", zone: "district" });
    expect(w.zone).toBe("district");
    expect(w.hero.x).toBeCloseTo(ARRIVE.x);
    expect(w.bounds).toEqual(DISTRICT_BOUNDS);
    expect(w.blocks).toBe(DISTRICT_BLOCKS);
    // 나온 자리에서 조금 돌아가면 훈련동의 문이다
    const d = doorSpot(BUILDINGS[1], 1.1);
    Object.assign(w.hero, { x: d.x, z: d.z, y: CURB });
    expect(doorNear(w)).toMatchObject({ id: "training", to: "hall" });
    run(w, 1, { use: true });
    expect(w.zone).toBe("hall");
    expect(w.hero.z).toBeCloseTo(ENTER.z);
  });
  it("지구에서는 검을 꺼내지 못하고, 훈련 기계도 움직이지 않는다", () => {
    const w = createWorld();
    travel(w, "district");
    const ev = [...run(w, 20, { attack: true }), ...run(w, 3, { skill: true }), ...run(w, 3, { parry: true }), ...run(w, 3, { heavy: true })];
    expect(ev.some((e) => e.kind === "swing" || e.kind === "draw" || e.kind === "parry")).toBe(false);
    expect(w.hero.mode).toBe("free");
    expect(w.hero.armed).toBe(0);
    const f = { ...w.foes[0] };
    run(w, 60);
    expect(w.foes[0]).toMatchObject({ x: f.x, z: f.z, mode: "idle" });
    // 대시와 뛰어오르기는 된다
    expect(run(w, 2, { dodge: true, mz: 1 }).some((e) => e.kind === "dash")).toBe(true);
  });
  it("싸우다 나가면 검이 걷히고 표적도 속성흔도 걷힌다", () => {
    const w = createWorld();
    run(w, 3, { attack: true });
    w.lock = 0;
    w.traces = [{ x: 5, z: 5, el: "fire", life: 100 }];
    const ev = travel(w, "district");
    expect(ev.some((e) => e.kind === "sheathe")).toBe(true);
    expect(w.hero).toMatchObject({ mode: "free", armed: 0 });
    expect(w.lock).toBe(-1);
    expect(w.traces.length).toBe(0);
  });
  it("아직 들어갈 수 없는 문은 까닭을 알리고, 경계의 선은 넘지 못한다", () => {
    const w = createWorld();
    travel(w, "district");
    const d = doorSpot(BUILDINGS[0], 1.1);
    Object.assign(w.hero, { x: d.x, z: d.z, y: CURB + TERRACE.rise });
    expect(run(w, 1, { use: true }).find((e) => e.kind === "closed")).toMatchObject({ name: "지휘동" });
    expect(w.zone).toBe("district");
    // 동쪽 큰길로 달려 나가 본다
    Object.assign(w.hero, { x: HX - 12, z: (STREET.z0 + STREET.z1) / 2, y: 0 });
    const ev = run(w, TICK_HZ * 6, { mx: 1, run: true });
    expect(w.hero.x).toBeLessThanOrEqual(DISTRICT_BOUNDS.x1);
    expect(ev.filter((e) => e.kind === "turnback").length).toBeGreaterThanOrEqual(1);
    expect(ev.filter((e) => e.kind === "turnback").length).toBeLessThanOrEqual(3);
  });
  it("찻길에서 인도로, 낮은 단으로 걸어서 오르내리고, 건물과 나무는 지나가지 못한다", () => {
    const w = createWorld();
    travel(w, "district");
    // 찻길에서 인도로 올라선다 (턱의 높이만큼)
    Object.assign(w.hero, { x: 10, z: (STREET.z0 + STREET.z1) / 2, y: 0, yaw: 0 });
    let ev = run(w, TICK_HZ * 3, { mz: -1 });
    expect(w.hero.y).toBeCloseTo(CURB);
    expect(ev.some((e) => e.kind === "land" || e.kind === "jump")).toBe(false);
    // 광장의 남쪽에서 북쪽으로 걸어 오르고, 건너편으로 내려선다
    Object.assign(w.hero, { x: PLAZA.x + 3, z: PLAZA.z + PLAZA.half + 1.5, y: CURB, yaw: 0 });
    ev = run(w, TICK_HZ * 2, { mz: -1 });
    expect(w.hero.y).toBeCloseTo(CURB + PLAZA.rise);
    expect(ev.some((e) => e.kind === "land" || e.kind === "jump")).toBe(false);
    run(w, TICK_HZ * 3.5, { mz: -1 });
    expect(w.hero.y).toBeCloseTo(CURB);
    expect(w.hero.air).toBe(false);
    // 지휘동의 계단: 세 단을 디뎌 단 위에 선다
    Object.assign(w.hero, { x: TERRACE.x + 2.7, z: TERRACE.z + TERRACE.hd + 3, y: CURB });
    run(w, TICK_HZ * 2, { mz: -1 });
    expect(w.hero.y).toBeCloseTo(CURB + TERRACE.rise);
    // 지휘동의 벽에 막힌다
    run(w, TICK_HZ * 3, { mz: -1, run: true });
    expect(w.hero.z).toBeGreaterThan(BUILDINGS[0].parts[0].z + BUILDINGS[0].parts[0].hd);
    // 나무의 줄기에 막힌다
    const t = TREES[0];
    Object.assign(w.hero, { x: t.x, z: t.z + 3, y: CURB, yaw: 0 });
    run(w, TICK_HZ * 3, { mz: -1 });
    expect(Math.hypot(w.hero.x - t.x, w.hero.z - t.z)).toBeGreaterThan(0.2);
  });
  it("하루는 실제 72분이고, 어디에 있든 시각이 흐른다", () => {
    const w = createWorld(), t0 = w.clock;
    run(w, TICK_HZ * 60 * 3);
    expect(w.clock - t0).toBeCloseTo((24 / DAY_MINUTES) * 3, 3);
    travel(w, "district");
    w.clock = 23.99;
    run(w, TICK_HZ * 60);
    expect(w.clock).toBeGreaterThanOrEqual(0);
    expect(w.clock).toBeLessThan(1);
  });
  it("배치가 어긋나지 않는다: 문 앞이 트여 있고, 소품이 건물이나 길이나 서로에게 겹치지 않는다", () => {
    const parts = BUILDINGS.flatMap((b) => b.parts), inPart = (x: number, z: number, m: number) => parts.some((p) => Math.abs(x - p.x) < p.hw + m && Math.abs(z - p.z) < p.hd + m);
    const onLot = (x: number, z: number) => LOTS.some((l) => x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1), onPaved = (x: number, z: number, m: number) => PAVED.some((p) => x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m);
    // 문 앞에는 높은 덩어리가 없다
    for (const d of [...DISTRICT_DOORS, { ...ARRIVE, name: "도착" }]) expect(DISTRICT_BLOCKS.some((b) => b.top > 0.9 && Math.abs(d.x - b.x) < b.hw + 0.2 && Math.abs(d.z - b.z) < b.hd + 0.2), d.name).toBe(false);
    // 터는 서로 겹치지 않는다 (찻길은 그 사이에 남은 자리다)
    for (const a of LOTS) for (const b of LOTS) if (a !== b) expect(a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0, `${a.id}/${b.id}`).toBe(false);
    // 건물은 터 안에, 서로 겹치지 않게 선다 (한 건물의 덩어리끼리는 맞닿는다)
    for (const b of BUILDINGS) for (const p of b.parts) expect(onLot(p.x - p.hw + 0.1, p.z - p.hd + 0.1) && onLot(p.x + p.hw - 0.1, p.z + p.hd - 0.1), b.name).toBe(true);
    for (const a of BUILDINGS) for (const b of BUILDINGS) if (a !== b) for (const p of a.parts) for (const q of b.parts) expect(Math.abs(p.x - q.x) < p.hw + q.hw && Math.abs(p.z - q.z) < p.hd + q.hd, `${a.name}/${b.name}`).toBe(false);
    // 소품은 모두 터 위에 있고, 건물에 박히지 않고, 서로 떨어져 있다
    const all = [...TREES.map((t) => ({ ...t, r: 0.6, n: "나무" })), ...LAMPS.map((t) => ({ ...t, r: 0.3, n: "가로등" })), ...BENCHES.map((t) => ({ ...t, r: 0.6, n: "벤치" })), ...PLANTERS.map((t) => ({ ...t, r: 0.6, n: "화분" })), ...HEDGES.map((t) => ({ ...t, r: 0.4, n: "울타리" })), ...SIGNS.map((t) => ({ ...t, r: 0.3, n: "단말기" }))];
    for (const a of all) {
      expect(onLot(a.x, a.z), `${a.n} ${a.x},${a.z}`).toBe(true);
      expect(inPart(a.x, a.z, 0.1), `${a.n} ${a.x},${a.z}`).toBe(false);
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) >= all[i].r + all[j].r - 1e-6, `${all[i].n}/${all[j].n} ${all[i].x},${all[i].z}`).toBe(true);
    // 나무와 울타리는 포장한 바닥에 서지 않는다
    for (const t of TREES) expect(onPaved(t.x, t.z, 0.8), `나무 ${t.x},${t.z}`).toBe(false);
    for (const h of HEDGES) expect(onPaved(h.x, h.z, 0.3), `울타리 ${h.x},${h.z}`).toBe(false);
    // 길은 끊기지 않는다: 터마다 포장한 바닥이 모두 이어져 있고(맞닿거나 겹친다), 건물의 문은 포장한 바닥에 닿는다
    const touch = (a: (typeof PAVED)[number], b: (typeof PAVED)[number]) => a.x0 <= b.x1 + 0.01 && a.x1 >= b.x0 - 0.01 && a.z0 <= b.z1 + 0.01 && a.z1 >= b.z0 - 0.01;
    for (const lot of LOTS.slice(0, 3)) {
      const mine = PAVED.filter((p) => p.x0 >= lot.x0 - 0.01 && p.x1 <= lot.x1 + 0.01 && p.z0 >= lot.z0 - 0.01 && p.z1 <= lot.z1 + 0.01), seen = new Set([mine[0]]), queue = [mine[0]];
      while (queue.length) {
        const cur = queue.shift()!;
        for (const q of mine) if (!seen.has(q) && touch(cur, q)) (seen.add(q), queue.push(q));
      }
      expect(mine.filter((p) => !seen.has(p)).map((p) => `${p.kind} ${p.x0},${p.z0}`), lot.id).toEqual([]);
    }
    for (const b of BUILDINGS) {
      const d = doorSpot(b, 0.4);
      expect(onPaved(d.x, d.z, 0.05) || b.id === "command", `${b.name}의 문`).toBe(true);
    }
    // 나무의 잎은 건물의 벽에 박히지 않는다 (잎의 덩어리는 줄기에서 CROWN×크기만큼 퍼진다)
    for (const t of TREES) expect(inPart(t.x, t.z, CROWN * t.s), `나무의 잎 ${t.x},${t.z}`).toBe(false);
    // 화분은 차양을 받친 기둥과 겹치지 않는다
    for (const p of PLANTERS) for (const b of DISTRICT_BLOCKS) if (b.hw < 0.3 && b.top > 2 && b.top < 3.5) expect(Math.abs(p.x - b.x) < 0.55 + b.hw && Math.abs(p.z - b.z) < 0.55 + b.hd, `화분과 기둥 ${p.x},${p.z}`).toBe(false);
    expect(TREES.length).toBeGreaterThan(28);
    expect(LAMPS.length).toBeGreaterThan(20);
    // 작은 캠퍼스다: 끝에서 끝까지 달려서 이십 초가 걸리지 않는다
    expect((HX * 2) / MOVE.run).toBeLessThan(20);
  });
});

describe("교대와 르네", () => {
  /** 기계 앞에 선다. 기계는 가만히 있게 해 둔다 (rest가 길다). */
  const near = (who: "prima" | "rene" = "rene") => {
    const w = createWorld(), f = w.foes[0];
    w.dummies = [];
    Object.assign(w.hero, { x: f.x - 1.6, z: f.z, yaw: -Math.PI / 2, safe: 99999 });
    Object.assign(f, { mode: "idle", rest: 99999 });
    w.traceGap.earth = w.traceGap.ether = 99999;
    if (who === "rene") step(w, { ...NO_INPUT, swap: 2 });
    w.swapCool = 0;
    return { w, f };
  };
  it("숫자 글쇠로 그 자리의 사람이 나오고, 물러난 사람의 체력과 스킬 시간은 간직된다", () => {
    const w = createWorld(), h = w.hero;
    Object.assign(h, { hp: 300, cool: 200, burst: 40 });
    const ev = step(w, { ...NO_INPUT, swap: 2 });
    expect(ev.find((e) => e.kind === "swap")).toMatchObject({ who: "rene", from: "prima", chain: false, guard: false });
    expect(h.who).toBe("rene");
    expect(h.hp).toBe(heroStats(w, "rene").hp);
    expect(h.cool).toBe(0);
    expect(h.burst).toBe(0);
    // 같은 사람을 다시 부르거나, 빈 자리를 부르거나, 쉬는 시간 안에 부르면 바뀌지 않는다
    expect(run(w, 3, { swap: 1 }).some((e) => e.kind === "swap")).toBe(false);
    run(w, SWAP.cool);
    expect(step(w, { ...NO_INPUT, swap: 2 }).some((e) => e.kind === "swap")).toBe(false);
    expect(step(w, { ...NO_INPUT, swap: 3 }).some((e) => e.kind === "swap")).toBe(false);
    expect(step(w, { ...NO_INPUT, swap: 1 }).some((e) => e.kind === "swap")).toBe(true);
    expect(h.who).toBe("prima");
    expect(h.hp).toBe(300);
    expect(h.burst).toBe(40);
    // 물러나 있는 동안에도 스킬은 다시 차올랐다
    expect(h.cool).toBeLessThan(200 - SWAP.cool);
    expect(h.cool).toBeGreaterThan(200 - SWAP.cool - 10);
  });
  it("르네의 능력치와 기본기는 르네의 것이다: 네 번을 잇고, 무기 스킬은 없다", () => {
    const { w, f } = near();
    expect(heroStats(w).hp).toBeGreaterThan(heroStats(w, "prima").hp);
    const hp = f.hp, ev = run(w, 200, { attack: true });
    const swings = ev.filter((e) => e.kind === "swing") as { n: number }[];
    expect(swings.slice(0, 5).map((e) => e.n)).toEqual([0, 1, 2, 3, 0]);
    const first = ev.find((e) => e.kind === "hit") as { dmg: number };
    expect(first.dmg).toBe(damage(RENE.COMBO[0].dmg[0], heroStats(w).atk, foeStats(1).def, 1));
    expect(f.hp).toBeLessThan(hp);
    expect(run(w, 5, { weapon: true }).some((e) => e.kind === "swing" && e.move === "solve")).toBe(false);
  });
  it("르네의 무기 스킬은 플랑베르주의 것이다: 돌진해 꿰뚫고, 균열을 쌓지 않고, 승급 없이도 쓴다", () => {
    const { w, f } = near();
    w.hero.x -= 2.5;
    expect(w.grow.stage).toBe(0);
    const ev = [...step(w, { ...NO_INPUT, weapon: true }), ...run(w, RENE.LANCE.len)];
    expect(ev.find((e) => e.kind === "swing")).toMatchObject({ move: "lance" });
    const hits = ev.filter((e) => e.kind === "hit") as { move: string; el: string; dmg: number }[];
    expect(hits).toHaveLength(2);
    expect(hits[0]).toMatchObject({ move: "lance", el: "earth" });
    expect(hits[0].dmg).toBe(damage(RENE.LANCE.dmg[0], heroStats(w).atk, foeStats(1).def, 1));
    expect(f.crack).toBe(0);
    expect(w.hero.cool3).toBeGreaterThan(RENE.LANCE.cool - RENE.LANCE.len - 20);
    // 다시 쓰기까지는 나가지 않는다
    expect(run(w, 5, { weapon: true }).some((e) => e.kind === "swing")).toBe(false);
  });
  it("무기는 사람마다 따로 자란다", () => {
    const w = createWorld();
    setArmLevel(w, 30);
    expect(w.arms).toEqual({ prima: { level: 30, stage: 0 }, rene: { level: 1, stage: 0 } });
    const before = heroStats(w, "rene").atk;
    step(w, { ...NO_INPUT, swap: 2 });
    expect(heroStats(w).atk).toBe(before);
    setArmLevel(w, 30);
    expect(w.arms.rene.level).toBe(30);
    expect(heroStats(w).atk).toBeGreaterThan(before);
    expect(ascendArm(w).some((e) => e.kind === "armAscend")).toBe(true);
    expect(w.arms).toEqual({ prima: { level: 30, stage: 0 }, rene: { level: 30, stage: 1 } });
  });
  it("르네의 밀어차기는 상대를 멀리 밀어내고, 벽에 부딪히면 강인도를 더 깎고 굳힌다", () => {
    const kick = (wall: boolean) => {
      const { w, f } = near();
      setLevel(w, 60);
      for (let k = 0; k < 4; k++) (setLevel(w, 60), ascend(w));
      // 벽을 등진 상대와, 뒤가 트인 상대
      if (wall) (Object.assign(f, { x: w.bounds.x1 - 1.2, z: 0, homeX: w.bounds.x1 - 1.2 }), Object.assign(w.hero, { x: w.bounds.x1 - 2.8, z: 0 }));
      // (기계의 구역 안에서 찬다. 구역 밖이면 기계가 제자리로 돌아가려 해서 거리가 어긋난다)
      else (Object.assign(f, { x: 4, z: 2 }), Object.assign(w.hero, { x: 2.4, z: 2 }));
      // (밀려난 뒤에는 기계가 다시 다가오므로, 가장 멀리 간 데를 잰다. 강인도는 맞은 직후의 것을 잰다)
      const x0 = f.x, ev = step(w, { ...NO_INPUT, skill2: true });
      let far = 0, poise = FOE.poise;
      for (let k = 0; k < RENE.TRANS.len; k++) (ev.push(...step(w, NO_INPUT)), (far = Math.max(far, f.x - x0)), (poise = Math.min(poise, f.poise)));
      return { w, f, ev, moved: far, poise };
    };
    const open = kick(false);
    expect(open.ev.find((e) => e.kind === "swing")).toMatchObject({ move: "trans" });
    expect(open.ev.find((e) => e.kind === "hit")).toMatchObject({ move: "trans", el: "earth", heavy: true });
    expect(open.moved).toBeGreaterThan(RENE.TRANS.push - 0.3);
    expect(open.moved).toBeLessThanOrEqual(RENE.TRANS.push + 0.01);
    expect(open.ev.some((e) => e.kind === "crash")).toBe(false);
    expect(open.f.crack).toBe(1);
    expect(FOE.poise - open.poise).toBeCloseTo(RENE.TRANS.poise[0], 3);
    const shut = kick(true);
    expect(shut.ev.some((e) => e.kind === "crash")).toBe(true);
    expect(shut.moved).toBeLessThan(1.3);
    expect(shut.f.crack).toBe(2);
    expect(shut.f.mode).toBe("stun");
    expect(FOE.poise - shut.poise).toBeCloseTo(RENE.TRANS.poise[0] + RENE.TRANS.crash * (1 + CRACK.per), 3);
  });
  it("르네의 강공격은 누르는 동안 모으고, 번쩍일 때 떼면 강인도를 더 깎고 균열을 둘 쌓는다", () => {
    const blow = (hold: number) => {
      const { w, f } = near();
      const ev = [...step(w, { ...NO_INPUT, heavy: true, heavyHeld: true }), ...run(w, hold - 1, { heavyHeld: true }), ...run(w, RENE.HEAVY.len)];
      return { w, f, ev };
    };
    // 곧바로 떼면 조금 모으다 나간다
    const quick = blow(1);
    expect(quick.ev.some((e) => e.kind === "charge")).toBe(true);
    expect(quick.ev.some((e) => e.kind === "exact")).toBe(false);
    expect(quick.ev.find((e) => e.kind === "hit")).toMatchObject({ move: "heavy", heavy: true });
    expect(quick.f.crack).toBe(1);
    // 번쩍이는 때에 떼면 때를 맞춘 일격이다
    const exact = blow(RENE.HEAVY.flash);
    expect(exact.ev.some((e) => e.kind === "flash")).toBe(true);
    expect(exact.ev.some((e) => e.kind === "exact")).toBe(true);
    expect(exact.f.crack).toBe(2);
    expect(FOE.poise - exact.f.poise).toBeCloseTo((FOE.poise - quick.f.poise) * RENE.HEAVY.exact, 3);
    // 끝까지 누르고 있으면 저절로 나가고, 때를 놓친 것이다
    const late = blow(RENE.HEAVY.hold + 5);
    expect(late.ev.some((e) => e.kind === "exact")).toBe(false);
    expect(late.ev.some((e) => e.kind === "hit")).toBe(true);
    // 모으는 중에도 대시로 빠진다
    const { w } = near();
    run(w, 6, { heavy: true, heavyHeld: true });
    expect(w.hero.mode).toBe("charge");
    expect(step(w, { ...NO_INPUT, heavyHeld: true, dodge: true }).some((e) => e.kind === "dash")).toBe(true);
  });
  it("균열이 쌓인 상대는 강인도가 더 깎이고, 흐트러질 때 균열이 터져 피해를 주고 흐트러진 시간을 늘린다", () => {
    const { w, f } = near();
    f.crack = 3;
    f.crackT = CRACK.life;
    const before = f.poise;
    run(w, RENE.COMBO[0].len, { attack: true });
    expect(before - f.poise).toBeCloseTo(RENE.COMBO[0].poise[0] * (1 + CRACK.per * 3), 3);
    // 가벼운 베기는 균열을 쌓지 않는다
    expect(f.crack).toBe(3);
    f.poise = 1;
    const hp = f.hp, ev = run(w, RENE.COMBO[1].len, { attack: true });
    const pop = ev.find((e) => e.kind === "shatter") as { n: number; dmg: number };
    expect(pop).toMatchObject({ n: 3, dmg: damage(CRACK.burst * 3, heroStats(w, "rene").atk, foeStats(1).def, 1) });
    const cut = (ev.find((e) => e.kind === "hit") as { dmg: number }).dmg;
    expect(hp - f.hp).toBe(cut + pop.dmg);
    expect(f.crack).toBe(0);
    expect(f.mode).toBe("broken");
    expect(f.hold).toBe(CRACK.stay * 3);
    // 균열만큼 더 오래 흐트러져 있다
    w.hero.x -= 30;
    run(w, FOE.broken - f.t + 2);
    expect(f.mode).toBe("broken");
    expect(run(w, CRACK.stay * 3 + 2).some((e) => e.kind === "recovered")).toBe(true);
  });
  it("균열은 한동안 더 쌓지 않으면 사라지고, 프리마가 때려도 균열의 덕을 본다", () => {
    const { w, f } = near();
    run(w, RENE.SKILL.len, { skill: true });
    expect(f.crack).toBe(2);
    const p0 = f.poise;
    w.swapCool = 0;
    step(w, { ...NO_INPUT, swap: 1 });
    expect(w.hero.who).toBe("prima");
    run(w, COMBO[0].len, { attack: true });
    expect(p0 - f.poise).toBeCloseTo(COMBO[0].poise[0] * (1 + CRACK.per * 2), 1);
    // 프리마의 공격은 균열을 쌓지 않는다
    expect(f.crack).toBe(2);
    w.hero.x -= 30;
    run(w, CRACK.life + 2);
    expect(f.crack).toBe(0);
  });
  it("흐트러뜨린 직후에 교대하면 연계 스킬로 들어온다", () => {
    const { w, f } = near("prima");
    f.poise = 1;
    expect(run(w, 12, { attack: true }).some((e) => e.kind === "broken")).toBe(true);
    const hp = f.hp, x0 = w.hero.x, z0 = w.hero.z, first = step(w, { ...NO_INPUT, swap: 2 });
    // 나간 사람의 자리가 아니라 상대의 옆 먼 데에서 들어서고, 이름이 뜨는 동안 모든 것이 멈춘다
    expect(first.find((e) => e.kind === "swap")).toMatchObject({ x: x0, z: z0 });
    expect(Math.hypot(w.hero.x - x0, w.hero.z - z0)).toBeGreaterThan(1);
    expect(Math.hypot(w.hero.x - f.x, w.hero.z - f.z)).toBeCloseTo(SWAP.from + f.r, 3);
    expect(w.stop).toBe(SWAP.freeze);
    const ev = [...first, ...run(w, SWAP.freeze + RENE.CHAIN.len)];
    expect(ev.filter((e) => e.kind === "hit" && e.move === "chain")).toHaveLength(2);
    expect(ev.find((e) => e.kind === "swap")).toMatchObject({ who: "rene", chain: true });
    expect(ev.find((e) => e.kind === "swing")).toMatchObject({ move: "chain" });
    expect(ev.find((e) => e.kind === "hit")).toMatchObject({ move: "chain", el: "earth" });
    expect(f.hp).toBeLessThan(hp);
    // 한 번 흐트러뜨린 데에는 연계가 한 번이다
    w.swapCool = 0;
    expect(step(w, { ...NO_INPUT, swap: 1 }).find((e) => e.kind === "swap")).toMatchObject({ chain: false });
  });
  it("프리마의 연계는 첫 줄을 나간 동료의 속성으로, 둘째 줄을 지닌 속성으로 벤다", () => {
    const chain = (held: Element | null) => {
      const { w, f } = near("prima");
      w.traceGap.earth = w.traceGap.ether = w.traceGap.fire = 0;
      if (held) ((w.hero.buffs[held] = 100), (w.hero.infuse = held));
      step(w, { ...NO_INPUT, swap: 2 });
      w.swapCool = 0;
      f.poise = 1;
      expect(run(w, 30, { attack: true }).some((e) => e.kind === "broken")).toBe(true);
      w.traces.length = 0;
      w.swapCool = 0;
      const ev = [...step(w, { ...NO_INPUT, swap: 1 }), ...run(w, SWAP.freeze + 20)];
      // (남은 흔은 프리마가 곧바로 흡수하므로, 남았다는 알림으로 센다)
      return { w, ev, hits: ev.filter((e) => e.kind === "hit" && e.move === "chain") as { el: Element; dmg: number }[], left: (ev.filter((e) => e.kind === "trace") as { el: Element }[]).map((e) => e.el).sort() };
    };
    // 지닌 것이 없으면 흙(르네의 것)과 에테르: 두 속성의 흔이 하나씩 남는다
    const plain = chain(null);
    expect(plain.hits.map((e) => e.el)).toEqual(["earth", "ether"]);
    expect(plain.left).toContain("earth");
    expect(plain.left).toContain("ether");
    // 불을 지녔으면 둘째 줄이 불이다
    expect(chain("fire").hits.map((e) => e.el)).toEqual(["earth", "fire"]);
    // 흙을 지녔으면 두 줄이 같다: 둘째 줄이 더 아프고, 흙의 강화가 다시 채워지고, 억지로 남기는 흔은 없다
    const same = chain("earth");
    expect(same.hits.map((e) => e.el)).toEqual(["earth", "earth"]);
    expect(same.hits[1].dmg).toBeGreaterThan(plain.hits[1].dmg * 1.2);
    expect(same.w.hero.buffs.earth).toBeGreaterThan(TRACE.buff - 30);
  });
  it("르네의 승급: 균열이 오래 남고, 치명 스킬이 균열을 남기고, 균열이 다 쌓인 상대에게는 모으지 않는다", () => {
    const { w, f } = near();
    setLevel(w, 60);
    for (let k = 0; k < 4; k++) (setLevel(w, 60), ascend(w));
    expect(w.grow.stage).toBe(3);
    setFoeLevel(w, 60);
    run(w, 30, { skill: true });
    expect(f.crackT).toBeGreaterThan(CRACK.life);
    // 균열이 다 쌓였으면 강공격이 모으지 않고 곧바로 나간다
    Object.assign(f, { crack: CRACK.max, crackT: 9999, poise: FOE.poise });
    w.hero.cool = 0;
    run(w, 30);
    const ev = step(w, { ...NO_INPUT, heavy: true, heavyHeld: true });
    expect(ev.some((e) => e.kind === "charge")).toBe(false);
    expect(ev.some((e) => e.kind === "exact")).toBe(true);
    expect(w.hero.mode).toBe("attack");
    // 치명 스킬의 마지막 타격이 균열 셋을 남긴다
    run(w, 60);
    Object.assign(f, { mode: "broken", t: 0, hold: 200, crack: 0, hp: foeStats(f.level).hp });
    w.hero.x = f.x - 2;
    const out = [...step(w, { ...NO_INPUT, fatal: true }), ...run(w, RENE.FATAL.len + 20)];
    expect(out.some((e) => e.kind === "recovered")).toBe(true);
    expect(f.crack).toBe(3);
  });
  it("상대의 공격이 닿기 직전에 교대하면 받아치는 자세로 들어온다", () => {
    const w = createWorld(), f = w.foes[0];
    w.dummies = [];
    Object.assign(w.hero, { x: f.x - 1.4, z: f.z, yaw: -Math.PI / 2 });
    for (let k = 0; k < 400 && !(f.mode === "attack" && f.t >= FOE.attacks[f.kind].wind - 3); k++) step(w, NO_INPUT);
    const ev = [...step(w, { ...NO_INPUT, swap: 2 }), ...run(w, 8)];
    expect(ev.find((e) => e.kind === "swap")).toMatchObject({ guard: true });
    expect(ev.some((e) => e.kind === "parried")).toBe(true);
    expect(ev.some((e) => e.kind === "hurt")).toBe(false);
  });
  it("르네는 속성흔을 흡수하지 않고, 버스트는 남은 균열을 터뜨린다", () => {
    const { w, f } = near();
    w.traces.push({ el: "fire", x: w.hero.x, z: w.hero.z, life: 500 });
    run(w, 5);
    expect(w.traces).toHaveLength(1);
    expect(w.hero.buffs.fire).toBe(0);
    setLevel(w, 60);
    for (let k = 0; k < 6; k++) (setLevel(w, 60), ascend(w));
    f.hp = foeStats(f.level).hp;
    f.crack = 4;
    f.crackT = 99999;
    w.hero.burst = BURST.max;
    const ev = [...step(w, { ...NO_INPUT, burst: true }), ...run(w, RENE.BURST.len)];
    expect(ev.filter((e) => e.kind === "erupt")).toHaveLength(RENE.BURST.hits.length);
    expect(ev.some((e) => e.kind === "shatter")).toBe(true);
    expect(f.crack).toBeLessThanOrEqual(1);
  });
});
describe("여러 대의 기계", () => {
  it("기계를 정하면 그만큼이 정해 둔 자리에 서고, 방패 기계는 강인도와 체력이 높다", () => {
    const w = createWorld();
    expect(w.foes).toHaveLength(1);
    setFoes(w, ["sword", "sword", "shield"]);
    expect(w.foes.map((f) => f.sort)).toEqual(["sword", "sword", "shield"]);
    expect(w.foes.map((f) => [f.x, f.z])).toEqual(PACK.spots.slice(0, 3));
    expect(w.foes[2].poise).toBe(SORTS.shield.poise);
    expect(foeHp(w.foes[2])).toBeGreaterThan(foeHp(w.foes[0]));
    setFoeLevel(w, 30);
    expect(w.foes.every((f) => f.level === 30 && f.hp === foeHp(f))).toBe(true);
  });
  it("한 번에 한 대만 덤비고, 서로 겹치지 않는다", () => {
    const w = createWorld();
    w.dummies = [];
    setFoes(w, ["sword", "sword", "sword"]);
    Object.assign(w.hero, { x: 8.5, z: -2, safe: 999999 });
    let both = 0, swings = 0, near = 9;
    for (let k = 0; k < 900; k++) {
      swings += step(w, NO_INPUT).filter((e) => e.kind === "foeSwing").length;
      if (w.foes.filter((f) => f.mode === "attack").length > 1) both++;
      for (const a of w.foes) for (const b of w.foes) if (a !== b) near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z));
    }
    expect(swings).toBeGreaterThan(5);
    expect(both).toBe(0);
    expect(near).toBeGreaterThan(w.foes[0].r * 2);
  });
  it("방패 기계는 앞에서 들어온 가벼운 베기를 막고, 묵직한 타격과 뒤에서 벤 것은 막지 못한다", () => {
    const hit = (behind: boolean, input: Partial<Input>, ticks: number) => {
      const w = createWorld();
      w.dummies = [];
      setFoes(w, ["shield"]);
      const f = w.foes[0];
      // 기계는 +x를 보고 선다 (yaw π/2는 -x다. 주인공을 보게 돌려 둔다)
      Object.assign(f, { mode: "idle", rest: 99999, yaw: -Math.PI / 2 });
      Object.assign(w.hero, { x: f.x + (behind ? -1.5 : 1.5), z: f.z, yaw: behind ? -Math.PI / 2 : Math.PI / 2, safe: 99999 });
      const hp = f.hp, ev = [...step(w, { ...NO_INPUT, ...input }), ...run(w, ticks)];
      return { ev, lost: hp - f.hp, poise: SORTS.shield.poise - Math.min(...[f.poise]), f };
    };
    const front = hit(false, { attack: true }, COMBO[0].hits[0] + 2);
    expect(front.ev.some((e) => e.kind === "blocked")).toBe(true);
    expect(front.f.mode).not.toBe("hurt");
    const back = hit(true, { attack: true }, COMBO[0].hits[0] + 2);
    expect(back.ev.some((e) => e.kind === "blocked")).toBe(false);
    expect(back.lost).toBeGreaterThan(front.lost * 2);
    expect(back.poise).toBeCloseTo(COMBO[0].poise[0], 3);
    expect(front.poise).toBeCloseTo(COMBO[0].poise[0] * SORTS.shield.block.wear, 3);
    // 강공격은 앞에서도 막지 못한다
    const heavy = hit(false, { heavy: true }, HEAVY.hits[0] + 2);
    expect(heavy.ev.some((e) => e.kind === "blocked")).toBe(false);
    expect(heavy.poise).toBeCloseTo(HEAVY.poise[0], 3);
  });
});
describe("아무렇게나 눌러 보기", () => {
  // 씨앗이 정해진 난수로 조작을 마구 넣어도 규칙이 어긋나지 않는지 본다
  it("벽과 상자를 뚫지 않고, 숫자가 어긋나지 않는다", () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 4294967296);
    for (let round = 0; round < 6; round++) {
      const w = createWorld();
      // 절반은 본부 지구에서 돈다. 여기저기로 옮겨 놓고 마구 누른다
      if (round % 2) travel(w, "district");
      let input: Input = { ...NO_INPUT };
      for (let k = 0; k < 4000; k++) {
        if (k % 7 === 0) input = { ...NO_INPUT, mx: Math.round(rnd() * 2 - 1), mz: Math.round(rnd() * 2 - 1), run: rnd() < 0.5, attack: rnd() < 0.3, jumpHeld: rnd() < 0.5 };
        if (k % 53 === 0) w.lock = Math.floor(rnd() * 5) - 1;
        if (w.zone === "district" && k % 500 === 0) {
          // 건물의 문 앞 가운데 하나로 옮긴다 (트인 자리다)
          const d = DISTRICT_DOORS[Math.floor(rnd() * DISTRICT_DOORS.length)];
          Object.assign(w.hero, { x: d.x, z: d.z, y: d.id === "command" ? CURB + TERRACE.rise : d.id === "gate" ? 0 : CURB, air: false, vy: 0 });
        }
        // 레벨과 승급도 아무 때나 바뀐다
        if (k % 401 === 0) (setLevel(w, 1 + Math.floor(rnd() * 60)), ascend(w), setFoeLevel(w, 1 + Math.floor(rnd() * 60)));
        step(w, { ...input, dodge: rnd() < 0.05, jump: rnd() < 0.05, heavy: rnd() < 0.02, skill: rnd() < 0.02, parry: rnd() < 0.04, fatal: rnd() < 0.05, skill2: rnd() < 0.03, burst: rnd() < 0.05, use: rnd() < 0.002, weapon: rnd() < 0.04, swap: rnd() < 0.02 ? 1 + Math.floor(rnd() * 4) : 0, heavyHeld: rnd() < 0.5 });
        const h = w.hero;
        for (const v of [h.x, h.z, h.y, h.vy, h.yaw, h.speed]) expect(Number.isFinite(v)).toBe(true);
        expect(h.x).toBeGreaterThanOrEqual(w.bounds.x0);
        expect(h.x).toBeLessThanOrEqual(w.bounds.x1);
        expect(h.z).toBeGreaterThanOrEqual(w.bounds.z0);
        expect(h.z).toBeLessThanOrEqual(w.bounds.z1);
        expect(h.y).toBeGreaterThanOrEqual(0);
        expect(h.y).toBeLessThan(4);
        expect(h.dashes).toBeGreaterThanOrEqual(0);
        expect(h.dashes).toBeLessThanOrEqual(DASH.charges);
        expect(h.hp).toBeGreaterThanOrEqual(0);
        expect(h.hp).toBeLessThanOrEqual(heroStats(w).hp);
        expect(h.burst).toBeGreaterThanOrEqual(0);
        expect(h.burst).toBeLessThanOrEqual(BURST.max);
        expect(h.cool2).toBeGreaterThanOrEqual(0);
        expect(w.traces.length).toBeLessThanOrEqual(TRACE.max + w.emitters.length);
        for (const f of w.foes) {
          expect(Number.isFinite(f.x + f.z + f.yaw)).toBe(true);
          expect(f.hp).toBeGreaterThanOrEqual(0);
          expect(f.poise).toBeGreaterThanOrEqual(0);
          expect(f.poise).toBeLessThanOrEqual(FOE.poise);
          expect(Math.abs(f.x)).toBeLessThanOrEqual(w.bounds.x1);
          expect(Math.abs(f.z)).toBeLessThanOrEqual(w.bounds.z1);
        }
        // 덩어리 안에 박혀 있지 않다 (윗면에 선 것은 빼고)
        for (const b of w.blocks) if (h.y < b.top - 0.02 && h.y + 1 > b.base && !(Math.abs(h.x - b.x) > b.hw - 1e-6 || Math.abs(h.z - b.z) > b.hd - 1e-6)) throw new Error(`박힘: 틱 ${k} ${JSON.stringify({ x: h.x, z: h.z, y: h.y, vy: h.vy, mode: h.mode, move: h.move, air: h.air, t: h.t })} ${JSON.stringify(b)}`);
      }
      // 손을 떼면 결국 바닥이나 상자 위에 가만히 선다
      w.foes = [];
      for (let k = 0; k < 300; k++) step(w, NO_INPUT);
      expect(w.hero.mode).toBe("free");
      expect(w.hero.air).toBe(false);
    }
  });
});

describe("사격 기계", () => {
  // 주인공을 훈련장 가운데 빈 데에 세우고, 사격 기계 한 대를 깨운다
  const setup = (dist = 6.4) => {
    const w = createWorld();
    w.dummies = [];
    setFoes(w, ["gun"]);
    const f = w.foes[0];
    Object.assign(w.hero, { x: f.x - dist, z: f.z });
    return { w, f };
  };
  it("거리를 지킨다: 멀면 다가오고, 붙으면 물러난다", () => {
    const [near, far] = SORTS.gun.shot!.keep;
    const a = setup(6.3);
    a.w.hero.safe = 999999;
    run(a.w, 200);
    const d = Math.hypot(a.f.x - a.w.hero.x, a.f.z - a.w.hero.z);
    expect(d).toBeGreaterThan(near - 0.4);
    expect(d).toBeLessThan(far + 0.4);
    const b = setup(6.3);
    b.w.hero.safe = 999999;
    run(b.w, 5);
    Object.assign(b.w.hero, { x: b.f.x - 2.0, z: b.f.z });
    const before = Math.hypot(b.f.x - b.w.hero.x, b.f.z - b.w.hero.z);
    run(b.w, 40);
    expect(Math.hypot(b.f.x - b.w.hero.x, b.f.z - b.w.hero.z)).toBeGreaterThan(before + 0.5);
  });
  it("겨눈 뒤에 쏘고, 탄은 날아가서 가만히 선 주인공을 맞힌다", () => {
    const { w } = setup();
    const hp = w.hero.hp, ev: Event[] = [];
    for (let k = 0; k < 400 && w.hero.hp === hp; k++) ev.push(...step(w, NO_INPUT));
    const kinds = ev.map((e) => e.kind);
    expect(kinds.indexOf("warn")).toBeGreaterThan(-1);
    // 신호가 먼저 뜨고, 쏘고, 날아간 뒤에 맞는다 (쏜 틱에 바로 맞지 않는다)
    expect(kinds.indexOf("shot")).toBeGreaterThan(kinds.indexOf("warn"));
    expect(kinds.lastIndexOf("hurt")).toBeGreaterThan(kinds.indexOf("shot"));
    expect(w.hero.hp).toBeLessThan(hp);
    expect(w.bolts).toHaveLength(0);
  });
  it("탄을 받아치면 쏜 기계에게 되돌아가 기계를 맞히고 강인도를 크게 깎는다", () => {
    const { w, f } = setup();
    const hp = w.hero.hp, fhp = f.hp, ev: Event[] = [];
    for (let k = 0; k < 600 && !ev.some((e) => e.kind === "boltHit"); k++) {
      // 탄이 가까이 오면 받아치기를 누른다
      const b = w.bolts.find((o) => !o.back), close = b !== undefined && Math.hypot(b.x - w.hero.x, b.z - w.hero.z) < 1.6;
      ev.push(...step(w, { ...NO_INPUT, parry: close && w.hero.mode === "free" }));
    }
    expect(ev.some((e) => e.kind === "parried")).toBe(true);
    expect(ev.some((e) => e.kind === "boltHit")).toBe(true);
    expect(w.hero.hp).toBe(hp);
    expect(f.hp).toBeLessThan(fhp);
    expect(f.poise).toBeLessThan(SORTS.gun.poise);
    expect(["stun", "broken"]).toContain(f.mode);
  });
  it("대시로 탄을 흘리면 맞지 않고 탄은 지나간다", () => {
    const { w } = setup();
    const hp = w.hero.hp, ev: Event[] = [];
    for (let k = 0; k < 600 && !ev.some((e) => e.kind === "dodged"); k++) {
      const b = w.bolts[0], close = b !== undefined && Math.hypot(b.x - w.hero.x, b.z - w.hero.z) < 1.2;
      ev.push(...step(w, { ...NO_INPUT, dodge: close && w.hero.mode === "free", mx: close ? 1 : 0 }));
    }
    expect(ev.some((e) => e.kind === "dodged")).toBe(true);
    run(w, 20);
    expect(w.hero.hp).toBe(hp);
  });
  it("상자가 사이에 있으면 쏘지 않고, 날아가던 탄은 상자에 막힌다", () => {
    const { w, f } = setup();
    // 기계와 주인공 사이에 상자를 놓는다
    w.blocks = [...w.blocks, { x: (f.x + w.hero.x) / 2, z: f.z, hw: 0.5, hd: 1.6, top: 1.2 } as (typeof w.blocks)[number]];
    Object.assign(f, { mode: "chase", rest: 0 });
    const ev = run(w, 60);
    expect(ev.some((e) => e.kind === "shot")).toBe(false);
    w.bolts.push({ x: f.x - 0.6, z: f.z, dx: -1, dz: 0, speed: SORTS.gun.shot!.speed, left: 60, foe: 0, level: f.level, dmg: 14, back: false, past: false });
    const hp = w.hero.hp, after = run(w, 30);
    expect(after.some((e) => e.kind === "boltEnd" && !e.hit)).toBe(true);
    expect(w.hero.hp).toBe(hp);
  });
  it("덤비는 기계와 섞여도 덤비는 차례는 그대로 돈다 (사격 기계가 차례를 쥐고 있지 않는다)", () => {
    const w = createWorld();
    w.dummies = [];
    setFoes(w, ["sword", "gun"]);
    Object.assign(w.hero, { x: 8.5, z: -2, safe: 999999 });
    const ev = run(w, 600);
    expect(ev.filter((e) => e.kind === "foeSwing" && w.foes[e.foe].sort === "sword").length).toBeGreaterThan(3);
    expect(ev.filter((e) => e.kind === "shot").length).toBeGreaterThan(1);
  });
});

describe("훈련 과제", () => {
  /** 서 있는 기계를 모두 쓰러뜨린 것으로 만든다. */
  const fell = (w: ReturnType<typeof createWorld>) => w.foes.forEach((f) => Object.assign(f, { hp: 0, mode: "down", t: 0 }));
  it("단말 앞에서 쓰면 시작한다: 체력이 차고, 첫 차례의 기계가 멀리서도 깨어난다. 다시 쓰면 그만둔다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: TERMINAL_STAND.x, z: TERMINAL_STAND.z, hp: 10 });
    expect(doorNear(w)?.act).toBe("trial");
    const ev = step(w, { ...NO_INPUT, use: true });
    expect(ev.some((e) => e.kind === "trial" && e.state === "start")).toBe(true);
    expect(ev.some((e) => e.kind === "foes")).toBe(true);
    expect(w.trial?.state).toBe("run");
    expect(w.hero.hp).toBe(heroStats(w).hp);
    expect(w.foes.map((f) => f.sort)).toEqual(TRIAL.waves[0]);
    // 단말은 기계가 알아채는 거리보다 멀다. 그래도 깨어나 다가온다
    expect(Math.min(...w.foes.map((f) => Math.hypot(f.x - w.hero.x, f.z - w.hero.z)))).toBeGreaterThan(FOE.sight);
    run(w, FOE.rise + 40);
    expect(w.foes.every((f) => f.mode === "chase" || f.mode === "attack")).toBe(true);
    // 싸우는 중에는 단말이 듣지 않는다
    expect(fighting(w)).toBe(true);
    Object.assign(w.hero, { x: TERMINAL_STAND.x, z: TERMINAL_STAND.z, mode: "free", safe: 99999 });
    expect(step(w, { ...NO_INPUT, use: true }).some((e) => e.kind === "trial")).toBe(false);
    expect(w.trial?.state).toBe("run");
    // 차례 사이(기계가 다 쓰러진 때)에는 그만둘 수 있다
    w.foes.forEach((f) => Object.assign(f, { hp: 0, mode: "down", t: 0 }));
    run(w, 3);
    expect(w.trial?.state).toBe("gap");
    expect(fighting(w)).toBe(false);
    Object.assign(w.hero, { x: TERMINAL_STAND.x, z: TERMINAL_STAND.z, mode: "free" });
    const stop = step(w, { ...NO_INPUT, use: true });
    expect(stop.some((e) => e.kind === "trial" && e.state === "stop")).toBe(true);
    expect(w.trial).toBeNull();
  });
  it("끝난 뒤에 단말을 쓰면 곧바로 다시 시작한다", () => {
    const w = createWorld();
    w.dummies = [];
    startTrial(w);
    w.trial!.wave = TRIAL.waves.length - 1;
    w.foes.forEach((f) => Object.assign(f, { hp: 0, mode: "down", t: 0 }));
    run(w, 2);
    expect(w.trial?.state).toBe("won");
    Object.assign(w.hero, { x: TERMINAL_STAND.x, z: TERMINAL_STAND.z, mode: "free" });
    const ev = step(w, { ...NO_INPUT, use: true }).filter((e) => e.kind === "trial").map((e) => (e as { state: string }).state);
    expect(ev).toEqual(["stop", "start"]);
    expect(w.trial).toMatchObject({ state: "run", wave: 0, t: 1 });
    expect(w.foes.map((f) => f.sort)).toEqual(TRIAL.waves[0]);
  });
  it("차례의 기계를 다 쓰러뜨리면 잠깐 뒤에 다음 차례가 나오고, 마지막 차례까지 끝내면 이긴다. 쓰러진 기계는 다시 켜지지 않는다", () => {
    const w = createWorld();
    w.dummies = [];
    w.hero.safe = 999999;
    startTrial(w);
    const seen: string[] = [];
    for (let n = 0; n < TRIAL.waves.length; n++) {
      expect(w.trial?.wave).toBe(n);
      expect(w.foes.map((f) => f.sort)).toEqual(TRIAL.waves[n]);
      fell(w);
      // 쓰러진 채로 오래 두어도 일어나지 않는다
      const ev = run(w, n === 0 ? FOE.down + 60 : TRIAL.gap + 2);
      seen.push(...ev.filter((e) => e.kind === "trial").map((e) => (e as { state: string }).state));
      if (n === 0) expect(ev.some((e) => e.kind === "foeRise")).toBe(false);
    }
    expect(seen).toEqual([...TRIAL.waves.slice(1).flatMap(() => ["clear", "wave"]), "won"]);
    expect(w.trial?.state).toBe("won");
    // 끝난 뒤에는 시간이 더 흐르지 않는다
    const t = w.trial!.t;
    run(w, 30);
    expect(w.trial!.t).toBe(t);
  });
  it("기록을 센다: 받은 피해, 받아친 수. 쓰러지면 진다", () => {
    const w = createWorld();
    w.dummies = [];
    startTrial(w);
    Object.assign(w.hero, { x: 6.0, z: -2 });
    const hp = w.hero.hp;
    for (let k = 0; k < 900 && w.hero.hp === hp; k++) step(w, NO_INPUT);
    expect(w.trial!.taken).toBe(hp - w.hero.hp);
    expect(w.trial!.taken).toBeGreaterThan(0);
    w.hero.hp = 1;
    w.hero.safe = 0;
    let lost = false;
    for (let k = 0; k < 900 && !lost; k++) lost = step(w, NO_INPUT).some((e) => e.kind === "trial" && e.state === "lost");
    expect(lost).toBe(true);
    expect(w.trial?.state).toBe("lost");
    // 진 뒤에는 기계가 가만히 있는다
    run(w, HERO.down + 120);
    expect(w.foes.every((f) => f.mode === "idle")).toBe(true);
    expect(w.hero.hp).toBeGreaterThan(1);
  });
  it("훈련장을 나가면 과제도 끝난다", () => {
    const w = createWorld();
    startTrial(w);
    travel(w, "district");
    expect(w.trial).toBeNull();
    expect(startTrial(w)).toEqual([]);
    expect(w.trial).toBeNull();
    stopTrial(w);
  });
});

describe("전투 상태와 기계의 구역", () => {
  it("싸우는 중에는 문으로 나갈 수 없고, 어그로가 풀리면 나갈 수 있다", () => {
    const w = createWorld();
    w.dummies = [];
    const f = w.foes[0];
    Object.assign(w.hero, { x: f.x - 3, z: f.z, safe: 999999 });
    run(w, 5);
    expect(f.mode).toBe("chase");
    expect(fighting(w)).toBe(true);
    // 쫓기는 채로 문 앞에 선다 (맞은 지 얼마 안 된 기계는 구역 밖까지 쫓아온다)
    Object.assign(f, { keen: 999, x: EXIT.x + 2.5, z: EXIT.z - 1 });
    Object.assign(w.hero, { x: EXIT.x, z: EXIT.z - 0.5, mode: "free" });
    step(w, { ...NO_INPUT, use: true });
    expect(w.zone).toBe("hall");
    // 놓아 주면 기계는 제자리로 돌아가고, 그때부터 문이 듣는다
    f.keen = 0;
    step(w, NO_INPUT);
    expect(f.mode).toBe("back");
    expect(fighting(w)).toBe(false);
    Object.assign(w.hero, { mode: "free" });
    step(w, { ...NO_INPUT, use: true });
    expect(w.zone).toBe("district");
  });
  it("주인공이 구역을 벗어나면 기계는 제자리로 걸어 돌아가 선다. 구역 밖에서는 가까이 가도 깨어나지 않는다", () => {
    const w = createWorld();
    w.dummies = [];
    const f = w.foes[0];
    Object.assign(w.hero, { x: f.x - 3, z: f.z, safe: 999999 });
    run(w, 30);
    expect(f.mode === "chase" || f.mode === "attack").toBe(true);
    // 구역의 서쪽 끝 너머로 달아난다
    Object.assign(w.hero, { x: DEN.x - DEN.r - 3, z: DEN.z });
    run(w, 80);
    expect(f.mode).toBe("back");
    run(w, 600);
    expect(f.mode).toBe("idle");
    expect(Math.hypot(f.x - f.homeX, f.z - f.homeZ)).toBeLessThan(0.2);
    // 구역 안으로 돌아와 눈에 띄면 다시 덤빈다
    Object.assign(w.hero, { x: f.x - 3, z: f.z });
    run(w, 5);
    expect(f.mode).toBe("chase");
    // 방금 맞은 기계는 구역 밖까지 쫓아온다
    f.calm = 0;
    Object.assign(w.hero, { x: DEN.x - DEN.r - 3, z: DEN.z });
    run(w, 30);
    expect(f.mode).toBe("chase");
    run(w, DEN.keen + 10);
    expect(f.mode).toBe("back");
  });
  it("르네가 강공격을 모으는 동안 가벼운 공격에는 밀리지 않는다 (피해는 받는다). 묵직한 공격에는 끊긴다", () => {
    const hit = (kind: 0 | 1) => {
      const w = createWorld();
      w.dummies = [];
      step(w, { ...NO_INPUT, swap: 2 });
      const f = w.foes[0], hp = w.hero.hp;
      Object.assign(w.hero, { x: f.x - 1.4, z: f.z, yaw: -Math.PI / 2, safe: 0, mode: "free" });
      Object.assign(f, { mode: "attack", t: 0, kind, yaw: Math.PI / 2 });
      const ev = step(w, { ...NO_INPUT, heavy: true, heavyHeld: true });
      for (let k = 0; k < FOE.attacks[kind].wind + 2; k++) ev.push(...step(w, { ...NO_INPUT, heavyHeld: true }));
      return { w, ev, lost: hp - w.hero.hp };
    };
    const light = hit(0);
    expect(light.lost).toBeGreaterThan(0);
    expect(light.ev.some((e) => e.kind === "braced")).toBe(true);
    expect(light.w.hero.mode).toBe("charge");
    const heavy = hit(1);
    expect(heavy.lost).toBeGreaterThan(0);
    expect(heavy.ev.some((e) => e.kind === "braced")).toBe(false);
    expect(heavy.w.hero.mode).toBe("hurt");
  });
});

describe("기계의 버팀", () => {
  it("가벼운 베기에 한 번 휘청인 기계는 한동안 가벼운 베기에 다시 휘청이지 않는다. 묵직한 타격에는 휘청인다", () => {
    const w = createWorld();
    w.dummies = [];
    const f = w.foes[0];
    setFoeLevel(w, 60);
    Object.assign(f, { mode: "idle", rest: 99999 });
    Object.assign(w.hero, { x: f.x - 1.5, z: f.z, yaw: -Math.PI / 2, safe: 999999 });
    // 첫 베기: 휘청인다
    step(w, { ...NO_INPUT, attack: true });
    run(w, COMBO[0].hits[0] + 1);
    expect(f.mode).toBe("hurt");
    expect(f.steady).toBeGreaterThan(FOE.steady);
    // 휘청임이 끝난 뒤의 가벼운 베기: 피해는 들어가지만 휘청이지 않는다
    run(w, FOE.hurt + COMBO[0].len);
    Object.assign(f, { mode: "chase", rest: 99999, x: w.hero.x + 1.5, z: w.hero.z });
    const hp = f.hp;
    step(w, { ...NO_INPUT, attack: true });
    run(w, COMBO[0].hits[0] + 1);
    expect(f.hp).toBeLessThan(hp);
    expect(f.mode).not.toBe("hurt");
    // 강공격에는 휘청인다
    run(w, COMBO[0].len);
    Object.assign(f, { mode: "chase", rest: 99999, x: w.hero.x + 1.5, z: w.hero.z });
    step(w, { ...NO_INPUT, heavy: true });
    run(w, HEAVY.hits[0] + 1);
    expect(f.mode).toBe("hurt");
  });
});

describe("르네의 조정", () => {
  /** 르네가 나와 있고, 최대 단계이며, 기계 한 대(sort)가 코앞에 가만히 서 있는 세계. */
  const face = (sort: "sword" | "shield" = "sword") => {
    const w = createWorld();
    w.dummies = [];
    w.grow.stage = STAGES.length - 1;
    setLevel(w, 60);
    setFoes(w, [sort]);
    setFoeLevel(w, 60);
    step(w, { ...NO_INPUT, swap: 2 });
    w.swapCool = 0;
    const f = w.foes[0];
    Object.assign(f, { mode: "idle", rest: 99999, yaw: Math.PI / 2 });
    Object.assign(w.hero, { x: f.x - 1.6, z: f.z, yaw: -Math.PI / 2, safe: 999999, mode: "free", burst: 0 });
    return { w, f };
  };
  it("때를 맞춘 강공격은 피해도 더 준다", () => {
    const swing = (hold: number) => {
      const { w, f } = face();
      const hp = f.hp;
      step(w, { ...NO_INPUT, heavy: true, heavyHeld: true });
      run(w, hold, { heavyHeld: true });
      run(w, RENE.HEAVY.hits[0] + 2);
      return hp - f.hp;
    };
    const exact = swing(RENE.HEAVY.flash - 1), early = swing(4);
    expect(early).toBeGreaterThan(0);
    expect(exact / early).toBeGreaterThan(RENE.HEAVY.exactDmg - 0.1);
  });
  it("균열이 쌓이고 터질 때 버스트의 게이지가 찬다", () => {
    const { w, f } = face();
    step(w, { ...NO_INPUT, skill: true });
    run(w, RENE.SKILL.hits[0] + 1);
    expect(f.crack).toBe(2);
    // 스킬이 채우는 몫(art) 위에 균열의 몫이 더해진다
    expect(w.hero.burst).toBeCloseTo(BURST.gain.art + CRACK.gain.stack, 5);
    const before = w.hero.burst;
    f.poise = 1;
    run(w, RENE.SKILL.len);
    step(w, { ...NO_INPUT, attack: true });
    const ev = run(w, RENE.COMBO[0].hits[0] + 2);
    expect(ev.some((e) => e.kind === "shatter")).toBe(true);
    expect(w.hero.burst).toBeGreaterThanOrEqual(before + CRACK.gain.pop * 2);
  });
  it("밀어차기에 맞은 방패 기계는 한동안 막지 못한다", () => {
    const { w, f } = face("shield");
    // 앞에서의 가벼운 베기는 막힌다
    const first = [...step(w, { ...NO_INPUT, attack: true }), ...run(w, RENE.COMBO[0].hits[0] + 1)];
    expect(first.some((e) => e.kind === "blocked")).toBe(true);
    run(w, RENE.COMBO[0].len);
    step(w, { ...NO_INPUT, skill2: true });
    run(w, RENE.TRANS.len + 30);
    expect(f.open).toBeGreaterThan(0);
    // 다시 다가서서 벤다: 막히지 않는다
    Object.assign(f, { mode: "idle", rest: 99999, yaw: Math.PI / 2, kick: 0, slide: 0 });
    Object.assign(w.hero, { x: f.x - 1.6, z: f.z, yaw: -Math.PI / 2, mode: "free" });
    const second = [...step(w, { ...NO_INPUT, attack: true }), ...run(w, RENE.COMBO[0].hits[0] + 1)];
    expect(second.some((e) => e.kind === "hit")).toBe(true);
    expect(second.some((e) => e.kind === "blocked")).toBe(false);
  });
  it("무거운 수를 휘두르는 동안에는 가벼운 공격에 밀리지 않는다. 가벼운 베기를 하는 중에는 밀린다", () => {
    const struck = (move: "skill" | "combo") => {
      const { w, f } = face();
      w.hero.safe = 0;
      step(w, { ...NO_INPUT, [move === "skill" ? "skill" : "attack"]: true });
      // 기계의 가로베기가 곧 닿는다
      Object.assign(f, { mode: "attack", t: FOE.attacks[0].wind - 3, kind: 0, yaw: Math.PI / 2, steady: 999 });
      const hp = w.hero.hp, ev = run(w, 4);
      return { ev, lost: hp - w.hero.hp, mode: w.hero.mode, move: w.hero.move };
    };
    const heavy = struck("skill");
    expect(heavy.lost).toBeGreaterThan(0);
    expect(heavy.ev.some((e) => e.kind === "braced")).toBe(true);
    expect(heavy.mode).toBe("attack");
    const light = struck("combo");
    expect(light.lost).toBeGreaterThan(0);
    expect(light.mode).toBe("hurt");
  });
});

describe("섞어서 아무렇게나 눌러 보기", () => {
  // 기계 여럿, 사격 기계, 훈련 과제를 섞어도 벽을 뚫지 않고 숫자가 어긋나지 않는다
  const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  for (const seed of [1, 2]) it(`기계 여럿과 훈련 과제 ${seed}`, () => {
    const w = createWorld(), r = rng(seed * 7919);
    w.grow.stage = STAGES.length - 1;
    setLevel(w, 60);
    setFoeLevel(w, seed % 2 ? 60 : 20);
    setFoes(w, ["sword", "shield", "gun", seed % 2 ? "gun" : "sword"]);
    let held: Partial<Input> = {};
    const seen = new Set<string>();
    for (let k = 0; k < 14000; k++) {
      if (k % 12 === 0) held = { mx: Math.round(r() * 2 - 1), mz: Math.round(r() * 2 - 1), run: r() < 0.5, heavyHeld: r() < 0.2, jumpHeld: r() < 0.3 };
      const tap = (p: number) => r() < p;
      const i: Input = { ...NO_INPUT, ...held, attack: tap(0.2), dodge: tap(0.05), parry: tap(0.06), jump: tap(0.03), heavy: tap(0.03), skill: tap(0.03), skill2: tap(0.03), fatal: tap(0.05), burst: tap(0.02), weapon: tap(0.02), swap: tap(0.01) ? 1 + Math.floor(r() * 2) : 0 };
      if (k === 2000 || k === 9000) startTrial(w);
      if (k === 7000) (stopTrial(w), setFoes(w, ["gun", "gun", "shield"]));
      // 과제의 기계를 가끔 한꺼번에 쓰러뜨려 차례를 넘긴다
      if (w.trial && k % 1500 === 1499) w.foes.forEach((f) => Object.assign(f, { hp: 0, mode: "down", t: 0 }));
      for (const e of step(w, i)) seen.add(e.kind);
      const h = w.hero, b = w.bounds, ok = [h.x, h.z, h.y, h.hp, h.yaw, ...w.foes.flatMap((f) => [f.x, f.z, f.hp, f.poise, f.yaw]), ...w.bolts.flatMap((o) => [o.x, o.z, o.dx, o.dz])].every(Number.isFinite);
      if (!ok) throw new Error(`틱 ${k}: 숫자가 어긋났다`);
      if (h.x < b.x0 - 0.01 || h.x > b.x1 + 0.01 || h.z < b.z0 - 0.01 || h.z > b.z1 + 0.01) throw new Error(`틱 ${k}: 주인공이 벽을 넘었다 (${h.x}, ${h.z})`);
      for (const f of w.foes) if (f.x < b.x0 - 0.6 || f.x > b.x1 + 0.6 || f.z < b.z0 - 0.6 || f.z > b.z1 + 0.6 || f.hp < 0 || f.poise < 0) throw new Error(`틱 ${k}: 기계가 어긋났다 (${f.x}, ${f.z}, ${f.hp}, ${f.poise})`);
    }
    // 겪어야 할 일을 겪었는가 (쏘고, 막고, 과제가 돌았다)
    for (const kind of ["shot", "boltEnd", "blocked", "trial", "foes", "hurt"]) expect(seen.has(kind)).toBe(true);
  });
});
