// 게임 규칙이 쓰는 모양들. 화면(Three.js)을 모른다.

import type { Block } from "./arena";
import type { Door } from "./district";

/** 속성. 처음의 다섯이다 (뒤에 번개, 얼음, 자연, 빛, 어둠, 금속이 더해질 수 있다). 주인공 프리마는 에테르다. */
export type Element = "fire" | "water" | "air" | "earth" | "ether";
/** 속성흔: 속성 피해가 난 자리에 남는 흔적. 다가가면 흡수된다. */
export interface Trace { x: number; z: number; el: Element; life: number }
/** 훈련장의 속성 발생기: 정해진 속성의 속성흔을 때마다 만들어 낸다. */
export interface Emitter { x: number; z: number; el: Element; t: number }

/** 게임 규칙이 도는 빈도 (1초에 몇 번). */
export const TICK_HZ = 30;
export const DT = 1 / TICK_HZ;

/** 캐릭터. 프리마(주인공)와 르네. */
export type Who = "prima" | "rene";
/** 한 틱의 조작. 움직임은 세계 기준의 방향이고(카메라 방향은 화면 쪽에서 풀어서 넘긴다), run과 attack은 누르고 있는가, 나머지는 그 틱에 눌렀는가이다. */
export interface Input {
  mx: number;
  mz: number;
  run: boolean;
  /** 누르고 있으면 기본 공격이 이어진다. */
  attack: boolean;
  dodge: boolean;
  parry: boolean;
  jump: boolean;
  /** 뛰어오르기를 누르고 있는가. 일찍 떼면 낮게 뛴다. */
  jumpHeld: boolean;
  /** 강공격과 무기 스킬, 치명 스킬. */
  heavy: boolean;
  skill: boolean;
  fatal: boolean;
  /** 스킬2 (트란스무타티오)와 버스트 (프로이엑티오). */
  skill2: boolean;
  burst: boolean;
  /** 문 앞에서 누르면 들어간다. */
  use: boolean;
  /** 무기 스킬 (무기에 달린 스킬). */
  weapon: boolean;
  /** 강공격을 누르고 있는가 (르네는 누르고 있는 동안 모은다). */
  heavyHeld: boolean;
  /** 교대: 팀의 몇 번째 자리로 바꾸는가 (1부터. 0이면 바꾸지 않는다). */
  swap: number;
}
export const NO_INPUT: Input = { mx: 0, mz: 0, run: false, attack: false, dodge: false, parry: false, jump: false, jumpHeld: false, heavy: false, skill: false, fatal: false, skill2: false, burst: false, use: false, weapon: false, heavyHeld: false, swap: 0 };

