import type { Element, Who } from "./types";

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
  /** 이 공격의 속성. 없으면 물리다 (기본기). 속성 피해는 속성흔을 남긴다. */
  el?: Element;
  /** 타격마다의 세기(공격력의 10분의 몇이 피해가 된다)와, 상대의 강인도를 깎는 양. */
  dmg: number[];
  poise: number[];
}
/** 주인공의 이어 베기 다섯 번: 사선 베기, 가로 되베기, 회전 베기, 올려베기, 도약 내려찍기. */
export const COMBO: Blow[] = [
  { len: 16, hits: [5], chain: 9, lunge: 0.7, step: [1, 5], stop: 2, reach: 1.7, arc: 1.2, trail: [2, 8], dmg: [9], poise: [6] },
  { len: 16, hits: [5], chain: 9, lunge: 0.55, step: [1, 5], stop: 2, reach: 1.7, arc: 1.3, trail: [2, 8], dmg: [9], poise: [6] },
  { len: 23, hits: [5, 10], chain: 14, lunge: 1.0, step: [1, 10], stop: 2, reach: 1.75, arc: 3.2, trail: [2, 13], dmg: [7, 8], poise: [5, 5] },
  { len: 22, hits: [6], chain: 13, lunge: 0.5, step: [1, 6], stop: 3, reach: 1.7, arc: 1.1, trail: [3, 10], dmg: [13], poise: [9] },
  { len: 38, hits: [16], chain: 31, lunge: 1.3, step: [5, 16], stop: 6, reach: 2.2, arc: 1.5, trail: [10, 19], slam: true, dmg: [22], poise: [15] },
];
/** 강공격 (가르기): 두 손으로 검을 머리 뒤까지 치켜들어 힘을 모았다가, 뛰어들며 바닥까지 내리쪼갠다. 준비가 길고 한 방이 무겁다. */
export const HEAVY: Blow = { len: 46, hits: [16], chain: 33, lunge: 1.7, step: [13, 16], stop: 9, reach: 2.3, arc: 1.4, trail: [12, 21], slam: true, dmg: [46], poise: [34] };
/** 스킬1 디솔루티오: 검을 끓는 온도까지 달구고 정면을 크게 긋는다. 맞은 대상에게 용해를 건다. cool은 다시 쓸 수 있을 때까지의 틱. */
export const SKILL: Blow & { cool: number } = { len: 42, hits: [14], chain: 28, lunge: 1.5, step: [11, 14], stop: 8, reach: 2.4, arc: 1.6, trail: [11, 19], cool: 240, el: "ether", dmg: [50], poise: [22] };
/** 용해: 남는 틱, 불 피해가 들어가는 간격과 그 세기(공격력의 10분의 몇), 그동안 깎이는 방어력의 비율. 보호막 획득량 감소는 보호막이 생기면 넣는다. */
export const MELT = { ticks: 240, every: 30, dmg: 6, shred: 0.45 };
/** 속성흔: 남아 있는 틱, 흡수되는 거리와 끌려오기 시작하는 거리, 흡수한 강화가 남는 틱, 같은 속성의 흔이 피해로 다시 남기까지의 틱, 한꺼번에 남아 있을 수 있는 수. */
export const TRACE = { life: 450, reach: 0.9, pull: 2.6, buff: 300, gap: 50, max: 10 };
/** 속성흔을 흡수한 동안의 강화. 불: 피해가 는다. 물: 스킬을 다시 쓰는 시간이 빨리 간다. 공기: 빨리 움직이고 대시가 빨리 찬다.
 *  흙: 덜 아프게 맞고 강인도를 더 깎는다. 에테르: 스킬의 피해가 늘고, 흡수할 때 버스트가 더 찬다. */
