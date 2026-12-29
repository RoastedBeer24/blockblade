// 전투의 숫자. 동작(src/art/model/moves.ts)이 공격의 길이와 닿는 순간을 여기서 읽으므로, 바꾸면 모델을 다시 뽑는다.
// 주인공의 베기 세 번은 alles의 값이다.

export interface Blow {
  /** 공격의 길이 (틱). */
  len: number;
  /** 닿는 순간. */
  hit: number;
  /** 다음 공격으로 이어 갈 수 있는 때. */
  chain: number;
  /** 베면서 내딛는 거리 (칸). */
  lunge: number;
  /** 맞는 순간 멈추는 틱. */
  stop: number;
  leap?: { air: number };
}
const P: Blow[] = [
  { len: 17, hit: 6, chain: 12, lunge: 0.45, stop: 2 },
  { len: 17, hit: 6, chain: 12, lunge: 0.45, stop: 2 },
  { len: 24, hit: 10, chain: 21, lunge: 0.8, stop: 5 },
  // 3, 4번은 alles의 활과 캔트립 자리다. 동작 파일이 읽으므로 남겨 둔다
  { len: 28, hit: 16, chain: 26, lunge: 0, stop: 0 },
  { len: 28, hit: 14, chain: 26, lunge: 0, stop: 0 },
];
// 다른 무기의 동작은 아직 쓰지 않는다. 읽히기만 하도록 주인공의 값을 둔다
export const STATS: Record<"player" | "goblin" | "archer" | "boss", { blows: Blow[] }> = { player: { blows: P }, goblin: { blows: P }, archer: { blows: P }, boss: { blows: P } };

/** 움직임: 달리기와 걷기의 빠르기(1초에 몇 칸), 도는 빠르기(1초에 몇 라디안), 빨라지고 느려지는 정도. */
export const MOVE = { run: 4.3, walk: 1.9, turn: 14, gain: 0.35 };
/** 구르기: 길이(틱)와 가는 거리. */
export const ROLL = { ticks: 12, dist: 3.3 };
/** 받아치기 자세의 길이 (틱). */
export const PARRY = { ticks: 12 };
/** 검이 닿는 거리와 앞쪽의 반각(라디안), 검이 손에 남는 틱. */
export const REACH = 1.75, ARC = 1.2, ARMED = 150;
