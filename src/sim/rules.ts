// 전투의 숫자. 동작(src/art/model/arts.ts)이 공격의 길이와 닿는 순간을 여기서 읽으므로, 바꾸면 모델을 다시 뽑는다.

export interface Blow {
  /** 공격의 길이 (틱). */
  len: number;
  /** 닿는 순간들. 회전 베기처럼 여러 번 닿는 공격도 있다. */
  hits: number[];
  /** 다음 공격으로 이어 갈 수 있는 때. */
  chain: number;
  /** 베면서 내딛는 거리 (칸)와, 내딛는 틱의 처음과 끝. */
  lunge: number;
  step: [number, number];
  /** 맞는 순간 멈추는 틱. */
  stop: number;
  /** 닿는 거리와 앞쪽의 반각 (라디안). */
  reach: number;
  arc: number;
  /** 칼의 궤적이 남는 틱의 처음과 끝. */
  trail: [number, number];
  /** 바닥을 내리치는 공격인가 (닿는 순간 바닥에 충격이 인다). */
  slam?: boolean;
}
/** 주인공의 이어 베기 다섯 번: 사선 베기, 가로 되베기, 회전 베기, 올려베기, 도약 내려찍기. */
export const COMBO: Blow[] = [
  { len: 16, hits: [5], chain: 9, lunge: 0.7, step: [1, 5], stop: 2, reach: 1.7, arc: 1.2, trail: [2, 8] },
  { len: 16, hits: [5], chain: 9, lunge: 0.55, step: [1, 5], stop: 2, reach: 1.7, arc: 1.3, trail: [2, 8] },
  { len: 23, hits: [5, 10], chain: 14, lunge: 1.0, step: [1, 10], stop: 2, reach: 1.75, arc: 3.2, trail: [2, 13] },
  { len: 22, hits: [6], chain: 13, lunge: 0.5, step: [1, 6], stop: 3, reach: 1.7, arc: 1.1, trail: [3, 10] },
  { len: 38, hits: [16], chain: 31, lunge: 1.3, step: [5, 16], stop: 6, reach: 2.2, arc: 1.5, trail: [10, 19], slam: true },
];
/** 강공격 (가르기): 두 손으로 검을 머리 뒤까지 치켜들어 힘을 모았다가, 뛰어들며 바닥까지 내리쪼갠다. 준비가 길고 한 방이 무겁다. */
export const HEAVY: Blow = { len: 46, hits: [16], chain: 33, lunge: 1.7, step: [13, 16], stop: 9, reach: 2.3, arc: 1.4, trail: [12, 21], slam: true };
/** 무기 스킬: 검에 빛을 모으고, 세 번 긋고, 찔러서 터뜨린다. cool은 다시 쓸 수 있을 때까지의 틱. */
export const SKILL: Blow & { cool: number } = { len: 52, hits: [13, 17, 21, 31], chain: 40, lunge: 2.2, step: [9, 12], stop: 8, reach: 2.0, arc: 1.5, trail: [9, 34], cool: 240 };
/** 대시 공격: 대시의 기세로 낮게 파고들며, 뒤로 늘어뜨린 검을 바닥을 스치듯 앞으로 올려 긋는다. */
export const RUSH: Blow = { len: 24, hits: [5], chain: 11, lunge: 1.5, step: [1, 5], stop: 3, reach: 1.8, arc: 1.3, trail: [2, 10] };
/** 공중 내려찍기: 잠깐 머무는 틱, 떨어지는 빠르기, 닿는 반경, 바닥에서 일어나는 틱, 멈추는 틱. */
export const PLUNGE = { hang: 5, fall: 17, radius: 2.3, rise: 14, stop: 5 };

// alles에서 가져온 동작 파일(moves.ts)이 읽는 값이다. 그 동작들은 쓰지 않지만 읽히기는 하므로 alles의 값을 그대로 둔다
interface Old { len: number; hit: number; chain: number; lunge: number; stop: number; leap?: { air: number } }
const OLD: Old[] = [
  { len: 17, hit: 6, chain: 12, lunge: 0.45, stop: 2 },
  { len: 17, hit: 6, chain: 12, lunge: 0.45, stop: 2 },
  { len: 24, hit: 10, chain: 21, lunge: 0.8, stop: 5 },
  { len: 28, hit: 16, chain: 26, lunge: 0, stop: 0 },
  { len: 28, hit: 14, chain: 26, lunge: 0, stop: 0 },
];
export const STATS: Record<"player" | "goblin" | "archer" | "boss", { blows: Old[] }> = { player: { blows: OLD }, goblin: { blows: OLD }, archer: { blows: OLD }, boss: { blows: OLD } };

/** 움직임: 걷기와 달리기의 빠르기(1초에 몇 칸), 도는 빠르기(1초에 몇 라디안), 빨라지고 느려지는 정도. */
export const MOVE = { walk: 2.5, run: 5.4, turn: 16, gain: 0.45 };
/** 뛰어오르기: 처음 빠르기와 중력 (높이 1.1칸쯤), 내려올 때 중력이 세지는 배수, 일찍 떼면 줄어드는 빠르기, 딛던 데서 벗어난 뒤에도 뛸 수 있는 틱. */
export const JUMP = { v: 6.5, g: 19, fall: 1.4, cut: 2.4, coyote: 4 };
/** 대시: 길이(틱), 가는 거리, 뒤로 물러나는 거리, 모아 둘 수 있는 횟수, 한 번이 채워지는 틱, 끝난 뒤 공격이 대시 공격으로 나가는 틱. */
export const DASH = { ticks: 8, dist: 3.1, back: 2.3, charges: 2, fill: 45, rush: 7 };
/** 받아치기 자세의 길이 (틱). */
export const PARRY = { ticks: 12 };
/** 검이 손에 남는 틱, 검이 사라지는 연출의 길이(틱), 공격이 가까운 표적을 스스로 향하는 거리, 고정한 표적을 향하는 거리. */
export const ARMED = 105, DISMISS = 16, AIM = 3.6, LOCK = 9;
/** 표적에게 파고들 때: 남겨 두는 거리(표적의 겉에서), 내려찍기가 남겨 두는 거리, 제 걸음보다 더 갈 수 있는 거리. */
export const CLOSE = { keep: 0.8, slam: 1.06, more: 1.5 };
/** 주인공의 몸통 반지름, 미리 누른 조작을 기억하는 틱, 베기의 뒷동작을 걸음으로 끊을 수 있는 때 (이어 갈 수 있는 때에서 몇 틱 뒤). */
export const BODY = 0.2, BUFFER = 8, WALK_OUT = 3;
