// 전투의 숫자. 지금은 동작(src/art/model/moves.ts)이 읽는 공격의 길이와 닿는 순간만 있다. alles의 값을 그대로 가져왔다.

export interface Blow {
  /** 공격의 길이 (틱). */
  len: number;
  /** 닿는 순간. */
  hit: number;
  leap?: { air: number };
}
const P: Blow[] = [{ len: 17, hit: 6 }, { len: 17, hit: 6 }, { len: 24, hit: 10 }, { len: 28, hit: 16 }, { len: 28, hit: 14 }];
// 다른 무기의 동작은 아직 쓰지 않는다. 읽히기만 하도록 주인공의 값을 둔다
export const STATS: Record<"player" | "goblin" | "archer" | "boss", { blows: Blow[] }> = { player: { blows: P }, goblin: { blows: P }, archer: { blows: P }, boss: { blows: P } };
