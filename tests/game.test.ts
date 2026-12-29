import { describe, expect, it } from "vitest";
import { createWorld, step } from "../src/sim/game";
import { MOVE, ROLL, STATS } from "../src/sim/rules";
import { NO_INPUT, TICK_HZ, type Event, type Input } from "../src/sim/types";

const run = (w: ReturnType<typeof createWorld>, n: number, i: Partial<Input> = {}): Event[] => Array.from({ length: n }, () => step(w, { ...NO_INPUT, ...i })).flat();

describe("훈련장의 규칙", () => {
  it("앞으로 누르면 달리기의 빠르기에 이른다", () => {
    const w = createWorld();
    w.dummies = [];
    run(w, TICK_HZ, { mz: -1 });
    expect(w.hero.speed).toBeCloseTo(MOVE.run, 1);
    expect(w.hero.z).toBeLessThan(4 - MOVE.run * 0.7);
  });
  it("벽 밖으로 나가지 않는다", () => {
    const w = createWorld();
    run(w, TICK_HZ * 10, { mx: 1 });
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
  it("허수아비 앞에서 베면 닿는 순간에 맞는다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 0 });
    const ev = [...step(w, { ...NO_INPUT, attack: true }), ...run(w, STATS.player.blows[0].hit)];
    expect(ev.filter((e) => e.kind === "hit")).toHaveLength(1);
    expect(w.dummies[0].hits).toBe(1);
    expect(w.stop).toBeGreaterThan(0);
  });
  it("등 뒤의 허수아비는 맞지 않는다", () => {
    const w = createWorld();
    Object.assign(w.hero, { x: 0, z: 0, yaw: Math.PI });
    step(w, { ...NO_INPUT, attack: true });
    expect(run(w, 20).some((e) => e.kind === "hit")).toBe(false);
  });
  it("이어서 누르면 세 번까지 벤다", () => {
    const w = createWorld();
    w.dummies = [];
    const ev = run(w, 70, { attack: true });
    expect(ev.filter((e) => e.kind === "swing").map((e) => (e as { n: number }).n).slice(0, 3)).toEqual([0, 1, 2]);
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
