// 주인공의 전투 동작: 싸움 자세, 다섯 번 이어지는 베기, 공중 내려찍기, 뛰어오르기, 검을 거두는 손짓.
// alles에서 가져온 동작(strides.ts, moves.ts)은 자세 사이를 곧게 잇는다. 여기서는 자세마다 들어가는 빠르기를 정해
// (힘을 모을 때는 느리게 닿고, 벨 때는 점점 빨라진다) 1초에 60번으로 잘게 구워 넣는다.
// 공격의 길이와 닿는 순간은 src/sim/rules.ts에서 읽는다. 그림과 판정이 어긋나지 않게 하기 위해서다.
//
// 회전의 약속 (도): x가 양수면 매달린 팔다리가 앞으로 나가고 몸통은 뒤로 젖혀진다. y가 양수면 왼쪽으로 돈다.
//   z가 양수면 오른팔이 바깥으로 들린다. 한 뼈 안에서는 x, y, z의 차례로 돈다.
// 팔꿈치(fore)는 양수로 접히고 무릎(shin)은 음수로 접힌다.
// 검은 주먹에 곧게 세워 쥔 모양이 0이다. x를 -90으로 하면 팔과 한 줄이 된다.
//   바로 쥔 손으로는 0에서 -90까지만 꺾인다. -90을 넘기면 칼날이 새끼손가락 쪽으로 넘어가 거꾸로 쥔 것(역수)으로 보인다.
//   긴 검이라 손을 내린 채로는 칼끝을 뒤로 눕혀야 바닥에 안 닿는데, 그것도 역수로 읽힌다 (사용자: "롱소드를 역수로 잡으며 이동이라니").
//   그래서 검을 든 자세는 모두 설정화처럼 칼끝을 앞·아래 바깥으로 둔다.
//   검이 가리키는 쪽 = 팔 x + 팔꿈치 x + 90 + 검 x (0은 아래, 90은 앞, 180은 위, 270은 뒤).

import { BURST, CHAIN, COAGULA, COMBO, COUNTER, DASH, DISMISS, FATAL, HEAVY, HERO, PARRY, PLUNGE, RUSH, SKILL, SOLVE, TRANS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import type { AnimDef, BoneDef, Key } from "./types";

type V = [number, number, number];
export type Pose = Record<string, V>;
/** 들어가는 빠르기: out은 빠르게 떠나 느리게 닿고, in은 느리게 떠나 빠르게 닿는다. */
type Ease = "lin" | "in" | "out" | "io";
export interface Beat {
  /** 틱. */
  at: number;
  pose: Pose;
  ease?: Ease;
  /** 발이 바닥에 닿는 높이에서 더 뜬 높이 (모델 단위). */
  up?: number;
  /** 온몸의 앞뒤 자리 (모델 단위, 음수가 앞). */
  fwd?: number;
}
const EASE: Record<Ease, (u: number) => number> = {
  lin: (u) => u,
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  io: (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)),
};
const THIGH = 6;
const rad = (d: number) => (d * Math.PI) / 180;

/** 자세들을 잘게 구워 동작으로 만든다. hip은 골반의 높이다 (다리의 길이). */
export function act(name: string, len: number, loop: AnimDef["loop"], beats: Beat[], hip: number, o: { plant?: boolean } = {}): AnimDef {
  const STEP = 0.5, tracks: AnimDef["tracks"] = {}, bones = [...new Set(beats.flatMap((b) => Object.keys(b.pose)))];
  const bake = (keys: { at: number; v: V; ease: Ease }[]): Key[] => {
    const out: Key[] = [];
    for (let t = 0; t <= len + 1e-6; t += STEP) {
      let k = 0;
      while (k < keys.length - 1 && keys[k + 1].at <= t) k++;
      const a = keys[k], b = keys[Math.min(k + 1, keys.length - 1)];
      const u = t <= a.at || a === b ? 0 : Math.min(1, (t - a.at) / (b.at - a.at)), e = EASE[b.ease](u);
      out.push([t / TICK_HZ, a.v[0] + (b.v[0] - a.v[0]) * e, a.v[1] + (b.v[1] - a.v[1]) * e, a.v[2] + (b.v[2] - a.v[2]) * e]);
    }
    return out;
  };
  for (const bone of bones) tracks[bone] = { rot: bake(beats.filter((b) => b.pose[bone]).map((b) => ({ at: b.at, v: b.pose[bone], ease: b.ease ?? "out" }))) };
  if (o.plant !== false) {
    // 낮은 쪽 발이 바닥에 닿도록 몸의 높이를 맞춘다
    const drop = (p: Pose, s: "R" | "L") => {
      const a = rad(p[`leg${s}`]?.[0] ?? 0), k = rad(p[`shin${s}`]?.[0] ?? 0), z = rad(p[`leg${s}`]?.[2] ?? 0);
      return (THIGH * Math.cos(a) + (hip - THIGH) * Math.cos(a + k)) * Math.cos(z);
    };
    const pos = bake(beats.filter((b) => b.pose.legR || b.pose.legL || b.up !== undefined || b.fwd !== undefined).map((b) => ({ at: b.at, v: [0, Math.max(drop(b.pose, "R"), drop(b.pose, "L")) - hip + (b.up ?? 0), b.fwd ?? 0] as V, ease: b.ease ?? "out" })));
    if (pos.length) (tracks.tumble ??= {}).pos = pos;
  }
  return { name, length: len / TICK_HZ, loop, tracks };
}

/** 싸움 자세: 왼발을 내고 몸을 오른쪽으로 틀어, 바로 쥔 검의 칼끝을 오른쪽 앞 아래로 내린다 (설정화의 자세). */
const GUARD: Pose = {
  tumble: [0, 0, 0], body: [-5, -20, 0], head: [3, 18, 0],
  armR: [8, -14, 16], foreR: [20, 0, 0], blade: [-50, 0, 0],
  armL: [26, 0, -12], foreL: [44, 0, 0],
  legL: [22, 0, -5], shinL: [-26, 0, 0], legR: [-16, 0, 6], shinR: [-10, 0, 0],
  mantleA: [-3, 0, 0], mantleB: [-2, 0, 0],
};