/** dash는 회피, plunge는 공중에서 내려찍기, hurt는 맞고 밀리는 중, down은 쓰러짐. */
export type Mode = "free" | "attack" | "dash" | "parry" | "plunge" | "hurt" | "down" | "charge";
/** 공격의 종류: 이어 베기, 강공격, 스킬1, 대시 공격, 반격 스킬, 치명 스킬, 스킬2, 버스트, 무기 스킬의 1단(풀어 내쏘기)과 2단(되모아 베기). */
export type Move = "combo" | "heavy" | "skill" | "rush" | "counter" | "fatal" | "trans" | "burst" | "solve" | "coagula" | "chain" | "lance";
/** 교대해 물러나 있는 동안 간직하는 것: 체력, 다시 쓰기까지의 시간, 버스트의 게이지, 강화. */
export type Kept = Pick<Fighter, "hp" | "cool" | "cool2" | "cool3" | "burst" | "buffs" | "infuse">;
/** 풀려 나가 박혀 있는 칼날의 조각 (무기 스킬). on은 박힌 상대의 차례 (targets의 번호, 바닥이면 -1), life는 저절로 돌아오기까지 남은 틱, el은 조각의 속성. */
export interface Shard { x: number; z: number; on: number; life: number; el: Element }
export interface Fighter {
  /** 지금 나와 있는 캐릭터. */
  who: Who;
  /** 이번 강공격이 정확한 때에 풀렸는가 (르네). */
  exact: boolean;
  x: number;
  z: number;
  /** 높이(훈련장의 바닥이 0)와 위로 가는 빠르기. 상자 위에 서 있으면 그 윗면의 높이다. */
  y: number;
  vy: number;
  /** 떠 있는가, 딛고 있던 데서 벗어난 뒤에도 뛰어오를 수 있는 남은 틱, 이번 뛰어오르기를 낮게 끊었는가. */
  air: boolean;
  coyote: number;
  cut: boolean;
  /** 보는 방향. 0이면 -Z를 보고, 보는 쪽은 (-sin, -cos)이다 (모델과 같다). */
  yaw: number;
  /** 지금의 빠르기 (1초에 몇 칸). */
  speed: number;
  mode: Mode;
  /** 지금 동작이 시작된 뒤의 틱. */
  t: number;
  move: Move;
  /** 몇 번째 베기인가 (0부터). */
  combo: number;
  /** 다음 베기를 미리 눌러 두었는가. */
  queued: boolean;
  /** 검이 손에 남아 있는 틱. 0이면 검이 사라진다. */
  armed: number;
  /** 대시의 방향, 뒤로 물러나는 대시인가. */
  dashYaw: number;
  back: boolean;
  /** 대시를 시작한 자리. */
  /** 픽사티오로 상대를 베며 지나가는 중인가 (그동안은 상대의 몸에 막히지 않는다). */
  pierce: boolean;
  fromX: number;
  fromZ: number;
  /** 쓸 수 있는 대시의 횟수와, 다음 한 번이 채워질 때까지 남은 틱. */
  dashes: number;
  dashFill: number;
  /** 대시가 끝난 뒤 공격이 대시 공격으로 나가는 남은 틱. */
  rushOk: number;
  /** 이번 베기에서 내딛는 거리. */
  lunge: number;
  /** 내려찍기가 바닥에 닿은 틱 (닿기 전에는 -1). */
  landed: number;
  /** 무기 스킬을 다시 쓸 수 있을 때까지 남은 틱. */
  cool: number;
  /** 스킬2를 다시 쓸 수 있을 때까지 남은 틱, 이번 스킬2가 태운 속성들과 그 파동의 속성. */
  cool2: number;
  spent: Element[];
  tone: Element;
  /** 무기 스킬을 다시 쓸 수 있을 때까지 남은 틱. */
  cool3: number;
  /** 버스트의 게이지 (0에서 BURST.max까지). */
  burst: number;
  /** 체력, 맞지 않는 남은 틱(맞은 직후와 일어난 직후), 맞고 밀리는 방향. */
  hp: number;
  safe: number;
  kx: number;
  kz: number;
  /** 받아치거나 흘린 뒤, 다음 공격이 반격 스킬로 나가는 남은 틱. */
  counter: number;
  /** 흡수한 속성흔의 강화가 남은 틱 (속성마다). */
  buffs: Record<Element, number>;
  /** 검에 깃든 속성 (마그눔 오푸스). 마지막에 흡수한 속성이고, 그 강화가 남아 있는 동안만 깃든다. */
  infuse: Element | null;
  /** 미리 눌러 둔 조작이 남아 있는 틱. 지금 할 수 없는 조작은 잠깐 기억했다가 할 수 있게 되면 한다. */
  buf: { dodge: number; jump: number; heavy: number; skill: number; attack: number; fatal: number; skill2: number; burst: number; weapon: number };
}
export interface Dummy {
  x: number;
  z: number;
  r: number;
  /** 맞고 흔들리는 남은 틱과, 밀린 방향. */
  flinch: number;
  pushX: number;
  pushZ: number;
  /** 마지막으로 맞은 세기. 셀수록 크게 흔들린다 (1이 가벼운 베기). */
  power: number;
  hits: number;
}
/** 훈련 기계: 다가와서 휘두른다. wake는 깨어나기 전, chase는 다가서는 중, attack은 휘두르는 중(준비 포함), hurt는 맞고 휘청, stun은 받아치기에 당해 멈춤, broken은 강인도가 다해 흐트러짐, down은 쓰러짐, rise는 다시 켜지는 중. */
/** back은 쫓기를 그만두고 제자리로 돌아가는 중이다. */
export type FoeMode = "idle" | "chase" | "back" | "attack" | "hurt" | "stun" | "broken" | "down" | "rise";
/** 훈련 과제의 진행과 기록: 몇 번째 차례인가(0부터), 지금의 상태(run 싸우는 중, gap 다음 차례를 기다리는 중, won 다 쓰러뜨렸다, lost 쓰러졌다),
 *  흐른 틱, 다음 차례까지 남은 틱, 받은 피해, 받아친 수, 흘린 수, 연계 스킬의 수, 가장 큰 한 방, 쓰러뜨린 기계의 수. */