export const BUFF = { fire: 1.2, water: 2, air: { speed: 1.15, dash: 2 }, earth: { guard: 0.75, wear: 1.4 }, ether: 1.25 };
/** 훈련장의 속성 발생기가 속성흔을 만들어 내는 간격 (틱). */
export const EMIT = 180;
/** 대시 스킬 수블리마티오: 대시의 기세로 낮게 파고들며, 뒤로 늘어뜨린 검을 바닥을 스치듯 앞으로 올려 긋는다. */
export const RUSH: Blow = { len: 24, hits: [5], chain: 11, lunge: 1.5, step: [1, 5], stop: 3, reach: 1.8, arc: 1.3, trail: [2, 10], el: "ether", dmg: [13], poise: [9] };
/** 반격 스킬 픽사티오 (일섬): 받아치거나 흘린 직후의 공격. 허리에 모은 검을 뽑으며 상대를 베고 지나가, 등 뒤에 서서 칼을 턴다. 빠르고 강인도를 크게 깎는다.
 *  window는 받아치거나 흘린 뒤 반격이 나가는 틱. 지나가기: 상대의 뒤 past칸에 선다. 거기까지가 through칸보다 멀거나 그 자리가 막혀 있으면 앞에서 벤다. 지나간 길의 양옆 width칸 안의 상대가 맞는다. */
export const COUNTER: Blow & { window: number; past: number; through: number; width: number } = { len: 34, hits: [7], chain: 19, lunge: 2.4, step: [3, 7], stop: 7, reach: 2.0, arc: 1.5, trail: [4, 9], el: "ether", dmg: [32], poise: [26], window: 60, past: 1.1, through: 4.6, width: 0.9 };
/** 치명 스킬 카푸트 모르투움: 흐트러진 상대에게만 쓴다. 올려 긋고, 돌며 두 번 긋고, 뛰어올라 한 바퀴 돌아 내리쪼갠다. 쓰는 동안은 맞지 않는다. range는 쓸 수 있는 거리. */
export const FATAL: Blow & { range: number } = { len: 74, hits: [6, 12, 17, 41], chain: 62, lunge: 1.0, step: [1, 5], stop: 12, reach: 2.6, arc: Math.PI, trail: [3, 45], slam: true, el: "ether", dmg: [12, 10, 10, 70], poise: [0, 0, 0, 0], range: 5 };
/** 스킬2 트란스무타티오: 지닌 속성의 강화를 모두 태워 그 속성의 참격 파동을 내보낸다. 태운 속성 하나에 피해가 per만큼 늘고, 속성마다 효과가 붙는다:
 *  불은 용해를 걸고, 물은 스킬1을 곧바로 다시 쓰게 하고, 공기는 대시를 다 채우고 파동이 far만큼 멀리 가고, 흙은 강인도를 wear배로 깎고 hold틱 굳히고, 에테르는 버스트를 ether만큼 채운다.
 *  태울 것이 없으면 에테르의 파동이 그냥 나간다. */
export const TRANS: Blow & { cool: number; per: number; far: number; wear: number; hold: number; ether: number } = { len: 40, hits: [13], chain: 27, lunge: 0.6, step: [10, 13], stop: 6, reach: 4.6, arc: 0.95, trail: [10, 17], dmg: [30], poise: [16], cool: 360, per: 0.45, far: 1.6, wear: 2.5, hold: 40, ether: 20 };
/** 버스트 프로이엑티오: 검에 모은 것을 앞으로 내쏜다. 에테르가 세 번 줄지어 솟구치고 마지막에 크게 터진다. 쓰는 동안은 맞지 않는다.
 *  마지막 타격은 상대에게 걸린 상태(용해, 굳음)를 터뜨려 하나에 pop만큼 더 아프다 (루베도에서는 더 는다. growth.ts).
 *  max는 게이지의 끝, gain은 게이지가 차는 양: 기본기가 닿을 때, 묵직한 타격, 스킬, 받아치기, 흘리기, 속성흔의 흡수, 에테르 속성흔의 흡수. */
/** 무기 스킬 솔베 에트 코아굴라 (마테리아의 스킬. 직검을 쓰는 누구든 이 무기를 들면 똑같이 쓴다).
 *  1단 솔베: 검을 내밀면 칼날이 조각으로 풀려 곧게 날아가, 닿는 거리 안의 첫 상대에게 박힌다. 맞은 것이 없으면 그 끝의 바닥에 박힌다.
 *    조각이 나가 있는 동안(stay) 주인공은 검의 복제본으로 싸운다. copy는 복제본이 손에 맺히는 틱의 처음과 끝이다.
 *  2단 코아굴라: 조각이 돌아오며 지나는 길(양옆 width)의 상대를 벤다. 박혀 있던 상대는 pull만큼 끌려와 keep 앞에서 멈춘다.
 *  피해의 속성은 든 사람의 속성이다 (검에 속성이 깃들어 있으면 그 속성). */
