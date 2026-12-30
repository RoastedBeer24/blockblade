// 르네의 대검 동작. 프리마의 동작(arts.ts) 위에 이름이 같은 것을 덮어쓴다.
// 대검은 두 손으로 쥔다. 오른손이 날밑 바로 아래를, 왼손이 그 아래(자루 끝 쪽)를 쥔다. 뼈대에는 손을 맞춰 주는 장치가 없으므로
// 자세마다 왼팔을 오른손의 자루 쪽에 닿도록 적는다 (오른팔이 몸 가운데로 오면 왼팔도 가운데로 온다: 오른팔 y가 +, 왼팔 y가 -).
// 회전의 약속과 검이 가리키는 쪽을 셈하는 법은 arts.ts의 머리에 있다: 검이 가리키는 쪽 = 팔 x + 팔꿈치 x + 90 + 검 x (0은 아래, 90은 앞, 180은 위, 270은 뒤).
// 검이 길다 (손에서 칼끝까지 24단위쯤). 손을 내린 채 칼끝을 아래로 두면 땅을 뚫으므로, 낮은 자세에서는 칼끝이 땅에 닿는 각도(앞에서 35도 아래)까지만 내린다.
// 공격의 길이와 닿는 순간은 src/sim/rules.ts의 RENE에서 읽는다.

import { DASH, DISMISS, HERO, PARRY, PLUNGE, RENE } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { act, type Beat, drape, type Pose } from "./arts";
import type { AnimDef, BoneDef } from "./types";

/** 겨눔세: 두 손으로 쥔 검을 배 앞에 두고 칼끝을 상대의 목 높이로 겨눈다. 왼발이 앞이다. */
const AIM: Pose = {
  tumble: [0, 0, 0], body: [-4, -14, 0], head: [3, 13, 0],
  armR: [26, 22, 4], foreR: [54, 0, 0], blade: [-46, 0, 0],
  armL: [18, -36, 0], foreL: [70, 0, 0],
  legL: [24, 0, -6], shinL: [-28, 0, 0], legR: [-18, 0, 7], shinR: [-12, 0, 0],
  mantleA: [-3, 0, 0], mantleB: [-2, 0, 0],
};
/** 끌고 달리는 자세: 오른팔을 뒤로 뻗어 검을 팔과 한 줄로 끌고 간다. 칼끝이 땅 바로 위를 지난다.
 *  (어깨에 메는 자세도 해 보았으나, 머리가 어깨보다 넓은 체형이라 어떻게 들어도 칼몸이 머리를 지났다.) */
const TRAIL: Pose = { armR: [-30, -8, 16], foreR: [4, 0, 0], blade: [-90, 0, 0] };

