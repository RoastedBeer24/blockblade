import { describe, expect, it } from "vitest";
import { createWorld, step } from "../src/sim/game";
import { BODY, COMBO, DASH, HEAVY, JUMP, MOVE, SKILL } from "../src/sim/rules";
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

describe("아무렇게나 눌러 보기", () => {
  // 씨앗이 정해진 난수로 조작을 마구 넣어도 규칙이 어긋나지 않는지 본다
  it("벽과 상자를 뚫지 않고, 숫자가 어긋나지 않는다", () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 4294967296);
    for (let round = 0; round < 6; round++) {
      const w = createWorld();
      let input: Input = { ...NO_INPUT };
      for (let k = 0; k < 4000; k++) {
        if (k % 7 === 0) input = { ...NO_INPUT, mx: Math.round(rnd() * 2 - 1), mz: Math.round(rnd() * 2 - 1), run: rnd() < 0.5, attack: rnd() < 0.3, jumpHeld: rnd() < 0.5 };
        if (k % 53 === 0) w.lock = Math.floor(rnd() * 4) - 1;
        step(w, { ...input, dodge: rnd() < 0.05, jump: rnd() < 0.05, heavy: rnd() < 0.02, skill: rnd() < 0.02, parry: rnd() < 0.02 });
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
        // 덩어리 안에 박혀 있지 않다 (윗면에 선 것은 빼고)
        for (const b of w.blocks) if (h.y < b.top - 0.02 && h.y + 1 > b.base) expect(Math.abs(h.x - b.x) > b.hw - 1e-6 || Math.abs(h.z - b.z) > b.hd - 1e-6).toBe(true);
      }
      // 손을 떼면 결국 바닥이나 상자 위에 가만히 선다
      for (let k = 0; k < 200; k++) step(w, NO_INPUT);
      expect(w.hero.mode).toBe("free");
      expect(w.hero.air).toBe(false);
    }
  });
});