export const SOLVE: Blow & { cool: number; stay: number; copy: [number, number]; aim: number } = { len: 34, hits: [10], chain: 27, lunge: 0, step: [8, 10], stop: 3, reach: 6, arc: 0.5, trail: [0, -1], dmg: [20], poise: [8], cool: 300, stay: 180, copy: [16, 25], aim: 0.6 };
export const COAGULA: Blow & { width: number; pull: number; keep: number } = { len: 32, hits: [9], chain: 21, lunge: 0, step: [7, 9], stop: 7, reach: 2.2, arc: 1.4, trail: [7, 14], dmg: [35], poise: [30], width: 0.75, pull: 1.5, keep: 1.3 };
/** 르네의 대검 (플랑베르주). 느리고 무겁다: 한 방마다 프리마의 직검보다 강인도를 크게 깎는다. 숫자는 임시다.
 *  이어 베기 넷: 오른쪽 위에서 내리긋기, 가로로 휩쓸기, 땅을 긁어 올려 치기, 머리 위로 돌려 내리찍기.
 *  강공격: 누르고 있는 동안 검을 뒤로 끌어 모은다. flash틱 앞뒤 window틱 안에 떼면 정확한 일격이 되어 강인도를 exact배로 깎고 피해가 exactDmg배가 된다. hold틱이 넘으면 저절로 나간다.
 *  밀어차기(TRANS)에 맞은 방패 기계는 open틱 동안 막지 못한다. */