export function greats(bones: BoneDef[], hip: number): AnimDef[] {
  const [b1, b2, b3, b4] = RENE.COMBO, HV = RENE.HEAVY;
  const A = (name: string, len: number, loop: AnimDef["loop"], beats: Beat[], o?: { plant?: boolean }) => act(name, len, loop, beats, hip, o);

  const guard = A("guard", 56, "loop", [
    { at: 0, pose: AIM },
    { at: 28, pose: { ...AIM, body: [-6, -15, 0], armR: [28, 22, 4], foreR: [56, 0, 0], blade: [-44, 0, 0], armL: [20, -36, 0], legL: [26, 0, -6], shinL: [-32, 0, 0], legR: [-20, 0, 7], shinR: [-16, 0, 0] }, ease: "io" },
    { at: 56, pose: AIM, ease: "io" },
  ]);

  // 검을 든 걷기: 겨눔세의 두 손을 조금 내려 칼끝을 앞·위로 둔 채 걷는다. 검의 무게로 어깨가 거의 흔들리지 않는다
  const pace = (s: 1 | -1, t: number): Beat[] => {
    const R = s > 0 ? "R" : "L", L = s > 0 ? "L" : "R";
    return [
      { at: t, pose: { tumble: [0, 0, 0], body: [-5, -12 - 2 * s, 0], head: [3, 11 + 2 * s, 0], [`leg${R}`]: [25, 0, 0], [`shin${R}`]: [-6, 0, 0], [`leg${L}`]: [-22, 0, 0], [`shin${L}`]: [-20, 0, 0], armR: [22 + s, 22, 4], foreR: [50, 0, 0], blade: [-50, 0, 0], armL: [14 + s, -36, 0], foreL: [66, 0, 0], cloakA: [-9, 0, 0], cloakB: [-5, 0, 0] } as Pose, ease: "lin" },
      { at: t + 7, pose: { tumble: [0, 0, 0], body: [-5, -12, 0], head: [3, 11, 0], [`leg${R}`]: [2, 0, 0], [`shin${R}`]: [-8, 0, 0], [`leg${L}`]: [14, 0, 0], [`shin${L}`]: [-46, 0, 0], armR: [24, 22, 4], foreR: [52, 0, 0], blade: [-48, 0, 0], armL: [16, -36, 0], foreL: [68, 0, 0], cloakA: [-5, 0, 0], cloakB: [-9, 0, 0] } as Pose, ease: "lin" },
    ];
  };
  const walkArmed = A("walkArmed", 28, "loop", [...pace(1, 0), ...pace(-1, 14), ...pace(1, 28).slice(0, 1)]);
  // 검을 든 달리기: 몸을 숙이고 대검을 오른쪽 뒤로 끌며 달린다. 검을 든 팔은 거의 흔들지 않고 왼팔만 젓는다
  const stride = (s: 1 | -1, t: number): Beat[] => {
    const R = s > 0 ? "R" : "L", L = s > 0 ? "L" : "R";
    return [
      { at: t, pose: { tumble: [-4, 0, 0], body: [-20, -14 - 5 * s, 0], head: [14, 14 + 4 * s, 0], [`leg${R}`]: [48, 0, 0], [`shin${R}`]: [-24, 0, 0], [`leg${L}`]: [-36, 0, 0], [`shin${L}`]: [-60, 0, 0], armL: s < 0 ? [44, 0, -10] : [-14, 0, -16], foreL: [s < 0 ? 70 : 48, 0, 0], ...TRAIL, armR: [-30 + 4 * s, -8, 16], cloakA: [-44, 0, -5], cloakB: [18, 0, 0] } as Pose, ease: "lin", up: 0.8 },
      { at: t + 4.5, pose: { tumble: [-4, 0, 0], body: [-23, -14, 0], head: [16, 14, 0], [`leg${R}`]: [4, 0, 0], [`shin${R}`]: [-26, 0, 0], [`leg${L}`]: [24, 0, 0], [`shin${L}`]: [-100, 0, 0], cloakA: [-34, 0, -9], cloakB: [-8, 0, 0] } as Pose, ease: "lin", up: 0 },
    ];
  };
  const runArmed = A("runArmed", 18, "loop", [...stride(1, 0), ...stride(-1, 9), ...stride(1, 18).slice(0, 1)]);

  // 1. 내리긋기: 오른쪽 어깨 위로 세운 검을 오른발을 내디디며 왼쪽 아래로 크게 내리긋는다. 칼끝이 땅을 스친다
  const H1 = b1.hits[0];
  const HIGH: Pose = { tumble: [0, -14, 0], body: [7, -30, -3], head: [-3, 28, 0], armR: [118, -8, 8], foreR: [86, 0, 0], blade: [-70, 0, 0], armL: [104, -50, 0], foreL: [96, 0, 0], legL: [28, 0, -6], shinL: [-36, 0, 0], legR: [-24, 0, 7], shinR: [-30, 0, 0], cloakA: [10, 0, 0], cloakB: [12, 0, 0] };
  const LOWL: Pose = { tumble: [-6, 18, 0], body: [-20, 36, 5], head: [10, -34, 0], armR: [34, 60, 0], foreR: [10, 0, 0], blade: [-84, 0, 0], armL: [30, 2, 0], foreL: [30, 0, 0], legR: [46, 0, 4], shinR: [-54, 0, 0], legL: [-32, 0, -6], shinL: [-12, 0, 0], cloakA: [-20, 0, -6], cloakB: [-30, 0, 0] };
  const cut1 = A("attack1", b1.len, "hold", [
    { at: 0, pose: { ...AIM, armR: [64, 12, 6], foreR: [78, 0, 0], blade: [-40, 0, 0], armL: [54, -40, 0], foreL: [86, 0, 0] } },
    { at: H1 - 4, pose: HIGH },
    { at: H1 - 1, pose: { tumble: [-2, -4, 0], body: [-6, -8, 0], head: [3, 8, 0], armR: [108, 14, 0], foreR: [32, 0, 0], blade: [-78, 0, 0], armL: [94, -34, 0], foreL: [46, 0, 0], legR: [34, 0, 5], shinR: [-44, 0, 0], legL: [-18, 0, -6], shinL: [-18, 0, 0], cloakA: [-20, 0, 0], cloakB: [0, 0, 0] }, ease: "in" },
    { at: H1, pose: { tumble: [-6, 8, 0], body: [-16, 16, 3], head: [8, -14, 0], armR: [62, 32, 0], foreR: [8, 0, 0], blade: [-86, 0, 0], armL: [50, -22, 0], foreL: [28, 0, 0], legR: [44, 0, 4], shinR: [-50, 0, 0], legL: [-30, 0, -6], shinL: [-10, 0, 0], cloakA: [-40, 0, -6], cloakB: [-12, 0, 0] }, ease: "lin" },
    { at: H1 + 2, pose: LOWL, ease: "lin" },
    { at: b1.chain, pose: { ...LOWL, tumble: [-5, 20, 0], body: [-18, 40, 5], head: [9, -38, 0], armR: [30, 66, 0], cloakA: [-6, 0, 0], cloakB: [-12, 0, 0] } },
    { at: b1.len, pose: AIM, ease: "io" },
  ]);

  // 2. 휩쓸기: 왼쪽 아래에 내려와 있던 검을 왼발을 내디디며 오른쪽으로 크게 가로 휩쓴다. 그 기세로 몸이 오른쪽으로 돌아간다
  const H2 = b2.hits[0];
  const OUTR: Pose = { tumble: [-2, -24, 0], body: [-6, -52, -4], head: [2, 56, 0], armR: [92, -78, 0], foreR: [8, 0, 0], blade: [-86, 0, 0], armL: [80, -96, 0], foreL: [30, 0, 0], legL: [48, 0, -5], shinL: [-56, 0, 0], legR: [-36, 0, 6], shinR: [-14, 0, 0], cloakA: [-20, 0, 10], cloakB: [-32, 0, 0] };
  const cut2 = A("attack2", b2.len, "hold", [
    { at: 0, pose: LOWL },
    { at: H2 - 4, pose: { tumble: [-4, 26, 0], body: [-14, 52, 6], head: [6, -54, 0], armR: [56, 84, 0], foreR: [34, 0, 0], blade: [-84, 0, 0], armL: [50, 30, 0], foreL: [50, 0, 0], legR: [40, 0, 4], shinR: [-50, 0, 0], legL: [-26, 0, -6], shinL: [-22, 0, 0], cloakA: [6, 0, 0], cloakB: [10, 0, 0] } },
    { at: H2 - 1, pose: { tumble: [-4, 10, 0], body: [-10, 18, 2], head: [4, -18, 0], armR: [84, 44, 0], foreR: [10, 0, 0], blade: [-88, 0, 0], armL: [72, -6, 0], foreL: [30, 0, 0], legL: [30, 0, -5], shinL: [-40, 0, 0], legR: [-10, 0, 6], shinR: [-24, 0, 0], cloakA: [-30, 0, 8], cloakB: [0, 0, 0] }, ease: "in" },
    { at: H2, pose: { tumble: [-4, -4, 0], body: [-8, -8, 0], head: [3, 8, 0], armR: [88, 8, 0], foreR: [4, 0, 0], blade: [-88, 0, 0], armL: [76, -44, 0], foreL: [26, 0, 0], legL: [42, 0, -5], shinL: [-48, 0, 0], legR: [-30, 0, 6], shinR: [-10, 0, 0], cloakA: [-40, 0, 12], cloakB: [-10, 0, 0] }, ease: "lin" },
    { at: H2 + 2, pose: OUTR, ease: "lin" },
    { at: b2.chain, pose: { ...OUTR, tumble: [-2, -26, 0], body: [-5, -56, -4], head: [2, 60, 0], armR: [90, -84, 0], cloakA: [-4, 0, 6], cloakB: [-12, 0, 0] } },
    { at: b2.len, pose: AIM, ease: "io" },
  ]);

  // 3. 올려 치기: 오른쪽으로 돌아간 검을 내려 칼끝으로 땅을 긁으며, 오른발을 내디디고 왼쪽 위로 크게 올려 친다. 검이 왼쪽 어깨 위로 넘어간다
  const H3 = b3.hits[0];
  const DRAG: Pose = { tumble: [-8, -20, 0], body: [-22, -40, -4], head: [12, 44, 0], armR: [8, -44, 22], foreR: [30, 0, 0], blade: [-74, 0, 0], armL: [34, -84, 0], foreL: [70, 0, 0], legL: [46, 0, -5], shinL: [-62, 0, 0], legR: [-34, 0, 6], shinR: [-30, 0, 0], cloakA: [-10, 0, 6], cloakB: [-4, 0, 0] };
  const HIGHL: Pose = { tumble: [4, 16, 0], body: [10, 30, 3], head: [-6, -28, 0], armR: [138, 44, 0], foreR: [62, 0, 0], blade: [-70, 0, 0], armL: [128, -10, 0], foreL: [70, 0, 0], legR: [40, 0, 4], shinR: [-40, 0, 0], legL: [-28, 0, -6], shinL: [-8, 0, 0], cloakA: [-30, 0, -6], cloakB: [-36, 0, 0] };
  const rise = A("attack3", b3.len, "hold", [
    { at: 0, pose: OUTR },
    { at: H3 - 4, pose: DRAG },
    { at: H3 - 1, pose: { tumble: [-6, -6, 0], body: [-16, -12, -1], head: [8, 12, 0], armR: [44, 4, 8], foreR: [14, 0, 0], blade: [-80, 0, 0], armL: [44, -50, 0], foreL: [40, 0, 0], legR: [30, 0, 5], shinR: [-44, 0, 0], legL: [-14, 0, -6], shinL: [-26, 0, 0], cloakA: [-30, 0, 0], cloakB: [0, 0, 0] }, ease: "in" },
    { at: H3, pose: { tumble: [-2, 4, 0], body: [-6, 6, 1], head: [2, -6, 0], armR: [92, 24, 0], foreR: [10, 0, 0], blade: [-78, 0, 0], armL: [84, -28, 0], foreL: [30, 0, 0], legR: [42, 0, 4], shinR: [-46, 0, 0], legL: [-30, 0, -6], shinL: [-8, 0, 0], cloakA: [-44, 0, -4], cloakB: [-14, 0, 0] }, ease: "lin" },
    { at: H3 + 2, pose: HIGHL, ease: "lin" },
    { at: b3.chain, pose: { ...HIGHL, tumble: [5, 18, 0], body: [12, 32, 3], armR: [142, 48, 0], foreR: [66, 0, 0], cloakA: [-6, 0, 0], cloakB: [-14, 0, 0] } },
    { at: b3.len, pose: AIM, ease: "io" },
  ]);

  // 4. 내리찍기: 왼쪽 어깨 위의 검을 머리 뒤로 크게 돌려 넘기고, 까치발로 섰다가 뛰어들며 두 손으로 땅까지 내리찍는다. 박힌 검에 몸을 실은 채 버틴다
  const H4 = b4.hits[0], S4 = b4.step[0];
  const HOIST: Pose = { tumble: [8, -6, 0], body: [20, -10, -2], head: [-12, 8, 0], armR: [174, 10, 6], foreR: [60, 0, 0], blade: [-62, 0, 0], armL: [170, -22, -6], foreL: [66, 0, 0], legL: [18, 0, -6], shinL: [-20, 0, 0], legR: [-12, 0, 7], shinR: [-16, 0, 0], cloakA: [16, 0, 0], cloakB: [14, 0, 0] };
  const SLAM: Pose = { tumble: [-12, 2, 0], body: [-32, 4, 0], head: [22, -4, 0], armR: [52, 16, 0], foreR: [6, 0, 0], blade: [-88, 0, 0], armL: [40, -38, 0], foreL: [28, 0, 0], legR: [72, 0, 4], shinR: [-86, 0, 0], legL: [-28, 0, -6], shinL: [-44, 0, 0], cloakA: [-56, 0, 0], cloakB: [-20, 0, 0] };
  const slam = A("attack4", b4.len, "hold", [
    { at: 0, pose: HIGHL },
    // 검이 등 뒤로 한 바퀴 돌아 머리 위로 온다
    { at: 6, pose: { tumble: [4, 4, 0], body: [12, 8, 0], head: [-6, -6, 0], armR: [160, 30, 4], foreR: [80, 0, 0], blade: [-40, 0, 0], armL: [150, -6, -4], foreL: [84, 0, 0], legL: [20, 0, -6], shinL: [-24, 0, 0], legR: [-14, 0, 7], shinR: [-18, 0, 0], cloakA: [4, 0, 0], cloakB: [8, 0, 0] }, ease: "io" },
    { at: S4 - 3, pose: HOIST, ease: "io", up: 0.9 },
    { at: S4, pose: { ...HOIST, tumble: [10, -6, 0], body: [24, -10, -2], head: [-14, 8, 0], armR: [180, 10, 6], foreR: [64, 0, 0] }, up: 1.2 },
    { at: H4 - 2, pose: { tumble: [0, 0, 0], body: [2, -2, 0], head: [0, 2, 0], armR: [150, 12, 2], foreR: [30, 0, 0], blade: [-76, 0, 0], armL: [140, -30, 0], foreL: [40, 0, 0], legR: [50, 0, 4], shinR: [-30, 0, 0], legL: [-20, 0, -6], shinL: [-40, 0, 0], cloakA: [-20, 0, 0], cloakB: [10, 0, 0] }, ease: "in", up: 4.2 },
    { at: H4, pose: SLAM, ease: "in", up: 0 },
    { at: H4 + 6, pose: { ...SLAM, tumble: [-14, 2, 0], body: [-34, 4, 0], legR: [76, 0, 4], shinR: [-92, 0, 0], cloakA: [-20, 0, 0], cloakB: [-40, 0, 0] }, up: 0 },
    // 박힌 검을 뽑아 일어선다
    { at: b4.chain, pose: { tumble: [-4, 0, 0], body: [-14, -6, 0], head: [8, 6, 0], armR: [40, 22, 2], foreR: [40, 0, 0], blade: [-70, 0, 0], armL: [30, -36, 0], foreL: [58, 0, 0], legR: [40, 0, 4], shinR: [-52, 0, 0], legL: [-20, 0, -6], shinL: [-30, 0, 0], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] }, ease: "io", up: 0 },
    { at: b4.len, pose: AIM, ease: "io", up: 0 },
  ]);

  // 강공격 (모으기): 검을 오른쪽 뒤로 길게 끌어 두고 몸을 낮게 감는다. 칼몸이 팔과 한 줄이 되어 뒤 아래를 가리킨다. 누르고 있는 동안 이 자세로 버틴다
  const COIL: Pose = { tumble: [-4, -30, 0], body: [-16, -50, -4], head: [10, 70, 0], armR: [-56, -24, 26], foreR: [4, 0, 0], blade: [-90, 0, 0], armL: [30, -96, 0], foreL: [84, 0, 0], legL: [50, 0, -6], shinL: [-66, 0, 0], legR: [-32, 0, 7], shinR: [-34, 0, 0], cloakA: [6, 0, 6], cloakB: [10, 0, 0] };
  const heavyCharge = A("heavyCharge", 24, "loop", [
    { at: 0, pose: COIL },
    { at: 12, pose: { ...COIL, tumble: [-5, -32, 0], body: [-18, -53, -4], armR: [-60, -26, 28], legL: [54, 0, -6], shinL: [-72, 0, 0] }, ease: "io" },
    { at: 24, pose: COIL, ease: "io" },
  ]);
  // 강공격 (풀기): 감았던 몸을 풀며 왼발을 깊이 내디디고, 허리 높이로 크게 휩쓴다. 검이 몸을 끌고 반 바퀴 넘게 돌아가 왼쪽 뒤에서 멎는다
  const HH = HV.hits[0];
  const heavy = A("heavy", HV.len, "hold", [
    { at: 0, pose: COIL },
    { at: HH - 5, pose: { ...COIL, tumble: [-6, -38, 0], body: [-20, -60, -5], head: [12, 86, 0], armR: [-64, -30, 30], legL: [58, 0, -6], shinL: [-78, 0, 0] } },
    { at: HH - 2, pose: { tumble: [-6, -16, 0], body: [-16, -28, -2], head: [8, 38, 0], armR: [50, -70, 10], foreR: [6, 0, 0], blade: [-88, 0, 0], armL: [50, -110, 0], foreL: [40, 0, 0], legL: [56, 0, -5], shinL: [-64, 0, 0], legR: [-40, 0, 6], shinR: [-22, 0, 0], cloakA: [-30, 0, 12], cloakB: [0, 0, 0] }, ease: "in" },
    { at: HH, pose: { tumble: [-6, 6, 0], body: [-12, 10, 0], head: [6, -10, 0], armR: [84, 12, 0], foreR: [4, 0, 0], blade: [-88, 0, 0], armL: [72, -40, 0], foreL: [26, 0, 0], legL: [62, 0, -5], shinL: [-70, 0, 0], legR: [-46, 0, 6], shinR: [-12, 0, 0], cloakA: [-50, 0, 14], cloakB: [-10, 0, 0] }, ease: "lin" },
    { at: HH + 2, pose: { tumble: [-4, 40, 0], body: [-10, 46, 4], head: [4, -60, 0], armR: [88, 70, 0], foreR: [6, 0, 0], blade: [-88, 0, 0], armL: [76, 14, 0], foreL: [28, 0, 0], legL: [56, 0, -5], shinL: [-62, 0, 0], legR: [-40, 0, 6], shinR: [-20, 0, 0], cloakA: [-56, 0, -14], cloakB: [-26, 0, 0] }, ease: "lin" },
    { at: HH + 6, pose: { tumble: [-2, 70, 0], body: [-8, 60, 5], head: [2, -100, 0], armR: [80, 96, 0], foreR: [12, 0, 0], blade: [-84, 0, 0], armL: [70, 40, 0], foreL: [34, 0, 0], legL: [50, 0, -5], shinL: [-58, 0, 0], legR: [-34, 0, 6], shinR: [-26, 0, 0], cloakA: [-24, 0, -10], cloakB: [-36, 0, 0] } },
    { at: HV.chain, pose: { tumble: [-2, 60, 0], body: [-8, 54, 5], head: [2, -90, 0], armR: [70, 92, 0], foreR: [16, 0, 0], blade: [-82, 0, 0], armL: [60, 36, 0], foreL: [38, 0, 0], legL: [46, 0, -5], shinL: [-54, 0, 0], legR: [-30, 0, 6], shinR: [-24, 0, 0], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] }, ease: "io" },
    { at: HV.len, pose: AIM, ease: "io" },
  ]);

  // ---- 스킬
  // 스킬1: 검을 몸의 한가운데로 곧게 세워 머리 위까지 올리고, 잠깐 멈췄다가 한 점에 그대로 떨어뜨린다. 몸을 틀지 않는다 (정확한 일격)
  const SK = RENE.SKILL, KH = SK.hits[0];
  const RISE: Pose = { tumble: [0, 0, 0], body: [0, -4, 0], head: [-2, 4, 0], armR: [50, 30, 0], foreR: [80, 0, 0], blade: [-40, 0, 0], armL: [40, -34, 0], foreL: [92, 0, 0], legL: [10, 0, -4], shinL: [-12, 0, 0], legR: [-6, 0, 5], shinR: [-8, 0, 0], cloakA: [0, 0, 0], cloakB: [2, 0, 0] };
  const PEAK: Pose = { tumble: [2, 0, 0], body: [8, -4, 0], head: [-6, 4, 0], armR: [150, 16, 4], foreR: [30, 0, 0], blade: [-80, 0, 0], armL: [146, -26, -4], foreL: [36, 0, 0], legL: [8, 0, -4], shinL: [-8, 0, 0], legR: [-4, 0, 5], shinR: [-6, 0, 0], cloakA: [8, 0, 0], cloakB: [8, 0, 0] };
  const DROP: Pose = { tumble: [-8, 0, 0], body: [-28, 0, 0], head: [20, 0, 0], armR: [44, 20, 0], foreR: [6, 0, 0], blade: [-85, 0, 0], armL: [34, -34, 0], foreL: [24, 0, 0], legR: [72, 0, 4], shinR: [-92, 0, 0], legL: [-24, 0, -6], shinL: [-62, 0, 0], cloakA: [-50, 0, 0], cloakB: [-20, 0, 0] };
  const skill = A("skill", SK.len, "hold", [
    { at: 0, pose: AIM },
    { at: 5, pose: RISE, ease: "io", up: 0.3 },
    { at: 9, pose: PEAK, ease: "io", up: 1.0 },
    { at: KH - 3, pose: { ...PEAK, body: [10, -4, 0], armR: [154, 16, 4], armL: [150, -26, -4] }, up: 1.1 },
    { at: KH - 1, pose: { tumble: [-2, 0, 0], body: [-6, -2, 0], head: [4, 2, 0], armR: [100, 18, 0], foreR: [14, 0, 0], blade: [-84, 0, 0], armL: [90, -30, 0], foreL: [24, 0, 0], legR: [30, 0, 4], shinR: [-40, 0, 0], legL: [-10, 0, -5], shinL: [-24, 0, 0], cloakA: [-20, 0, 0], cloakB: [4, 0, 0] }, ease: "in", up: 0.4 },
    { at: KH, pose: DROP, ease: "lin", up: 0 },
    { at: KH + 6, pose: { ...DROP, tumble: [-9, 0, 0], body: [-30, 0, 0], cloakA: [-10, 0, 0], cloakB: [-34, 0, 0] }, up: 0 },
    { at: SK.chain, pose: { tumble: [-3, 0, 0], body: [-12, -8, 0], head: [8, 8, 0], armR: [34, 22, 2], foreR: [44, 0, 0], blade: [-60, 0, 0], armL: [26, -36, 0], foreL: [60, 0, 0], legR: [40, 0, 4], shinR: [-50, 0, 0], legL: [-16, 0, -6], shinL: [-30, 0, 0], cloakA: [-4, 0, 0], cloakB: [-8, 0, 0] }, ease: "io", up: 0 },
    { at: SK.len, pose: AIM, ease: "io", up: 0 },
  ]);

  // 스킬2: 검을 창처럼 오른쪽 옆구리에 끼고(왼손이 칼의 뿌리를 받친다) 낮게 돌진해 꿰뚫는다. 꿰뚫은 검을 두 손으로 치켜올려 상대를 들어 던진다
  const TR = RENE.LANCE, [T1, T2] = TR.hits, TS = TR.step[0];
  const COUCH: Pose = { tumble: [-6, -16, 0], body: [-18, -34, -3], head: [12, 46, 0], armR: [-30, -10, 16], foreR: [110, 0, 0], blade: [-54, 0, 0], armL: [46, -44, 0], foreL: [50, 0, 0], legL: [52, 0, -6], shinL: [-70, 0, 0], legR: [-30, 0, 7], shinR: [-40, 0, 0], cloakA: [4, 0, 0], cloakB: [8, 0, 0] };
  const PIERCE: Pose = { tumble: [-10, 4, 0], body: [-18, 10, 0], head: [10, -12, 0], armR: [106, 6, 0], foreR: [6, 0, 0], blade: [-88, 0, 0], armL: [94, -30, 0], foreL: [20, 0, 0], legL: [64, 0, -5], shinL: [-58, 0, 0], legR: [-52, 0, 6], shinR: [-12, 0, 0], cloakA: [-56, 0, 0], cloakB: [-20, 0, 0] };
  const lance = A("lance", TR.len, "hold", [
    { at: 0, pose: AIM },
    { at: TS - 3, pose: COUCH, ease: "io" },
    { at: TS, pose: { ...COUCH, tumble: [-10, -18, 0], body: [-22, -38, -3], blade: [-46, 0, 0], legL: [58, 0, -6], shinL: [-80, 0, 0] } },
    // 달린다: 몸을 깊이 숙이고 검을 낀 채 그대로 나간다
    { at: TS + 4, pose: { ...COUCH, tumble: [-20, -12, 0], body: [-26, -30, -2], head: [24, 40, 0], blade: [-32, 0, 0], legL: [-40, 0, -5], shinL: [-40, 0, 0], legR: [58, 0, 6], shinR: [-44, 0, 0], cloakA: [-50, 0, 0], cloakB: [10, 0, 0] }, ease: "lin" },
    { at: T1 - 1, pose: { tumble: [-16, -6, 0], body: [-22, -14, -1], head: [18, 18, 0], armR: [30, -4, 8], foreR: [60, 0, 0], blade: [-46, 0, 0], armL: [56, -40, 0], foreL: [40, 0, 0], legL: [56, 0, -5], shinL: [-62, 0, 0], legR: [-40, 0, 6], shinR: [-30, 0, 0], cloakA: [-56, 0, 0], cloakB: [0, 0, 0] }, ease: "lin" },
    { at: T1, pose: PIERCE, ease: "lin" },
    { at: T1 + 4, pose: { ...PIERCE, tumble: [-11, 4, 0], body: [-20, 10, 0], armR: [110, 6, 0], cloakA: [-20, 0, 0], cloakB: [-34, 0, 0] } },
    // 치켜올린다
    { at: T2 - 2, pose: { tumble: [-8, 2, 0], body: [-16, 4, 0], head: [8, -6, 0], armR: [70, 12, 0], foreR: [30, 0, 0], blade: [-70, 0, 0], armL: [60, -34, 0], foreL: [44, 0, 0], legL: [60, 0, -5], shinL: [-66, 0, 0], legR: [-44, 0, 6], shinR: [-22, 0, 0], cloakA: [-10, 0, 0], cloakB: [-20, 0, 0] }, ease: "io" },
    { at: T2, pose: { tumble: [2, 0, 0], body: [8, -4, 0], head: [-6, 4, 0], armR: [130, 10, 4], foreR: [40, 0, 0], blade: [-64, 0, 0], armL: [124, -28, -4], foreL: [46, 0, 0], legL: [40, 0, -5], shinL: [-36, 0, 0], legR: [-30, 0, 6], shinR: [-8, 0, 0], cloakA: [-40, 0, 0], cloakB: [-10, 0, 0] }, ease: "in", up: 0.8 },
    { at: T2 + 4, pose: { tumble: [4, 0, 0], body: [12, -6, 0], head: [-8, 6, 0], armR: [150, 10, 4], foreR: [50, 0, 0], blade: [-64, 0, 0], armL: [144, -26, -4], foreL: [56, 0, 0], legL: [34, 0, -5], shinL: [-30, 0, 0], legR: [-26, 0, 6], shinR: [-8, 0, 0], cloakA: [-10, 0, 0], cloakB: [-30, 0, 0] }, up: 0.4 },
    { at: TR.chain, pose: { tumble: [0, 0, 0], body: [2, -10, 0], head: [-2, 10, 0], armR: [100, 14, 4], foreR: [60, 0, 0], blade: [-60, 0, 0], armL: [90, -34, 0], foreL: [72, 0, 0], legL: [28, 0, -6], shinL: [-30, 0, 0], legR: [-20, 0, 7], shinR: [-12, 0, 0], cloakA: [-2, 0, 0], cloakB: [-8, 0, 0] }, ease: "io", up: 0 },
    { at: TR.len, pose: AIM, ease: "io", up: 0 },
  ]);

  // 버스트: 검을 세워 들고 떠오른다. 공중에서 검을 아래로 돌려 두 손으로 모아 쥐고, 떨어지며 땅에 자루까지 박는다. 무릎을 꿇은 채 버티다가, 일어서며 검을 뽑아 올린다
  const BU = RENE.BURST, B0 = BU.hits[0], BL = BU.hits[BU.hits.length - 1];
  const HANG: Pose = { tumble: [-4, 0, 0], body: [-8, 0, 0], head: [16, 0, 0], armR: [22, 18, 0], foreR: [6, 0, 0], blade: [-90, 0, 0], armL: [14, -26, 0], foreL: [22, 0, 0], legR: [44, 0, 5], shinR: [-84, 0, 0], legL: [8, 0, -5], shinL: [-58, 0, 0], cloakA: [-40, 0, 0], cloakB: [-30, 0, 0] };
  const SUNK: Pose = { tumble: [0, 0, 0], body: [-30, 0, 0], head: [22, 0, 0], armR: [10, 18, 0], foreR: [6, 0, 0], blade: [-90, 0, 0], armL: [4, -26, 0], foreL: [20, 0, 0], legR: [84, 0, 5], shinR: [-98, 0, 0], legL: [-30, 0, -5], shinL: [-76, 0, 0], cloakA: [-56, 0, 0], cloakB: [-36, 0, 0] };
  const burst = A("burst", BU.len, "hold", [
    { at: 0, pose: AIM, up: 0 },
    { at: 8, pose: RISE, ease: "io", up: 0.3 },
    { at: 16, pose: PEAK, ease: "io", up: 3 },
    { at: 22, pose: { ...PEAK, tumble: [0, 0, 0], body: [0, 0, 0], head: [6, 0, 0], armR: [90, 18, 2], foreR: [10, 0, 0], blade: [-88, 0, 0], armL: [84, -28, -2], foreL: [18, 0, 0], legR: [30, 0, 5], shinR: [-60, 0, 0], legL: [4, 0, -5], shinL: [-40, 0, 0], cloakA: [-20, 0, 0], cloakB: [-10, 0, 0] }, ease: "io", up: 9 },
    { at: 28, pose: HANG, ease: "io", up: 13 },
    { at: B0 - 5, pose: { ...HANG, tumble: [-6, 0, 0], armR: [28, 18, 0], armL: [20, -26, 0], legR: [50, 0, 5], shinR: [-92, 0, 0] }, ease: "io", up: 14 },
    { at: B0 - 1, pose: { ...HANG, tumble: [-2, 0, 0], body: [-16, 0, 0], armR: [14, 18, 0], armL: [8, -26, 0], cloakA: [-90, 0, 0], cloakB: [-20, 0, 0] }, ease: "in", up: 5 },
    { at: B0, pose: SUNK, ease: "lin", up: 0 },
    { at: B0 + 8, pose: { ...SUNK, body: [-33, 0, 0], head: [25, 0, 0], cloakA: [-10, 0, 0], cloakB: [-20, 0, 0] }, ease: "io", up: 0 },
    { at: BL - 6, pose: { ...SUNK, body: [-30, 0, 0], cloakA: [-4, 0, 0], cloakB: [-6, 0, 0] }, ease: "io", up: 0 },
    { at: BL - 2, pose: { ...SUNK, body: [-36, 0, 0], head: [28, 0, 0], armR: [6, 18, 0] }, up: 0 },
    // 뽑아 올린다
    { at: BL, pose: { tumble: [4, 0, 0], body: [10, -4, 0], head: [-8, 4, 0], armR: [128, 14, 2], foreR: [30, 0, 0], blade: [-78, 0, 0], armL: [122, -28, -2], foreL: [36, 0, 0], legR: [24, 0, 5], shinR: [-20, 0, 0], legL: [-14, 0, -5], shinL: [-14, 0, 0], cloakA: [-50, 0, 0], cloakB: [-10, 0, 0] }, ease: "in", up: 0.8 },
    { at: BL + 5, pose: { tumble: [5, 0, 0], body: [12, -4, 0], head: [-10, 4, 0], armR: [140, 14, 2], foreR: [36, 0, 0], blade: [-76, 0, 0], armL: [134, -28, -2], foreL: [42, 0, 0], legR: [20, 0, 5], shinR: [-16, 0, 0], legL: [-12, 0, -5], shinL: [-12, 0, 0], cloakA: [-14, 0, 0], cloakB: [-30, 0, 0] }, up: 0.4 },
    { at: BU.chain, pose: { ...RISE, armR: [60, 28, 0], foreR: [70, 0, 0] }, ease: "io", up: 0 },
    { at: BU.len, pose: AIM, ease: "io", up: 0 },
  ]);

  // 대시 스킬: 갑옷을 두른 왼쪽 어깨를 앞세워 들이받고(검은 뒤로 끌린다), 몸을 풀며 칼자루를 앞으로 내질러 친다
  const RU = RENE.RUSH, [R1, R2] = RU.hits;
  const RAM: Pose = { tumble: [-16, -44, 0], body: [-20, -34, -4], head: [16, 70, 0], armL: [24, -24, -8], foreL: [104, 0, 0], armR: [-36, -10, 18], foreR: [4, 0, 0], blade: [-90, 0, 0], legL: [58, 0, -5], shinL: [-52, 0, 0], legR: [-48, 0, 6], shinR: [-26, 0, 0], cloakA: [-46, 0, 0], cloakB: [10, 0, 0] };
  const rush = A("rush", RU.len, "hold", [
    { at: 0, pose: RAM },
    { at: R1, pose: { ...RAM, tumble: [-20, -50, 0], body: [-24, -38, -5], head: [20, 80, 0], legL: [66, 0, -5], shinL: [-60, 0, 0] }, ease: "lin" },
    { at: R1 + 3, pose: { ...RAM, tumble: [-14, -30, 0], body: [-16, -24, -3], head: [12, 50, 0], armR: [10, -6, 12], foreR: [70, 0, 0], blade: [-40, 0, 0], cloakA: [-20, 0, 0], cloakB: [-10, 0, 0] } },
    { at: R2 - 1, pose: { tumble: [-8, 4, 0], body: [-10, 6, 0], head: [6, -8, 0], armR: [44, 16, 4], foreR: [88, 0, 0], blade: [-10, 0, 0], armL: [40, -30, 0], foreL: [90, 0, 0], legL: [40, 0, -5], shinL: [-44, 0, 0], legR: [-10, 0, 6], shinR: [-30, 0, 0], cloakA: [-20, 0, 0], cloakB: [-4, 0, 0] }, ease: "in" },
    { at: R2, pose: { tumble: [-8, 24, 0], body: [-12, 24, 3], head: [6, -44, 0], armR: [72, 26, 0], foreR: [58, 0, 0], blade: [-6, 0, 0], armL: [60, -20, 0], foreL: [66, 0, 0], legR: [46, 0, 5], shinR: [-50, 0, 0], legL: [-34, 0, -6], shinL: [-10, 0, 0], cloakA: [-40, 0, -8], cloakB: [-14, 0, 0] }, ease: "lin" },
    { at: RU.chain, pose: { tumble: [-6, 22, 0], body: [-10, 22, 3], head: [5, -40, 0], armR: [68, 26, 0], foreR: [60, 0, 0], blade: [-8, 0, 0], armL: [56, -20, 0], foreL: [68, 0, 0], legR: [42, 0, 5], shinR: [-46, 0, 0], legL: [-30, 0, -6], shinL: [-12, 0, 0], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] } },
    { at: RU.len, pose: AIM, ease: "io" },
  ]);

  // 반격 스킬: 곧게 세운 칼의 넓은 면에 왼손을 받쳐 받아 내고, 무릎으로 눌렀다가 그대로 밀어 올려 친다. 검이 오른쪽 어깨 위까지 올라간다
  const CO = RENE.COUNTER, CH = CO.hits[0];
  const BRACE: Pose = { tumble: [0, 6, 0], body: [-8, 12, 0], head: [5, -10, 0], armR: [40, 34, 0], foreR: [84, 0, 0], blade: [-34, 0, 0], armL: [64, -30, 0], foreL: [84, 0, 0], legL: [34, 0, -6], shinL: [-50, 0, 0], legR: [-22, 0, 7], shinR: [-34, 0, 0], cloakA: [-10, 0, 0], cloakB: [-6, 0, 0] };
  const counter = A("counter", CO.len, "hold", [
    { at: 0, pose: BRACE },
    { at: CH - 4, pose: { ...BRACE, tumble: [-2, 8, 0], body: [-14, 14, 0], head: [9, -12, 0], legL: [44, 0, -6], shinL: [-66, 0, 0], legR: [-26, 0, 7], shinR: [-44, 0, 0] }, ease: "io" },
    { at: CH - 1, pose: { tumble: [-4, 2, 0], body: [-10, 4, 0], head: [6, -4, 0], armR: [66, 26, 0], foreR: [40, 0, 0], blade: [-52, 0, 0], armL: [74, -30, 0], foreL: [44, 0, 0], legR: [30, 0, 5], shinR: [-44, 0, 0], legL: [-10, 0, -6], shinL: [-30, 0, 0], cloakA: [-24, 0, 0], cloakB: [0, 0, 0] }, ease: "in" },
    { at: CH, pose: { tumble: [-2, -2, 0], body: [-4, -4, 0], head: [2, 4, 0], armR: [86, 20, 0], foreR: [10, 0, 0], blade: [-66, 0, 0], armL: [78, -32, 0], foreL: [24, 0, 0], legR: [44, 0, 5], shinR: [-46, 0, 0], legL: [-30, 0, -6], shinL: [-8, 0, 0], cloakA: [-40, 0, 0], cloakB: [-10, 0, 0] }, ease: "lin" },
    { at: CH + 2, pose: { tumble: [4, -8, 0], body: [10, -14, -2], head: [-6, 14, 0], armR: [138, 4, 4], foreR: [44, 0, 0], blade: [-70, 0, 0], armL: [130, -36, -2], foreL: [52, 0, 0], legR: [36, 0, 5], shinR: [-30, 0, 0], legL: [-26, 0, -6], shinL: [-6, 0, 0], cloakA: [-44, 0, 4], cloakB: [-24, 0, 0] }, ease: "lin", up: 0.7 },
    { at: CH + 6, pose: { tumble: [5, -10, 0], body: [12, -18, -2], head: [-8, 18, 0], armR: [146, 0, 6], foreR: [56, 0, 0], blade: [-70, 0, 0], armL: [138, -40, -2], foreL: [64, 0, 0], legR: [34, 0, 5], shinR: [-28, 0, 0], legL: [-24, 0, -6], shinL: [-6, 0, 0], cloakA: [-10, 0, 0], cloakB: [-30, 0, 0] }, up: 0.4 },
    { at: CO.chain, pose: { ...HIGH, tumble: [2, -12, 0], body: [8, -24, -2] }, ease: "io", up: 0 },
    { at: CO.len, pose: AIM, ease: "io", up: 0 },
  ]);

  // 치명 스킬: 흐트러진 상대를 세 번 무겁게 내리친다. 오른쪽 어깨 위에서 한 번, 왼쪽 어깨 위에서 한 번, 그리고 뛰어올라 한가운데로 땅까지
  const FA = RENE.FATAL, [F1, F2, F3] = FA.hits;
  const LOWR: Pose = { tumble: [-6, -18, 0], body: [-20, -36, -5], head: [10, 34, 0], armR: [40, -34, 10], foreR: [10, 0, 0], blade: [-84, 0, 0], armL: [44, -84, 0], foreL: [30, 0, 0], legL: [46, 0, -4], shinL: [-54, 0, 0], legR: [-32, 0, 6], shinR: [-12, 0, 0], cloakA: [-20, 0, 6], cloakB: [-30, 0, 0] };
  const fatal = A("fatal", FA.len, "hold", [
    { at: 0, pose: { ...HIGH, tumble: [0, -10, 0], body: [4, -22, -2] } },
    { at: F1 - 4, pose: HIGH },
    { at: F1 - 1, pose: { tumble: [-2, -4, 0], body: [-6, -8, 0], head: [3, 8, 0], armR: [108, 14, 0], foreR: [32, 0, 0], blade: [-78, 0, 0], armL: [94, -34, 0], foreL: [46, 0, 0], legR: [34, 0, 5], shinR: [-44, 0, 0], legL: [-18, 0, -6], shinL: [-18, 0, 0] }, ease: "in" },
    { at: F1, pose: LOWL, ease: "lin" },
    { at: F1 + 4, pose: { ...LOWL, body: [-22, 40, 5] } },
    // 왼쪽 어깨 위로 돌려 올린다
    { at: F2 - 6, pose: HIGHL, ease: "io" },
    { at: F2 - 1, pose: { tumble: [0, 6, 0], body: [-4, 10, 1], head: [2, -10, 0], armR: [112, 20, 0], foreR: [30, 0, 0], blade: [-78, 0, 0], armL: [104, -20, 0], foreL: [40, 0, 0], legL: [34, 0, -5], shinL: [-44, 0, 0], legR: [-18, 0, 6], shinR: [-18, 0, 0] }, ease: "in" },
    { at: F2, pose: LOWR, ease: "lin" },
    { at: F2 + 5, pose: { ...LOWR, body: [-22, -40, -5] } },
    // 머리 위로 크게 넘겨 까치발로 서고, 뛰어오른다
    { at: F3 - 14, pose: HOIST, ease: "io", up: 0.9 },
    { at: F3 - 8, pose: { ...HOIST, tumble: [10, -6, 0], body: [24, -10, -2], legL: [30, 0, -6], shinL: [-50, 0, 0], legR: [20, 0, 7], shinR: [-46, 0, 0] }, ease: "io", up: 0.2 },
    { at: F3 - 4, pose: { ...HOIST, tumble: [4, 0, 0], body: [14, -4, 0], legL: [20, 0, -5], shinL: [-70, 0, 0], legR: [-10, 0, 6], shinR: [-60, 0, 0], cloakA: [-20, 0, 0], cloakB: [-10, 0, 0] }, ease: "out", up: 11 },
    { at: F3 - 1, pose: { tumble: [-6, 0, 0], body: [-6, 0, 0], head: [4, 0, 0], armR: [130, 12, 2], foreR: [26, 0, 0], blade: [-78, 0, 0], armL: [122, -30, 0], foreL: [36, 0, 0], legR: [50, 0, 4], shinR: [-60, 0, 0], legL: [-16, 0, -6], shinL: [-60, 0, 0], cloakA: [-70, 0, 0], cloakB: [-10, 0, 0] }, ease: "in", up: 6 },
    { at: F3, pose: SLAM, ease: "lin", up: 0 },
    { at: F3 + 8, pose: { ...SLAM, tumble: [-14, 2, 0], body: [-34, 4, 0], cloakA: [-10, 0, 0], cloakB: [-36, 0, 0] }, up: 0 },
    { at: FA.chain, pose: { tumble: [-4, 0, 0], body: [-14, -6, 0], head: [8, 6, 0], armR: [40, 22, 2], foreR: [40, 0, 0], blade: [-70, 0, 0], armL: [30, -36, 0], foreL: [58, 0, 0], legR: [40, 0, 4], shinR: [-52, 0, 0], legL: [-20, 0, -6], shinL: [-30, 0, 0], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] }, ease: "io", up: 0 },
    { at: FA.len, pose: AIM, ease: "io", up: 0 },
  ]);

  // 스킬2 (샤세, 밀어차기): 검을 오른쪽 뒤로 내려 두고, 갑옷을 두른 왼팔을 앞에 세운 채 오른 무릎을 높이 접었다가 발바닥으로 곧게 밀어 찬다. 다 뻗은 채 잠깐 멈췄다가 거둔다
  const KK = RENE.TRANS, KQ = KK.hits[0];
  const SHIELD: Pose = { armL: [62, -30, -6], foreL: [96, 0, 0] };
  const CHAMBER: Pose = { tumble: [6, -8, 0], body: [10, -16, -2], head: [-6, 16, 0], ...TRAIL, armR: [-24, -6, 18], ...SHIELD, legR: [96, 0, 2], shinR: [-112, 0, 0], legL: [-6, 0, -4], shinL: [-10, 0, 0], cloakA: [-8, 0, 0], cloakB: [6, 0, 0] };
  const THRUSTK: Pose = { tumble: [14, -4, 0], body: [18, -10, -2], head: [-14, 10, 0], ...TRAIL, armR: [-40, -8, 22], armL: [40, -20, -10], foreL: [70, 0, 0], legR: [93, 0, 0], shinR: [-5, 0, 0], legL: [8, 0, -4], shinL: [-12, 0, 0], cloakA: [-30, 0, 0], cloakB: [-16, 0, 0] };
  const kick = A("trans", KK.len, "hold", [
    { at: 0, pose: { ...AIM, ...TRAIL, armR: [-12, -4, 14], ...SHIELD } },
    { at: KQ - 2.5, pose: CHAMBER, ease: "out" },
    { at: KQ - 1, pose: { ...CHAMBER, tumble: [10, -6, 0], body: [14, -14, -2], legR: [100, 0, 0], shinR: [-70, 0, 0] }, ease: "in" },
    { at: KQ, pose: THRUSTK, ease: "lin" },
    { at: KQ + 5, pose: { ...THRUSTK, tumble: [15, -4, 0], body: [19, -10, -2], legR: [95, 0, 0], shinR: [-3, 0, 0], cloakA: [-10, 0, 0], cloakB: [-26, 0, 0] } },
    // 무릎을 다시 접어 거두고 내려 딛는다
    { at: KQ + 9, pose: { ...CHAMBER, legR: [80, 0, 2], shinR: [-100, 0, 0] }, ease: "io" },
    { at: KK.chain, pose: { ...AIM, armR: [10, 8, 10], foreR: [30, 0, 0], blade: [-66, 0, 0], armL: [30, -34, 0], foreL: [80, 0, 0] }, ease: "io" },
    { at: KK.len, pose: AIM, ease: "io" },
  ]);

  // 연계 스킬 (를레): 검을 끌며 낮게 달려들어, 칼끝으로 땅을 긁으며 왼쪽 위로 올려 친다. 그 기세로 떠올라 검을 머리 위로 넘기고, 떨어지며 땅까지 내리찍는다
  const CN = RENE.CHAIN, K1 = CN.hits[0], K2 = CN.hits[1];
  const relay = A("chain", CN.len, "hold", [
    { at: 0, pose: { tumble: [-6, -10, 0], body: [-26, -24, -2], head: [18, 26, 0], legR: [50, 0, 0], shinR: [-26, 0, 0], legL: [-38, 0, 0], shinL: [-62, 0, 0], armL: [-14, 0, -16], foreL: [48, 0, 0], ...TRAIL, cloakA: [-46, 0, -5], cloakB: [16, 0, 0] }, up: 0.8 },
    { at: 4, pose: { tumble: [-6, -14, 0], body: [-26, -30, -3], head: [18, 32, 0], legR: [-34, 0, 0], shinR: [-64, 0, 0], legL: [48, 0, 0], shinL: [-24, 0, 0], armL: [40, 0, -10], foreL: [70, 0, 0], ...TRAIL, cloakA: [-40, 0, -8], cloakB: [-6, 0, 0] }, ease: "lin", up: 0.8 },
    { at: K1 - 4, pose: DRAG, ease: "lin", up: 0 },
    { at: K1 - 1, pose: { tumble: [-6, -6, 0], body: [-16, -12, -1], head: [8, 12, 0], armR: [44, 4, 8], foreR: [14, 0, 0], blade: [-80, 0, 0], armL: [44, -50, 0], foreL: [40, 0, 0], legR: [30, 0, 5], shinR: [-44, 0, 0], legL: [-14, 0, -6], shinL: [-26, 0, 0], cloakA: [-30, 0, 0], cloakB: [0, 0, 0] }, ease: "in", up: 0 },
    { at: K1, pose: { tumble: [-2, 4, 0], body: [-6, 6, 1], head: [2, -6, 0], armR: [92, 24, 0], foreR: [10, 0, 0], blade: [-78, 0, 0], armL: [84, -28, 0], foreL: [30, 0, 0], legR: [42, 0, 4], shinR: [-46, 0, 0], legL: [-30, 0, -6], shinL: [-8, 0, 0], cloakA: [-44, 0, -4], cloakB: [-14, 0, 0] }, ease: "lin", up: 0 },
    // 올려 친 검을 따라 발이 땅에서 떨어진다
    { at: K1 + 3, pose: { ...HIGHL, legR: [26, 0, 4], shinR: [-30, 0, 0], legL: [-20, 0, -6], shinL: [-30, 0, 0] }, ease: "lin", up: 3.5 },
    // 떠오른 채 검을 등 뒤로 돌려 머리 위로 넘긴다. 다리를 접는다
    { at: K2 - 9, pose: { ...HOIST, tumble: [12, 4, 0], body: [22, 8, 0], head: [-14, -6, 0], legL: [34, 0, -6], shinL: [-62, 0, 0], legR: [18, 0, 7], shinR: [-58, 0, 0], cloakA: [-24, 0, 0], cloakB: [-30, 0, 0] }, ease: "io", up: 9 },
    { at: K2 - 4, pose: { ...HOIST, tumble: [6, 0, 0], body: [16, -4, 0], legL: [22, 0, -5], shinL: [-72, 0, 0], legR: [-8, 0, 6], shinR: [-62, 0, 0], cloakA: [-12, 0, 0], cloakB: [-14, 0, 0] }, ease: "out", up: 11.5 },
    { at: K2 - 1, pose: { tumble: [-6, 0, 0], body: [-6, 0, 0], head: [4, 0, 0], armR: [130, 12, 2], foreR: [26, 0, 0], blade: [-78, 0, 0], armL: [122, -30, 0], foreL: [36, 0, 0], legR: [50, 0, 4], shinR: [-60, 0, 0], legL: [-16, 0, -6], shinL: [-60, 0, 0], cloakA: [-70, 0, 0], cloakB: [-10, 0, 0] }, ease: "in", up: 5 },
    { at: K2, pose: SLAM, ease: "lin", up: 0 },
    { at: K2 + 8, pose: { ...SLAM, tumble: [-14, 2, 0], body: [-34, 4, 0], cloakA: [-10, 0, 0], cloakB: [-36, 0, 0] }, up: 0 },
    { at: CN.chain, pose: { tumble: [-4, 0, 0], body: [-14, -6, 0], head: [8, 6, 0], armR: [40, 22, 2], foreR: [40, 0, 0], blade: [-70, 0, 0], armL: [30, -36, 0], foreL: [58, 0, 0], legR: [40, 0, 4], shinR: [-52, 0, 0], legL: [-20, 0, -6], shinL: [-30, 0, 0], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] }, ease: "io", up: 0 },
    { at: CN.len, pose: AIM, ease: "io", up: 0 },
  ]);

  // ---- 대검을 든 몸놀림. 받아치기, 내려찍기, 검 거두기는 프리마의 것을 덮어쓰고, 이름 끝에 Armed가 붙은 것은 검을 들고 있을 때만 튼다 (맨손일 때는 프리마와 같은 동작이다)
  // 받아치기 자세: 검을 몸 한가운데에 곧게 세우고 왼손바닥으로 칼의 넓은 면을 받친다. 무릎을 굽혀 무게를 싣는다. 반격 스킬(BRACE)이 이 자세에서 그대로 이어진다
  const WARD: Pose = { ...BRACE, body: [-6, 10, 0], head: [4, -8, 0], legL: [28, 0, -6], shinL: [-40, 0, 0], legR: [-20, 0, 7], shinR: [-28, 0, 0] };
  const parry = A("parry", PARRY.ticks, "hold", [
    { at: 0, pose: AIM },
    { at: 3, pose: WARD, ease: "out" },
    { at: PARRY.window, pose: { ...WARD, body: [-10, 12, 0], head: [7, -10, 0], armR: [44, 34, 0], armL: [68, -30, 0], legL: [34, 0, -6], shinL: [-52, 0, 0], legR: [-24, 0, 7], shinR: [-36, 0, 0], cloakA: [-4, 0, 0], cloakB: [-10, 0, 0] } },
    { at: PARRY.ticks, pose: AIM, ease: "io" },
  ]);
  // 받아친 직후: 받은 힘에 검이 얼굴 쪽으로 밀리고 무릎이 깊이 꺾인다. 버틴 다리를 펴며 넓은 면으로 상대의 무기를 왼쪽 바깥으로 밀어내고 겨눔세로 돌아온다
  const deflect = A("deflect", 14, "hold", [
    { at: 0, pose: WARD },
    { at: 2, pose: { ...WARD, tumble: [3, 6, 0], body: [2, 12, 0], head: [-2, -10, 0], armR: [30, 34, 0], foreR: [100, 0, 0], blade: [-38, 0, 0], armL: [56, -30, 0], foreL: [98, 0, 0], legL: [40, 0, -6], shinL: [-66, 0, 0], legR: [-30, 0, 7], shinR: [-48, 0, 0], cloakA: [14, 0, 0], cloakB: [8, 0, 0] }, ease: "out" },
    { at: 6, pose: { tumble: [-3, 16, 0], body: [-10, 28, 2], head: [6, -26, 0], armR: [70, 46, 0], foreR: [34, 0, 0], blade: [-44, 0, 0], armL: [76, -6, 0], foreL: [40, 0, 0], legL: [32, 0, -6], shinL: [-40, 0, 0], legR: [-28, 0, 7], shinR: [-14, 0, 0], cloakA: [-16, 0, -6], cloakB: [-8, 0, 0] }, ease: "io" },
    { at: 14, pose: AIM, ease: "io" },
  ]);

  // 공중 내려찍기: 검을 머리 뒤로 넘겨 등에 닿도록 젖혔다가, 떨어지며 온몸으로 앞에 내리친다. 칼이 땅에 박히고, 한쪽 무릎으로 무게를 받은 뒤 검을 뽑아 들며 일어선다
  const HG = PLUNGE.hang, LAND = HG + 4;
  const ARCH: Pose = { tumble: [14, 0, 0], body: [24, 0, 0], head: [-18, 0, 0], armR: [176, 10, 6], foreR: [70, 0, 0], blade: [-70, 0, 0], armL: [172, -20, -4], foreL: [78, 0, 0], legL: [40, 0, -5], shinL: [-96, 0, 0], legR: [-6, 0, 5], shinR: [-74, 0, 0], cloakA: [16, 0, 0], cloakB: [14, 0, 0] };
  const CHOP: Pose = { tumble: [-24, 0, 0], body: [-22, 0, 0], head: [30, 0, 0], armR: [76, 16, 0], foreR: [8, 0, 0], blade: [-86, 0, 0], armL: [68, -30, 0], foreL: [18, 0, 0], legL: [-20, 0, -5], shinL: [-50, 0, 0], legR: [30, 0, 5], shinR: [-76, 0, 0], cloakA: [-110, 0, 0], cloakB: [-30, 0, 0] };
  const plunge = A("plunge", LAND + PLUNGE.rise, "hold", [
    { at: 0, pose: { ...ARCH, tumble: [6, 0, 0], body: [12, 0, 0], head: [-8, 0, 0], armR: [150, 12, 4], foreR: [50, 0, 0], armL: [146, -22, -4], foreL: [58, 0, 0] } },
    { at: HG - 1, pose: ARCH },
    { at: HG + 2, pose: CHOP, ease: "in" },
    { at: LAND - 1, pose: CHOP },
    { at: LAND, pose: DROP, ease: "lin" },
    { at: LAND + 2, pose: { ...DROP, tumble: [-10, 0, 0], body: [-36, 0, 0], head: [26, 0, 0], cloakA: [-10, 0, 0], cloakB: [-26, 0, 0] } },
    { at: LAND + 8, pose: { ...DROP, body: [-30, 0, 0], cloakA: [-4, 0, 0], cloakB: [-6, 0, 0] }, ease: "io" },
    { at: LAND + PLUNGE.rise, pose: AIM, ease: "io" },
  ], { plant: false });
  // 꿇은 높이는 닿은 뒤에만 쓴다 (공중에서의 높이는 규칙이 정한다)
  const low = (pose: Pose): number => act("k", 1, "hold", [{ at: 0, pose }], hip).tracks.tumble.pos![0][2], kneel = low(DROP), stand = low(AIM);
  plunge.tracks.tumble.pos = [[0, 0, 0, 0], [(LAND - 1) / TICK_HZ, 0, 0, 0], [LAND / TICK_HZ, 0, kneel, 0], [(LAND + 8) / TICK_HZ, 0, kneel, 0], [(LAND + PLUNGE.rise) / TICK_HZ, 0, stand, 0]];

  // 뛰어오르기: 검을 오른쪽 뒤로 끌어 둔 채(달릴 때처럼) 왼팔로 몸을 끌어올린다. 검의 무게로 오른 어깨가 처진다
  const jumpArmed = A("jumpArmed", 9, "hold", [
    { at: 0, pose: { ...TRAIL, tumble: [0, 0, 0], body: [-18, -10, 0], head: [12, 10, 0], armL: [-16, 0, -12], foreL: [40, 0, 0], legL: [30, 0, -4], shinL: [-60, 0, 0], legR: [10, 0, 4], shinR: [-40, 0, 0], cloakA: [0, 0, 0], cloakB: [0, 0, 0] } },
    { at: 3, pose: { ...TRAIL, tumble: [-6, -6, 0], body: [-8, -16, 3], head: [2, 14, 0], armR: [-38, -8, 18], armL: [96, 0, -16], foreL: [44, 0, 0], legL: [54, 0, -4], shinL: [-92, 0, 0], legR: [-18, 0, 4], shinR: [-12, 0, 0], cloakA: [6, 0, 0], cloakB: [16, 0, 0] } },
    { at: 9, pose: { ...TRAIL, tumble: [-4, -6, 0], body: [-4, -16, 3], head: [0, 14, 0], armR: [-34, -8, 20], armL: [70, 0, -22], foreL: [40, 0, 0], legL: [44, 0, -4], shinL: [-80, 0, 0], legR: [-12, 0, 4], shinR: [-20, 0, 0], cloakA: [0, 0, 0], cloakB: [8, 0, 0] } },
  ], { plant: false });
  // 떨어지기: 검은 오른쪽 뒤에 둔 채다 (몸 앞으로 돌리면 검이 다리를 지나간다). 무거운 검이 늦게 따라와 팔이 뒤로 들리고, 왼팔을 벌려 균형을 잡는다
  const FALLING: Pose = { ...TRAIL, tumble: [4, -6, 0], body: [4, -14, 3], head: [10, 12, 0], armR: [-66, -8, 26], armL: [24, 0, -50], foreL: [34, 0, 0], legL: [24, 0, -6], shinL: [-42, 0, 0], legR: [2, 0, 6], shinR: [-30, 0, 0], cloakA: [-80, 0, 0], cloakB: [-44, 0, 0] };
  const fallArmed = A("fallArmed", 9, "hold", [
    { at: 0, pose: { ...TRAIL, tumble: [-4, -6, 0], body: [-4, -16, 3], head: [0, 14, 0], armR: [-34, -8, 20], armL: [70, 0, -22], foreL: [40, 0, 0], legL: [44, 0, -4], shinL: [-80, 0, 0], legR: [-12, 0, 4], shinR: [-20, 0, 0], cloakA: [0, 0, 0], cloakB: [8, 0, 0] } },
    { at: 6, pose: FALLING, ease: "io" },
    { at: 9, pose: { ...FALLING, armR: [-72, -8, 28], legL: [20, 0, -6], shinL: [-38, 0, 0], cloakA: [-92, 0, 0], cloakB: [-48, 0, 0] } },
  ], { plant: false });
  // 내려선 순간: 무릎을 깊이 굽히고 왼손으로 바닥을 짚는다. 늦게 따라온 검이 등 뒤의 땅을 친다. 일어서며 검을 앞으로 가져온다
  const landArmed = A("landArmed", 7, "hold", [
    { at: 0, pose: { ...TRAIL, tumble: [-6, -8, 0], body: [-28, -14, 0], head: [18, 14, 0], armR: [-22, -8, 18], armL: [40, -10, -14], foreL: [10, 0, 0], legL: [52, 0, -6], shinL: [-90, 0, 0], legR: [22, 0, 6], shinR: [-72, 0, 0], cloakA: [-40, 0, 0], cloakB: [-30, 0, 0] } },
    { at: 3, pose: { ...TRAIL, tumble: [-5, -8, 0], body: [-22, -14, 0], head: [14, 14, 0], armR: [-26, -8, 18], armL: [30, -16, -10], foreL: [30, 0, 0], legL: [44, 0, -6], shinL: [-74, 0, 0], legR: [10, 0, 6], shinR: [-58, 0, 0], cloakA: [-14, 0, 0], cloakB: [-20, 0, 0] }, ease: "io" },
    { at: 7, pose: { tumble: [-2, -4, 0], body: [-10, -14, 0], head: [6, 13, 0], armR: [10, 10, 10], foreR: [34, 0, 0], blade: [-70, 0, 0], armL: [16, -30, 0], foreL: [56, 0, 0], legL: [28, 0, -6], shinL: [-40, 0, 0], legR: [-10, 0, 7], shinR: [-24, 0, 0], cloakA: [0, 0, 0], cloakB: [0, 0, 0] }, ease: "io" },
  ]);

  // 대시: 검을 뒤로 끌어 두고, 갑옷을 두른 왼쪽 어깨를 앞세워 낮게 파고든다. 대시 스킬(어깨로 들이받기)이 이 자세에서 이어진다
  const DT_ = DASH.ticks;
  const SHOULDER: Pose = { ...TRAIL, tumble: [-20, -24, 0], body: [-26, -30, -4], head: [30, 52, 0], armR: [-44, -10, 20], armL: [34, -30, -8], foreL: [96, 0, 0], legR: [62, 0, 0], shinR: [-40, 0, 0], legL: [-48, 0, 0], shinL: [-30, 0, 0], cloakA: [-46, 0, -6], cloakB: [16, 0, 0] };
  const dashArmed = A("dashArmed", DT_, "hold", [
    { at: 0, pose: SHOULDER, up: 0.5 },
    { at: DT_ - 3, pose: { ...SHOULDER, tumble: [-22, -26, 0], body: [-28, -32, -4], armR: [-50, -10, 22], legR: [66, 0, 0], shinR: [-46, 0, 0], legL: [-54, 0, 0], shinL: [-24, 0, 0], cloakA: [-52, 0, -6], cloakB: [4, 0, 0] }, up: 0.6 },
    { at: DT_, pose: { ...TRAIL, tumble: [-6, -8, 0], body: [-20, -16, 0], head: [14, 16, 0], armL: [30, 0, -10], foreL: [60, 0, 0], legR: [30, 0, 0], shinR: [-50, 0, 0], legL: [-20, 0, 0], shinL: [-40, 0, 0], cloakA: [-30, 0, -5], cloakB: [-30, 0, 0] }, ease: "io", up: 0 },
  ]);
  // 뒤로 물러나는 대시: 칼끝을 상대에게 겨눈 채 낮게 미끄러져 물러난다. 프리마처럼 높이 뛰지 않는다 (검이 무겁다)
  const backstepArmed = A("backstepArmed", DT_, "hold", [
    { at: 0, pose: { tumble: [12, 0, 0], body: [-26, -14, 0], head: [12, 13, 0], armR: [50, 22, 4], foreR: [26, 0, 0], blade: [-74, 0, 0], armL: [42, -36, 0], foreL: [42, 0, 0], legR: [-6, 0, 5], shinR: [-74, 0, 0], legL: [58, 0, -5], shinL: [-30, 0, 0], cloakA: [28, 0, 0], cloakB: [18, 0, 0] }, up: 0.9 },
    { at: DT_ - 3, pose: { tumble: [12, 0, 0], body: [-30, -16, 0], head: [16, 15, 0], armR: [54, 22, 4], foreR: [22, 0, 0], blade: [-76, 0, 0], armL: [46, -36, 0], foreL: [38, 0, 0], legR: [-12, 0, 5], shinR: [-86, 0, 0], legL: [62, 0, -5], shinL: [-22, 0, 0], cloakA: [38, 0, 0], cloakB: [24, 0, 0] }, up: 0.3 },
    { at: DT_, pose: { ...AIM, body: [-12, -16, 0], head: [9, 15, 0], legL: [34, 0, -6], shinL: [-50, 0, 0], legR: [-30, 0, 7], shinR: [-22, 0, 0], cloakA: [10, 0, 0], cloakB: [14, 0, 0] }, ease: "io", up: 0 },
  ]);

  // 맞았다: 두 손은 자루를 놓지 않는다. 윗몸이 젖혀지며 검의 무게에 칼끝이 땅으로 떨어지고, 한 발 밀려났다가 검을 끌어올려 겨눔세로 돌아온다
  const HH_ = HERO.hurt;
  const hurtArmed = A("hurtArmed", HH_, "hold", [
    { at: 0, pose: { ...AIM, body: [0, -10, 0], head: [0, 10, 0] } },
    { at: 2, pose: { tumble: [16, -8, 0], body: [26, -16, -7], head: [-28, 20, 9], armR: [26, 20, 6], foreR: [22, 0, 0], blade: [-82, 0, 0], armL: [16, -34, 0], foreL: [44, 0, 0], legL: [-26, 0, -6], shinL: [-22, 0, 0], legR: [32, 0, 6], shinR: [-40, 0, 0], cloakA: [36, 0, 0], cloakB: [28, 0, 0] }, ease: "out" },
    { at: 6, pose: { tumble: [6, -6, 0], body: [10, -14, -4], head: [-8, 14, 4], armR: [28, 20, 6], foreR: [26, 0, 0], blade: [-84, 0, 0], armL: [18, -34, 0], foreL: [46, 0, 0], legL: [-28, 0, -6], shinL: [-28, 0, 0], legR: [22, 0, 6], shinR: [-34, 0, 0], cloakA: [10, 0, 0], cloakB: [20, 0, 0] }, ease: "io" },
    { at: HH_, pose: { ...AIM, body: [-10, -18, 0], head: [8, 16, 0] }, ease: "io" },
  ]);

  // 쓰러졌다: 뒤로 넘어가며 왼손이 자루에서 떨어지고, 검은 오른손에 쥔 채 옆에 눕는다. 일어날 때는 칼끝을 땅에 짚고 검에 기대어 몸을 세운다
  const DN = HERO.down, LIE = -(hip - 2.6), sit = -(hip - 5.4);
  const FLAT: Pose = { tumble: [86, 0, 0], body: [4, 0, 0], head: [-6, 10, 0], armR: [-20, 0, 70], foreR: [10, 0, 0], blade: [-88, 0, 0], armL: [-24, 0, -58], foreL: [26, 0, 0], legL: [-8, 0, -12], shinL: [-10, 0, 0], legR: [-2, 0, 10], shinR: [-22, 0, 0], cloakA: [0, 0, 0], cloakB: [0, 0, 0] };
  const PROP: Pose = { tumble: [0, 0, 0], body: [-30, -6, 0], head: [22, 6, 0], armR: [52, 18, 0], foreR: [8, 0, 0], blade: [-85, 0, 0], armL: [44, -34, 0], foreL: [22, 0, 0], legL: [84, 0, -5], shinL: [-98, 0, 0], legR: [-30, 0, 6], shinR: [-76, 0, 0], cloakA: [-20, 0, 0], cloakB: [-20, 0, 0] };
  const downArmed = A("downArmed", DN, "hold", [
    { at: 0, pose: { tumble: [10, 0, 0], body: [20, -8, 0], head: [-20, 8, 0], armR: [20, 10, 20], foreR: [24, 0, 0], blade: [-80, 0, 0], armL: [-10, 0, -44], foreL: [40, 0, 0], legL: [-20, 0, -6], shinL: [-20, 0, 0], legR: [30, 0, 6], shinR: [-40, 0, 0], cloakA: [30, 0, 0], cloakB: [20, 0, 0] } },
    { at: 5, pose: { tumble: [56, 0, 0], body: [10, 0, 0], head: [-30, 0, 0], armR: [30, 0, 56], foreR: [14, 0, 0], blade: [-86, 0, 0], armL: [70, 0, -50], foreL: [20, 0, 0], legL: [50, 0, -8], shinL: [-50, 0, 0], legR: [70, 0, 8], shinR: [-60, 0, 0], cloakA: [60, 0, 0], cloakB: [30, 0, 0] }, ease: "lin" },
    { at: 9, pose: { ...FLAT, tumble: [92, 0, 0], body: [-6, 0, 0], head: [-20, 0, 0], legL: [20, 0, -12], shinL: [-30, 0, 0], legR: [34, 0, 10], shinR: [-40, 0, 0] }, ease: "in" },
    { at: 13, pose: { ...FLAT, tumble: [84, 0, 0], legL: [4, 0, -12], legR: [10, 0, 10] } },
    { at: 17, pose: FLAT, ease: "io" },
    { at: DN - 28, pose: { ...FLAT, head: [-4, 14, 0] }, ease: "io" },
    // 몸을 일으켜 앉으며 검을 몸 앞으로 끌어온다
    { at: DN - 19, pose: { tumble: [40, 0, 0], body: [-30, 0, 0], head: [-4, 0, 0], armR: [10, 10, 30], foreR: [20, 0, 0], blade: [-86, 0, 0], armL: [-56, 0, -30], foreL: [16, 0, 0], legL: [40, 0, -10], shinL: [-70, 0, 0], legR: [20, 0, 10], shinR: [-30, 0, 0], cloakA: [0, 0, 0], cloakB: [0, 0, 0] }, ease: "io" },
    // 칼끝을 땅에 짚고 한쪽 무릎을 세운다. 두 손으로 자루를 누르며 버틴다
    { at: DN - 11, pose: PROP, ease: "io" },
    { at: DN - 6, pose: { ...PROP, body: [-34, -6, 0], head: [26, 6, 0], armR: [56, 18, 0], armL: [48, -34, 0] } },
    { at: DN, pose: AIM, ease: "io" },
  ], { plant: false });
  downArmed.tracks.tumble.pos = ([[0, 0], [5, 2.5], [9, LIE], [11, LIE + 1.2], [13, LIE], [DN - 28, LIE], [DN - 19, sit], [DN - 11, low(PROP)], [DN - 6, low(PROP)], [DN, stand]] as [number, number][]).map(([t, y]) => [t / TICK_HZ, 0, y, 0]);

  // 검을 거둔다: 한 손으로 검을 몸 앞에 곧게 세워 들고, 잠깐 본 뒤에 손을 편다. 검은 선 채로 흩어진다 (오른팔에만 걸린다)
  const dismiss = A("dismiss", DISMISS, "hold", [
    { at: 0, pose: { armR: [26, 22, 4], foreR: [54, 0, 0], blade: [-46, 0, 0] } },
    { at: 5, pose: { armR: [52, 16, 2], foreR: [78, 0, 0], blade: [-40, 0, 0] }, ease: "io" },
    { at: 11, pose: { armR: [54, 16, 2], foreR: [80, 0, 0], blade: [-42, 0, 0] } },
    { at: DISMISS, pose: { armR: [0, 0, 5], foreR: [14, 0, 0], blade: [-80, 0, 0] }, ease: "io" },
  ], { plant: false });

  return drape(bones, [guard, walkArmed, runArmed, cut1, cut2, rise, slam, heavyCharge, heavy, skill, kick, lance, burst, rush, counter, fatal, relay, parry, deflect, plunge, jumpArmed, fallArmed, landArmed, dashArmed, backstepArmed, hurtArmed, downArmed, dismiss]);
}