export function arts(bones: BoneDef[], hip: number): AnimDef[] {
  const [b1, b2, b3, b4, b5] = COMBO;
  const A = (name: string, len: number, loop: AnimDef["loop"], beats: Beat[], o?: { plant?: boolean }) => act(name, len, loop, beats, hip, o);

  const guard = A("guard", 48, "loop", [
    { at: 0, pose: GUARD },
    { at: 24, pose: { ...GUARD, body: [-7, -21, 0], armR: [10, -14, 17], armL: [29, 0, -12], blade: [-48, 0, 0], legL: [24, 0, -5], shinL: [-30, 0, 0], legR: [-18, 0, 6], shinR: [-14, 0, 0] }, ease: "io" },
    { at: 48, pose: GUARD, ease: "io" },
  ]);

  // 1. 사선 베기: 오른쪽 어깨 위로 치켜든 검을 왼쪽 아래로 내리긋는다. 오른발을 내딛는다
  const H1 = b1.hits[0];
  const cut1 = A("attack1", b1.len, "hold", [
    { at: 0, pose: { tumble: [0, -10, 0], body: [5, -24, -5], head: [0, 30, 0], armR: [150, -12, 6], foreR: [50, 0, 0], blade: [-78, 0, 0], armL: [46, 24, -8], foreL: [50, 0, 0], legL: [26, 0, -5], shinL: [-40, 0, 0], legR: [-12, 0, 6], shinR: [-26, 0, 0], mantleA: [10, 0, 0], mantleB: [6, 0, 0] } },
    { at: H1 - 2.5, pose: { tumble: [0, -14, 0], body: [9, -30, -7], head: [-2, 40, 0], armR: [160, -16, 8], foreR: [58, 0, 0], blade: [-74, 0, 0], armL: [52, 30, -8] } },
    { at: H1 - 1, pose: { tumble: [0, -6, 0], body: [-4, -12, 0], head: [2, 14, 0], armR: [116, -14, 0], foreR: [12, 0, 0], blade: [-74, 0, 0], armL: [10, 0, -22], foreL: [30, 0, 0], legR: [20, 0, 4], shinR: [-40, 0, 0], legL: [4, 0, -5], shinL: [-22, 0, 0] }, ease: "in" },
    { at: H1, pose: { tumble: [0, 2, 0], body: [-12, 6, 3], head: [6, -6, 0], armR: [80, -6, 0], foreR: [4, 0, 0], blade: [-82, 0, 0], armL: [-22, 0, -30], legR: [42, 0, 3], shinR: [-48, 0, 0], legL: [-30, 0, -5], shinL: [-8, 0, 0], mantleA: [-34, 0, -6], mantleB: [-14, 0, 0] }, ease: "lin" },
    { at: H1 + 1, pose: { tumble: [0, 16, 0], body: [-16, 34, 6], head: [8, -28, 0], armR: [48, 50, 0], foreR: [6, 0, 0], blade: [-86, 0, 0], armL: [-34, 0, -36], mantleA: [-46, 0, -8], mantleB: [-26, 0, 0] }, ease: "lin" },
    { at: H1 + 4, pose: { tumble: [0, 20, 0], body: [-19, 44, 7], head: [9, -36, 0], armR: [34, 70, 0], foreR: [12, 0, 0], blade: [-80, 0, 0], armL: [-38, 0, -38], foreL: [20, 0, 0], legR: [46, 0, 3], shinR: [-56, 0, 0], legL: [-34, 0, -5], shinL: [-12, 0, 0], mantleA: [-20, 0, 0], mantleB: [-34, 0, 0] } },
    { at: b1.len, pose: GUARD, ease: "io" },
  ]);

  // 2. 가로 되베기: 왼쪽 허리에서 오른쪽으로 크게 긋는다. 왼발이 앞으로 나온다
  const H2 = b2.hits[0];
  const cut2 = A("attack2", b2.len, "hold", [
    { at: 0, pose: { tumble: [0, 20, 0], body: [-14, 50, 5], head: [8, -44, 0], armR: [52, 84, 0], foreR: [40, 0, 0], blade: [-72, 0, 0], armL: [-20, 0, -30], foreL: [30, 0, 0], legR: [40, 0, 3], shinR: [-52, 0, 0], legL: [-28, 0, -5], shinL: [-14, 0, 0], mantleA: [-12, 0, 0], mantleB: [-20, 0, 0] } },
    { at: H2 - 2.5, pose: { tumble: [0, 26, 0], body: [-16, 58, 6], head: [8, -56, 0], armR: [56, 96, 0], foreR: [46, 0, 0], blade: [-70, 0, 0], armL: [-10, -20, -26] } },
    { at: H2 - 1, pose: { tumble: [0, 12, 0], body: [-9, 22, 2], head: [4, -20, 0], armR: [80, 42, 0], foreR: [8, 0, 0], blade: [-84, 0, 0], armL: [0, 0, -34], legL: [14, 0, -5], shinL: [-36, 0, 0], legR: [12, 0, 3], shinR: [-24, 0, 0] }, ease: "in" },
    { at: H2, pose: { tumble: [0, -4, 0], body: [-6, -6, 0], head: [2, 4, 0], armR: [88, -4, 0], foreR: [2, 0, 0], blade: [-86, 0, 0], armL: [-16, 0, -44], legL: [40, 0, -4], shinL: [-46, 0, 0], legR: [-30, 0, 5], shinR: [-8, 0, 0], mantleA: [-30, 0, 10], mantleB: [-10, 0, 0] }, ease: "lin" },
    { at: H2 + 1, pose: { tumble: [0, -14, 0], body: [-3, -34, -3], head: [0, 28, 0], armR: [93, -50, 0], blade: [-84, 0, 0], armL: [-24, 0, -50], mantleA: [-44, 0, 14], mantleB: [-24, 0, 0] }, ease: "lin" },
    { at: H2 + 4, pose: { tumble: [0, -20, 0], body: [0, -48, -4], head: [-2, 42, 0], armR: [98, -86, 0], foreR: [8, 0, 0], blade: [-78, 0, 0], armL: [-28, 0, -52], foreL: [24, 0, 0], legL: [44, 0, -4], shinL: [-54, 0, 0], legR: [-34, 0, 5], shinR: [-12, 0, 0], mantleA: [-18, 0, 0], mantleB: [-32, 0, 0] } },
    { at: b2.len, pose: GUARD, ease: "io" },
  ]);

  // 3. 회전 베기: 왼쪽으로 한 바퀴 넘게 돌며 두 번 긋는다. 왼발로 돌고 오른발은 접는다
  const [S1, S2] = b3.hits;
  const SPIN: Pose = { armR: [90, -12, 0], foreR: [4, 0, 0], blade: [-86, 0, 0], armL: [34, 30, -8], foreL: [84, 0, 0], legL: [8, 0, -4], shinL: [-22, 0, 0], legR: [24, 0, 20], shinR: [-58, 0, 0], mantleA: [-58, 0, -14], mantleB: [-18, 0, 0] };
  const spin = A("attack3", b3.len, "hold", [
    { at: 0, pose: { tumble: [0, -20, 0], body: [-2, -50, -4], head: [0, 46, 0], armR: [96, -88, 0], foreR: [10, 0, 0], blade: [-78, 0, 0], armL: [-20, 0, -44], foreL: [30, 0, 0], legL: [40, 0, -4], shinL: [-52, 0, 0], legR: [-30, 0, 5], shinR: [-14, 0, 0], mantleA: [-14, 0, 0], mantleB: [-24, 0, 0] } },
    { at: S1 - 3, pose: { tumble: [-4, -28, 0], body: [-4, -58, -4], head: [0, 60, 0], armR: [94, -96, 0], foreR: [16, 0, 0], armL: [10, 30, -20], foreL: [60, 0, 0] } },
    { at: S1, pose: { ...SPIN, tumble: [-8, 30, 4], body: [-4, -16, 0], head: [2, 16, 0], armR: [86, -14, 0] }, ease: "in", up: 0 },
    { at: (S1 + S2) / 2, pose: { ...SPIN, tumble: [-6, 190, 4], body: [-2, -4, 0], head: [2, 30, 0] }, ease: "lin", up: 1.6 },
    { at: S2, pose: { ...SPIN, tumble: [-8, 348, 4], body: [-6, 4, 0], head: [4, 6, 0], armR: [84, 8, 0] }, ease: "lin", up: 0.6 },
    { at: S2 + 2, pose: { tumble: [-4, 372, 0], body: [-12, 30, 4], head: [8, -24, 0], armR: [70, 58, 0], foreR: [6, 0, 0], blade: [-84, 0, 0], armL: [-14, 0, -48], foreL: [20, 0, 0], legR: [38, 0, 10], shinR: [-46, 0, 0], legL: [-30, 0, -8], shinL: [-10, 0, 0], mantleA: [-40, 0, 0], mantleB: [-40, 0, 0] }, ease: "lin" },
    { at: S2 + 5, pose: { tumble: [0, 366, 0], body: [-15, 40, 5], head: [9, -34, 0], armR: [56, 74, 0], foreR: [12, 0, 0], blade: [-80, 0, 0], armL: [-20, 0, -50], legR: [42, 0, 10], shinR: [-54, 0, 0], legL: [-32, 0, -8], shinL: [-14, 0, 0], mantleA: [-10, 0, 0], mantleB: [-30, 0, 0] } },
    { at: b3.len, pose: { ...GUARD, tumble: [0, 360, 0] }, ease: "io" },
  ]);

  // 4. 올려베기: 깊이 웅크렸다가 왼쪽 아래에서 머리 위로 올려 긋고, 그 힘으로 뛰어오른다
  const H4 = b4.hits[0];
  const rise = A("attack4", b4.len, "hold", [
    { at: 0, pose: { tumble: [0, 16, 0], body: [-30, 40, 6], head: [22, -36, 0], armR: [30, 70, 0], foreR: [30, 0, 0], blade: [-80, 0, 0], armL: [30, 0, -24], foreL: [50, 0, 0], legL: [-20, 0, -6], shinL: [-70, 0, 0], legR: [62, 0, 6], shinR: [-92, 0, 0], mantleA: [6, 0, 0], mantleB: [10, 0, 0] } },
    { at: H4 - 3, pose: { tumble: [0, 20, 0], body: [-36, 46, 6], head: [26, -42, 0], armR: [26, 78, 0], foreR: [34, 0, 0], blade: [-84, 0, 0], legR: [68, 0, 6], shinR: [-100, 0, 0], legL: [-24, 0, -6], shinL: [-76, 0, 0] } },
    { at: H4 - 1, pose: { tumble: [0, 8, 0], body: [-14, 14, 2], head: [10, -12, 0], armR: [66, 24, 0], foreR: [6, 0, 0], blade: [-92, 0, 0], armL: [10, 0, -30], legR: [44, 0, 4], shinR: [-58, 0, 0], legL: [-16, 0, -5], shinL: [-30, 0, 0] }, ease: "in" },
    { at: H4, pose: { tumble: [0, 0, 0], body: [0, -6, 0], head: [-4, 6, 0], armR: [108, 0, 0], foreR: [2, 0, 0], blade: [-84, 0, 0], armL: [-24, 0, -40], foreL: [20, 0, 0], legR: [20, 0, 3], shinR: [-20, 0, 0], legL: [-10, 0, -4], shinL: [-12, 0, 0], mantleA: [-20, 0, 0], mantleB: [10, 0, 0] }, ease: "lin", up: 1 },
    { at: H4 + 2, pose: { tumble: [6, -8, 0], body: [16, -24, -4], head: [-16, 18, 0], armR: [178, -16, 0], foreR: [4, 0, 0], blade: [-72, 0, 0], armL: [-44, 0, -46], legL: [56, 0, -4], shinL: [-88, 0, 0], legR: [-14, 0, 4], shinR: [-8, 0, 0], mantleA: [-8, 0, 0], mantleB: [16, 0, 0] }, ease: "lin", up: 12 },
    { at: H4 + 5, pose: { tumble: [8, -12, 0], body: [18, -28, -4], head: [-18, 22, 0], armR: [190, -22, 0], foreR: [10, 0, 0], blade: [-62, 0, 0], armL: [-50, 0, -50], legL: [62, 0, -4], shinL: [-96, 0, 0], legR: [-18, 0, 4], shinR: [-14, 0, 0], mantleA: [-30, 0, 0], mantleB: [-30, 0, 0] }, up: 15 },
    { at: b4.len - 3, pose: { tumble: [0, -4, 0], body: [-8, -22, 0], head: [6, 18, 0], armR: [40, -10, 10], foreR: [20, 0, 0], blade: [-70, 0, 0], armL: [20, 0, -30], foreL: [40, 0, 0], legL: [36, 0, -5], shinL: [-60, 0, 0], legR: [-22, 0, 6], shinR: [-36, 0, 0], mantleA: [-70, 0, 0], mantleB: [-50, 0, 0] }, ease: "in", up: 0 },
    { at: b4.len, pose: GUARD },
  ]);

  // 5. 도약 내려찍기: 뛰어올라 앞으로 한 바퀴 돌고, 두 손으로 바닥까지 내려찍는다
  const H5 = b5.hits[0], T0 = b5.step[0];
  const TUCK: Pose = { body: [-26, 0, 0], head: [22, 0, 0], armR: [164, 12, 0], foreR: [8, 0, 0], blade: [-82, 0, 0], armL: [160, -14, 0], foreL: [14, 0, 0], legR: [86, 0, 4], shinR: [-112, 0, 0], legL: [70, 0, -4], shinL: [-104, 0, 0], mantleA: [-30, 0, 0], mantleB: [-20, 0, 0] };
  const SLAM: Pose = { tumble: [-360, 0, 0], body: [-40, 4, 0], head: [28, -4, 0], armR: [60, 10, 0], foreR: [4, 0, 0], blade: [-70, 0, 0], armL: [56, -14, 0], foreL: [12, 0, 0], legR: [78, 0, 4], shinR: [-88, 0, 0], legL: [-44, 0, -5], shinL: [-52, 0, 0], mantleA: [-70, 0, 0], mantleB: [-40, 0, 0] };
  const slam = A("attack5", b5.len, "hold", [
    { at: 0, pose: { tumble: [0, 0, 0], body: [-28, -14, 0], head: [22, 12, 0], armR: [-36, -8, 14], foreR: [20, 0, 0], blade: [-70, 0, 0], armL: [-28, 0, -16], foreL: [30, 0, 0], legL: [50, 0, -5], shinL: [-88, 0, 0], legR: [16, 0, 5], shinR: [-70, 0, 0], mantleA: [-20, 0, 0], mantleB: [-10, 0, 0] } },
    { at: T0 - 1, pose: { tumble: [0, 0, 0], body: [-36, -16, 0], head: [28, 14, 0], armR: [-48, -8, 16], blade: [-66, 0, 0], armL: [-38, 0, -18], legL: [58, 0, -5], shinL: [-102, 0, 0], legR: [22, 0, 5], shinR: [-82, 0, 0] } },
    { at: T0 + 2, pose: { ...TUCK, tumble: [-30, 0, 0], body: [0, 0, 0], head: [0, 0, 0], armR: [150, 10, 0], armL: [146, -12, 0], legR: [30, 0, 4], shinR: [-30, 0, 0], legL: [-10, 0, -4], shinL: [-20, 0, 0], mantleA: [10, 0, 0], mantleB: [10, 0, 0] }, ease: "in", up: 9 },
    { at: T0 + 5, pose: { ...TUCK, tumble: [-150, 0, 0] }, ease: "lin", up: 27 },
    { at: H5 - 3, pose: { ...TUCK, tumble: [-290, 0, 0] }, ease: "lin", up: 26 },
    { at: H5 - 1, pose: { ...SLAM, tumble: [-345, 0, 0], body: [-10, 0, 0], head: [6, 0, 0], armR: [128, 10, 0], armL: [124, -14, 0], legR: [60, 0, 4], shinR: [-50, 0, 0], legL: [-10, 0, -5], shinL: [-40, 0, 0], mantleA: [-110, 0, 0], mantleB: [-40, 0, 0] }, ease: "lin", up: 11 },
    { at: H5, pose: SLAM, ease: "lin", up: 0 },
    { at: H5 + 2, pose: { ...SLAM, body: [-46, 4, 0], head: [32, -4, 0], armR: [54, 10, 0], armL: [50, -14, 0], mantleA: [-20, 0, 0], mantleB: [-30, 0, 0] } },
    { at: b5.chain - 3, pose: { ...SLAM, body: [-42, 4, 0], mantleA: [-6, 0, 0], mantleB: [-6, 0, 0] }, ease: "io" },
    { at: b5.len, pose: { ...GUARD, tumble: [-360, 0, 0] }, ease: "io" },
  ]);

  // 공중 내려찍기: 검을 머리 위로 치켜들고 잠깐 떴다가, 두 손으로 곧게 내리찍는다. 바닥에 닿으면 한쪽 무릎을 꿇었다 일어선다
  const HG = PLUNGE.hang, LAND = HG + 4;
  const DIVE: Pose = { tumble: [-28, 0, 0], body: [-16, 0, 0], head: [30, 0, 0], armR: [52, 12, 0], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [48, -16, 0], foreL: [16, 0, 0], legL: [-16, 0, -5], shinL: [-56, 0, 0], legR: [26, 0, 5], shinR: [-80, 0, 0], mantleA: [-120, 0, 0], mantleB: [-30, 0, 0] };
  const KNEEL: Pose = { tumble: [0, 0, 0], body: [-34, 0, 0], head: [26, 0, 0], armR: [68, 10, 0], foreR: [8, 0, 0], blade: [-80, 0, 0], armL: [64, -16, 0], foreL: [14, 0, 0], legR: [84, 0, 5], shinR: [-98, 0, 0], legL: [-30, 0, -5], shinL: [-76, 0, 0], mantleA: [-60, 0, 0], mantleB: [-40, 0, 0] };
  const plunge = A("plunge", LAND + PLUNGE.rise, "hold", [
    { at: 0, pose: { tumble: [10, 0, 0], body: [14, 0, 0], head: [-10, 0, 0], armR: [150, 12, 0], foreR: [20, 0, 0], blade: [-60, 0, 0], armL: [146, -14, 0], foreL: [26, 0, 0], legL: [52, 0, -5], shinL: [-92, 0, 0], legR: [8, 0, 5], shinR: [-58, 0, 0], mantleA: [10, 0, 0], mantleB: [10, 0, 0] } },
    { at: HG - 1, pose: { tumble: [16, 0, 0], body: [20, 0, 0], head: [-14, 0, 0], armR: [182, 12, 0], foreR: [30, 0, 0], blade: [-50, 0, 0], armL: [178, -14, 0], foreL: [36, 0, 0], legL: [60, 0, -5], shinL: [-100, 0, 0], legR: [12, 0, 5], shinR: [-66, 0, 0] } },
    { at: HG + 2, pose: DIVE, ease: "in" },
    { at: LAND - 1, pose: DIVE },
    { at: LAND, pose: KNEEL, ease: "lin" },
    { at: LAND + 2, pose: { ...KNEEL, body: [-40, 0, 0], head: [30, 0, 0], mantleA: [-10, 0, 0], mantleB: [-20, 0, 0] } },
    { at: LAND + 7, pose: { ...KNEEL, body: [-36, 0, 0], mantleA: [-4, 0, 0], mantleB: [-4, 0, 0] }, ease: "io" },
    { at: LAND + PLUNGE.rise, pose: GUARD, ease: "io" },
  ], { plant: false });
  // 무릎을 꿇은 높이는 공중에서는 쓰지 않는다 (높이는 규칙이 정한다). 닿은 뒤에만 몸을 낮춘다
  const kneel = act("k", 1, "hold", [{ at: 0, pose: KNEEL }], hip).tracks.tumble.pos![0][2], stand = act("g", 1, "hold", [{ at: 0, pose: GUARD }], hip).tracks.tumble.pos![0][2];
  plunge.tracks.tumble.pos = [[0, 0, 0, 0], [(LAND - 1) / TICK_HZ, 0, 0, 0], [LAND / TICK_HZ, 0, kneel, 0], [(LAND + 7) / TICK_HZ, 0, kneel, 0], [(LAND + PLUNGE.rise) / TICK_HZ, 0, stand, 0]];

  // 뛰어오르기와 내려오기. 높이는 규칙이 정하고 여기서는 몸의 모양만 잡는다
  const SWORD_DOWN: Pose = { blade: [-30, 0, 0] };
  const jump = A("jump", 9, "hold", [
    { at: 0, pose: { ...SWORD_DOWN, tumble: [0, 0, 0], body: [-16, 0, 0], head: [10, 0, 0], armR: [-10, 0, 10], foreR: [30, 0, 0], armL: [-10, 0, -10], foreL: [30, 0, 0], legL: [30, 0, -4], shinL: [-60, 0, 0], legR: [10, 0, 4], shinR: [-40, 0, 0], mantleA: [0, 0, 0], mantleB: [0, 0, 0] } },
    { at: 3, pose: { ...SWORD_DOWN, tumble: [-6, 0, 0], body: [-8, -8, 0], head: [2, 6, 0], armR: [-38, 0, 16], foreR: [24, 0, 0], armL: [-30, 0, -18], foreL: [34, 0, 0], legL: [54, 0, -4], shinL: [-92, 0, 0], legR: [-18, 0, 4], shinR: [-12, 0, 0], mantleA: [6, 0, 0], mantleB: [16, 0, 0] } },
    { at: 9, pose: { ...SWORD_DOWN, tumble: [-4, 0, 0], body: [-4, -8, 0], head: [0, 6, 0], armR: [-28, 0, 20], foreR: [28, 0, 0], armL: [-20, 0, -24], foreL: [36, 0, 0], legL: [44, 0, -4], shinL: [-80, 0, 0], legR: [-12, 0, 4], shinR: [-20, 0, 0], mantleA: [0, 0, 0], mantleB: [8, 0, 0] } },
  ], { plant: false });
  const fall = A("fall", 9, "hold", [
    { at: 0, pose: { ...SWORD_DOWN, tumble: [-4, 0, 0], body: [-4, -8, 0], head: [0, 6, 0], armR: [-28, 0, 20], foreR: [28, 0, 0], armL: [-20, 0, -24], foreL: [36, 0, 0], legL: [44, 0, -4], shinL: [-80, 0, 0], legR: [-12, 0, 4], shinR: [-20, 0, 0], mantleA: [0, 0, 0], mantleB: [8, 0, 0] } },
    { at: 6, pose: { ...SWORD_DOWN, tumble: [4, 0, 0], body: [6, -6, 0], head: [8, 4, 0], armR: [16, 0, 40], foreR: [30, 0, 0], armL: [20, 0, -44], foreL: [34, 0, 0], legL: [26, 0, -6], shinL: [-44, 0, 0], legR: [2, 0, 6], shinR: [-30, 0, 0], mantleA: [-70, 0, 0], mantleB: [-40, 0, 0] }, ease: "io" },
    { at: 9, pose: { ...SWORD_DOWN, tumble: [4, 0, 0], body: [6, -6, 0], head: [8, 4, 0], armR: [12, 0, 44], foreR: [30, 0, 0], armL: [16, 0, -48], foreL: [34, 0, 0], legL: [22, 0, -6], shinL: [-40, 0, 0], legR: [4, 0, 6], shinR: [-28, 0, 0], mantleA: [-90, 0, 0], mantleB: [-46, 0, 0] } },
  ], { plant: false });
  // 내려선 순간: 무릎을 굽혀 받는다
  const land = A("land", 7, "hold", [
    { at: 0, pose: { ...SWORD_DOWN, tumble: [0, 0, 0], body: [-22, -6, 0], head: [14, 4, 0], armR: [10, 0, 26], foreR: [30, 0, 0], armL: [14, 0, -28], foreL: [36, 0, 0], legL: [48, 0, -6], shinL: [-84, 0, 0], legR: [20, 0, 6], shinR: [-66, 0, 0], mantleA: [-40, 0, 0], mantleB: [-30, 0, 0] } },
    { at: 7, pose: { ...SWORD_DOWN, tumble: [0, 0, 0], body: [-4, 0, 0], head: [2, 0, 0], armR: [0, 0, 8], foreR: [14, 0, 0], armL: [0, 0, -8], foreL: [14, 0, 0], legL: [6, 0, -3], shinL: [-10, 0, 0], legR: [-4, 0, 3], shinR: [-6, 0, 0], mantleA: [0, 0, 0], mantleB: [0, 0, 0] }, ease: "io" },
  ]);

  // 검을 거둔다: 앞으로 한 번 세웠다가 바깥 아래로 털고 손을 편다. 오른팔에만 걸려서 걷는 중에도 쓴다
  const dismiss = A("dismiss", DISMISS, "hold", [
    { at: 0, pose: { armR: [8, -14, 16], foreR: [20, 0, 0], blade: [-50, 0, 0] } },
    { at: 4, pose: { armR: [78, 6, 0], foreR: [34, 0, 0], blade: [-22, 0, 0] } },
    { at: 7, pose: { armR: [36, -46, 40], foreR: [6, 0, 0], blade: [-84, 0, 0] }, ease: "in" },
    { at: 11, pose: { armR: [32, -44, 44], foreR: [8, 0, 0], blade: [-86, 0, 0] } },
    { at: DISMISS, pose: { armR: [0, 0, 5], foreR: [14, 0, 0], blade: [-80, 0, 0] }, ease: "io" },
  ], { plant: false });

  // 검을 든 채 달릴 때의 오른팔: 팔꿈치를 접어 손을 허리 옆에 두고, 바로 쥔 검의 칼끝을 가는 쪽 앞·아래로 겨눈다
  const CARRY: Pose = { armR: [-20, -10, 16], foreR: [40, 0, 0], blade: [-16, 0, 0] };
  // 달리기: 몸을 앞으로 기울이고 무릎을 높이 든다. 왼팔은 뒤로 덜 젖혀서 망토를 뚫지 않고, 망토는 뒤로 날리며 펄럭인다.
  // armed면 검을 든 달리기다: 오른 어깨를 뒤로 빼고 몸을 조금 틀어, 검을 든 팔은 거의 흔들지 않고 칼끝을 앞으로 겨눈다
  const stride = (s: 1 | -1, t: number, armed: boolean): Beat[] => {
    const R = s > 0 ? "R" : "L", L = s > 0 ? "L" : "R", twist = armed ? -14 : 0;
    const left = (fwd: boolean): Pose => ({ armL: fwd ? [48, 0, -10] : [-14, 0, -16], foreL: [fwd ? 74 : 50, 0, 0] });
    const right = (fwd: boolean): Pose => (armed ? { armR: [fwd ? -16 : -24, -10, 16], foreR: [fwd ? 44 : 38, 0, 0], blade: [fwd ? -18 : -14, 0, 0] } : { armR: fwd ? [46, 0, 10] : [-40, 0, 14], foreR: [fwd ? 74 : 56, 0, 0] });
    return [
      // 앞발이 닿는 순간
      { at: t, pose: { tumble: [-4, 0, 0], body: [-17 - (armed ? 3 : 0), twist - (armed ? 5 : 9) * s, 0], head: [11, -twist + (armed ? 4 : 7) * s, 0], [`leg${R}`]: [50, 0, 0], [`shin${R}`]: [-24, 0, 0], [`leg${L}`]: [-38, 0, 0], [`shin${L}`]: [-62, 0, 0], ...left(s < 0), ...right(s > 0 ? false : true), cloakA: [-46, 0, -5], cloakB: [20, 0, 0] } as Pose, ease: "lin", up: 0.9 },
      // 몸이 그 발 위를 지나며 가라앉고, 뒷발이 접혀 올라온다
      { at: t + 4, pose: { tumble: [-4, 0, 0], body: [-20 - (armed ? 3 : 0), twist, 0], head: [13, -twist, 0], [`leg${R}`]: [4, 0, 0], [`shin${R}`]: [-26, 0, 0], [`leg${L}`]: [24, 0, 0], [`shin${L}`]: [-104, 0, 0], cloakA: [-36, 0, -9], cloakB: [-8, 0, 0] } as Pose, ease: "lin", up: 0 },
    ];
  };
  const runOf = (name: string, armed: boolean) => A(name, 16, "loop", [...stride(1, 0, armed), ...stride(-1, 8, armed), ...stride(1, 16, armed).slice(0, 1)]);
  const run = runOf("run", false), runArmed = runOf("runArmed", true);
  // 검을 든 걷기: 오른 어깨를 조금 뒤로 빼고, 칼끝을 오른쪽 앞 아래로 내린 채 왼팔만 가볍게 흔들며 걷는다 (설정화의 자세)
  const pace = (s: 1 | -1, t: number): Beat[] => {
    const R = s > 0 ? "R" : "L", L = s > 0 ? "L" : "R";
    return [
      { at: t, pose: { tumble: [0, 0, 0], body: [-5, -13 - 3 * s, 0], head: [3, 12 + 2 * s, 0], [`leg${R}`]: [27, 0, 0], [`shin${R}`]: [-6, 0, 0], [`leg${L}`]: [-24, 0, 0], [`shin${L}`]: [-20, 0, 0], armL: [s > 0 ? -16 : 22, 0, -8], foreL: [s > 0 ? 14 : 28, 0, 0], armR: [4 - 3 * s, -12, 15], foreR: [22, 0, 0], blade: [-46 - 2 * s, 0, 0], cloakA: [-9, 0, 0], cloakB: [-5, 0, 0] } as Pose, ease: "lin" },
      { at: t + 6, pose: { tumble: [0, 0, 0], body: [-5, -13, 0], head: [3, 12, 0], [`leg${R}`]: [2, 0, 0], [`shin${R}`]: [-8, 0, 0], [`leg${L}`]: [14, 0, 0], [`shin${L}`]: [-46, 0, 0], cloakA: [-5, 0, 0], cloakB: [-9, 0, 0] } as Pose, ease: "lin" },
    ];
  };
  const walkArmed = A("walkArmed", 24, "loop", [...pace(1, 0), ...pace(-1, 12), ...pace(1, 24).slice(0, 1)]);

  // 대시: 몸을 낮게 던지고 두 팔을 뒤로 뻗는다. 끝에서 달리는 자세로 풀린다
  const DT_ = DASH.ticks;
  const dash = A("dash", DT_, "hold", [
    { at: 0, pose: { ...CARRY, tumble: [-22, 0, 0], body: [-30, 0, 0], head: [34, 0, 0], armR: [-56, 0, 18], foreR: [8, 0, 0], armL: [-52, 0, -18], foreL: [8, 0, 0], legR: [62, 0, 0], shinR: [-40, 0, 0], legL: [-48, 0, 0], shinL: [-30, 0, 0], cloakA: [-46, 0, -6], cloakB: [16, 0, 0] }, up: 0.6 },
    { at: DT_ - 3, pose: { ...CARRY, tumble: [-24, 0, 0], body: [-32, 0, 0], head: [36, 0, 0], armR: [-62, 0, 20], foreR: [6, 0, 0], armL: [-58, 0, -20], foreL: [6, 0, 0], legR: [66, 0, 0], shinR: [-46, 0, 0], legL: [-54, 0, 0], shinL: [-24, 0, 0], cloakA: [-52, 0, -6], cloakB: [4, 0, 0] }, up: 0.8 },
    { at: DT_, pose: { ...CARRY, tumble: [-8, 0, 0], body: [-18, 0, 0], head: [14, 0, 0], armR: [-30, 0, 14], foreR: [40, 0, 0], armL: [30, 0, -10], foreL: [60, 0, 0], legR: [30, 0, 0], shinR: [-50, 0, 0], legL: [-20, 0, 0], shinL: [-40, 0, 0], cloakA: [-30, 0, -5], cloakB: [-30, 0, 0] }, ease: "io", up: 0 },
  ]);
  // 뒤로 물러나는 대시: 상대를 본 채 낮게 뛰어 물러나, 한 손으로 바닥을 짚듯 미끄러져 선다
  const backstep = A("backstep", DT_, "hold", [
    { at: 0, pose: { ...CARRY, tumble: [10, 0, 0], body: [-22, -12, 0], head: [16, 10, 0], armR: [-20, 0, 30], foreR: [30, 0, 0], armL: [50, 0, -24], foreL: [30, 0, 0], legR: [-30, 0, 4], shinR: [-30, 0, 0], legL: [44, 0, -4], shinL: [-70, 0, 0], cloakA: [30, 0, 0], cloakB: [20, 0, 0] }, up: 2.4 },
    { at: DT_ - 3, pose: { ...CARRY, tumble: [8, 0, 0], body: [-26, -14, 0], head: [20, 12, 0], armR: [-24, 0, 34], foreR: [24, 0, 0], armL: [56, 0, -26], foreL: [24, 0, 0], legR: [-40, 0, 4], shinR: [-20, 0, 0], legL: [40, 0, -4], shinL: [-76, 0, 0], cloakA: [40, 0, 0], cloakB: [26, 0, 0] }, up: 1.4 },
    { at: DT_, pose: { ...GUARD, body: [-14, -20, 0], head: [10, 18, 0], legL: [34, 0, -5], shinL: [-52, 0, 0], legR: [-30, 0, 6], shinR: [-22, 0, 0], cloakA: [10, 0, 0], cloakB: [14, 0, 0] }, ease: "io", up: 0 },
  ]);

  // 대시 스킬 수블리마티오 (승화): 대시의 기세로 낮게 미끄러져 들어가, 몸을 한 바퀴 틀며 솟구친다. 칼끝이 바닥에서 머리 위까지 나선을 그리고, 검을 하늘로 세운 채 내려선다
  const RH = RUSH.hits[0];
  const CORK: Pose = { body: [0, 8, 0], head: [-4, 14, 0], foreR: [4, 0, 0], armL: [30, 34, -10], foreL: [80, 0, 0], legR: [54, 0, 12], shinR: [-84, 0, 0], legL: [10, 0, -4], shinL: [-36, 0, 0], cloakA: [-56, 0, -12], cloakB: [-20, 0, 0] };
  const rush = A("rush", RUSH.len, "hold", [
    { at: 0, pose: { tumble: [-16, -12, 0], body: [-26, -30, 0], head: [24, 38, 0], armR: [-44, -10, 30], foreR: [8, 0, 0], blade: [-82, 0, 0], armL: [44, 20, -10], foreL: [50, 0, 0], legL: [58, 0, -4], shinL: [-62, 0, 0], legR: [-46, 0, 4], shinR: [-30, 0, 0], cloakA: [-44, 0, -6], cloakB: [10, 0, 0] }, up: 0 },
    // 몸을 오른쪽으로 감는다 (칼은 뒤 아래에 끌린다)
    { at: RH - 2, pose: { tumble: [-20, -44, 0], body: [-28, -40, 0], head: [26, 60, 0], armR: [-56, -16, 34], foreR: [6, 0, 0], blade: [-80, 0, 0], armL: [50, 24, -10], legL: [66, 0, -4], shinL: [-78, 0, 0], legR: [-50, 0, 4], shinR: [-24, 0, 0] }, up: 0 },
    // 풀며 솟는다: 칼이 바닥을 스쳐 앞으로 올라온다
    { at: RH - 1, pose: { tumble: [-14, -10, 0], body: [-18, -14, 0], head: [14, 16, 0], armR: [28, -10, 22], foreR: [4, 0, 0], blade: [-74, 0, 0], armL: [20, 10, -24], foreL: [50, 0, 0], legL: [50, 0, -4], shinL: [-70, 0, 0], legR: [-30, 0, 4], shinR: [-30, 0, 0] }, ease: "in", up: 0 },
    { at: RH, pose: { ...CORK, tumble: [-8, 40, 0], body: [-8, 4, 0], armR: [86, -8, 6], blade: [-72, 0, 0], legR: [40, 0, 6], shinR: [-50, 0, 0], legL: [-24, 0, -4], shinL: [-12, 0, 0] }, ease: "lin", up: 1.5 },
    { at: RH + 1.5, pose: { ...CORK, tumble: [-2, 150, 0], armR: [118, -2, 0], blade: [-70, 0, 0] }, ease: "lin", up: 7 },
    { at: RH + 3, pose: { ...CORK, tumble: [2, 268, 0], armR: [148, 6, 0], blade: [-66, 0, 0] }, ease: "lin", up: 10 },
    { at: RH + 4.5, pose: { ...CORK, tumble: [2, 344, 0], body: [2, 4, 0], head: [-8, 4, 0], armR: [168, 8, 0], blade: [-70, 0, 0], legR: [30, 0, 8], shinR: [-50, 0, 0], cloakA: [-30, 0, -6] }, ease: "lin", up: 7 },
    // 내려선다: 검은 하늘로 선 채다
    { at: RUSH.chain, pose: { tumble: [0, 360, 0], body: [-8, 6, 0], head: [4, -6, 0], armR: [160, 10, 0], foreR: [10, 0, 0], blade: [-68, 0, 0], armL: [-10, 0, -34], foreL: [30, 0, 0], legR: [44, 0, 4], shinR: [-62, 0, 0], legL: [-22, 0, -5], shinL: [-34, 0, 0], cloakA: [-4, 0, 0], cloakB: [-24, 0, 0] }, ease: "out", up: 0 },
    { at: RUSH.chain + 5, pose: { tumble: [0, 360, 0], body: [-6, -4, 0], head: [4, 4, 0], armR: [112, 2, 4], foreR: [16, 0, 0], blade: [-62, 0, 0], armL: [0, 0, -26], foreL: [36, 0, 0], legR: [34, 0, 4], shinR: [-46, 0, 0], legL: [-18, 0, -5], shinL: [-22, 0, 0], cloakA: [4, 0, 0], cloakB: [-6, 0, 0] }, ease: "io", up: 0 },
    { at: RUSH.len, pose: { ...GUARD, tumble: [0, 360, 0] }, ease: "io", up: 0 },
  ]);

  // 강공격 (가르기): 두 손으로 검을 머리 뒤까지 치켜들고 몸을 활처럼 젖혀 힘을 모은다. 뛰어들며 바닥까지 내리쪼개고, 박힌 검을 뽑아 든다
  const HH = HEAVY.hits[0], HS = HEAVY.step[0];
  const HOIST: Pose = { tumble: [8, -10, 0], body: [20, -16, -4], head: [-12, 14, 0], armR: [176, 12, 6], foreR: [52, 0, 0], blade: [-66, 0, 0], armL: [172, -18, -6], foreL: [56, 0, 0], legL: [30, 0, -6], shinL: [-46, 0, 0], legR: [-26, 0, 6], shinR: [-34, 0, 0], cloakA: [16, 0, 0], cloakB: [14, 0, 0] };
  const CLEAVE: Pose = { tumble: [-8, 8, 0], body: [-46, 10, 4], head: [30, -8, 0], armR: [50, 10, 0], foreR: [4, 0, 0], blade: [-64, 0, 0], armL: [48, -16, 0], foreL: [10, 0, 0], legL: [80, 0, -5], shinL: [-90, 0, 0], legR: [-48, 0, 6], shinR: [-48, 0, 0], cloakA: [-60, 0, 0], cloakB: [-30, 0, 0] };
  const heavy = A("heavy", HEAVY.len, "hold", [
    // 검을 뒤로 돌려 올린다
    { at: 0, pose: { ...GUARD, body: [-10, -26, 0], armR: [-10, -16, 20], foreR: [20, 0, 0], blade: [-60, 0, 0], armL: [30, 10, -10] } },
    { at: 5, pose: { ...HOIST, tumble: [2, -8, 0], body: [8, -20, -4], head: [-4, 16, 0], armR: [150, 4, 10], foreR: [70, 0, 0], armL: [140, -20, -8], foreL: [76, 0, 0] }, ease: "io" },
    // 끝까지 치켜들고 버틴다. 몸이 더 젖혀지고 무릎이 깊어진다
    { at: 9, pose: HOIST },
    { at: HS - 1, pose: { ...HOIST, tumble: [10, -12, 0], body: [24, -18, -5], head: [-14, 16, 0], armR: [182, 12, 6], foreR: [58, 0, 0], armL: [178, -18, -6], foreL: [62, 0, 0], legL: [38, 0, -6], shinL: [-62, 0, 0], legR: [-30, 0, 6], shinR: [-46, 0, 0] } },
    // 뛰어들며 내리친다
    { at: HH - 1.5, pose: { tumble: [0, -2, 0], body: [4, -4, 0], head: [-2, 4, 0], armR: [150, 8, 0], foreR: [20, 0, 0], blade: [-76, 0, 0], armL: [146, -16, 0], foreL: [26, 0, 0], legL: [56, 0, -5], shinL: [-70, 0, 0], legR: [-20, 0, 6], shinR: [-60, 0, 0], cloakA: [10, 0, 0], cloakB: [20, 0, 0] }, ease: "in", up: 4.5 },
    { at: HH, pose: CLEAVE, ease: "lin", up: 0 },
    { at: HH + 2, pose: { ...CLEAVE, body: [-54, 10, 4], head: [36, -8, 0], armR: [42, 10, 0], armL: [40, -16, 0], cloakA: [-20, 0, 0], cloakB: [-40, 0, 0] } },
    { at: HH + 8, pose: { ...CLEAVE, body: [-48, 10, 4], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] }, ease: "io" },
    // 박힌 검을 비틀어 뽑는다
    { at: HEAVY.chain - 3, pose: { ...CLEAVE, tumble: [-4, 0, 0], body: [-36, -8, 0], head: [24, 8, 0], armR: [60, -6, 6], blade: [-74, 0, 0], armL: [20, 0, -20], foreL: [30, 0, 0], legL: [70, 0, -5], shinL: [-84, 0, 0], cloakA: [-4, 0, 0], cloakB: [-6, 0, 0] }, ease: "io" },
    { at: HEAVY.len, pose: GUARD, ease: "io" },
  ]);

  // 스킬1 디솔루티오: 검을 얼굴 앞에 세우고 왼손으로 칼몸을 훑어 달군다. 오른쪽 뒤로 크게 당겼다가, 파고들며 정면을 넓게 긋고 그대로 버틴다
  const DH = SKILL.hits[0], DS = SKILL.step[0];
  const HEAT: Pose = { tumble: [0, 0, 0], body: [2, 8, 0], head: [0, -6, 0], armR: [76, 18, 0], foreR: [58, 0, 0], blade: [-42, 0, 0], armL: [84, -30, 0], foreL: [70, 0, 0], legL: [14, 0, -5], shinL: [-22, 0, 0], legR: [-10, 0, 5], shinR: [-12, 0, 0], cloakA: [6, 0, 0], cloakB: [10, 0, 0] };
  const skill = A("skill", SKILL.len, "hold", [
    { at: 0, pose: { ...HEAT, armR: [50, 10, 0], foreR: [40, 0, 0], blade: [-60, 0, 0], armL: [50, -16, 0], foreL: [50, 0, 0] } },
    { at: 3, pose: HEAT },
    // 왼손이 손잡이 쪽에서 칼끝 쪽으로 훑어 올라간다
    { at: DS - 4, pose: { ...HEAT, body: [6, 10, 0], head: [-4, -8, 0], armL: [112, -26, 0], foreL: [44, 0, 0], cloakA: [16, 0, 0], cloakB: [20, 0, 0] }, ease: "io" },
    { at: DS - 1, pose: { tumble: [0, -18, 0], body: [2, -52, -4], head: [0, 62, 0], armR: [98, -90, 0], foreR: [20, 0, 0], blade: [-78, 0, 0], armL: [40, 34, -8], foreL: [56, 0, 0], legL: [36, 0, -5], shinL: [-54, 0, 0], legR: [-26, 0, 6], shinR: [-30, 0, 0], cloakA: [-10, 0, 0], cloakB: [-20, 0, 0] } },
    { at: DH - 1, pose: { tumble: [-4, -6, 0], body: [-8, -16, 0], head: [4, 16, 0], armR: [92, -40, 0], foreR: [6, 0, 0], blade: [-84, 0, 0], armL: [0, 0, -30], foreL: [30, 0, 0], legR: [26, 0, 4], shinR: [-40, 0, 0], legL: [0, 0, -5], shinL: [-24, 0, 0] }, ease: "in" },
    { at: DH, pose: { tumble: [-6, 8, 0], body: [-12, 10, 2], head: [6, -10, 0], armR: [88, -8, 0], foreR: [2, 0, 0], blade: [-86, 0, 0], armL: [-20, 0, -40], foreL: [20, 0, 0], legR: [50, 0, 3], shinR: [-54, 0, 0], legL: [-36, 0, -5], shinL: [-10, 0, 0], cloakA: [-44, 0, -8], cloakB: [-14, 0, 0] }, ease: "lin" },
    { at: DH + 1, pose: { tumble: [-4, 22, 0], body: [-12, 40, 4], head: [6, -40, 0], armR: [84, 62, 0], blade: [-84, 0, 0], armL: [-30, 0, -48], cloakA: [-40, 0, -10], cloakB: [-26, 0, 0] }, ease: "lin" },
    { at: DH + 4, pose: { tumble: [0, 30, 0], body: [-14, 54, 5], head: [8, -58, 0], armR: [80, 100, 0], foreR: [8, 0, 0], blade: [-80, 0, 0], armL: [-34, 0, -54], foreL: [16, 0, 0], legR: [56, 0, 3], shinR: [-66, 0, 0], legL: [-42, 0, -5], shinL: [-16, 0, 0], cloakA: [-14, 0, -6], cloakB: [-34, 0, 0] } },
    { at: SKILL.chain, pose: { tumble: [0, 28, 0], body: [-14, 50, 5], head: [8, -54, 0], armR: [76, 94, 0], foreR: [10, 0, 0], blade: [-82, 0, 0], armL: [-30, 0, -48], legR: [54, 0, 3], shinR: [-62, 0, 0], legL: [-40, 0, -5], shinL: [-16, 0, 0], cloakA: [-4, 0, 0], cloakB: [-8, 0, 0] }, ease: "io" },
    { at: SKILL.len, pose: GUARD, ease: "io" },
  ]);

  // 받아치기 자세: 검을 얼굴 앞에 비스듬히 세우고 왼손을 받쳐 버틴다. 처음 몇 틱이 받아쳐지는 때다
  const BLOCK: Pose = { tumble: [0, 6, 0], body: [-6, 14, 0], head: [4, -12, 0], armR: [84, 22, -24], foreR: [42, 0, 0], blade: [-24, 0, 0], armL: [78, -34, 0], foreL: [56, 0, 0], legL: [26, 0, -6], shinL: [-40, 0, 0], legR: [-22, 0, 7], shinR: [-26, 0, 0], cloakA: [-14, 0, 0], cloakB: [-10, 0, 0] };
  const parry = A("parry", PARRY.ticks, "hold", [
    { at: 0, pose: GUARD },
    { at: 2, pose: BLOCK },
    { at: PARRY.window, pose: { ...BLOCK, body: [-9, 16, 0], armR: [88, 24, -26], armL: [82, -36, 0], cloakA: [-4, 0, 0], cloakB: [-12, 0, 0] } },
    { at: PARRY.ticks, pose: GUARD, ease: "io" },
  ]);

  // 반격 스킬 픽사티오 (일섬): 왼쪽 허리에 검을 모아 깊이 웅크렸다가, 단숨에 상대를 지나치며 뽑아 긋는다 (규칙이 주인공을 상대의 등 뒤까지 옮긴다).
  // 그은 자세 그대로 멈춰 서고(맞는 순간의 멈춤이 이 자세에서 걸린다), 일어서며 검을 세웠다가 아래로 턴다
  const CH = COUNTER.hits[0];
  const COIL: Pose = { tumble: [0, 22, 0], body: [-26, 46, 4], head: [16, -62, 0], armR: [34, 74, 0], foreR: [62, 0, 0], blade: [-84, 0, 0], armL: [16, 26, -8], foreL: [70, 0, 0], legR: [58, 0, 6], shinR: [-84, 0, 0], legL: [-34, 0, -6], shinL: [-46, 0, 0], cloakA: [4, 0, 0], cloakB: [8, 0, 0] };
  const ZAN: Pose = { tumble: [-4, -24, 0], body: [-10, -50, -4], head: [8, 46, 0], armR: [96, -96, 0], foreR: [4, 0, 0], blade: [-86, 0, 0], armL: [14, 24, -8], foreL: [72, 0, 0], legL: [66, 0, -4], shinL: [-72, 0, 0], legR: [-54, 0, 5], shinR: [-18, 0, 0], cloakA: [-58, 0, 8], cloakB: [-24, 0, 0] };
  const counter = A("counter", COUNTER.len, "hold", [
    { at: 0, pose: COIL },
    { at: CH - 4, pose: { ...COIL, tumble: [0, 28, 0], body: [-32, 54, 5], head: [20, -74, 0], armR: [30, 84, 0], foreR: [70, 0, 0] } },
    // 달려 나간다: 웅크린 채 몸이 앞으로 쏠린다
    { at: CH - 2, pose: { ...COIL, tumble: [-12, 26, 0], body: [-36, 50, 5], head: [26, -66, 0], armR: [32, 82, 0], foreR: [68, 0, 0], legL: [56, 0, -4], shinL: [-46, 0, 0], legR: [-44, 0, 5], shinR: [-34, 0, 0], cloakA: [-50, 0, 0], cloakB: [-10, 0, 0] }, ease: "in" },
    { at: CH - 1, pose: { tumble: [-8, 10, 0], body: [-18, 18, 2], head: [12, -26, 0], armR: [74, 46, 0], foreR: [14, 0, 0], blade: [-84, 0, 0], armL: [16, 26, -8], foreL: [70, 0, 0], legL: [60, 0, -4], shinL: [-58, 0, 0], legR: [-48, 0, 5], shinR: [-26, 0, 0], cloakA: [-56, 0, 4], cloakB: [-14, 0, 0] }, ease: "in" },
    { at: CH, pose: ZAN, ease: "lin" },
    { at: CH + 3, pose: { ...ZAN, tumble: [-4, -28, 0], body: [-8, -56, -5], head: [6, 52, 0], armR: [98, -106, 0], foreR: [6, 0, 0], legL: [68, 0, -4], shinL: [-76, 0, 0], cloakA: [-20, 0, 8], cloakB: [-36, 0, 0] } },
    // 일어서며 검을 세운다
    { at: CH + 6, pose: { tumble: [0, -14, 0], body: [0, -30, -2], head: [-2, 28, 0], armR: [122, -66, 0], foreR: [24, 0, 0], blade: [-58, 0, 0], armL: [10, 20, -10], foreL: [64, 0, 0], legL: [40, 0, -4], shinL: [-44, 0, 0], legR: [-30, 0, 5], shinR: [-12, 0, 0], cloakA: [6, 0, 4], cloakB: [-10, 0, 0] }, ease: "io" },
    // 턴다
    { at: CH + 8, pose: { tumble: [0, -8, 0], body: [-5, -18, 0], head: [4, 16, 0], armR: [34, -38, 14], foreR: [10, 0, 0], blade: [-76, 0, 0], armL: [8, 10, -12], foreL: [50, 0, 0], legL: [34, 0, -4], shinL: [-38, 0, 0], legR: [-24, 0, 5], shinR: [-12, 0, 0], cloakA: [-14, 0, 0], cloakB: [-18, 0, 0] }, ease: "in" },
    { at: COUNTER.chain, pose: { tumble: [0, -6, 0], body: [-4, -16, 0], head: [3, 14, 0], armR: [30, -34, 14], foreR: [12, 0, 0], blade: [-74, 0, 0], armL: [10, 8, -12], foreL: [48, 0, 0], legL: [30, 0, -4], shinL: [-34, 0, 0], legR: [-20, 0, 5], shinR: [-12, 0, 0], cloakA: [-2, 0, 0], cloakB: [-6, 0, 0] }, ease: "io" },
    { at: COUNTER.len, pose: GUARD, ease: "io" },
  ]);

  // 치명 스킬: 낮게 파고들어 올려 긋고, 왼쪽으로 두 바퀴 돌며 두 번 긋고, 뛰어올라 앞으로 한 바퀴 돌아 바닥까지 내리쪼갠다
  const [F1, F2, F3, F4] = FATAL.hits;
  const fatal = A("fatal", FATAL.len, "hold", [
    { at: 0, pose: { tumble: [-16, -12, 0], body: [-26, -30, 0], head: [24, 38, 0], armR: [-44, -10, 30], foreR: [8, 0, 0], blade: [-82, 0, 0], armL: [44, 20, -10], foreL: [50, 0, 0], legL: [58, 0, -4], shinL: [-62, 0, 0], legR: [-46, 0, 4], shinR: [-30, 0, 0], cloakA: [-44, 0, -6], cloakB: [10, 0, 0] } },
    { at: F1 - 0.5, pose: { tumble: [-12, -4, 0], body: [-20, -8, 0], head: [16, 10, 0], armR: [24, -4, 26], foreR: [4, 0, 0], blade: [-70, 0, 0], armL: [10, 0, -30], foreL: [30, 0, 0] }, ease: "in" },
    { at: F1, pose: { tumble: [-10, 2, 0], body: [-16, 6, 0], head: [12, -4, 0], armR: [84, -4, 10], foreR: [2, 0, 0], blade: [-66, 0, 0], armL: [-20, 0, -36], legR: [40, 0, 4], shinR: [-44, 0, 0], legL: [-30, 0, -4], shinL: [-20, 0, 0], cloakA: [-40, 0, 6], cloakB: [-10, 0, 0] }, ease: "lin" },
    { at: F1 + 2, pose: { tumble: [-4, 30, 0], body: [-4, 20, -4], head: [0, -10, 0], armR: [120, -40, 0], foreR: [6, 0, 0], blade: [-80, 0, 0], armL: [-30, 0, -40], cloakA: [-30, 0, 10], cloakB: [-20, 0, 0] }, ease: "lin" },
    // 돌며 두 번
    { at: F2, pose: { ...SPIN, tumble: [-8, 380, 4], body: [-4, -10, 0], head: [2, 12, 0], armR: [88, -6, 0] }, ease: "lin", up: 1 },
    { at: (F2 + F3) / 2, pose: { ...SPIN, tumble: [-6, 560, 4], body: [-2, -4, 0], head: [2, 30, 0] }, ease: "lin", up: 1.8 },
    { at: F3, pose: { ...SPIN, tumble: [-8, 730, 4], body: [-6, 6, 0], head: [4, 4, 0], armR: [84, 10, 0] }, ease: "lin", up: 0.8 },
    { at: F3 + 3, pose: { tumble: [0, 756, 0], body: [-14, 36, 4], head: [8, -30, 0], armR: [60, 70, 0], foreR: [8, 0, 0], blade: [-84, 0, 0], armL: [-16, 0, -48], foreL: [20, 0, 0], legR: [40, 0, 10], shinR: [-50, 0, 0], legL: [-30, 0, -8], shinL: [-12, 0, 0], cloakA: [-30, 0, 0], cloakB: [-36, 0, 0] }, ease: "lin", up: 0 },
    // 웅크렸다가 뛰어오른다
    { at: F4 - 14, pose: { tumble: [0, 720, 0], body: [-36, -16, 0], head: [28, 14, 0], armR: [-48, -8, 16], foreR: [20, 0, 0], blade: [-66, 0, 0], armL: [-38, 0, -18], foreL: [30, 0, 0], legL: [58, 0, -5], shinL: [-102, 0, 0], legR: [22, 0, 5], shinR: [-82, 0, 0], cloakA: [-10, 0, 0], cloakB: [-10, 0, 0] }, ease: "io" },
    { at: F4 - 11, pose: { ...TUCK, tumble: [-30, 720, 0], body: [0, 0, 0], head: [0, 0, 0], armR: [150, 10, 0], armL: [146, -12, 0], legR: [30, 0, 4], shinR: [-30, 0, 0], legL: [-10, 0, -4], shinL: [-20, 0, 0], cloakA: [10, 0, 0], cloakB: [10, 0, 0] }, ease: "in", up: 12 },
    { at: F4 - 7, pose: { ...TUCK, tumble: [-160, 720, 0] }, ease: "lin", up: 38 },
    { at: F4 - 3, pose: { ...TUCK, tumble: [-300, 720, 0] }, ease: "lin", up: 36 },
    { at: F4 - 1, pose: { ...CLEAVE, tumble: [-350, 720, 0], body: [-10, 0, 0], head: [6, 0, 0], armR: [130, 10, 0], armL: [126, -14, 0], legL: [60, 0, -5], shinL: [-50, 0, 0], legR: [-10, 0, 5], shinR: [-40, 0, 0] }, ease: "lin", up: 14 },
    { at: F4, pose: { ...CLEAVE, tumble: [-368, 728, 0] }, ease: "lin", up: 0 },
    { at: F4 + 2, pose: { ...CLEAVE, tumble: [-368, 728, 0], body: [-54, 10, 4], head: [36, -8, 0], armR: [42, 10, 0], armL: [40, -16, 0], cloakA: [-20, 0, 0], cloakB: [-40, 0, 0] } },
    { at: FATAL.chain - 4, pose: { ...CLEAVE, tumble: [-368, 728, 0], body: [-48, 10, 4], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] }, ease: "io" },
    { at: FATAL.len, pose: { ...GUARD, tumble: [-360, 720, 0] }, ease: "io" },
  ]);

  // 스킬2 트란스무타티오: 검을 가슴 앞에 가로로 눕히고 왼손으로 손잡이 쪽에서 칼끝까지 훑어 지닌 속성을 칼날에 입힌다 (준비).
  // 훑은 검을 오른쪽 어깨 위로 세웠다가, 왼발을 내디디며 왼쪽 아래로 크게 그어 파동을 내보낸다. 그은 자세로 버틴다
  const TH = TRANS.hits[0], TS = TRANS.step[0];
  const WIPE: Pose = { tumble: [0, 10, 0], body: [-6, 24, 0], head: [4, -28, 0], armR: [62, 70, 0], foreR: [44, 0, 0], blade: [-88, 0, 0], armL: [62, 34, -4], foreL: [64, 0, 0], legL: [26, 0, -6], shinL: [-30, 0, 0], legR: [-18, 0, 6], shinR: [-14, 0, 0], cloakA: [4, 0, 0], cloakB: [8, 0, 0] };
  const trans = A("trans", TRANS.len, "hold", [
    { at: 0, pose: { ...GUARD, body: [-4, 10, 0], armR: [50, 40, 0], foreR: [50, 0, 0], blade: [-70, 0, 0], armL: [50, -10, 0], foreL: [60, 0, 0] } },
    { at: 3, pose: WIPE, ease: "io" },
    // 왼손이 칼끝까지 미끄러져 나간다. 몸은 낮아지며 왼쪽으로 더 감긴다
    { at: TS - 2, pose: { ...WIPE, tumble: [-2, 14, 0], body: [-10, 32, 2], head: [8, -40, 0], armR: [58, 56, 0], foreR: [54, 0, 0], armL: [82, 62, 0], foreL: [8, 0, 0], legL: [34, 0, -6], shinL: [-44, 0, 0], legR: [-22, 0, 6], shinR: [-24, 0, 0], cloakA: [10, 0, 0], cloakB: [12, 0, 0] }, ease: "io" },
    // 오른쪽 어깨 위로 세운다
    { at: TS + 1, pose: { tumble: [2, -16, 0], body: [5, -32, -3], head: [-3, 30, 0], armR: [72, -40, 10], foreR: [98, 0, 0], blade: [-78, 0, 0], armL: [72, 12, -8], foreL: [28, 0, 0], legL: [28, 0, -5], shinL: [-36, 0, 0], legR: [-26, 0, 6], shinR: [-32, 0, 0], cloakA: [14, 0, 0], cloakB: [10, 0, 0] }, ease: "out" },
    { at: TH - 1, pose: { tumble: [-2, -6, 0], body: [-4, -10, -1], head: [2, 10, 0], armR: [112, -12, 0], foreR: [22, 0, 0], blade: [-82, 0, 0], armL: [30, 0, -24], foreL: [40, 0, 0], legL: [44, 0, -4], shinL: [-46, 0, 0], legR: [-30, 0, 5], shinR: [-20, 0, 0], cloakA: [-20, 0, 0], cloakB: [0, 0, 0] }, ease: "in" },
    { at: TH, pose: { tumble: [-8, 12, 0], body: [-18, 20, 3], head: [10, -18, 0], armR: [58, 30, 0], foreR: [4, 0, 0], blade: [-88, 0, 0], armL: [-20, 0, -40], foreL: [20, 0, 0], legL: [58, 0, -3], shinL: [-60, 0, 0], legR: [-42, 0, 5], shinR: [-12, 0, 0], cloakA: [-50, 0, -8], cloakB: [-16, 0, 0] }, ease: "lin" },
    { at: TH + 1, pose: { tumble: [-8, 22, 0], body: [-22, 40, 5], head: [12, -40, 0], armR: [34, 62, -6], blade: [-84, 0, 0], armL: [-30, 0, -50], cloakA: [-44, 0, -12], cloakB: [-28, 0, 0] }, ease: "lin" },
    { at: TH + 4, pose: { tumble: [-6, 28, 0], body: [-24, 54, 6], head: [14, -56, 0], armR: [20, 86, -10], foreR: [8, 0, 0], blade: [-80, 0, 0], armL: [-34, 0, -56], foreL: [16, 0, 0], legL: [64, 0, -3], shinL: [-72, 0, 0], legR: [-48, 0, 5], shinR: [-16, 0, 0], cloakA: [-16, 0, -8], cloakB: [-36, 0, 0] } },
    { at: TRANS.chain, pose: { tumble: [-4, 26, 0], body: [-22, 50, 6], head: [12, -52, 0], armR: [22, 82, -8], foreR: [10, 0, 0], blade: [-82, 0, 0], armL: [-30, 0, -50], legL: [62, 0, -3], shinL: [-68, 0, 0], legR: [-46, 0, 5], shinR: [-16, 0, 0], cloakA: [-4, 0, 0], cloakB: [-8, 0, 0] }, ease: "io" },
    { at: TRANS.len, pose: GUARD, ease: "io" },
  ]);

  // 버스트 프로이엑티오: 검을 얼굴 앞에 곧게 세워 에테르를 모으며 떠오른다. 오른쪽 허리로 당겼다가, 내디디며 앞으로 곧게 찔러 내쏘고, 마지막에 한 번 더 밀어 터뜨린다
  const [P1, , , P4] = BURST.hits, PS = BURST.step[0];
  const RAISE: Pose = { tumble: [4, 0, 0], body: [8, 0, 0], head: [-10, 0, 0], armR: [80, 16, 0], foreR: [70, 0, 0], blade: [-72, 0, 0], armL: [92, -20, 0], foreL: [70, 0, 0], legL: [10, 0, -5], shinL: [-30, 0, 0], legR: [-6, 0, 5], shinR: [-18, 0, 0], cloakA: [30, 0, 0], cloakB: [34, 0, 0] };
  const THRUST: Pose = { tumble: [-8, 14, 0], body: [-16, 22, 0], head: [8, -30, 0], armR: [84, 10, 0], foreR: [2, 0, 0], blade: [-88, 0, 0], armL: [-30, 0, -40], foreL: [20, 0, 0], legL: [58, 0, -4], shinL: [-52, 0, 0], legR: [-48, 0, 5], shinR: [-10, 0, 0], cloakA: [-50, 0, 0], cloakB: [-20, 0, 0] };
  const burst = A("burst", BURST.len, "hold", [
    { at: 0, pose: { ...GUARD, armR: [50, 0, 6], foreR: [40, 0, 0], blade: [-40, 0, 0] } },
    { at: 6, pose: RAISE, ease: "io", up: 0 },
    // 떠오르며 버틴다. 망토가 위로 부푼다
    { at: 14, pose: { ...RAISE, body: [12, 0, 0], head: [-14, 0, 0], armR: [86, 16, 0], armL: [100, -20, 0], legL: [16, 0, -5], shinL: [-44, 0, 0], legR: [0, 0, 5], shinR: [-30, 0, 0], cloakA: [44, 0, 0], cloakB: [50, 0, 0] }, ease: "io", up: 5 },
    { at: PS - 5, pose: { ...RAISE, body: [10, 0, 0], head: [-12, 0, 0], cloakA: [36, 0, 0], cloakB: [56, 0, 0] }, ease: "io", up: 6 },
    // 오른쪽 허리로 당긴다
    { at: PS - 1, pose: { tumble: [0, -26, 0], body: [-10, -40, -3], head: [6, 60, 0], armR: [-20, -30, 10], foreR: [84, 0, 0], blade: [-80, 0, 0], armL: [70, 20, -6], foreL: [20, 0, 0], legL: [40, 0, -5], shinL: [-60, 0, 0], legR: [-24, 0, 6], shinR: [-40, 0, 0], cloakA: [-10, 0, 0], cloakB: [10, 0, 0] }, ease: "io", up: 0 },
    { at: P1 - 1, pose: { ...THRUST, tumble: [-4, 0, 0], body: [-12, -6, 0], head: [6, 4, 0], armR: [70, -10, 0], foreR: [30, 0, 0], armL: [10, 0, -30] }, ease: "in" },
    { at: P1, pose: THRUST, ease: "lin" },
    // 내쏘는 동안 버틴다. 반동으로 몸이 밀린다
    { at: (P1 + P4) / 2 - 4, pose: { ...THRUST, body: [-12, 24, 0], armR: [86, 12, 0], cloakA: [-64, 0, 6], cloakB: [-40, 0, 0] } },
    { at: P4 - 3, pose: { ...THRUST, tumble: [-6, 16, 0], body: [-8, 26, 0], head: [4, -34, 0], armR: [80, 16, 0], foreR: [24, 0, 0], legL: [50, 0, -4], shinL: [-46, 0, 0], cloakA: [-56, 0, -6], cloakB: [-50, 0, 0] }, ease: "io" },
    // 한 번 더 밀어 터뜨린다
    { at: P4, pose: { ...THRUST, tumble: [-12, 12, 0], body: [-24, 20, 0], head: [14, -26, 0], armR: [116, 6, 0], foreR: [0, 0, 0], legL: [68, 0, -4], shinL: [-62, 0, 0], legR: [-54, 0, 5], shinR: [-12, 0, 0], cloakA: [-70, 0, 0], cloakB: [-30, 0, 0] }, ease: "in" },
    { at: P4 + 3, pose: { ...THRUST, tumble: [-12, 12, 0], body: [-26, 20, 0], head: [16, -26, 0], armR: [116, 6, 0], legL: [70, 0, -4], shinL: [-64, 0, 0], legR: [-56, 0, 5], shinR: [-12, 0, 0], cloakA: [-20, 0, 0], cloakB: [-44, 0, 0] } },
    { at: BURST.chain, pose: { ...THRUST, tumble: [-8, 10, 0], body: [-18, 16, 0], head: [10, -22, 0], armR: [92, 4, 4], foreR: [10, 0, 0], blade: [-80, 0, 0], legL: [60, 0, -4], shinL: [-58, 0, 0], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] }, ease: "io" },
    { at: BURST.len, pose: GUARD, ease: "io" },
  ]);

  // 무기 스킬 1단 솔베 (직검을 쓰는 누구나 같은 동작이다): 칼끝을 상대에게 겨눈 채 검을 옆구리로 당겼다가, 곧게 찔러 칼날을 풀어 내쏜다.
  // 이어서 복제: 빈 손잡이를 왼쪽 허리로 가져가 왼손에 대고, 칼집에서 뽑듯이 앞으로 뽑아낸다 (뽑혀 나오는 만큼 새 칼날이 맺힌다). 끝에 한 번 털어 내린다
  const SH = SOLVE.hits[0], [C0, C1] = SOLVE.copy;
  const HIP: Pose = { tumble: [0, 14, 0], body: [-9, 34, 2], head: [7, -44, 0], armR: [30, 78, 0], foreR: [66, 0, 0], blade: [-84, 0, 0], armL: [14, 24, -8], foreL: [72, 0, 0], legL: [22, 0, -5], shinL: [-34, 0, 0], legR: [12, 0, 6], shinR: [-38, 0, 0], cloakA: [-4, 0, 0], cloakB: [6, 0, 0] };
  const solve = A("solve", SOLVE.len, "hold", [
    { at: 0, pose: { ...GUARD, body: [-6, -26, 0], armR: [0, -20, 14], foreR: [50, 0, 0], blade: [-66, 0, 0] } },
    { at: SH - 4, pose: { tumble: [0, -26, 0], body: [-10, -40, -3], head: [6, 60, 0], armR: [-40, -20, 10], foreR: [110, 0, 0], blade: [-70, 0, 0], armL: [78, 16, -6], foreL: [12, 0, 0], legL: [40, 0, -5], shinL: [-60, 0, 0], legR: [-24, 0, 6], shinR: [-40, 0, 0], cloakA: [-10, 0, 0], cloakB: [10, 0, 0] }, ease: "io" },
    { at: SH - 1, pose: { ...THRUST, tumble: [-4, 0, 0], body: [-12, -6, 0], head: [6, 4, 0], armR: [70, -10, 0], foreR: [30, 0, 0], armL: [10, 0, -30] }, ease: "in" },
    { at: SH, pose: THRUST, ease: "lin" },
    // 내쏜 반동으로 팔이 조금 밀린다
    { at: SH + 3, pose: { ...THRUST, tumble: [-6, 10, 0], body: [-12, 18, 0], armR: [80, 8, 0], foreR: [14, 0, 0], cloakA: [-56, 0, 4], cloakB: [-34, 0, 0] } },
    // 복제: 빈 손잡이를 왼쪽 허리의 왼손에 댄다
    { at: C0, pose: HIP, ease: "io" },
    { at: C0 + 1, pose: { ...HIP, tumble: [0, 18, 0], body: [-12, 40, 3], head: [9, -52, 0], armR: [28, 84, 0], foreR: [70, 0, 0] } },
    // 뽑는다: 손이 허리에서 앞으로, 오른쪽 위로 호를 그리며 나간다
    { at: C0 + 3, pose: { tumble: [-2, 4, 0], body: [-10, 10, 0], head: [6, -14, 0], armR: [72, 30, 0], foreR: [28, 0, 0], blade: [-78, 0, 0], armL: [6, 20, -10], foreL: [66, 0, 0], legL: [34, 0, -5], shinL: [-40, 0, 0], legR: [-14, 0, 6], shinR: [-22, 0, 0], cloakA: [-24, 0, 4], cloakB: [-6, 0, 0] }, ease: "in" },
    { at: C1 - 3, pose: { tumble: [-2, -12, 0], body: [-8, -24, -2], head: [4, 24, 0], armR: [100, -36, 0], foreR: [8, 0, 0], blade: [-54, 0, 0], armL: [-10, 8, -18], foreL: [50, 0, 0], legL: [40, 0, -5], shinL: [-44, 0, 0], legR: [-28, 0, 6], shinR: [-14, 0, 0], cloakA: [-40, 0, 8], cloakB: [-22, 0, 0] }, ease: "out" },
    { at: C1 - 2, pose: { tumble: [-2, -14, 0], body: [-8, -28, -2], head: [4, 28, 0], armR: [104, -42, 0], foreR: [6, 0, 0], blade: [-50, 0, 0], armL: [-12, 8, -20], foreL: [46, 0, 0], legL: [40, 0, -5], shinL: [-44, 0, 0], legR: [-28, 0, 6], shinR: [-14, 0, 0], cloakA: [-30, 0, 8], cloakB: [-30, 0, 0] } },
    // 털어 내린다
    { at: C1, pose: { tumble: [0, -6, 0], body: [-5, -14, 0], head: [2, 12, 0], armR: [36, -34, 12], foreR: [12, 0, 0], blade: [-72, 0, 0], armL: [4, 0, -16], foreL: [40, 0, 0], legL: [30, 0, -5], shinL: [-36, 0, 0], legR: [-20, 0, 6], shinR: [-12, 0, 0], cloakA: [-8, 0, 0], cloakB: [-16, 0, 0] }, ease: "in" },
    { at: SOLVE.len, pose: GUARD, ease: "io" },
  ]);
  // 무기 스킬 2단 코아굴라: 복제본을 든 손을 조각 쪽으로 뻗어 부르고, 어깨 위로 당겨 올려 돌아오는 칼날을 받으며 그대로 내리긋는다
  const KH = COAGULA.hits[0];
  const coagula = A("coagula", COAGULA.len, "hold", [
    { at: 0, pose: { tumble: [0, 6, 0], body: [-8, 10, 0], head: [4, -10, 0], armR: [84, 6, 0], foreR: [6, 0, 0], blade: [-80, 0, 0], armL: [20, 0, -26], foreL: [40, 0, 0], legL: [34, 0, -5], shinL: [-36, 0, 0], legR: [-24, 0, 6], shinR: [-12, 0, 0], cloakA: [-20, 0, 0], cloakB: [-8, 0, 0] } },
    { at: KH - 5, pose: { tumble: [0, 2, 0], body: [-10, 4, 0], head: [6, -4, 0], armR: [90, 0, 0], foreR: [0, 0, 0], blade: [-86, 0, 0], armL: [10, 0, -30], foreL: [30, 0, 0], legL: [38, 0, -5], shinL: [-40, 0, 0], legR: [-26, 0, 6], shinR: [-12, 0, 0] }, ease: "io" },
    { at: KH - 2, pose: { tumble: [0, -14, 0], body: [9, -30, -7], head: [-2, 40, 0], armR: [160, -16, 8], foreR: [58, 0, 0], blade: [-74, 0, 0], armL: [52, 30, -8], foreL: [50, 0, 0], legL: [26, 0, -5], shinL: [-40, 0, 0], legR: [-12, 0, 6], shinR: [-26, 0, 0], cloakA: [10, 0, 0], cloakB: [6, 0, 0] }, ease: "out" },
    { at: KH - 1, pose: { tumble: [0, -6, 0], body: [-4, -12, 0], head: [2, 14, 0], armR: [116, -14, 0], foreR: [12, 0, 0], blade: [-74, 0, 0], armL: [10, 0, -22], foreL: [30, 0, 0], legR: [20, 0, 4], shinR: [-40, 0, 0], legL: [4, 0, -5], shinL: [-22, 0, 0] }, ease: "in" },
    { at: KH, pose: { tumble: [0, 2, 0], body: [-12, 6, 3], head: [6, -6, 0], armR: [80, -6, 0], foreR: [4, 0, 0], blade: [-82, 0, 0], armL: [-22, 0, -30], legR: [42, 0, 3], shinR: [-48, 0, 0], legL: [-30, 0, -5], shinL: [-8, 0, 0], cloakA: [-34, 0, -6], cloakB: [-14, 0, 0] }, ease: "lin" },
    { at: KH + 1, pose: { tumble: [0, 16, 0], body: [-16, 34, 6], head: [8, -28, 0], armR: [48, 50, 0], foreR: [6, 0, 0], blade: [-86, 0, 0], armL: [-34, 0, -36], cloakA: [-46, 0, -8], cloakB: [-26, 0, 0] }, ease: "lin" },
    { at: KH + 4, pose: { tumble: [0, 20, 0], body: [-19, 44, 7], head: [9, -36, 0], armR: [34, 70, 0], foreR: [12, 0, 0], blade: [-80, 0, 0], armL: [-38, 0, -38], foreL: [20, 0, 0], legR: [46, 0, 3], shinR: [-56, 0, 0], legL: [-34, 0, -5], shinL: [-12, 0, 0], cloakA: [-20, 0, 0], cloakB: [-34, 0, 0] } },
    { at: COAGULA.chain, pose: { tumble: [0, 18, 0], body: [-17, 40, 6], head: [8, -32, 0], armR: [38, 64, 0], foreR: [14, 0, 0], blade: [-82, 0, 0], armL: [-34, 0, -34], legR: [44, 0, 3], shinR: [-52, 0, 0], legL: [-32, 0, -5], shinL: [-12, 0, 0], cloakA: [-4, 0, 0], cloakB: [-8, 0, 0] }, ease: "io" },
    { at: COAGULA.len, pose: GUARD, ease: "io" },
  ]);

  // 맞았다: 가슴이 뒤로 젖혀지고 고개가 꺾이며 한 발 물러난다. 검을 든 손은 바깥으로 벌어진다
  const HH_ = HERO.hurt;
  const hurt = A("hurt", HH_, "hold", [
    { at: 0, pose: { ...GUARD, tumble: [0, 0, 0], body: [0, -10, 0], head: [0, 10, 0] } },
    { at: 2, pose: { tumble: [20, -10, 0], body: [30, -18, -8], head: [-30, 22, 10], armR: [-30, -10, 46], foreR: [30, 0, 0], blade: [-60, 0, 0], armL: [-20, 0, -50], foreL: [50, 0, 0], legL: [-28, 0, -6], shinL: [-20, 0, 0], legR: [34, 0, 6], shinR: [-40, 0, 0], cloakA: [40, 0, 0], cloakB: [30, 0, 0] }, ease: "out" },
    { at: 6, pose: { tumble: [8, -6, 0], body: [14, -14, -4], head: [-10, 14, 4], armR: [-14, -10, 34], foreR: [34, 0, 0], blade: [-56, 0, 0], armL: [-6, 0, -36], foreL: [54, 0, 0], legL: [-30, 0, -6], shinL: [-26, 0, 0], legR: [22, 0, 6], shinR: [-34, 0, 0], cloakA: [10, 0, 0], cloakB: [20, 0, 0] }, ease: "io" },
    { at: HH_, pose: { ...GUARD, body: [-10, -20, 0], head: [8, 18, 0], legL: [26, 0, -5], shinL: [-34, 0, 0], legR: [-20, 0, 6], shinR: [-16, 0, 0] }, ease: "io" },
  ]);

  // 쓰러졌다: 뒤로 튕겨 등으로 떨어지고, 누웠다가, 몸을 일으켜 한쪽 무릎을 짚고 일어선다. 높이는 손으로 정한다 (누운 몸은 발로 서지 않는다)
  const DN = HERO.down, LIE = -(hip - 2.6);
  const FLAT: Pose = { tumble: [86, 0, 0], body: [4, 0, 0], head: [-6, 10, 0], armR: [-30, 0, 62], foreR: [20, 0, 0], blade: [-70, 0, 0], armL: [-24, 0, -58], foreL: [26, 0, 0], legL: [-8, 0, -12], shinL: [-10, 0, 0], legR: [-2, 0, 10], shinR: [-22, 0, 0], cloakA: [0, 0, 0], cloakB: [0, 0, 0] };
  const down = A("down", DN, "hold", [
    { at: 0, pose: { tumble: [10, 0, 0], body: [20, -8, 0], head: [-20, 8, 0], armR: [-20, 0, 40], foreR: [30, 0, 0], blade: [-60, 0, 0], armL: [-10, 0, -44], foreL: [40, 0, 0], legL: [-20, 0, -6], shinL: [-20, 0, 0], legR: [30, 0, 6], shinR: [-40, 0, 0], cloakA: [30, 0, 0], cloakB: [20, 0, 0] } },
    // 발이 뜨고 몸이 뒤로 넘어간다
    { at: 5, pose: { tumble: [56, 0, 0], body: [10, 0, 0], head: [-30, 0, 0], armR: [60, 0, 50], foreR: [20, 0, 0], blade: [-70, 0, 0], armL: [70, 0, -50], foreL: [20, 0, 0], legL: [50, 0, -8], shinL: [-50, 0, 0], legR: [70, 0, 8], shinR: [-60, 0, 0], cloakA: [60, 0, 0], cloakB: [30, 0, 0] }, ease: "lin" },
    { at: 9, pose: { ...FLAT, tumble: [92, 0, 0], body: [-6, 0, 0], head: [-20, 0, 0], legL: [20, 0, -12], shinL: [-30, 0, 0], legR: [34, 0, 10], shinR: [-40, 0, 0] }, ease: "in" },
    // 바닥에서 한 번 튀고 눕는다
    { at: 13, pose: { ...FLAT, tumble: [84, 0, 0], legL: [4, 0, -12], legR: [10, 0, 10] } },
    { at: 17, pose: FLAT, ease: "io" },
    { at: DN - 26, pose: { ...FLAT, head: [-4, 14, 0] }, ease: "io" },
    // 몸을 일으켜 앉는다
    { at: DN - 17, pose: { tumble: [40, 0, 0], body: [-30, 0, 0], head: [-4, 0, 0], armR: [-50, 0, 30], foreR: [20, 0, 0], blade: [-60, 0, 0], armL: [-56, 0, -30], foreL: [16, 0, 0], legL: [40, 0, -10], shinL: [-70, 0, 0], legR: [20, 0, 10], shinR: [-30, 0, 0], cloakA: [0, 0, 0], cloakB: [0, 0, 0] }, ease: "io" },
    // 한쪽 무릎을 짚는다
    { at: DN - 9, pose: { tumble: [0, 0, 0], body: [-30, -10, 0], head: [20, 8, 0], armR: [20, -10, 20], foreR: [20, 0, 0], blade: [-60, 0, 0], armL: [40, 0, -14], foreL: [50, 0, 0], legL: [84, 0, -5], shinL: [-98, 0, 0], legR: [-30, 0, 6], shinR: [-76, 0, 0], cloakA: [-20, 0, 0], cloakB: [-20, 0, 0] }, ease: "io" },
    { at: DN, pose: GUARD, ease: "io" },
  ], { plant: false });
  // 누운 높이: 등이 바닥에 닿게 골반을 내린다. 일어나는 동안 천천히 되돌린다
  const sit = -(hip - 5.4), knee = act("k2", 1, "hold", [{ at: 0, pose: { legL: [84, 0, -5], shinL: [-98, 0, 0], legR: [-30, 0, 6], shinR: [-76, 0, 0] } }], hip).tracks.tumble.pos![0][2];
  down.tracks.tumble.pos = ([[0, 0], [5, 2.5], [9, LIE], [11, LIE + 1.2], [13, LIE], [DN - 26, LIE], [DN - 17, sit], [DN - 9, knee], [DN, stand]] as [number, number][]).map(([t, y]) => [t / TICK_HZ, 0, y, 0]);

  // 받아친 직후: 세운 검으로 상대의 무기를 오른쪽 바깥으로 쳐내고, 반 발 물러나 싸움 자세로 돌아온다
  const deflect = A("deflect", 14, "hold", [
    { at: 0, pose: BLOCK },
    { at: 2, pose: { tumble: [4, -14, 0], body: [4, -26, -3], head: [-2, 24, 0], armR: [96, -50, 10], foreR: [16, 0, 0], blade: [-50, 0, 0], armL: [30, -10, -24], foreL: [50, 0, 0], legL: [16, 0, -6], shinL: [-30, 0, 0], legR: [-30, 0, 7], shinR: [-20, 0, 0], cloakA: [20, 0, -8], cloakB: [10, 0, 0] }, ease: "out" },
    { at: 6, pose: { tumble: [2, -18, 0], body: [0, -34, -3], head: [0, 32, 0], armR: [70, -70, 20], foreR: [10, 0, 0], blade: [-66, 0, 0], armL: [20, 0, -28], foreL: [46, 0, 0], legL: [20, 0, -6], shinL: [-30, 0, 0], legR: [-26, 0, 7], shinR: [-18, 0, 0], cloakA: [-10, 0, 0], cloakB: [-14, 0, 0] } },
    { at: 14, pose: GUARD, ease: "io" },
  ]);

  // 검 없이 걷기: 어깨를 조금 틀며 두 팔을 가볍게 흔든다. 디딘 발 위로 몸이 살짝 솟는다
  const stroll = (s: 1 | -1, t: number): Beat[] => {
    const R = s > 0 ? "R" : "L", L = s > 0 ? "L" : "R";
    return [
      { at: t, pose: { tumble: [0, 0, 0], body: [-4, -5 * s, 0], head: [3, 4 * s, 0], [`leg${R}`]: [26, 0, 0], [`shin${R}`]: [-5, 0, 0], [`leg${L}`]: [-23, 0, 0], [`shin${L}`]: [-22, 0, 0], [`arm${R}`]: [-18, 0, 5 * s], [`fore${R}`]: [12, 0, 0], [`arm${L}`]: [22, 0, -5 * s], [`fore${L}`]: [28, 0, 0], cloakA: [-9, 0, 0], cloakB: [-5, 0, 0] } as Pose, ease: "lin" },
      { at: t + 6, pose: { tumble: [0, 0, 0], body: [-4, 0, 0], head: [3, 0, 0], [`leg${R}`]: [2, 0, 0], [`shin${R}`]: [-8, 0, 0], [`leg${L}`]: [14, 0, 0], [`shin${L}`]: [-48, 0, 0], [`arm${R}`]: [2, 0, 5 * s], [`fore${R}`]: [18, 0, 0], [`arm${L}`]: [2, 0, -5 * s], [`fore${L}`]: [18, 0, 0], cloakA: [-5, 0, 0], cloakB: [-9, 0, 0] } as Pose, ease: "lin" },
    ];
  };
  const walk = A("walk", 24, "loop", [...stroll(1, 0), ...stroll(-1, 12), ...stroll(1, 24).slice(0, 1)]);

  // 연계 스킬 (코니웅크티오, "결합"): 검을 어깨 위로 든 채 낮게 달려들어 왼쪽 아래로 사선으로 내리긋고, 멈추지 않고 가로로 되그어 두 줄을 엇갈리게 잇는다
  const J1 = CHAIN.hits[0], J2 = CHAIN.hits[1];
  const join = A("chain", CHAIN.len, "hold", [
    { at: 0, pose: { tumble: [-14, -10, 0], body: [-18, -24, -5], head: [16, 30, 0], armR: [150, -12, 6], foreR: [50, 0, 0], blade: [-78, 0, 0], armL: [-10, 0, -24], foreL: [40, 0, 0], legL: [54, 0, -4], shinL: [-46, 0, 0], legR: [-40, 0, 5], shinR: [-40, 0, 0], cloakA: [-50, 0, 0], cloakB: [-10, 0, 0] } },
    { at: J1 - 3, pose: { tumble: [-12, -14, 0], body: [-10, -30, -7], head: [10, 40, 0], armR: [160, -16, 8], foreR: [58, 0, 0], blade: [-74, 0, 0], armL: [20, 20, -12], foreL: [50, 0, 0], legL: [-30, 0, -5], shinL: [-50, 0, 0], legR: [50, 0, 4], shinR: [-40, 0, 0], cloakA: [-54, 0, 0], cloakB: [-6, 0, 0] }, ease: "lin" },
    { at: J1 - 1, pose: { tumble: [-4, -6, 0], body: [-4, -12, 0], head: [2, 14, 0], armR: [116, -14, 0], foreR: [12, 0, 0], blade: [-74, 0, 0], armL: [10, 0, -22], foreL: [30, 0, 0], legR: [20, 0, 4], shinR: [-40, 0, 0], legL: [4, 0, -5], shinL: [-22, 0, 0] }, ease: "in" },
    { at: J1, pose: { tumble: [0, 2, 0], body: [-12, 6, 3], head: [6, -6, 0], armR: [80, -6, 0], foreR: [4, 0, 0], blade: [-82, 0, 0], armL: [-22, 0, -30], legR: [42, 0, 3], shinR: [-48, 0, 0], legL: [-30, 0, -5], shinL: [-8, 0, 0], cloakA: [-34, 0, -6], cloakB: [-14, 0, 0] }, ease: "lin" },
    { at: J1 + 1.5, pose: { tumble: [0, 18, 0], body: [-17, 40, 6], head: [8, -34, 0], armR: [44, 60, 0], foreR: [10, 0, 0], blade: [-84, 0, 0], armL: [-36, 0, -36], foreL: [20, 0, 0], cloakA: [-46, 0, -8], cloakB: [-26, 0, 0] }, ease: "lin" },
    // 내리그은 검이 왼쪽 허리에 닿자마자 되돌린다
    { at: J2 - 3, pose: { tumble: [0, 26, 0], body: [-16, 58, 6], head: [8, -56, 0], armR: [56, 96, 0], foreR: [46, 0, 0], blade: [-70, 0, 0], armL: [-10, -20, -26], foreL: [30, 0, 0], legR: [40, 0, 3], shinR: [-52, 0, 0], legL: [-28, 0, -5], shinL: [-14, 0, 0], cloakA: [-12, 0, 0], cloakB: [-20, 0, 0] } },
    { at: J2 - 1, pose: { tumble: [0, 12, 0], body: [-9, 22, 2], head: [4, -20, 0], armR: [80, 42, 0], foreR: [8, 0, 0], blade: [-84, 0, 0], armL: [0, 0, -34], legL: [14, 0, -5], shinL: [-36, 0, 0], legR: [12, 0, 3], shinR: [-24, 0, 0] }, ease: "in" },
    { at: J2, pose: { tumble: [0, -4, 0], body: [-6, -6, 0], head: [2, 4, 0], armR: [88, -4, 0], foreR: [2, 0, 0], blade: [-86, 0, 0], armL: [-16, 0, -44], legL: [40, 0, -4], shinL: [-46, 0, 0], legR: [-30, 0, 5], shinR: [-8, 0, 0], cloakA: [-30, 0, 10], cloakB: [-10, 0, 0] }, ease: "lin" },
    { at: J2 + 2, pose: { ...ZAN, armL: [-24, 0, -50], foreL: [24, 0, 0] }, ease: "lin" },
    { at: J2 + 6, pose: { ...ZAN, tumble: [-4, -28, 0], body: [-8, -56, -5], head: [6, 52, 0], armR: [98, -106, 0], foreR: [6, 0, 0], armL: [-28, 0, -52], foreL: [24, 0, 0], cloakA: [-20, 0, 8], cloakB: [-36, 0, 0] } },
    { at: CHAIN.chain, pose: { tumble: [0, -10, 0], body: [-4, -24, -1], head: [3, 22, 0], armR: [40, -44, 12], foreR: [12, 0, 0], blade: [-72, 0, 0], armL: [10, 8, -12], foreL: [48, 0, 0], legL: [34, 0, -4], shinL: [-38, 0, 0], legR: [-24, 0, 5], shinR: [-12, 0, 0], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] }, ease: "io" },
    { at: CHAIN.len, pose: GUARD, ease: "io" },
  ]);

  return drape(bones, [guard, cut1, cut2, spin, rise, slam, plunge, jump, fall, land, dismiss, run, runArmed, walkArmed, dash, backstep, rush, heavy, skill, parry, counter, fatal, trans, burst, solve, coagula, hurt, down, deflect, walk, join]);
}