export const RENE = {
  /** 무거운 동작의 버팀: 이어 베기의 from번째(0부터)부터와 moves의 수를 휘두르는 동안에는 가벼운 공격에 밀리지 않는다 (피해는 받는다). 모으는 중에는 늘 그렇다. */
  BRACE: { from: 2, moves: ["skill", "heavy", "lance", "chain"] as string[] },
  COMBO: [
    { len: 24, hits: [9], chain: 15, lunge: 0.7, step: [4, 9], stop: 4, reach: 2.3, arc: 1.3, trail: [5, 13], dmg: [13], poise: [12] },
    { len: 26, hits: [10], chain: 16, lunge: 0.6, step: [5, 10], stop: 4, reach: 2.4, arc: 1.7, trail: [6, 14], dmg: [14], poise: [13] },
    { len: 28, hits: [11], chain: 18, lunge: 0.8, step: [6, 11], stop: 5, reach: 2.3, arc: 1.2, trail: [7, 16], dmg: [18], poise: [16] },
    { len: 46, hits: [19], chain: 34, lunge: 1.2, step: [14, 19], stop: 8, reach: 2.6, arc: 1.3, trail: [15, 22], slam: true, dmg: [30], poise: [28] },
  ] as Blow[],
  HEAVY: { len: 44, hits: [12], chain: 30, lunge: 1.1, step: [8, 12], stop: 9, reach: 2.7, arc: 1.9, trail: [8, 18], dmg: [40], poise: [34], hold: 45, flash: 24, window: 4, exact: 1.5, exactDmg: 1.5 } as Blow & { hold: number; flash: number; window: number; exact: number; exactDmg: number },
  /** 스킬1: 검을 곧게 세워 들었다가 한 점에 정확히 떨어뜨린다. */
  SKILL: { len: 40, hits: [16], chain: 28, lunge: 0.5, step: [13, 16], stop: 9, reach: 2.4, arc: 0.7, trail: [13, 19], slam: true, el: "earth", dmg: [46], poise: [30], cool: 240 } as Blow & { cool: number },
  /** 스킬2 (밀어차기): 검을 뒤로 내려 두고 발바닥으로 곧게 밀어 찬다. 르네의 기술 가운데 가장 빠르다. 피해는 작고, 맞은 상대를 push칸 밀어낸다 (1초에 speed칸).
   *  밀려가다 벽이나 상자나 다른 상대에 부딪히면 강인도를 crash만큼 더 깎고 hold틱 굳힌다. */
  TRANS: { len: 30, hits: [6], chain: 19, lunge: 0.5, step: [2, 6], stop: 5, reach: 1.9, arc: 1.0, trail: [0, -1], el: "earth", dmg: [8], poise: [10], cool: 240, push: 3.5, speed: 13, crash: 24, hold: 34, open: 150 } as Blow & { cool: number; push: number; speed: number; crash: number; hold: number; open: number },
  /** 무기 스킬 (대검 플랑베르주의 것): 검을 창처럼 옆구리에 끼고 돌진해 꿰뚫고, 그대로 치켜올린다. 속성은 든 사람의 것이다. 무기의 것이라 균열을 쌓지 않는다. */
  LANCE: { len: 48, hits: [18, 26], chain: 36, lunge: 4.2, step: [10, 18], stop: 6, reach: 2.6, arc: 0.8, trail: [16, 31], dmg: [24, 30], poise: [18, 22], cool: 360 } as Blow & { cool: number },
  /** 버스트: 떠올라 검을 아래로 돌려 쥐고 떨어져 땅에 자루까지 박는다. 바위가 세 번 솟고, 검을 뽑아 올리며 크게 터진다. */
  BURST: { len: 92, hits: [40, 46, 52, 64], chain: 78, lunge: 0, step: [0, 0], stop: 12, reach: 5, arc: Math.PI, trail: [36, 41], slam: true, el: "earth", dmg: [24, 12, 12, 84], poise: [20, 10, 10, 50] } as Blow,
  /** 대시 스킬: 갑옷을 두른 왼쪽 어깨로 받고, 몸을 풀며 칼자루로 친다. */
  RUSH: { len: 28, hits: [5, 12], chain: 16, lunge: 1.6, step: [1, 5], stop: 4, reach: 1.8, arc: 1.3, trail: [0, -1], el: "earth", dmg: [8, 12], poise: [10, 12] } as Blow,
  /** 반격 스킬: 세운 칼의 넓은 면으로 받아 낸 뒤, 그대로 밀어 올려 친다. */
  COUNTER: { len: 36, hits: [10], chain: 22, lunge: 1.2, step: [6, 10], stop: 8, reach: 2.3, arc: 1.4, trail: [8, 15], el: "earth", dmg: [34], poise: [34], window: 60 } as Blow & { window: number },
  /** 치명 스킬: 흐트러진 상대를 세 번 무겁게 내리친다 (오른쪽 위에서, 왼쪽 위에서, 뛰어올라 한가운데로). */
  /** 연계 스킬: 검을 끌며 달려들어 땅을 긁어 올려 치고, 그 기세로 떠올라 머리 위로 넘겨 내리찍는다. */
  CHAIN: { len: 52, hits: [12, 28], chain: 42, lunge: 3.4, step: [1, 11], stop: 8, reach: 2.6, arc: 1.5, trail: [8, 31], slam: true, el: "earth", dmg: [16, 28], poise: [12, 24] } as Blow,
  FATAL: { len: 84, hits: [10, 26, 52], chain: 70, lunge: 1.0, step: [1, 6], stop: 12, reach: 2.8, arc: Math.PI, trail: [6, 55], slam: true, el: "earth", dmg: [18, 22, 72], poise: [0, 0, 0], range: 5 } as Blow & { range: number },
};
export const BURST: Blow & { max: number; gain: { hit: number; heavy: number; art: number; parry: number; dodge: number; absorb: number; ether: number } } = {
  len: 82, hits: [28, 32, 36, 48], chain: 68, lunge: 0.9, step: [25, 28], stop: 12, reach: 6.2, arc: 0.75, trail: [24, 31], el: "ether", dmg: [14, 14, 14, 90], poise: [8, 8, 8, 40],
  max: 100, gain: { hit: 2.5, heavy: 5, art: 6, parry: 12, dodge: 8, absorb: 5, ether: 12 },
};
/** 공중 내려찍기: 잠깐 머무는 틱, 떨어지는 빠르기, 닿는 반경, 바닥에서 일어나는 틱, 멈추는 틱. */
export const PLUNGE = { hang: 5, fall: 17, radius: 2.3, rise: 14, stop: 5, dmg: 24, poise: 16 };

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
/** 대시: 길이(틱), 가는 거리, 뒤로 물러나는 거리, 모아 둘 수 있는 횟수, 한 번이 채워지는 틱, 끝난 뒤 공격이 대시 공격으로 나가는 틱, 처음 몇 틱 동안 맞지 않는가. */
export const DASH = { ticks: 8, dist: 3.1, back: 2.3, charges: 2, fill: 45, rush: 7, safe: 6 };
/** 받아치기: 자세의 길이(틱), 그중 받아쳐지는 처음 몇 틱. */
export const PARRY = { ticks: 16, window: 8 };
/** 주인공의 몸: 맞고 밀리는 틱, 맞은 뒤 맞지 않는 틱, 쓰러져 있는 틱. 체력과 공격력과 방어력은 레벨을 따른다 (growth.ts). */
export const HERO = { hurt: 12, safe: 26, down: 70 };
/** 훈련 기계의 공격 하나: 준비의 길이(이 틱에 닿는다), 신호가 뜨는 틱, 전체 길이, 닿는 거리와 앞쪽의 반각, 세기(공격력의 10분의 몇), 내딛는 거리. */
export interface FoeBlow { wind: number; cue: number; len: number; reach: number; arc: number; dmg: number; lunge: number }
/** 훈련 기계 (임시): 몸의 반지름, 다가오는 빠르기, 알아채는 거리, 서는 거리, 공격 사이에 쉬는 틱의 범위, 맞고 휘청이는 틱, 받아치기에 당해 멈추는 틱, 쓰러져 있는 틱, 다시 켜지는 틱.
 *  강인도(poise): 맞을 때마다 깎이고, 받아치기에 당하면 parried만큼 깎인다. 다 깎이면 broken틱 동안 흐트러져서 아무것도 못 하고 피해를 weak배로 받는다. 흐트러짐이 끝나면 다 찬다.
 *  calm틱 동안 깎이지 않으면 한 틱에 regen씩 되찬다.
 *  steady: 가벼운 베기에 한 번 휘청인 뒤 이 틱 동안은 가벼운 베기에 다시 휘청이지 않는다 (이어 베기만으로 묶어 둘 수 없다. 묵직한 타격은 언제나 휘청이게 한다). */
