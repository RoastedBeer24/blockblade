import { describe, expect, it } from "vitest";
import { createWorld, step } from "../src/sim/game";
import { COMBO, DASH, HEAVY, JUMP, MOVE, SKILL } from "../src/sim/rules";
import { NO_INPUT, TICK_HZ, type Event, type Input } from "../src/sim/types";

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
  it("대시는 베는 도중에도 끊고 나간다", () => {
    const w = createWorld();
    w.dummies = [];
    step(w, { ...NO_INPUT, attack: true });
    run(w, 3);
    step(w, { ...NO_INPUT, dodge: true, mx: 1 });
    expect(w.hero.mode).toBe("dash");
  });
  it("대시 중에 누른 공격은 대시가 끝나자마자 나간다", () => {
    const w = createWorld();
    w.dummies = [];
    step(w, { ...NO_INPUT, dodge: true, mz: -1 });
    run(w, DASH.ticks - 3);
    step(w, { ...NO_INPUT, attack: true });
    const ev = run(w, 5);
    expect(ev.some((e) => e.kind === "swing")).toBe(true);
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
  it("뛰어오르면 정해진 높이까지 올랐다가 내려선다", () => {
    const w = createWorld();
    let top = 0;
    const ev = [...step(w, { ...NO_INPUT, jump: true })];
    for (let k = 0; k < TICK_HZ; k++) (ev.push(...step(w, NO_INPUT)), (top = Math.max(top, w.hero.y)));
    expect(top).toBeGreaterThan((JUMP.v * JUMP.v) / (2 * JUMP.g) - 0.15);
    expect(w.hero.y).toBe(0);
    expect(ev.map((e) => e.kind)).toEqual(["jump", "land"]);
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
    step(w, { ...NO_INPUT, jump: true });
    run(w, 8);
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
    const ev = [...step(w, { ...NO_INPUT, heavy: true }), ...run(w, HEAVY.len + 8)];
    const hit = ev.filter((e) => e.kind === "hit");
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({ move: "heavy", heavy: true });
    expect(w.hero.mode).toBe("free");
  });
  it("무기 스킬은 네 번 맞히고, 다시 쓰려면 기다려야 한다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 1 });
    const ev = [...step(w, { ...NO_INPUT, skill: true }), ...run(w, SKILL.len + 20)];
    expect(ev.filter((e) => e.kind === "hit" && e.move === "skill" && e.dummy === 0)).toHaveLength(4);
    expect(w.hero.cool).toBeGreaterThan(0);
    expect(step(w, { ...NO_INPUT, skill: true }).some((e) => e.kind === "swing")).toBe(false);
    run(w, SKILL.cool);
    expect(step(w, { ...NO_INPUT, skill: true }).some((e) => e.kind === "swing")).toBe(true);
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