export interface Trial { wave: number; state: "run" | "gap" | "won" | "lost"; t: number; gap: number; taken: number; parries: number; dodges: number; chains: number; best: number; downs: number }
/** 사격 기계가 쏜 탄: 자리, 날아가는 방향(길이 1), 빠르기, 남은 틱, 쏜 기계의 차례와 레벨, 세기.
 *  back이면 받아쳐져 되돌아가는 중이다 (기계가 맞는다). past면 주인공이 이미 흘려 보냈다. */
export interface Bolt { x: number; z: number; dx: number; dz: number; speed: number; left: number; foe: number; level: number; dmg: number; back: boolean; past: boolean }
export interface Foe {
  /** 종류 (rules.ts의 SORTS). */
  sort: "sword" | "shield" | "gun";
  x: number;
  z: number;
  yaw: number;
  r: number;
  hp: number;
  /** 강인도와, 깎이지 않고 지난 틱. */
  poise: number;
  calm: number;
  /** 용해가 남은 틱. 그동안 불 피해를 받고 방어력이 깎인다. burn은 용해를 건 쪽의 공격력 (불 피해의 바탕). */
  melt: number;
  burn: number;
  level: number;
  /** 멈춰 서 있을 틱 (받아치기에 당했거나 픽사티오에 굳었을 때). 흐트러졌을 때는 균열이 터져 늘어난 틱이다. */
  hold: number;
  /** 균열이 쌓인 수와, 사라지기까지 남은 틱 (르네). */
  crack: number;
  crackT: number;
  /** 걷어차여 밀려가는 중이면, 더 밀려갈 거리 (칸). 밀려가는 쪽은 pushX, pushZ다. */
  kick: number;
  mode: FoeMode;
  t: number;
  /** 지금 하는 공격의 번호와, 다음 공격까지 남은 틱. */
  kind: number;
  rest: number;
  /** 방패가 열려 있는 틱 (르네의 밀어차기에 맞은 뒤). 그동안은 막지 못한다. */
  open: number;
  /** 버티는 틱: 가벼운 베기에 한 번 휘청인 뒤로 이만큼은 가벼운 베기에 다시 휘청이지 않는다 (피해와 강인도는 그대로 깎인다). */
  steady: number;
  /** 맞은 뒤로 남은 틱. 이것이 남아 있는 동안에는 구역을 벗어난 주인공도 놓지 않는다 (물러나는 기계를 거저 때릴 수 없다). */
  keen: number;
  /** 제자리. 쓰러졌다가 여기서 다시 켜진다. */
  homeX: number;
  homeZ: number;
  /** 맞고 떨리는 남은 틱과 맞은 세기, 밀리는 방향과 남은 빠르기. */
  flinch: number;
  power: number;
  pushX: number;
  pushZ: number;
  slide: number;
}
export type Event =
  | { kind: "swing"; move: Move; n: number }
  /** 교대했다 (from에서 who로). chain이면 연계 스킬로, guard면 받아치는 자세로 들어왔다. */
  | { kind: "swap"; who: Who; from: Who; chain: boolean; guard: boolean; x: number; z: number; yaw: number }
  /** 르네가 강공격을 모으기 시작했다, 칼날이 번쩍였다 (이때 떼면 정확한 일격), 정확한 때에 풀었다. */
  | { kind: "charge" }
  | { kind: "flash" }
  | { kind: "exact" }
  /** 균열이 쌓였다 (n은 쌓인 수), 균열이 터졌다. */
  | { kind: "crack"; foe: number; n: number; x: number; z: number }
  | { kind: "shatter"; foe: number; n: number; dmg: number; x: number; z: number }
  /** 걷어차여 밀려가던 상대가 벽이나 상자나 다른 상대에 부딪혔다. */
  | { kind: "crash"; foe: number; x: number; z: number }
  /** 방패 기계가 가벼운 베기를 방패로 막았다. */
  | { kind: "blocked"; foe: number; x: number; z: number }
  /** 르네가 강공격을 모으는 동안 가벼운 공격을 버텼다 (피해는 받았다). */
  | { kind: "braced"; x: number; z: number }
  /** 사격 기계가 쐈다, 탄이 사라졌다 (벽이나 몸에 닿아서. hit이면 무언가를 맞혔다), 되돌아간 탄이 기계를 맞혔다. */
  | { kind: "shot"; foe: number; x: number; z: number; yaw: number }
  | { kind: "boltEnd"; x: number; z: number; hit: boolean; back: boolean }
  | { kind: "boltHit"; foe: number; dmg: number; x: number; z: number }
  /** 훈련 과제: 시작했다, 한 차례를 끝냈다, 다음 차례가 나왔다, 이겼다, 졌다, 그만뒀다. foes는 기계의 짜임이 바뀌었다는 알림이다 (화면이 몸을 다시 세운다). */
  | { kind: "trial"; state: "start" | "clear" | "wave" | "won" | "lost" | "stop"; wave: number }
  | { kind: "foes" }
  /** move는 어느 공격인가 (내려찍기는 plunge), n은 그 공격의 몇 번째 타격인가, heavy는 묵직한 타격인가, last는 그 공격의 마지막 타격인가. */
  | { kind: "hit"; move: Move | "plunge"; n: number; heavy: boolean; last: boolean; dummy: number; x: number; z: number; foe: boolean; dmg: number; el: Element | null }
  /** 속성흔이 남았다, 흡수했다. 용해가 걸렸다, 용해의 불 피해가 들어갔다. */
  /** 레벨이 올랐다, 승급했다. */
  | { kind: "levelUp"; level: number }
  | { kind: "ascend"; stage: number }
  | { kind: "trace"; el: Element; x: number; z: number }
  | { kind: "absorb"; el: Element }
  | { kind: "melt"; foe: number }
  /** 스킬2의 파동이 나갔다 (태운 속성들, 파동의 속성, 나간 자리와 방향과 닿는 거리). */
  | { kind: "wave"; els: Element[]; el: Element; x: number; z: number; yaw: number; reach: number }
  /** 버스트가 앞으로 솟구친 자리 (n번째, last면 마지막의 큰 폭발). 상대에게 걸린 상태를 n개 터뜨렸다. */
  | { kind: "erupt"; n: number; last: boolean; el: Element; x: number; z: number }
  | { kind: "detonate"; foe: number; n: number; x: number; z: number }
  /** 무기 스킬: 칼날의 조각이 (x0, z0)에서 (x, z)로 날아가 박혔다 (on은 박힌 상대, 바닥이면 -1). 조각이 (x0, z0)에서 주인공에게 돌아왔다 (cut이면 베며 돌아왔고, 아니면 때가 다해 그냥 돌아왔다). */
  | { kind: "solve"; x0: number; z0: number; x: number; z: number; on: number; el: Element }
  | { kind: "coagula"; x0: number; z0: number; x: number; z: number; el: Element; cut: boolean }
  /** 무기가 승급했다. */
  | { kind: "armAscend"; stage: number }
  | { kind: "burn"; foe: number; dmg: number; x: number; z: number }
  /** 훈련 기계가 곧 휘두른다는 신호 (받아칠 때를 알린다), 그 공격을 받아쳤다, 대시로 흘렸다. */
  | { kind: "warn"; foe: number; heavy: boolean }
  | { kind: "parried"; foe: number; x: number; z: number }
  | { kind: "dodged"; foe: number }
  | { kind: "hurt"; dmg: number; x: number; z: number }
  | { kind: "down" }
  | { kind: "revive" }
  | { kind: "foeSwing"; foe: number; heavy: boolean }
  | { kind: "foeDown"; foe: number }
  /** 강인도가 다해 흐트러졌다, 흐트러짐에서 벗어났다. */
  | { kind: "broken"; foe: number }
  | { kind: "recovered"; foe: number }
  | { kind: "foeRise"; foe: number }
  /** 칼이나 몸이 바닥을 내리친 자리. */
  | { kind: "slam"; x: number; z: number; power: number }
  | { kind: "dash"; back: boolean }
  | { kind: "parry" }
  | { kind: "jump" }
  | { kind: "land" }
  | { kind: "plunge" }
  /** 다른 곳으로 넘어갔다, 아직 들어갈 수 없는 문을 두드렸다, 지구의 경계에서 돌려보내졌다. */
  | { kind: "enter"; zone: Zone }
  | { kind: "closed"; name: string; note: string }
  | { kind: "turnback" }
  | { kind: "draw" }
  | { kind: "sheathe" };
