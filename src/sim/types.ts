// 게임 규칙이 쓰는 모양들. 화면(Three.js)을 모른다.

/** 게임 규칙이 도는 빈도 (1초에 몇 번). */
export const TICK_HZ = 30;
export const DT = 1 / TICK_HZ;

/** 한 틱의 조작. 움직임은 세계 기준의 방향이고(카메라 방향은 화면 쪽에서 풀어서 넘긴다), run은 누르고 있는가, 나머지는 그 틱에 눌렀는가이다. */
export interface Input {
  mx: number;
  mz: number;
  run: boolean;
  attack: boolean;
  dodge: boolean;
  parry: boolean;
  jump: boolean;
}
export const NO_INPUT: Input = { mx: 0, mz: 0, run: false, attack: false, dodge: false, parry: false, jump: false };

/** plunge는 공중에서 내려찍기. */
export type Mode = "free" | "attack" | "roll" | "parry" | "plunge";
export interface Fighter {
  x: number;
  z: number;
  /** 바닥에서 뜬 높이와 위로 가는 빠르기. */
  y: number;
  vy: number;
  /** 보는 방향. 0이면 -Z를 보고, 보는 쪽은 (-sin, -cos)이다 (모델과 같다). */
  yaw: number;
  /** 지금의 빠르기 (1초에 몇 칸). */
  speed: number;
  mode: Mode;
  /** 지금 동작이 시작된 뒤의 틱. */
  t: number;
  /** 몇 번째 베기인가 (0부터). */
  combo: number;
  /** 다음 베기를 미리 눌러 두었는가. */
  queued: boolean;
  /** 검이 손에 남아 있는 틱. 0이면 검이 사라진다. */
  armed: number;
  /** 구르는 방향. */
  rollYaw: number;
  /** 이번 베기에서 내딛는 거리. */
  lunge: number;
  /** 내려찍기가 바닥에 닿은 틱 (닿기 전에는 -1). */
  landed: number;
}
export interface Dummy {
  x: number;
  z: number;
  r: number;
  /** 맞고 흔들리는 남은 틱과, 밀린 방향. */
  flinch: number;
  pushX: number;
  pushZ: number;
  hits: number;
}
export type Event =
  | { kind: "swing"; n: number }
  /** n은 몇 번째 베기인가 (내려찍기는 -1), heavy는 묵직한 타격인가. */
  | { kind: "hit"; n: number; heavy: boolean; dummy: number; x: number; z: number }
  /** 칼이나 몸이 바닥을 내리친 자리. */
  | { kind: "slam"; x: number; z: number; power: number }
  | { kind: "roll" }
  | { kind: "parry" }
  | { kind: "jump" }
  | { kind: "land" }
  | { kind: "plunge" }
  | { kind: "draw" }
  | { kind: "sheathe" };
export interface World {
  tick: number;
  hero: Fighter;
  dummies: Dummy[];
  /** 훈련장의 벽 안쪽. */
  bounds: { x0: number; x1: number; z0: number; z1: number };
  /** 맞는 순간의 멈춤이 남은 틱. 그동안은 아무것도 흐르지 않는다. */
  stop: number;
}