export const FOE = {
  r: 0.34, speed: 2.1, sight: 6.5, range: 1.5, rest: [20, 38] as [number, number], hurt: 14, steady: 60, stun: 45, down: 110, rise: 26,
  poise: 100, parried: 40, broken: 170, weak: 1.5, calm: 150, regen: 0.12,
  // 가로로 휘두르기와, 준비가 길고 아픈 내려치기
  attacks: [
    { wind: 22, cue: 10, len: 48, reach: 1.9, arc: 1.0, dmg: 20, lunge: 0.5 },
    { wind: 32, cue: 18, len: 64, reach: 2.1, arc: 0.7, dmg: 37, lunge: 0.9 },
  ] as FoeBlow[],
};
/** 훈련 기계의 종류. 검 기계는 기준이고, 방패 기계는 느리고 단단하다.
 *  poise는 강인도, speed는 다가오는 빠르기, hp는 체력의 배수, r은 몸의 반지름.
 *  guard는 방패가 막는 앞쪽의 반각(라디안, 0이면 막지 않는다): 그 안에서 들어온 가벼운 베기는 피해가 block.dmg배, 강인도를 깎는 양이 block.wear배가 되고 기계는 움찔하지 않는다.
 *  묵직한 타격과 스킬은 막지 못한다. 옆이나 뒤에서 벤 것도 막지 못한다. */
export type FoeSort = "sword" | "shield" | "gun";
/** 멀리서 쏘는 기계의 것: 지키려는 거리의 범위(keep), 쏘기 몇 틱 전에 겨눈 방향이 굳는가(lock), 탄의 빠르기(1초에 몇 칸)와 사는 틱과 반지름,
 *  받아쳐져 되돌아온 탄이 주는 피해의 배수(back)와 깎는 강인도(wear), 쏘고 나서 쉬는 틱의 범위(rest). */
