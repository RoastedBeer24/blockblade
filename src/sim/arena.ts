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
];
/** 목검 걸이의 가운데. */
export const RACK = { x: W / 2 - 2.8, z: -D / 2 + 0.4 };

/** 지나갈 수 없는 덩어리: 가운데와 반쪽 크기, 윗면의 높이 (그보다 높이 떠 있으면 넘어간다). */
export interface Block { x: number; z: number; hw: number; hd: number; top: number }
export const BLOCKS: Block[] = [
  // 바닥에 놓인 상자만 길을 막는다. 조금 돌아가 있으므로 반쪽 크기를 그만큼 넉넉히 잡는다
  ...CRATES.filter((c) => c.y - c.size / 2 < 0.2).map((c) => ({ x: c.x, z: c.z, hw: (c.size / 2) * (1 + Math.abs(Math.sin(c.turn)) * 0.35), hd: (c.size / 2) * (1 + Math.abs(Math.sin(c.turn)) * 0.35), top: c.y + c.size / 2 })),
  { x: RACK.x, z: RACK.z, hw: 1.35, hd: 0.25, top: 1.5 },
  // 긴 벽의 사이사이에 선 기둥
  ...[-W / 6, W / 6].flatMap((x) => [-D / 2 + 0.3, D / 2 - 0.3].map((z) => ({ x, z, hw: 0.37, hd: 0.37, top: 9 }))),
];