/** 동작에 적은 망토의 값을 모델의 뼈에 맞춘다. 옷자락이 따로 달린 모델(리프의 코트 자락)은 망토를 따라 움직인다. */
export function drape(bones: BoneDef[], anims: AnimDef[]): AnimDef[] {
  const known = new Set(bones.map((b) => b.name)), scale = (k: Key[] | undefined, f: number): Key[] | undefined => k?.map(([t, x, y, z]) => [t, x * f, y * f, z * f]);
  return anims.map((a) => {
    const t = { ...a.tracks };
    // 망토는 어깨에서 통째로 들리므로 크게 돌리면 판자처럼 뻗는다. mantle로 적은 값은 덜 들리게 한다. cloak으로 적은 값은 그대로 쓴다
    if (t.mantleA) t.mantleA = { rot: scale(t.mantleA.rot, 0.4) };
    if (t.mantleB) t.mantleB = { rot: scale(t.mantleB.rot, 0.6) };
    if (t.cloakA) (t.mantleA = t.cloakA), delete t.cloakA;
    if (t.cloakB) (t.mantleB = t.cloakB), delete t.cloakB;
    if (t.mantleA && known.has("scarfTail")) t.scarfTail = { rot: scale(t.mantleA.rot, 0.8) };
    if (t.mantleB && known.has("cape")) t.cape = { rot: scale(t.mantleB.rot, 0.8) };
    return { ...a, tracks: Object.fromEntries(Object.entries(t).filter(([b]) => known.has(b))) };
  });
}