export interface Shot { keep: [number, number]; lock: number; speed: number; life: number; r: number; back: number; wear: number; rest: [number, number] }
export const SORTS: Record<FoeSort, { name: string; poise: number; speed: number; hp: number; r: number; guard: number; block: { dmg: number; wear: number }; attacks: FoeBlow[]; shot?: Shot }> = {
  sword: { name: "훈련 기계", poise: FOE.poise, speed: FOE.speed, hp: 3, r: FOE.r, guard: 0, block: { dmg: 1, wear: 1 }, attacks: FOE.attacks },
  // 방패로 밀치기(신호가 짧다)와, 방패를 젖히고 곤봉으로 내려치기
  shield: {
    name: "방패 기계", poise: 180, speed: 1.5, hp: 4.2, r: 0.5, guard: 1.05, block: { dmg: 0.35, wear: 0.15 },
    attacks: [
      { wind: 15, cue: 7, len: 42, reach: 1.7, arc: 1.1, dmg: 14, lunge: 1.1 },
      { wind: 34, cue: 20, len: 68, reach: 2.0, arc: 0.7, dmg: 40, lunge: 0.6 },
    ],
  },
  // 사격 기계: 거리를 두고 겨눈 뒤 쏜다. 다가가면 물러난다. 몸이 약해서 붙으면 금방 무너진다. 탄은 받아치면 쏜 기계에게 되돌아간다
  gun: {
    name: "사격 기계", poise: 70, speed: 1.8, hp: 2.1, r: 0.32, guard: 0, block: { dmg: 1, wear: 1 },
    attacks: [{ wind: 28, cue: 8, len: 54, reach: 14, arc: 0.3, dmg: 23, lunge: 0 }],
    shot: { keep: [5.2, 7.6], lock: 6, speed: 13, life: 60, r: 0.3, back: 2.5, wear: 60, rest: [34, 52] },
  },
};
/** 훈련 과제: 차례마다 나오는 기계의 짜임, 차례 사이에 쉬는 틱. 기계는 다시 켜지지 않고, 차례 사이에 체력은 차지 않는다. 쓰러지면 진다. */
/** (차례의 짜임과 기계의 숫자는 봇으로 재서 맞췄다: tools/bot.ts. 기준은 혼자서 깨는 것이다. 실수 없는 봇은 누구로든 혼자서 다 깨고, 숙련된 봇은 거의 다, 보통 솜씨의 봇은 열 판에 네 판쯤 깬다.) */
export const TRIAL = { waves: [["sword", "sword"], ["sword", "shield", "gun"], ["sword", "sword", "gun"], ["sword", "sword", "shield", "gun"]] as FoeSort[][], gap: 75 };
/** 여러 대가 있을 때: 한 번에 한 대만 덤빈다. 기다리는 기계는 wait칸 더 떨어져서 둘레를 돈다 (1초에 strafe칸). 서로 gap칸보다 가까이 붙지 않는다.
 *  spots는 훈련장에서 기계가 서는 자리다. */
/** 기계의 구역(den): 주인공이 이 원을 벗어나면 기계는 쫓기를 그만두고 제자리로 돌아간다. 맞은 뒤 keen틱 동안은 벗어나도 놓지 않는다. 훈련 과제에서는 구역이 없다. */
export const DEN = { x: 8.7, z: -2.7, r: 11, keen: 90 };
export const PACK = { wait: 1.4, strafe: 0.7, gap: 0.2, spots: [[7.5, -2], [9.8, 1.0], [7.0, -5.4], [10.6, -3.4]] as [number, number][] };

/** 검이 손에 남는 틱, 검이 사라지는 연출의 길이(틱), 공격이 가까운 표적을 스스로 향하는 거리, 고정한 표적을 향하는 거리. */
export const ARMED = 105, DISMISS = 16, AIM = 3.6, LOCK = 9;
/** 표적에게 파고들 때: 남겨 두는 거리(표적의 겉에서), 내려찍기가 남겨 두는 거리, 제 걸음보다 더 갈 수 있는 거리, 멀리 닿는 공격(버스트)이 남겨 두는 거리. */
export const CLOSE = { keep: 0.8, slam: 1.06, more: 1.5, far: 2.1 };
/** 하루의 길이 (실제의 분), 게임이 시작하는 시각 (시), 디디고 오를 수 있는 단의 높이 (칸), 경계에서 돌려보낸 것을 다시 알리기까지의 틱. */
export const DAY_MINUTES = 72, DAWN = 9, STEP_UP = 0.3, TURNBACK = 120;
/** 주인공의 몸통 반지름, 미리 누른 조작을 기억하는 틱, 베기의 뒷동작을 걸음으로 끊을 수 있는 때 (이어 갈 수 있는 때에서 몇 틱 뒤). */
export const BODY = 0.2, BUFFER = 8, WALK_OUT = 3;

