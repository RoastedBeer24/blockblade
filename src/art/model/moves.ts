// alles(앞선 게임)의 src/art/model/moves.ts를 그대로 가져왔다.
// 전투 동작. 주인공과 고블린이 같은 뼈 이름을 쓰므로 함께 쓴다.
// 공격 동작의 길이와 닿는 순간은 src/sim/rules.ts에서 읽는다. 그림과 판정이 어긋나지 않게 하기 위해서다.
//
// 팔은 먼저 앞으로 들리고(x) 그다음 세로축으로 돈다(y): y가 양수면 모델의 왼쪽으로 휘두른다.
// 무기는 쉴 때 앞을 가리킨다. 무기의 x를 -90으로 하면 팔과 한 줄이 되어 팔이 가는 쪽으로 뻗는다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import type { AnimDef, Key } from "./types";

/** 동작의 한 마디: 어느 뼈가 그 순간 어떤 각도인가. */
export type Pose = [number, Record<string, [number, number, number]>];

/** 자세를 차례로 적으면 뼈마다의 키프레임으로 바꾼다. */
export function poses(name: string, length: number, loop: AnimDef["loop"], list: Pose[], pos: Record<string, Key[]> = {}): AnimDef {
  const tracks: AnimDef["tracks"] = {};
  for (const [t, p] of list) for (const [bone, r] of Object.entries(p)) ((tracks[bone] ??= {}).rot ??= []).push([t, ...r]);
  for (const [bone, k] of Object.entries(pos)) (tracks[bone] ??= {}).pos = k;
  return { name, length, loop, tracks };
}

/** 두 묶음을 합친다. 이름이 같으면 뒤의 것이 이긴다. */
export const merged = (a: AnimDef[], b: AnimDef[]): AnimDef[] => [...a.filter((q) => !b.some((r) => r.name === q.name)), ...b];

