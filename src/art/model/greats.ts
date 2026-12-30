// 르네의 대검 동작. 프리마의 동작(arts.ts) 위에 이름이 같은 것을 덮어쓴다.
// 대검은 두 손으로 쥔다. 오른손이 날밑 바로 아래를, 왼손이 그 아래(자루 끝 쪽)를 쥔다. 뼈대에는 손을 맞춰 주는 장치가 없으므로
// 자세마다 왼팔을 오른손의 자루 쪽에 닿도록 적는다 (오른팔이 몸 가운데로 오면 왼팔도 가운데로 온다: 오른팔 y가 +, 왼팔 y가 -).
// 회전의 약속과 검이 가리키는 쪽을 셈하는 법은 arts.ts의 머리에 있다: 검이 가리키는 쪽 = 팔 x + 팔꿈치 x + 90 + 검 x (0은 아래, 90은 앞, 180은 위, 270은 뒤).
// 검이 길다 (손에서 칼끝까지 24단위쯤). 손을 내린 채 칼끝을 아래로 두면 땅을 뚫으므로, 낮은 자세에서는 칼끝이 땅에 닿는 각도(앞에서 35도 아래)까지만 내린다.
// 공격의 길이와 닿는 순간은 src/sim/rules.ts의 RENE에서 읽는다.

import { RENE } from "../../sim/rules";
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

  return drape(bones, [guard, walkArmed, runArmed, cut1, cut2, rise, slam, heavyCharge, heavy]);
}