/** 있는 곳: 훈련장(훈련동의 안)과 본부 지구(바깥). */
export type Zone = "hall" | "district";
export interface World {
  tick: number;
  zone: Zone;
  /** 하루의 시각 (0..24시). 실제 72분에 하루가 간다. 어디에 있든 흐른다. */
  clock: number;
  /** 지금 있는 곳의 문들. */
  doors: Door[];
  /** 검을 꺼낼 수 없는 곳인가 (본부 지구). */
  peace: boolean;
  /** 경계에서 돌려보낸 뒤, 다시 알리기까지 남은 틱. */
  warned: number;
  hero: Fighter;
  /** 팀 (넷까지). 숫자 글쇠 1~4의 차례다. 물러나 있는 사람이 간직한 것은 bench에 있다 (아직 나온 적이 없으면 없다). */
  team: Who[];
  bench: Partial<Record<Who, Kept>>;
  /** 다시 교대할 수 있을 때까지 남은 틱, 흐트러뜨린 뒤 교대하면 연계 스킬이 나가는 남은 틱. */
  swapCool: number;
  /** 누른 교대를 잠깐 기억해 둔다 (맞는 순간의 멈춤 동안 눌러도 놓치지 않게): 부른 자리와 남은 틱. */
  want: { slot: number; t: number };
  chainOk: number;
  dummies: Dummy[];
  foes: Foe[];
  /** 날아가고 있는 탄. */
  bolts: Bolt[];
  /** 하고 있는 훈련 과제. 없으면 null (자유 연습). */
  trial: Trial | null;
  /** 주인공의 성장: 레벨, 다음 레벨까지 쌓은 경험치, 승급의 단계 (0이 니그레도). */
  grow: { level: number; xp: number; stage: number };
  /** 든 무기의 성장: 레벨과 승급의 단계. 승급은 최대 레벨만 올린다. */
  /** 무기의 성장. 무기는 사람마다 따로다 (프리마의 마테리아, 르네의 플랑베르주). */
  arms: Record<Who, { level: number; stage: number }>;
  /** 무기 스킬로 풀려 나가 박혀 있는 칼날의 조각. 없으면 null. 그동안 주인공은 검의 복제본으로 싸운다. */
  shard: Shard | null;
  traces: Trace[];
  emitters: Emitter[];
  /** 속성마다, 피해로 다음 속성흔이 남을 수 있을 때까지 남은 틱. */
  traceGap: Record<Element, number>;
  /** 훈련 기계의 변덕을 정하는 난수의 씨앗. */
  seed: number;
  /** 훈련장의 벽 안쪽과, 지나갈 수 없는 덩어리들. */
  bounds: { x0: number; x1: number; z0: number; z1: number };
  blocks: Block[];
  /** 고정한 표적. 허수아비들 다음에 훈련 기계들을 이어 센 번호다. 없으면 -1. 화면 쪽에서 정해 넣는다. */
  lock: number;
  /** 맞는 순간의 멈춤이 남은 틱. 그동안은 아무것도 흐르지 않는다. */
  stop: number;
}