export function fightMoves(o: { weapon: "sword" | "scimitar" | "bow" | "cleaver"; lie: number }): AnimDef[] {
  const guard: AnimDef =
    o.weapon === "bow"
      ? poses("guard", 1.2, "loop", [0, 0.6, 1.2].map((t, i) => [t, { armL: [48 + (i % 2) * 4, 0, -8], armR: [30, 0, 8], body: [-4, -14, 0], head: [2, 14, 0], legR: [-12, 0, 0], legL: [12, 0, 0] }]))
      : poses("guard", 1.2, "loop", [0, 0.6, 1.2].map((t, i) => [t, { armR: [38 + (i % 2) * 5, -8, 8], armL: [22 + (i % 2) * 4, 0, -14], blade: [8, 18, 0], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }]), {
          tumble: [[0, 0, -0.7, 0], [0.6, 0, -1.2, 0], [1.2, 0, -0.7, 0]],
        });
  const hurt = poses("hurt", 0.33, "hold", [
    [0, { body: [0, 0, 0], head: [0, 0, 0], armR: [20, 0, 8], armL: [20, 0, -8] }],
    [0.07, { body: [22, 10, 0], head: [16, 0, 0], armR: [35, 0, 40], armL: [35, 0, -40] }],
    [0.33, { body: [0, 0, 0], head: [0, 0, 0], armR: [20, 0, 8], armL: [20, 0, -8] }],
  ]);
  const down = poses("down", 0.47, "hold", [
    [0, { tumble: [0, 0, 0], armR: [20, 0, 10], armL: [20, 0, -10], legR: [0, 0, 0], legL: [0, 0, 0], head: [0, 0, 0], blade: [0, 0, 0] }],
    [0.3, { tumble: [78, 0, 0], armR: [60, 0, 60], armL: [60, 0, -60], legR: [30, 0, 0], legL: [14, 0, 0], head: [-14, 0, 0], blade: [-60, 0, 0] }],
    [0.47, { tumble: [88, 0, 0], armR: [6, 0, 74], armL: [6, 0, -58], legR: [4, 0, 6], legL: [0, 0, -5], head: [0, 18, 0], blade: [-92, 0, 0] }],
  ], { tumble: [[0, 0, 0, 0], [0.3, 0, -o.lie * 0.8, 3], [0.47, 0, -o.lie, 4]] });

  if (o.weapon === "sword") {
    const [b1, , b3] = STATS.player.blows, L = b1.len / TICK_HZ, H = b1.hit / TICK_HZ, L3 = b3.len / TICK_HZ, H3 = b3.hit / TICK_HZ;
    /** 옆으로 베기. s가 1이면 오른쪽에서 왼쪽으로. 닿는 순간 칼이 정면을 지난다. */
    const slash = (name: string, s: 1 | -1) =>
      poses(name, L, "hold", [
        [0, { armR: [78, -45 * s, 0], blade: [-70, 0, 0], body: [-4, -18 * s, 0], head: [2, 14 * s, 0], armL: [30, 0, -20], legR: [10, 0, 0], legL: [-8, 0, 0] }],
        [H * 0.55, { armR: [84, -88 * s, 0], blade: [-78, 0, 0], body: [-6, -34 * s, 0], head: [4, 28 * s, 0], armL: [44, 0, -30], legR: [18, 0, 0], legL: [-16, 0, 0] }],
        [H, { armR: [84, -4 * s, 0], blade: [-84, 0, 0], body: [-11, 6 * s, 0], head: [6, -4 * s, 0], armL: [-10, 0, -34], legR: [30, 0, 0], legL: [-26, 0, 0] }],
        [H * 1.5, { armR: [80, 74 * s, 0], blade: [-78, 0, 0], body: [-10, 34 * s, 0], head: [6, -26 * s, 0], armL: [-26, 0, -30], legR: [30, 0, 0], legL: [-26, 0, 0] }],
        [L, { armR: [70, 52 * s, 0], blade: [-56, 0, 0], body: [-6, 18 * s, 0], head: [4, -14 * s, 0], armL: [0, 0, -18], legR: [12, 0, 0], legL: [-10, 0, 0] }],
      ], { tumble: [[0, 0, -0.5, 0], [H, 0, -1.8, -1], [L, 0, -0.8, 0]] });
    /** 내려치기. */
    const chop = poses("attack3", L3, "hold", [
      [0, { armR: [90, 20, 0], blade: [-50, 0, 0], armL: [80, -20, 0], body: [0, 0, 0], head: [2, 0, 0], legR: [0, 0, 0], legL: [0, 0, 0] }],
      [H3 * 0.65, { armR: [190, 8, 0], blade: [-10, 0, 0], armL: [176, -14, 0], body: [14, 0, 0], head: [-8, 0, 0], legR: [22, 0, 0], legL: [-12, 0, 0] }],
      [H3, { armR: [66, 8, 0], blade: [-66, 0, 0], armL: [58, -16, 0], body: [-24, 0, 0], head: [16, 0, 0], legR: [38, 0, 0], legL: [-30, 0, 0] }],
      [H3 * 1.7, { armR: [52, 8, 0], blade: [-62, 0, 0], armL: [46, -16, 0], body: [-26, 0, 0], head: [18, 0, 0], legR: [38, 0, 0], legL: [-30, 0, 0] }],
      [L3, { armR: [44, 0, 6], blade: [-20, 0, 0], armL: [24, 0, -12], body: [-8, 0, 0], head: [6, 0, 0], legR: [10, 0, 0], legL: [-8, 0, 0] }],
    ], { tumble: [[0, 0, 0, 0], [H3 * 0.65, 0, 1, 0], [H3, 0, -3, -2], [L3, 0, -0.8, 0]] });
    /** 등 뒤로 손을 뻗어 칼을 뽑는다. 넣을 때도 같은 동작을 쓴다. */
    const draw = poses("draw", 0.4, "once", [
      [0, { armR: [10, 0, 6], blade: [0, 0, 0], body: [0, 0, 0] }],
      [0.16, { armR: [205, 0, -14], blade: [-30, 0, 0], body: [-4, -16, 0] }],
      [0.4, { armR: [38, -8, 8], blade: [8, 18, 0], body: [-6, 12, 0] }],
    ]);
    /** 받아치기: 칼을 얼굴 앞에 비스듬히 세워 버티고(앞 절반), 닿는 순간 바깥으로 쳐 낸다(뒤 절반). */
    const UP: Pose[1] = { armR: [96, 34, 0], blade: [-4, 0, 58], armL: [88, -30, 0], body: [4, 14, 0], head: [2, -10, 0], legR: [-20, 0, 4], legL: [24, 0, -4] };
    const parry = poses("parry", 1, "hold", [
      [0, { armR: [60, 0, 6], blade: [4, 10, 20], armL: [40, 0, -10], body: [-4, 4, 0], head: [2, -4, 0], legR: [-8, 0, 0], legL: [10, 0, 0] }],
      [0.3, UP],
      [0.5, UP],
      [0.6, { armR: [112, -58, 0], blade: [-50, 0, 20], armL: [30, 0, -44], body: [12, -30, 0], head: [-2, 24, 0], legR: [-28, 0, 4], legL: [32, 0, -4] }],
      [0.78, { armR: [104, -74, 0], blade: [-64, 0, 10], armL: [16, 0, -50], body: [8, -36, 0], head: [0, 30, 0], legR: [-26, 0, 4], legL: [30, 0, -4] }],
      [1, { armR: [44, -10, 8], blade: [4, 14, 0], armL: [24, 0, -16], body: [-4, 8, 0], head: [3, -8, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
    ], { tumble: [[0, 0, -0.6, 0], [0.3, 0, -1.6, 1], [0.6, 0, -1.8, -1], [1, 0, -0.7, 0]] });
    return [guard, slash("attack1", 1), slash("attack2", -1), chop, draw, hurt, down, parry];
  }

  if (o.weapon === "cleaver") {
    // 우두머리: 옆으로 크게 휘두르고, 이어서 머리 위로 치켜들어 내려찍는다
    const [c1, c2] = STATS.boss.blows, L1 = c1.len / TICK_HZ, H1 = c1.hit / TICK_HZ, L2 = c2.len / TICK_HZ, H2 = c2.hit / TICK_HZ;
    const sweep = poses("attack1", L1, "hold", [
      [0, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
      [H1 * 0.5, { armR: [84, -86, 0], blade: [-60, 0, 0], armL: [50, 0, -30], body: [-2, -40, 0], head: [2, 36, 0], legR: [-18, 0, 0], legL: [20, 0, 0] }],
      [H1 * 0.82, { armR: [86, -98, 0], blade: [-66, 0, 0], armL: [56, 0, -34], body: [0, -48, 0], head: [0, 42, 0], legR: [-20, 0, 0], legL: [24, 0, 0] }],
      [H1, { armR: [82, 0, 0], blade: [-84, 0, 0], armL: [-10, 0, -36], body: [-14, 10, 0], head: [8, -8, 0], legR: [32, 0, 0], legL: [-26, 0, 0] }],
      [H1 * 1.22, { armR: [80, 78, 0], blade: [-76, 0, 0], armL: [-30, 0, -34], body: [-12, 42, 0], head: [6, -32, 0], legR: [32, 0, 0], legL: [-26, 0, 0] }],
      [L1, { armR: [70, 50, 0], blade: [-50, 0, 0], armL: [0, 0, -20], body: [-6, 22, 0], head: [4, -18, 0], legR: [10, 0, 0], legL: [-8, 0, 0] }],
    ]);
    const smash = poses("attack2", L2, "hold", [
      [0, { armR: [90, 50, 0], blade: [-50, 0, 0], armL: [30, 0, -20], body: [-6, 20, 0], head: [4, -16, 0], legR: [10, 0, 0], legL: [-8, 0, 0] }],
      [H2 * 0.55, { armR: [186, 4, 0], blade: [16, 0, 0], armL: [172, -12, 0], body: [18, 0, 0], head: [-10, 0, 0], legR: [-16, 0, 0], legL: [22, 0, 0] }],
      [H2 * 0.85, { armR: [194, 4, 0], blade: [24, 0, 0], armL: [180, -12, 0], body: [22, 0, 0], head: [-12, 0, 0], legR: [-18, 0, 0], legL: [26, 0, 0] }],
      [H2, { armR: [62, 6, 0], blade: [-64, 0, 0], armL: [56, -14, 0], body: [-28, 0, 0], head: [18, 0, 0], legR: [38, 0, 0], legL: [-30, 0, 0] }],
      [H2 * 1.5, { armR: [50, 6, 0], blade: [-62, 0, 0], armL: [44, -14, 0], body: [-30, 0, 0], head: [20, 0, 0], legR: [38, 0, 0], legL: [-30, 0, 0] }],
      [L2, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
    ], { tumble: [[0, 0, 0, 0], [H2 * 0.85, 0, 1.2, 1], [H2, 0, -2.6, -2], [L2, 0, -0.7, 0]] });
    // 도약 내려찍기: 깊이 웅크렸다가 칼을 치켜든 채 뛰어올라, 온몸으로 내려찍고 칼을 뽑느라 버둥거린다
    const [, , c3, c4] = STATS.boss.blows, L3 = c3.len / TICK_HZ, H3 = c3.hit / TICK_HZ, U3 = H3 - c3.leap!.air / TICK_HZ, L4 = c4.len / TICK_HZ, H4 = c4.hit / TICK_HZ;
    const leap = poses("attack3", L3, "hold", [
      [0, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
      [U3 * 0.55, { armR: [-44, -10, 14], blade: [-30, 0, 0], armL: [-40, 0, -24], body: [-34, 0, 0], head: [26, 0, 0], legR: [-34, 0, 4], legL: [38, 0, -4] }],
      [U3 * 0.92, { armR: [-56, -10, 16], blade: [-36, 0, 0], armL: [-52, 0, -28], body: [-40, 0, 0], head: [30, 0, 0], legR: [-38, 0, 4], legL: [42, 0, -4] }],
      [U3 + 0.1, { armR: [170, 6, 0], blade: [10, 0, 0], armL: [150, -14, 0], body: [16, 0, 0], head: [-6, 0, 0], legR: [50, 0, 6], legL: [-34, 0, -6] }],
      [H3 - 0.1, { armR: [206, 4, 0], blade: [30, 0, 0], armL: [192, -12, 0], body: [26, 0, 0], head: [-16, 0, 0], legR: [66, 0, 8], legL: [48, 0, -8] }],
      [H3, { armR: [58, 5, 0], blade: [-56, 0, 0], armL: [54, -12, 0], body: [-42, 0, 0], head: [28, 0, 0], legR: [52, 0, 8], legL: [-40, 0, -6] }],
      [H3 + 0.35, { armR: [54, 5, 0], blade: [-54, 0, 0], armL: [50, -12, 0], body: [-44, 0, 0], head: [30, 0, 0], legR: [52, 0, 8], legL: [-40, 0, -6] }],
      // 박힌 칼을 두 번 잡아챈다
      [H3 + 0.5, { armR: [66, 5, 0], blade: [-60, 0, 0], armL: [62, -12, 0], body: [-30, -8, 0], head: [20, 8, 0], legR: [40, 0, 6], legL: [-34, 0, -4] }],
      [H3 + 0.62, { armR: [54, 5, 0], blade: [-54, 0, 0], armL: [50, -12, 0], body: [-42, 0, 0], head: [28, 0, 0], legR: [44, 0, 6], legL: [-34, 0, -4] }],
      [L3 - 0.16, { armR: [120, -14, 0], blade: [-20, 0, 0], armL: [30, 0, -30], body: [10, -10, 0], head: [-4, 6, 0], legR: [4, 0, 0], legL: [-2, 0, 0] }],
      [L3, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
    ], { tumble: [[0, 0, 0, 0], [U3 * 0.9, 0, -2.8, 2], [U3 + 0.08, 0, 0.6, 0], [H3 - 0.05, 0, 1, 0], [H3, 0, -3.4, -2], [H3 + 0.62, 0, -3, -1], [L3, 0, -0.7, 0]] });
    // 호령: 칼을 하늘로 찌르며 가슴을 펴고 고함친 뒤, 앞을 가리킨다
    const order = poses("attack4", L4, "hold", [
      [0, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
      [H4 * 0.6, { armR: [30, -20, 10], blade: [10, 0, 0], armL: [60, 30, 0], body: [-22, 16, 0], head: [16, -12, 0], legR: [-10, 0, 0], legL: [14, 0, 0] }],
      [H4, { armR: [184, 0, 10], blade: [-88, 0, 0], armL: [20, 0, -84], body: [20, 0, 0], head: [22, 0, 0], legR: [-6, 0, 8], legL: [6, 0, -8] }],
      [H4 + 0.12, { armR: [180, 0, 14], blade: [-88, 0, 0], armL: [24, 0, -78], body: [18, 5, 0], head: [20, 6, 0], legR: [-6, 0, 8], legL: [6, 0, -8] }],
      [H4 + 0.24, { armR: [184, 0, 10], blade: [-88, 0, 0], armL: [20, 0, -84], body: [20, -5, 0], head: [22, -6, 0], legR: [-6, 0, 8], legL: [6, 0, -8] }],
      [H4 + 0.42, { armR: [92, 6, 0], blade: [-88, 0, 0], armL: [-20, 0, -30], body: [-14, 8, 0], head: [6, -6, 0], legR: [26, 0, 0], legL: [-20, 0, 0] }],
      [L4, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
    ]);
    // 어깨에 칼을 걸치고 몸을 좌우로 흔들며 묵직하게 걷는다
    const stomp = poses("stalk", 1, "loop", [0, 0.25, 0.5, 0.75, 1].map((t, i) => {
      const s = [1, 0, -1, 0, 1][i];
      return [t, { legR: [s * 26, 0, 3], legL: [-s * 26, 0, -3], body: [-8, s * 7, s * 5], head: [6, -s * 7, -s * 4], armR: [112, -14, 10], blade: [34, 0, 0], armL: [-s * 22 + 8, 0, -22] }] as Pose;
    }), { tumble: [[0, 0, -1.3, 0], [0.25, 0, 0.4, 0], [0.5, 0, -1.3, 0], [0.75, 0, 0.4, 0], [1, 0, -1.3, 0]] });
    // 무릎이 꺾여 버티다가 앞으로 무너진다
    const topple = poses("down", 0.47, "hold", [
      [0, { tumble: [0, 0, 0], armR: [20, 0, 10], armL: [20, 0, -10], legR: [0, 0, 0], legL: [0, 0, 0], head: [0, 0, 0], body: [0, 0, 0], blade: [0, 0, 0] }],
      [0.14, { tumble: [8, 0, 0], armR: [50, 0, 44], armL: [60, 0, -50], legR: [-60, 0, 4], legL: [-52, 0, -4], head: [20, 0, 0], body: [10, 0, 0], blade: [-40, 0, 0] }],
      [0.28, { tumble: [-20, 0, 0], armR: [30, 0, 30], armL: [30, 0, -30], legR: [-74, 0, 4], legL: [-70, 0, -4], head: [-24, 0, 0], body: [-14, 0, 0], blade: [-60, 0, 0] }],
      [0.47, { tumble: [-88, 0, 0], armR: [150, 0, 34], armL: [120, 0, -50], legR: [-6, 0, 8], legL: [2, 0, -8], head: [8, 24, 0], body: [0, 0, 0], blade: [-84, 0, 0] }],
    ], { tumble: [[0, 0, 0, 0], [0.14, 0, -4.6, 1], [0.28, 0, -5.4, -1], [0.47, 0, -o.lie, -4]] });
    return [guard, sweep, smash, leap, order, stomp, hurt, topple];
  }

  const st = STATS[o.weapon === "bow" ? "archer" : "goblin"], b = st.blows[0], L = b.len / TICK_HZ, H = b.hit / TICK_HZ;
  const attack =
    o.weapon === "bow"
      ? poses("attack1", L, "hold", [
          [0, { armL: [48, 0, -8], armR: [30, 0, 8], body: [-4, -14, 0], head: [2, 14, 0] }],
          [H * 0.35, { armL: [90, 40, 0], armR: [88, 40, 0], body: [-2, -44, 0], head: [2, 44, 0], legR: [-14, 0, 0], legL: [14, 0, 0] }],
          [H * 0.75, { armL: [90, 44, 0], armR: [88, -34, 0], body: [2, -48, 0], head: [2, 48, 0], legR: [-14, 0, 0], legL: [14, 0, 0] }],
          [H, { armL: [90, 44, 0], armR: [88, -38, 0], body: [3, -48, 0], head: [2, 48, 0], legR: [-14, 0, 0], legL: [14, 0, 0] }],
          [H + 0.05, { armL: [94, 44, 0], armR: [80, -74, 0], body: [4, -50, 0], head: [0, 50, 0], legR: [-14, 0, 0], legL: [14, 0, 0] }],
          [L, { armL: [50, 0, -8], armR: [30, 0, 8], body: [-4, -14, 0], head: [2, 14, 0], legR: [-12, 0, 0], legL: [12, 0, 0] }],
        ])
      : poses("attack1", L, "hold", [
          [0, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
          // 크게 치켜들고 잠깐 멈춘다. 피할 때를 알려 주는 자세다.
          [H * 0.5, { armR: [178, -20, 0], blade: [20, 0, 0], armL: [70, 0, -24], body: [14, -18, 0], head: [-6, 14, 0], legR: [-18, 0, 0], legL: [22, 0, 0] }],
          [H * 0.85, { armR: [190, -24, 0], blade: [28, 0, 0], armL: [80, 0, -26], body: [18, -22, 0], head: [-10, 18, 0], legR: [-20, 0, 0], legL: [26, 0, 0] }],
          [H, { armR: [70, 14, 0], blade: [-60, 0, 0], armL: [-20, 0, -30], body: [-22, 12, 0], head: [14, -8, 0], legR: [34, 0, 0], legL: [-28, 0, 0] }],
          [H * 1.4, { armR: [44, 24, 0], blade: [-60, 0, 0], armL: [-26, 0, -30], body: [-26, 18, 0], head: [18, -12, 0], legR: [34, 0, 0], legL: [-28, 0, 0] }],
          [L, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
        ]);
  const T = (n: number): [number, number] => [st.blows[n].len / TICK_HZ, st.blows[n].hit / TICK_HZ];
  /** 우두머리를 잃거나 기습당해 얼어붙었다: 머리를 감싸고 덜덜 떤다. */
  const cower = poses("cower", 0.24, "loop", [0, 0.06, 0.12, 0.18, 0.24].map((t, i) => {
    const s = i % 2 ? 1 : -1;
    return [t, { armR: [142, 34, 0], armL: [142, -34, 0], body: [-26, s * 3, 0], head: [-10, -s * 5, s * 2], legR: [30 + s * 2, 0, 6], legL: [26 - s * 2, 0, -6] }] as Pose;
  }), { tumble: [[0, 0, -2.4, 0], [0.24, 0, -2.4, 0]] });
  /** 가만히 있을 때: 코를 킁킁대며 두리번거리고 몸을 긁는다. */
  const fidget = poses("idle", 3.2, "loop", [
    [0, { head: [0, 0, 0], body: [-6, 0, 0], armR: [6, 0, 6], armL: [6, 0, -6] }],
    [0.5, { head: [-4, 38, 0], body: [-8, 10, 0], armR: [6, 0, 6], armL: [8, 0, -8] }],
    [1.1, { head: [-4, 34, 0], body: [-8, 10, 0], armR: [6, 0, 6], armL: [8, 0, -8] }],
    [1.4, { head: [6, -30, 0], body: [-10, -8, 0], armR: [8, 0, 8], armL: [6, 0, -6] }],
    [1.9, { head: [6, -34, 8], body: [-10, -8, 0], armR: [8, 0, 8], armL: [112, -30, 0] }],
    [2.05, { head: [6, -34, 12], body: [-10, -8, 0], armR: [8, 0, 8], armL: [124, -34, 0] }],
    [2.2, { head: [6, -34, 8], body: [-10, -8, 0], armR: [8, 0, 8], armL: [112, -30, 0] }],
    [2.35, { head: [6, -34, 12], body: [-10, -8, 0], armR: [8, 0, 8], armL: [124, -34, 0] }],
    [2.7, { head: [0, 0, 0], body: [-6, 0, 0], armR: [6, 0, 6], armL: [6, 0, -6] }],
    [3.2, { head: [0, 0, 0], body: [-6, 0, 0], armR: [6, 0, 6], armL: [6, 0, -6] }],
  ]);
  if (o.weapon === "bow") {
    const REST: Pose[1] = { armL: [48, 0, -8], armR: [30, 0, 8], body: [-4, -14, 0], head: [2, 14, 0], legR: [-12, 0, 0], legL: [12, 0, 0] };
    const [Lp, Hp] = T(1);
    // 활을 옆으로 당겼다가 온몸으로 후려친다
    const shove = poses("attack2", Lp, "hold", [
      [0, REST],
      [Hp * 0.7, { armL: [80, 80, 0], armR: [40, 0, 30], body: [4, 46, 0], head: [0, -40, 0], legR: [16, 0, 0], legL: [-20, 0, 0] }],
      [Hp, { armL: [86, -20, 0], armR: [-20, 0, 40], body: [-18, -24, 0], head: [8, 18, 0], legR: [-24, 0, 0], legL: [36, 0, 0] }],
      [Hp * 1.4, { armL: [80, -64, 0], armR: [-30, 0, 40], body: [-14, -46, 0], head: [6, 38, 0], legR: [-20, 0, 0], legL: [30, 0, 0] }],
      [Lp, REST],
    ]);
    const DRAWN: Pose[1] = { armL: [90, 44, 0], armR: [88, -34, 0], body: [2, -48, 0], head: [2, 48, 0], legR: [-24, 0, 0], legL: [26, 0, 0] };
    const LOOSED: Pose[1] = { armL: [94, 44, 0], armR: [80, -74, 0], body: [4, -50, 0], head: [0, 50, 0], legR: [-24, 0, 0], legL: [26, 0, 0] };
    const NOCK: Pose[1] = { armL: [84, 42, 0], armR: [84, 30, 0], body: [0, -44, 0], head: [2, 44, 0], legR: [-24, 0, 0], legL: [26, 0, 0] };
    /** 빠른 연사: 무릎을 낮추고 시위를 짧게 짧게 당긴다. */
    const quick = (n: number, last: boolean) => {
      const [Lq, Hq] = T(n);
      return poses(`attack${n + 1}`, Lq, "hold", [
        [0, n === 2 ? REST : NOCK],
        [Hq * (n === 2 ? 0.4 : 0.3), NOCK],
        [Hq * 0.8, DRAWN],
        [Hq, DRAWN],
        [Hq + 0.04, LOOSED],
        ...((last ? [[Hq + 0.2, LOOSED], [Lq, REST]] : [[Math.min(Lq, Hq + 0.08), NOCK], ...(Lq > Hq + 0.1 ? [[Lq, NOCK]] : [])]) as Pose[]),
      ], { tumble: [[0, 0, n === 2 ? 0 : -1.4, 0], [Hq * 0.5, 0, -1.4, 0], [Lq, 0, last ? 0 : -1.4, 0]] });
    };
    // 활을 앞으로 겨눈 채 옆걸음친다
    const sidle = poses("stalk", 0.6, "loop", [0, 0.15, 0.3, 0.45, 0.6].map((t, i) => {
      const s = [1, 0, -1, 0, 1][i];
      return [t, { ...REST, legR: [s * 24, 0, 4], legL: [-s * 24, 0, -4], body: [-8, -16 + s * 3, 0], armL: [56, 10, -6], armR: [44, 16, 6] }] as Pose;
    }), { tumble: [[0, 0, -1, 0], [0.15, 0, 0, 0], [0.3, 0, -1, 0], [0.45, 0, 0, 0], [0.6, 0, -1, 0]] });
    return [fidget, guard, attack, shove, quick(2, false), quick(3, false), quick(4, true), sidle, cower, hurt, down];
  }
  const REST: Pose[1] = { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] };
  const [L2, H2] = T(1), [L3, H3] = T(2), U3 = H3 - st.blows[2].leap!.air / TICK_HZ;
  // 되베기: 아래로 내려간 칼을 반대로 걷어 올린다. 힘에 끌려 한 바퀴 돌 뻔한다
  const back = poses("attack2", L2, "hold", [
    [0, { armR: [44, 30, 0], blade: [-60, 0, 0], armL: [-26, 0, -30], body: [-24, 20, 0], head: [16, -14, 0], legR: [30, 0, 0], legL: [-24, 0, 0] }],
    [H2 * 0.6, { armR: [66, 78, 0], blade: [-70, 0, 0], armL: [40, 20, -10], body: [-14, 44, 0], head: [10, -36, 0], legR: [20, 0, 0], legL: [-14, 0, 0] }],
    [H2, { armR: [88, -6, 0], blade: [-84, 0, 0], armL: [0, 0, -40], body: [-10, -10, 0], head: [6, 8, 0], legR: [-26, 0, 0], legL: [32, 0, 0] }],
    [H2 * 1.5, { armR: [104, -88, 0], blade: [-80, 0, 0], armL: [-10, 0, -50], body: [-2, -52, 0], head: [0, 42, 0], legR: [-26, 0, 0], legL: [30, 0, 0] }],
    [L2, REST],
  ]);
  // 몸을 던져 찌르기: 칼을 옆구리에 당겨 웅크렸다가 튀어 나가고, 끝나면 고꾸라져 허우적댄다
  const lunge = poses("attack3", L3, "hold", [
    [0, REST],
    [U3 * 0.55, { armR: [-34, -10, 14], blade: [50, 0, 0], armL: [84, 0, -6], body: [-24, -30, 0], head: [16, 28, 0], legR: [-34, 0, 0], legL: [36, 0, 0] }],
    [U3 * 0.95, { armR: [-42, -10, 16], blade: [54, 0, 0], armL: [90, 0, -6], body: [-28, -36, 0], head: [18, 34, 0], legR: [-38, 0, 0], legL: [40, 0, 0] }],
    [H3 - 0.06, { armR: [92, 0, 0], blade: [-88, 0, 0], armL: [-60, 0, -30], body: [-34, 24, 0], head: [30, -20, 0], legR: [58, 0, 0], legL: [-60, 0, 0] }],
    [H3, { armR: [94, 0, 0], blade: [-90, 0, 0], armL: [-66, 0, -34], body: [-38, 26, 0], head: [32, -22, 0], legR: [60, 0, 0], legL: [-62, 0, 0] }],
    [H3 + 0.16, { armR: [70, 0, 10], blade: [-60, 0, 0], armL: [80, 0, -40], body: [-56, 6, 0], head: [36, 0, 0], legR: [40, 0, 0], legL: [-56, 0, 0] }],
    [H3 + 0.36, { armR: [40, 0, 40], blade: [-20, 0, 0], armL: [50, 0, -70], body: [-46, -8, 6], head: [26, 10, 0], legR: [26, 0, 0], legL: [-30, 0, 0] }],
    [H3 + 0.56, { armR: [60, 0, 60], blade: [0, 0, 0], armL: [70, 0, -50], body: [-30, 8, -6], head: [18, -8, 0], legR: [16, 0, 0], legL: [-14, 0, 0] }],
    [L3, REST],
  ], { tumble: [[0, 0, -0.7, 0], [U3 * 0.9, 0, -2.2, 2], [H3 - 0.08, 0, 1.6, -1], [H3, 0, -2, -2], [H3 + 0.3, 0, -1.6, -1], [L3, 0, -0.7, 0]] });
  // 칼을 까딱이며 웅크린 채 살금살금 돈다
  const creep = poses("stalk", 0.56, "loop", [0, 0.14, 0.28, 0.42, 0.56].map((t, i) => {
    const s = [1, 0, -1, 0, 1][i];
    return [t, { legR: [s * 32, 0, 6], legL: [-s * 32, 0, -6], body: [-20, 8 + s * 5, 0], head: [16, -8 - s * 5, s * 4], armR: [74 + s * 6, -26, 10], blade: [20 + s * 6, 10, 0], armL: [44 - s * 6, 0, -26] }] as Pose;
  }), { tumble: [[0, 0, -2, 0], [0.14, 0, -0.6, 0], [0.28, 0, -2, 0], [0.42, 0, -0.6, 0], [0.56, 0, -2, 0]] });
  return [fidget, guard, attack, back, lunge, creep, cower, hurt, down];
}

/** 주인공만 하는 동작: 활쏘기, 캔트립, 시전, 밀기, 들기와 던지기. */
export function heroMoves(): AnimDef[] {
  const [L, H] = [STATS.player.blows[3].len / TICK_HZ, STATS.player.blows[3].hit / TICK_HZ], [L5, H5] = [STATS.player.blows[4].len / TICK_HZ, STATS.player.blows[4].hit / TICK_HZ];
  const READY: Pose[1] = { armR: [38, -8, 8], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] };
  const bow = poses("attack4", L, "hold", [
    [0, READY],
    [H * 0.35, { armL: [90, 40, 0], armR: [88, 40, 0], body: [-2, -44, 0], head: [2, 44, 0], legR: [-16, 0, 0], legL: [18, 0, 0] }],
    [H * 0.8, { armL: [90, 44, 0], armR: [88, -34, 0], body: [2, -48, 0], head: [2, 48, 0], legR: [-18, 0, 0], legL: [20, 0, 0] }],
    [H, { armL: [90, 44, 0], armR: [88, -38, 0], body: [3, -48, 0], head: [2, 48, 0], legR: [-18, 0, 0], legL: [20, 0, 0] }],
    [H + 0.05, { armL: [94, 44, 0], armR: [80, -78, 0], body: [4, -50, 0], head: [0, 50, 0], legR: [-18, 0, 0], legL: [20, 0, 0] }],
    [L, READY],
  ]);
  // 지팡이를 등 뒤로 젖혔다가 앞으로 뻗어 쏜다
  const bolt = poses("attack5", L5, "hold", [
    [0, READY],
    [H5 * 0.6, { armR: [150, -30, 20], armL: [50, 0, -30], body: [8, -26, 0], head: [-2, 22, 0], legR: [14, 0, 0], legL: [-10, 0, 0], wand: [-30, 0, 0] }],
    [H5, { armR: [92, 6, 0], armL: [-26, 0, -30], body: [-14, 16, 0], head: [8, -12, 0], legR: [30, 0, 0], legL: [-28, 0, 0], wand: [-86, 0, 0] }],
    [H5 + 0.14, { armR: [100, 6, 0], armL: [-22, 0, -30], body: [-9, 14, 0], head: [6, -10, 0], legR: [30, 0, 0], legL: [-28, 0, 0], wand: [-80, 0, 0] }],
    [L5, { ...READY, wand: [0, 0, 0] }],
  ], { tumble: [[0, 0, -0.7, 0], [H5, 0, -1.8, -1], [L5, 0, -0.7, 0]] });
  // 두 손을 모아 올렸다가 앞으로 펼친다. 가운데(0.5)가 효과가 나는 때다.
  const cast = poses("cast", 1, "hold", [
    [0, READY],
    [0.25, { armR: [70, 44, 0], armL: [70, -44, 0], body: [-14, 0, 0], head: [12, 0, 0], legR: [-10, 0, 0], legL: [12, 0, 0] }],
    [0.42, { armR: [128, 24, 10], armL: [128, -24, -10], body: [10, 0, 0], head: [-6, 0, 0], legR: [-6, 0, 0], legL: [8, 0, 0] }],
    [0.5, { armR: [92, -8, 8], armL: [92, 8, -8], body: [-16, 0, 0], head: [10, 0, 0], legR: [28, 0, 0], legL: [-24, 0, 0] }],
    [0.7, { armR: [88, -14, 14], armL: [88, 14, -14], body: [-12, 0, 0], head: [8, 0, 0], legR: [28, 0, 0], legL: [-24, 0, 0] }],
    [1, READY],
  ], { tumble: [[0, 0, -0.7, 0], [0.25, 0, -1.4, 0], [0.42, 0, 0.6, 0], [0.5, 0, -1.7, -1], [1, 0, -0.7, 0]] });
  // 어깨를 낮추고 두 손바닥으로 밀친다
  const shove = poses("shove", 1, "hold", [
    [0, READY],
    [0.25, { armR: [50, -30, 10], armL: [50, 30, -10], body: [8, 0, 0], head: [0, 0, 0], legR: [16, 0, 0], legL: [-14, 0, 0] }],
    [0.4, { armR: [92, 10, 0], armL: [92, -10, 0], body: [-30, 0, 0], head: [20, 0, 0], legR: [40, 0, 0], legL: [-40, 0, 0] }],
    [0.65, { armR: [94, 6, 0], armL: [94, -6, 0], body: [-26, 0, 0], head: [18, 0, 0], legR: [40, 0, 0], legL: [-40, 0, 0] }],
    [1, READY],
  ], { tumble: [[0, 0, -0.6, 0], [0.4, 0, -2.8, -3], [0.65, 0, -2.6, -3], [1, 0, -0.7, 0]] });
  const UP: Pose[1] = { armR: [172, 0, -6], armL: [172, 0, 6], body: [4, 0, 0], head: [-4, 0, 0] };
  const toss = poses("throw", 1, "hold", [
    [0, UP],
    [0.3, { armR: [204, 0, -6], armL: [204, 0, 6], body: [22, 0, 0], head: [-14, 0, 0], legR: [-14, 0, 0], legL: [20, 0, 0] }],
    [0.45, { armR: [96, 0, -4], armL: [96, 0, 4], body: [-26, 0, 0], head: [16, 0, 0], legR: [36, 0, 0], legL: [-30, 0, 0] }],
    [0.7, { armR: [60, 0, 6], armL: [60, 0, -6], body: [-24, 0, 0], head: [16, 0, 0], legR: [34, 0, 0], legL: [-30, 0, 0] }],
    [1, READY],
  ], { tumble: [[0, 0, -0.4, 0], [0.3, 0, 0.4, 1], [0.45, 0, -2, -2], [1, 0, -0.7, 0]] });
  /** 머리 위로 든다. 팔에만 걸려서 걷거나 뛰는 다리는 그대로 움직인다. */
  const carry = poses("carry", 1, "loop", [[0, { armR: UP.armR, armL: UP.armL }], [0.5, { armR: [168, 0, -6], armL: [168, 0, 6] }], [1, { armR: UP.armR, armL: UP.armL }]]);
  return [bow, bolt, cast, shove, toss, carry];
}
