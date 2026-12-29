import { describe, expect, it } from "vitest";
import { createWorld, step } from "../src/sim/game";
import { COMBO, JUMP, MOVE, ROLL } from "../src/sim/rules";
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
  it("구르면 정해진 거리를 간다", () => {
    const w = createWorld();
    w.dummies = [];
    const z = w.hero.z;
    step(w, { ...NO_INPUT, dodge: true });
    run(w, ROLL.ticks);
    expect(z - w.hero.z).toBeCloseTo(ROLL.dist, 1);
    expect(w.hero.mode).toBe("free");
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
    expect(ev.filter((e) => e.kind === "hit" && e.n === 2 && e.dummy === 0)).toHaveLength(2);
    expect(ev.some((e) => e.kind === "slam")).toBe(true);
  });
  it("공중에서 베면 내려찍고, 둘레의 허수아비가 맞는다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: -0.3 });
    step(w, { ...NO_INPUT, jump: true });
    run(w, 8);
    const ev = [...step(w, { ...NO_INPUT, attack: true }), ...run(w, 40)];
    expect(ev.some((e) => e.kind === "slam")).toBe(true);
    expect(ev.some((e) => e.kind === "hit" && e.n === -1)).toBe(true);
    expect(w.hero.mode).toBe("free");
    expect(w.hero.y).toBe(0);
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
