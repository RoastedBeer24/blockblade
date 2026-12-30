// 훈련장의 크기와 놓인 물건. 규칙(부딪힘)과 화면(src/render/stage.ts)이 같은 값을 쓴다.

/** 실내의 가로와 세로 (칸). */
export const W = 28, D = 22;
/** 주인공이 설 수 있는 벽 안쪽. */
export const BOUNDS = { x0: -W / 2 + 0.45, x1: W / 2 - 0.45, z0: -D / 2 + 0.45, z1: D / 2 - 0.45 };
/** 상자: 가운데의 자리, 한 변의 길이, 돌아간 각도. */
export const CRATES: { x: number; y: number; z: number; size: number; turn: number }[] = [
  { x: -W / 2 + 1.4, y: 0.5, z: -D / 2 + 1.3, size: 1, turn: 0.1 },
  { x: -W / 2 + 2.5, y: 0.4, z: -D / 2 + 1.1, size: 0.8, turn: -0.2 },
  { x: -W / 2 + 1.5, y: 1.35, z: -D / 2 + 1.25, size: 0.7, turn: 0.4 },
  { x: W / 2 - 1.6, y: 0.5, z: D / 2 - 1.5, size: 1, turn: 0.3 },
  { x: -5.5, y: 0.45, z: 5.5, size: 0.9, turn: 0.5 },
  // 딛고 오르는 낮은 상자와 그 옆의 높은 상자
  { x: 6, y: 0.3, z: 6.2, size: 0.6, turn: 0 },
  { x: 6.95, y: 0.55, z: 6.2, size: 1.1, turn: 0 },
];
/** 목검 걸이의 가운데. */
export const RACK = { x: W / 2 - 2.8, z: -D / 2 + 0.4 };

/** 속성 발생기 (훈련용): 물, 공기, 흙의 속성흔을 만들어 낸다. 불과 에테르는 주인공의 스킬에서 난다. */
export const EMITTERS: { x: number; z: number; el: "water" | "air" | "earth" }[] = [
  { x: -8, z: -3, el: "water" },
  { x: -8, z: 0, el: "air" },
  { x: -8, z: 3, el: "earth" },
];

/** 훈련장의 문: 남쪽 벽의 가운데. 나가면 본부 지구의 훈련동 앞이다. EXIT는 문의 자리, ENTER는 들어와서 서는 자리. */
export const EXIT = { x: 0, z: D / 2 - 0.9 };
export const ENTER = { x: 0, z: D / 2 - 3.2, yaw: 0 };

/** 훈련 과제의 단말: 들어와서 오른쪽 앞에 선다. 화면이 훈련장 가운데를 본다. STAND는 그 앞에 서는 자리다. */
export const TERMINAL = { x: 4.6, z: 8.9, yaw: 0.5 };
export const TERMINAL_STAND = { x: TERMINAL.x - Math.sin(TERMINAL.yaw) * 0.9, z: TERMINAL.z - Math.cos(TERMINAL.yaw) * 0.9 };

/** 지나갈 수 없는 덩어리: 가운데와 반쪽 크기, 윗면과 밑면의 높이. 윗면에는 올라설 수 있다. */
export interface Block { x: number; z: number; hw: number; hd: number; top: number; base: number }
export const BLOCKS: Block[] = [
  // 상자: 조금 돌아가 있으므로 반쪽 크기를 그만큼 넉넉히 잡는다. 쌓인 상자는 밑면이 떠 있다
  ...CRATES.map((c) => ({ x: c.x, z: c.z, hw: (c.size / 2) * (1 + Math.abs(Math.sin(c.turn)) * 0.35), hd: (c.size / 2) * (1 + Math.abs(Math.sin(c.turn)) * 0.35), top: c.y + c.size / 2, base: c.y - c.size / 2 })),
  { x: RACK.x, z: RACK.z, hw: 1.35, hd: 0.25, top: 1.5, base: 0 },
  { x: TERMINAL.x, z: TERMINAL.z, hw: 0.45, hd: 0.4, top: 1.25, base: 0 },
  ...EMITTERS.map((e) => ({ x: e.x, z: e.z, hw: 0.3, hd: 0.3, top: 1.3, base: 0 })),
  // 긴 벽의 사이사이에 선 기둥. 덩어리를 벽 너머까지 길게 잡는다: 벽과 기둥 사이에 끼어 기둥 안으로 밀려 들어가지 않는다
  ...[-W / 6, W / 6].flatMap((x) => [-1, 1].map((s) => ({ x, z: s * (D / 2 + 1.7), hw: 0.37, hd: 2.37, top: 9, base: 0 }))),
];