/** 균열 (르네): 르네의 묵직한 타격과 스킬이 상대에게 쌓는다. max까지 쌓이고 life틱 동안 더 쌓이지 않으면 사라진다.
 *  쌓인 하나마다 강인도가 per만큼 더 깎인다 (누가 때려도). 흐트러지는 순간 모두 터져 하나에 세기 burst의 흙 피해를 주고, 흐트러진 시간이 stay틱씩 는다.
 *  르네의 버스트는 마지막에 남은 균열을 모두 터뜨려 하나에 pop만큼 더 아프다. */
/** gain: 균열이 버스트의 게이지를 채운다. 하나 쌓일 때 stack, 하나 터질 때 pop. */
export const CRACK = { max: 5, per: 0.12, burst: 56, stay: 24, life: 360, pop: 0.15, gain: { stack: 4, pop: 5 } };
/** 교대: 다시 교대하기까지의 틱, 흐트러뜨린 뒤 교대하면 연계 스킬이 나가는 틱, 들어온 직후 맞지 않는 틱. */
/** 프리마의 연계 스킬 (코니웅크티오): 낮게 달려들어 사선으로 내리긋고, 곧바로 가로로 되그어 두 줄을 엇갈리게 잇는다. */
/** 첫 줄은 나간 동료의 속성으로, 둘째 줄은 프리마의 검에 깃든 속성(없으면 에테르)으로 벤다. 두 속성이 다르면 맞은 자리에 두 속성의 속성흔이 반드시 하나씩 남고,
 *  같으면 그 속성의 강화가 다시 채워지고 둘째 줄이 same만큼 더 아프다. */
export const CHAIN: Blow & { same: number } = { len: 36, hits: [7, 14], chain: 25, lunge: 3.2, step: [1, 7], stop: 7, reach: 1.9, arc: 1.5, trail: [4, 18], el: "ether", dmg: [14, 24], poise: [8, 12], same: 0.3 };
/** 교대: 다시 바꿀 수 있기까지의 틱, 흐트러뜨린 뒤 연계 스킬로 들어올 수 있는 틱, 들어온 직후 맞지 않는 틱.
 *  연계로 들어올 때: 모든 것이 멈추는 틱(freeze. 이름이 뜨는 동안), 들어서는 자리가 상대에게서 떨어진 거리(from)와 나간 사람의 자리에서 옆으로 벌어진 각도(side). */
export const SWAP = { cool: 36, chain: 110, safe: 14, freeze: 14, from: 2.9, side: 0.85, buffer: 14 };
/** 캐릭터의 기술 한 벌. chain은 연계 스킬(교대해 들어오며 치는 공격)이다. */
export interface Kit {
  el: Element;
  /** 속성흔을 볼 수 있는가. 속성흔은 누가 나와 있든 생기고 남아 있다. 보고 흡수하는 것은 볼 수 있는 사람뿐이다 (지금은 프리마뿐이다). */
  traces: boolean;
  combo: Blow[];
  heavy: Blow;
  skill: Blow & { cool: number };
  rush: Blow;
  counter: Blow & { window: number };
  fatal: Blow & { range: number };
  trans: Blow & { cool: number };
  burst: Blow;
  chain: Blow;
}
export const KITS: Record<Who, Kit> = {
  prima: { el: "ether", traces: true, combo: COMBO, heavy: HEAVY, skill: SKILL, rush: RUSH, counter: COUNTER, fatal: FATAL, trans: TRANS, burst: BURST, chain: CHAIN },
  rene: { el: "earth", traces: false, combo: RENE.COMBO, heavy: RENE.HEAVY, skill: RENE.SKILL, rush: RENE.RUSH, counter: RENE.COUNTER, fatal: RENE.FATAL, trans: RENE.TRANS, burst: RENE.BURST, chain: RENE.CHAIN },
};
