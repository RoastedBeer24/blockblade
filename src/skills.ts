// 스킬의 설명. 요약(sum)은 늘 보이고, 세부(rows)는 Shift를 누르고 있는 동안 보인다.
// 세부의 숫자는 규칙(src/sim/rules.ts, growth.ts)에서 읽어 적는다. 손으로 옮겨 적으면 규칙을 고칠 때 어긋난다.

import { BOOST, RBOOST, STAGES, UNLOCK } from "./sim/growth";
import { BUFF, BURST, CHAIN, COAGULA, COMBO, COUNTER, CRACK, DASH, FATAL, FOE, HEAVY, KITS, MELT, PLUNGE, RENE, RUSH, SKILL, SOLVE, SWAP, TRACE, TRANS } from "./sim/rules";
import { TICK_HZ, type Element, type Who } from "./sim/types";

/** 피해의 갈래: 물리, 다섯 속성, "지닌 속성을 따른다". */
export type Tone = "phys" | Element | "held";
export interface SkillText {
  slot: keyof typeof UNLOCK | null;
  ico: string;
  kind: string;
  name: string;
  keys: string[];
  made: boolean;
  tags: [Tone, string][];
  sum: string;
  rows: (stage: number) => [string, string][];
}

const NAME: Record<Element, string> = { fire: "불", water: "물", air: "공기", earth: "흙", ether: "에테르" };
/** 계수: 세기 1이 공격력의 10%다. */
const pct = (power: number): string => `${Math.round(power * 10)}%`;
const sec = (ticks: number): string => `${Math.round((ticks / TICK_HZ) * 10) / 10}초`;
const el = (e: Element, word = NAME[e]): string => `<i class="el el-${e}">${word}</i>`;
const key = (...k: string[]): string => k.map((q) => `<kbd>${q}</kbd>`).join("+");
/** 승급으로 달라지는 값: 지금의 값을 앞에 적고, 다른 단계의 값을 옅게 덧붙인다. */
const by = (stage: number, need: number, was: string, now: string): string => (stage >= need ? `${now} <small>(${STAGES[need].name}부터. 그 전에는 ${was})</small>` : `${was} <small>(${STAGES[need].name}부터 ${now})</small>`);
const up = (r: number): string => `+${Math.round((r - 1) * 100)}%`;
const down = (r: number): string => `−${Math.round((1 - r) * 100)}%`;
const GAIN = BURST.gain;

/** 교대와 연계 스킬의 줄 (누구에게나 같은 규칙이다). */
const chainRows = (who: Who): [string, string][] => {
  const b = KITS[who].chain;
  return [
    ["쓰는 때", `상대가 흐트러진 뒤 ${sec(SWAP.chain)} 안에, 그 상대가 ${KITS[who].fatal.range}칸 안에 있을 때 교대해 들어온다. 한 번 흐트러뜨린 데에 한 번이다`],
    ["피해", `${b.dmg.map(pct).join(" + ")} ${el(KITS[who].el)} 피해 <small>(흐트러진 상대라 ${FOE.weak}배)</small>`],
    ["들어서는 자리", `나간 사람의 자리가 아니라 상대의 옆 ${SWAP.from}칸 떨어진 데에서 달려든다. 이름이 뜨는 ${sec(SWAP.freeze)} 동안은 모든 것이 멈추고, 첫 타격이 닿을 때까지 맞지 않는다`],
    ["교대", `숫자 글쇠로 그 자리의 사람을 부른다. 한 번 바꾸면 ${sec(SWAP.cool)} 뒤에 다시 바꿀 수 있다. 들어오는 순간 ${sec(SWAP.safe)} 동안은 맞지 않는다`],
    ["받아치며 들어오기", `상대의 신호가 번쩍인 뒤, 닿기 직전에 교대하면 들어오는 사람이 받아치는 자세로 선다`],
    ["간직하는 것", `물러난 사람의 체력과 버스트 게이지는 그대로 남고, 스킬을 다시 쓰기까지의 시간은 물러나 있는 동안에도 흐른다`],
    ["버스트 게이지", `+${GAIN.art}`],
  ];
};

export const SKILLS: SkillText[] = [
  {
    slot: null, ico: "weapon", kind: "기본기", name: "베기 · 강공격 · 내려찍기", keys: ["좌클릭"], made: true,
    tags: [["phys", "물리 피해"]],
    sum: "검으로 다섯 번 이어 벤다. 강공격은 힘을 모아 크게 내리쪼개고, 공중에서는 내려찍는다. 모두 물리 피해다.",
    rows: () => [
      ["이어 베기", `${COMBO.map((b, k) => `${k + 1}타 ${b.dmg.map(pct).join(" + ")}`).join(" · ")} <small>(%는 공격력에 대한 비율)</small>`],
      ["강공격", `${key("Alt", "좌클릭")} ${pct(HEAVY.dmg[0])} · 강인도 −${HEAVY.poise[0]}`],
      ["내려찍기", `공중에서 ${key("좌클릭")} 둘레 ${PLUNGE.radius}칸에 ${pct(PLUNGE.dmg)} · 강인도 −${PLUNGE.poise}`],
      ["강인도", `이어 베기 ${COMBO.map((b) => b.poise.map((p) => `−${p}`).join(" ")).join(" · ")} <small>(훈련 기계의 강인도는 ${FOE.poise})</small>`],
      ["버스트 게이지", `닿을 때마다 +${GAIN.hit}. 묵직한 타격(3타의 끝부터, 강공격, 내려찍기)은 +${GAIN.heavy}`],
      ["속성", `마그눔 오푸스로 검에 속성이 깃들어 있는 동안은 그 속성의 피해가 된다`],
      ["피해의 셈", `공격력 × 계수에서 상대의 방어력이 막는 만큼이 빠진다. 강인도가 다해 흐트러진 상대는 ${FOE.weak}배로 받는다`],
    ],
  },
  {
    slot: "passive1", ico: "passive1", kind: "패시브", name: "알케미아", keys: [], made: true,
    tags: [],
    sum: "속성 피해를 입히면 그 곁에 그 속성의 속성흔이 남는다. 다가가 흡수하면 한동안 그 속성의 강화를 얻는다.",
    rows: (s) => [
      ["속성흔", `속성 피해가 닿은 자리 곁에 남아 ${sec(TRACE.life)} 동안 있다. 같은 속성은 ${sec(TRACE.gap)}에 하나, 모두 ${TRACE.max}개까지`],
      ["흡수", `${TRACE.reach}칸 안에 들면 흡수한다. ${by(s, 1, `${BOOST.pull(0)}칸`, `${BOOST.pull(1)}칸`)} 안의 것은 끌려온다`],
      ["강화", `흡수한 속성마다 ${sec(TRACE.buff)}. 다시 흡수하면 처음부터 다시 센다`],
      [el("fire"), `모든 피해 ${up(BUFF.fire)}`],
      [el("water"), `스킬을 다시 쓰기까지의 시간이 ${BUFF.water}배로 빨리 간다`],
      [el("air"), `이동 ${up(BUFF.air.speed)}, 대시가 ${BUFF.air.dash}배로 빨리 찬다`],
      [el("earth"), `받는 피해 ${down(BUFF.earth.guard)}, 강인도를 깎는 양 ${up(BUFF.earth.wear)}`],
      [el("ether"), `스킬의 피해 ${up(BUFF.ether)} <small>(기본기가 아닌 모든 것)</small>`],
      ["버스트 게이지", `흡수할 때마다 +${GAIN.absorb}, 에테르의 흔은 +${GAIN.ether}`],
    ],
  },
  {
    slot: "skill1", ico: "skill1", kind: "스킬 1", name: "디솔루티오", keys: ["E"], made: true,
    tags: [["ether", "에테르 피해"], ["fire", "불 피해 (용해)"]],
    sum: "달군 검으로 정면을 크게 그어 에테르 피해를 입히고 용해를 건다. 용해된 상대는 방어력이 깎이고 불 피해를 계속 받는다.",
    rows: (s) => [
      ["피해", `${pct(SKILL.dmg[0])} ${el("ether")} 피해 · 강인도 −${SKILL.poise[0]}`],
      ["범위", `정면 ${SKILL.reach}칸`],
      ["다시 쓰기", sec(SKILL.cool)],
      ["용해", `${by(s, 1, sec(MELT.ticks), sec(MELT.ticks * BOOST.melt(1)))} 동안 방어력 ${down(1 - MELT.shred)}, ${sec(MELT.every)}마다 ${pct(MELT.dmg)} ${el("fire")} 피해 <small>(이 피해로는 쓰러지지 않는다)</small>`],
      ["속성흔", `벤 자리에 ${el("ether")}, 용해의 불이 닿을 때 ${el("fire")}`],
      ["버스트 게이지", `+${GAIN.art}`],
    ],
  },
  {
    slot: "dash", ico: "rush", kind: "대시 스킬", name: "수블리마티오", keys: ["Shift", "좌클릭"], made: true,
    tags: [["ether", "에테르 피해"]],
    sum: "대시하는 중이나 직후에 베면, 낮게 미끄러져 들어가 몸을 한 바퀴 틀며 솟구쳐 올려 벤다. 에테르 피해를 입힌다.",
    rows: (s) => [
      ["쓰는 때", `대시하는 중, 또는 끝난 뒤 ${sec(DASH.rush)} 안의 ${key("좌클릭")}`],
      ["피해", `${pct(RUSH.dmg[0])} ${el("ether")} 피해 · 강인도 −${RUSH.poise[0]}`],
      ["속성흔 모으기", s >= 2 ? `쓰는 순간 둘레 ${BOOST.sweep(2)}칸의 속성흔을 한꺼번에 끌어온다 <small>(치트리니타스부터)</small>` : `<small>치트리니타스부터: 쓰는 순간 둘레 ${BOOST.sweep(2)}칸의 속성흔을 한꺼번에 끌어온다</small>`],
      ["버스트 게이지", `+${GAIN.art}`],
    ],
  },
  {
    slot: "counter", ico: "counter", kind: "반격 스킬", name: "픽사티오", keys: ["우클릭", "좌클릭"], made: true,
    tags: [["ether", "에테르 피해"]],
    sum: "받아치거나 흘려 낸 뒤의 베기가 반격이 된다. 허리에서 뽑아 그으며 상대를 지나쳐 그 등 뒤에 선다. 에테르 피해를 입히고 상대를 잠깐 굳힌다.",
    rows: (s) => [
      ["쓰는 때", `받아치기(${key("우클릭")})나 흘리기(닿기 직전의 대시)에 성공한 뒤 ${sec(COUNTER.window)} 안의 ${key("좌클릭")}`],
      ["피해", `${pct(COUNTER.dmg[0])} ${el("ether")} 피해 · 강인도 −${COUNTER.poise[0]}`],
      ["지나가기", `상대의 뒤 ${COUNTER.past}칸에 선다. 지나온 길의 양옆 ${COUNTER.width}칸 안의 상대가 모두 맞는다. 뒤가 막혀 있거나 거기까지 ${COUNTER.through}칸이 넘으면 앞에서 벤다`],
      ["굳힘", `${by(s, 2, sec(BOOST.fix(0)), sec(BOOST.fix(2)))} 동안 움직이지 못한다`],
      ["버스트 게이지", `받아치기 +${GAIN.parry}, 흘리기 +${GAIN.dodge}, 반격 +${GAIN.art}`],
    ],
  },
  {
    slot: "fatal", ico: "fatal", kind: "치명 스킬", name: "카푸트 모르투움", keys: ["F"], made: true,
    tags: [["ether", "에테르 피해"]],
    sum: "강인도가 다해 흐트러진 상대에게만 쓴다. 단숨에 붙어 네 번 베며 큰 에테르 피해를 입힌다. 쓰는 동안은 맞지 않는다.",
    rows: (s) => [
      ["쓰는 때", `흐트러진 상대가 ${FATAL.range}칸 안에 있을 때 ${key("F")}`],
      ["피해", `${FATAL.dmg.map(pct).join(" + ")} ${el("ether")} 피해 <small>(흐트러진 상대라 모두 ${FOE.weak}배)</small>`],
      ["마무리", `마지막 타격이 흐트러짐을 끝낸다 (상대의 강인도가 다시 찬다)`],
      ["속성흔", s >= 3 ? `마지막 자리에 ${el("ether")}의 속성흔을 반드시 남긴다 <small>(루베도부터)</small>` : `<small>루베도부터: 마지막 자리에 에테르의 속성흔을 반드시 남긴다</small>`],
      ["버스트 게이지", `타격마다 +${GAIN.art}`],
    ],
  },
  {
    slot: "burst", ico: "burst", kind: "버스트", name: "프로이엑티오", keys: ["R"], made: true,
    tags: [["ether", "에테르 피해"], ["held", "지닌 속성으로 바뀜"]],
    sum: "게이지가 다 차면 쓴다. 정면으로 빛기둥이 세 번 솟고 크게 터져 큰 에테르 피해를 입힌다. 속성의 강화를 지니고 있으면 그 속성의 피해로 바뀌고 효과가 붙는다.",
    rows: (s) => [
      ["쓰는 때", `게이지 ${BURST.max}이 다 찼을 때 ${key("R")}. 쓰는 동안은 맞지 않는다`],
      ["피해", `${pct(BURST.dmg[0])} × ${BURST.dmg.length - 1} + ${pct(BURST.dmg[BURST.dmg.length - 1])} · 강인도 −${BURST.poise[0]} × ${BURST.dmg.length - 1}, −${BURST.poise[BURST.poise.length - 1]}`],
      ["범위", `정면 ${BURST.reach}칸`],
      ["터뜨리기", `마지막 폭발이 상대의 용해와 굳음을 터뜨려 하나에 ${by(s, 3, `+${Math.round(BOOST.pop(0) * 100)}%`, `+${Math.round(BOOST.pop(3) * 100)}%`)}. 용해는 터지며 사라진다`],
      ["속성", `강화를 지니고 있으면 마지막에 흡수한 속성의 피해가 된다. 없으면 ${el("ether")}다. 강화는 태우지 않는다`],
      [el("fire"), `마지막 폭발이 용해를 건다`],
      [el("water"), `디솔루티오와 트란스무타티오를 곧바로 다시 쓸 수 있다`],
      [el("air"), `${TRANS.far}칸 더 멀리 닿고, 대시가 다 찬다`],
      [el("earth"), `마지막 폭발이 ${sec(TRANS.hold)} 굳힌다`],
      ["게이지가 차는 양", `기본기 +${GAIN.hit}, 묵직한 타격 +${GAIN.heavy}, 스킬 +${GAIN.art}, 받아치기 +${GAIN.parry}, 흘리기 +${GAIN.dodge}, 속성흔 +${GAIN.absorb} (에테르 +${GAIN.ether}). 버스트 자신은 채우지 않는다`],
    ],
  },
  {
    slot: "skill2", ico: "skill2", kind: "스킬 2", name: "트란스무타티오", keys: ["G"], made: true,
    tags: [["held", "지닌 속성의 피해"]],
    sum: "지닌 속성의 강화를 모두 태워 참격의 파동을 내보낸다. 피해는 마지막에 흡수한 속성의 것이고(없으면 에테르), 태운 속성마다 더 세지고 효과가 붙는다.",
    rows: () => [
      ["피해", `${pct(TRANS.dmg[0])}, 태운 속성 하나에 ${up(1 + TRANS.per)}씩 <small>(다섯을 다 태우면 ${pct(TRANS.dmg[0] * (1 + TRANS.per * 5))})</small> · 강인도 −${TRANS.poise[0]}`],
      ["속성", `마지막에 흡수한 속성의 피해. 태울 강화가 없으면 ${el("ether")} 피해`],
      ["범위", `정면 ${TRANS.reach}칸까지 나가는 파동`],
      ["다시 쓰기", sec(TRANS.cool)],
      [el("fire"), `용해를 건다`],
      [el("water"), `디솔루티오를 곧바로 다시 쓸 수 있다`],
      [el("air"), `대시가 다 차고, 파동이 ${TRANS.far}칸 더 멀리 간다`],
      [el("earth"), `강인도를 ${TRANS.wear}배로 깎고 ${sec(TRANS.hold)} 굳힌다`],
      [el("ether"), `버스트 게이지 +${TRANS.ether}`],
      ["버스트 게이지", `+${GAIN.art}`],
    ],
  },
  {
    slot: "passive2", ico: "passive2", kind: "패시브", name: "마그눔 오푸스", keys: [], made: true,
    tags: [["held", "흡수한 속성의 피해"]],
    sum: "속성흔을 흡수하면 그 속성이 검에 깃든다. 강화가 이어지는 동안 기본기가 물리 대신 그 속성의 피해를 내고 더 아프다.",
    rows: () => [
      ["깃드는 때", `속성흔을 흡수한 순간부터 그 강화가 끝날 때까지 (${sec(TRACE.buff)}). 다른 속성을 흡수하면 그 속성으로 바뀐다`],
      ["기본기", `베기, 강공격, 내려찍기가 그 속성의 피해가 되고 +${Math.round(BOOST.infuse(3) * 100)}%`],
      ["무기 스킬", `솔베 에트 코아굴라의 피해도 그 속성이 된다`],
      ["속성흔", `깃든 속성으로 낸 피해는 속성흔을 남기지 않는다`],
    ],
  },
  {
    slot: "chain", ico: "chain", kind: "연계 스킬", name: "코니웅크티오", keys: ["1 ~ 4"], made: true,
    tags: [["held", "동료의 속성 + 지닌 속성"]],
    sum: "누군가 상대를 흐트러뜨린 직후에 교대해 들어오면, 옆에서 낮게 달려들어 두 줄을 엇갈리게 긋는다. 첫 줄은 나간 동료의 속성으로, 둘째 줄은 검에 깃든 속성(없으면 에테르)으로 벤다. 두 속성이 다르면 두 속성의 속성흔이 남고, 같으면 더 아프다.",
    rows: () => [
      ["첫 줄", `${pct(CHAIN.dmg[0])} · 나간 동료의 속성의 피해 <small>(르네가 나갔으면 ${el("earth")})</small>`],
      ["둘째 줄", `${pct(CHAIN.dmg[1])} · 마지막에 흡수한 속성의 피해. 지닌 강화가 없으면 ${el("ether")}`],
      ["두 속성이 다르면", `맞은 자리에 두 속성의 속성흔이 반드시 하나씩 남는다`],
      ["두 속성이 같으면", `그 속성의 강화가 다시 채워지고, 둘째 줄의 피해 +${Math.round(CHAIN.same * 100)}%`],
      ...chainRows("prima").filter(([a]) => a !== "피해"),
    ],
  },
  {
    slot: null, ico: "armskill", kind: "무기 스킬", name: "솔베 에트 코아굴라", keys: ["Alt", "우클릭"], made: true,
    tags: [["ether", "에테르 피해"], ["held", "깃든 속성으로 바뀜"]],
    sum: "무기 마테리아의 스킬. 칼날의 조각을 내쏘아 첫 상대에게 박고, 그동안은 검의 복제본으로 싸운다. 다시 누르면 조각이 돌아오며 길 위의 상대를 베고 박혀 있던 상대를 끌어온다. 피해는 든 사람의 속성이다 (프리마는 에테르).",
    rows: () => [...ARM_STEPS.flatMap((q) => q.rows().map(([a, b], k): [string, string] => [k === 0 ? `${q.name} · ${a}` : a, b])), ...ARM_COMMON()],
  },
];

/** 르네의 스킬. 숫자는 모두 임시다. 이름은 르노 드 몽토방의 이야기와 프랑스어에서 가져왔고, 사용자가 그대로 두기로 했다. */
const R = RENE, last = <T>(a: T[]): T => a[a.length - 1];
export const RENE_SKILLS: SkillText[] = [
  {
    slot: null, ico: "r-weapon", kind: "기본기", name: "베기 · 강공격 · 내려찍기", keys: ["좌클릭"], made: true,
    tags: [["phys", "물리 피해"]],
    sum: "대검으로 네 번, 느리고 무겁게 이어 벤다. 강공격은 누르고 있는 동안 힘을 모으고, 칼날이 번쩍이는 순간에 떼면 강인도를 더 깎는다. 모두 물리 피해다.",
    rows: () => [
      ["이어 베기", `${R.COMBO.map((b, k) => `${k + 1}타 ${b.dmg.map(pct).join(" + ")}`).join(" · ")} <small>(%는 공격력에 대한 비율)</small>`],
      ["강공격", `${key("Alt", "좌클릭")}을 누르고 있는 동안 모은다 (길어야 ${sec(R.HEAVY.hold)}). 떼면 크게 휩쓸어 ${pct(R.HEAVY.dmg[0])} · 강인도 −${R.HEAVY.poise[0]}`],
      ["때를 맞추면", `모으기 시작하고 ${sec(R.HEAVY.flash)} 뒤에 칼날이 번쩍인다. 그 앞뒤 ${sec(R.HEAVY.window)} 안에 떼면 피해가 ${R.HEAVY.exactDmg}배, 강인도를 깎는 양이 ${R.HEAVY.exact}배가 되고 균열을 둘 쌓는다`],
      ["버팀", `모으는 동안과, 무거운 수(이어 베기의 ${R.BRACE.from + 1}타부터, 강공격, 스킬 1, 무기 스킬, 연계 스킬)를 휘두르는 동안에는 가벼운 공격에 밀리지 않는다 (피해는 받는다). 내려치기에는 끊긴다`],
      ["내려찍기", `공중에서 ${key("좌클릭")} 둘레 ${PLUNGE.radius}칸에 ${pct(PLUNGE.dmg)} · 강인도 −${PLUNGE.poise}`],
      ["강인도", `이어 베기 ${R.COMBO.map((b) => b.poise.map((p) => `−${p}`).join(" ")).join(" · ")} <small>(훈련 기계의 강인도는 ${FOE.poise})</small>`],
      ["균열", `묵직한 타격(3타, 4타, 강공격, 내려찍기)이 균열을 하나 쌓는다`],
      ["버스트 게이지", `닿을 때마다 +${GAIN.hit}. 묵직한 타격은 +${GAIN.heavy}`],
    ],
  },
  {
    slot: "passive1", ico: "r-passive1", kind: "패시브", name: "피쉬르", keys: [], made: true,
    tags: [["earth", "흙 피해 (균열)"]],
    sum: "르네의 묵직한 타격과 스킬이 상대에게 균열을 쌓는다. 균열이 쌓인 상대는 강인도가 더 잘 깎이고, 흐트러지는 순간 균열이 터져 흙 피해를 주고 흐트러진 시간이 늘어난다.",
    rows: (s) => [
      ["쌓이는 것", `묵직한 타격과 스킬이 닿을 때마다 하나. 스킬 1과 때를 맞춘 강공격은 둘. 모두 ${CRACK.max}개까지`],
      ["버스트", `균열이 하나 쌓일 때마다 버스트의 게이지가 ${CRACK.gain.stack}, 하나 터질 때마다 ${CRACK.gain.pop} 찬다`],
      ["사라지는 때", `${by(s, 1, sec(RBOOST.life(0)), sec(RBOOST.life(1)))} 동안 더 쌓지 않으면 사라진다. 흐트러진 상대에게는 쌓이지 않는다`],
      ["강인도", `균열 하나에 강인도를 깎는 양 +${Math.round(CRACK.per * 100)}% <small>(다 쌓이면 +${Math.round(CRACK.per * CRACK.max * 100)}%. 누가 때려도 같다)</small>`],
      ["터짐", `상대가 흐트러지는 순간, 균열 하나에 ${pct(CRACK.burst)} ${el("earth")} 피해 <small>(르네의 공격력으로 센다. 누가 흐트러뜨려도 터진다. 이 피해로는 쓰러지지 않는다)</small>`],
      ["흐트러진 시간", `균열 하나에 +${sec(CRACK.stay)} <small>(본래 ${sec(FOE.broken)})</small>`],
      ["속성흔", `터진 자리에 ${el("earth")}의 속성흔이 남는다 <small>(속성흔은 프리마의 것이라, 프리마가 나와 있을 때만 보이고 프리마만 흡수한다)</small>`],
    ],
  },
  {
    slot: "skill1", ico: "r-skill1", kind: "스킬 1", name: "아플롱", keys: ["E"], made: true,
    tags: [["earth", "흙 피해"]],
    sum: "검을 곧게 세워 들었다가 한 점에 정확히 떨어뜨린다. 좁은 정면에 큰 흙 피해를 입히고 균열을 둘 쌓는다.",
    rows: () => [
      ["피해", `${pct(R.SKILL.dmg[0])} ${el("earth")} 피해 · 강인도 −${R.SKILL.poise[0]}`],
      ["범위", `정면 ${R.SKILL.reach}칸의 좁은 자리`],
      ["균열", `둘을 쌓는다`],
      ["다시 쓰기", sec(R.SKILL.cool)],
      ["버스트 게이지", `+${GAIN.art}`],
    ],
  },
  {
    slot: "dash", ico: "r-rush", kind: "대시 스킬", name: "에폴레", keys: ["Shift", "좌클릭"], made: true,
    tags: [["earth", "흙 피해"]],
    sum: "대시하는 중이나 직후에 베면, 갑옷을 두른 왼쪽 어깨로 들이받고 몸을 풀며 칼자루로 친다. 흙 피해를 입힌다.",
    rows: () => [
      ["쓰는 때", `대시하는 중, 또는 끝난 뒤 ${sec(DASH.rush)} 안의 ${key("좌클릭")}`],
      ["피해", `${R.RUSH.dmg.map(pct).join(" + ")} ${el("earth")} 피해 · 강인도 ${R.RUSH.poise.map((p) => `−${p}`).join(" ")}`],
      ["균열", `닿을 때마다 하나`],
      ["버스트 게이지", `타격마다 +${GAIN.art}`],
    ],
  },
  {
    slot: "counter", ico: "r-counter", kind: "반격 스킬", name: "리포스트", keys: ["우클릭", "좌클릭"], made: true,
    tags: [["earth", "흙 피해"]],
    sum: "받아치거나 흘려 낸 뒤의 베기가 반격이 된다. 세운 칼의 넓은 면으로 받아 낸 채 그대로 밀어 올려 친다. 흙 피해를 입히고 강인도를 크게 깎는다.",
    rows: () => [
      ["쓰는 때", `받아치기(${key("우클릭")})나 흘리기(닿기 직전의 대시)에 성공한 뒤 ${sec(R.COUNTER.window)} 안의 ${key("좌클릭")}`],
      ["피해", `${pct(R.COUNTER.dmg[0])} ${el("earth")} 피해 · 강인도 −${R.COUNTER.poise[0]}`],
      ["균열", `하나를 쌓는다`],
      ["버스트 게이지", `받아치기 +${GAIN.parry}, 흘리기 +${GAIN.dodge}, 반격 +${GAIN.art}`],
    ],
  },
  {
    slot: "fatal", ico: "r-fatal", kind: "치명 스킬", name: "쿠 드 그라스", keys: ["F"], made: true,
    tags: [["earth", "흙 피해"]],
    sum: "강인도가 다해 흐트러진 상대에게만 쓴다. 오른쪽 위에서, 왼쪽 위에서, 그리고 뛰어올라 한가운데로 세 번 무겁게 내리쳐 큰 흙 피해를 입힌다. 쓰는 동안은 맞지 않는다.",
    rows: (s) => [
      ["쓰는 때", `흐트러진 상대가 ${R.FATAL.range}칸 안에 있을 때 ${key("F")}`],
      ["피해", `${R.FATAL.dmg.map(pct).join(" + ")} ${el("earth")} 피해 <small>(흐트러진 상대라 모두 ${FOE.weak}배)</small>`],
      ["마무리", `마지막 타격이 흐트러짐을 끝낸다 (상대의 강인도가 다시 찬다)`],
      ["균열", s >= 3 ? `마무리한 상대에게 균열 ${RBOOST.coup(3)}개를 남긴다 <small>(루베도부터)</small>` : `<small>루베도부터: 마무리한 상대에게 균열 ${RBOOST.coup(3)}개를 남긴다</small>`],
      ["버스트 게이지", `타격마다 +${GAIN.art}`],
    ],
  },
  {
    slot: "burst", ico: "r-burst", kind: "버스트", name: "몽토방", keys: ["R"], made: true,
    tags: [["earth", "흙 피해"]],
    sum: "게이지가 다 차면 쓴다. 떠올랐다가 검을 땅에 자루까지 박는다. 둘레로 흙빛 기둥이 세 번 퍼져 솟고, 검을 뽑아 올리며 크게 터져 큰 흙 피해를 입힌다. 마지막에 남아 있는 균열을 모두 터뜨린다.",
    rows: () => [
      ["쓰는 때", `게이지 ${BURST.max}이 다 찼을 때 ${key("R")}. 쓰는 동안은 맞지 않는다`],
      ["피해", `${R.BURST.dmg.slice(0, -1).map(pct).join(" + ")} + ${pct(last(R.BURST.dmg))} ${el("earth")} 피해 · 강인도 ${R.BURST.poise.map((p) => `−${p}`).join(" ")}`],
      ["범위", `나를 가운데로 둘레 ${R.BURST.reach}칸`],
      ["균열 터뜨리기", `마지막 폭발이 상대에게 남은 균열을 모두 터뜨려, 하나에 +${Math.round(CRACK.pop * 100)}% <small>(다섯이면 +${Math.round(CRACK.pop * CRACK.max * 100)}%)</small>`],
      ["게이지가 차는 양", `기본기 +${GAIN.hit}, 묵직한 타격 +${GAIN.heavy}, 스킬 +${GAIN.art}, 받아치기 +${GAIN.parry}, 흘리기 +${GAIN.dodge}. 버스트 자신은 채우지 않는다. 게이지는 사람마다 따로 찬다`],
    ],
  },
  {
    slot: "skill2", ico: "r-skill2", kind: "스킬 2", name: "샤세", keys: ["G"], made: true,
    tags: [["earth", "흙 피해"]],
    sum: "검을 뒤로 내려 두고 발바닥으로 곧게 밀어 찬다. 르네의 기술 가운데 가장 빠르다. 피해는 작지만 상대를 멀리 밀어내고, 밀려가던 상대가 벽이나 상자나 다른 상대에 부딪히면 강인도를 더 깎고 굳힌다.",
    rows: (s) => [
      ["피해", `${pct(R.TRANS.dmg[0])} ${el("earth")} 피해 · 강인도 −${R.TRANS.poise[0]}`],
      ["빠르기", `누르고 ${sec(R.TRANS.hits[0])} 뒤에 닿는다. 신호가 뜬 뒤의 공격도 끊는다`],
      ["밀어내기", `찬 쪽으로 ${R.TRANS.push}칸 밀려간다`],
      ["방패", `차인 방패 기계는 ${sec(R.TRANS.open)} 동안 막지 못한다`],
      ["부딪히면", `밀려가다 벽, 상자, 다른 상대에 닿으면 강인도 −${R.TRANS.crash}, ${by(s, 2, sec(R.TRANS.hold), sec(R.TRANS.hold * RBOOST.crash(2)))} 굳음`],
      ["균열", `닿으면 하나, 부딪히면 하나 더`],
      ["다시 쓰기", sec(R.TRANS.cool)],
      ["이어 가기", `밀어낸 사이에 강공격을 모으거나(번쩍이기까지 ${sec(R.HEAVY.flash)}), 무기 스킬로 돌진한다 (${R.LANCE.lunge}칸)`],
      ["버스트 게이지", `+${GAIN.art}`],
    ],
  },
  {
    slot: "passive2", ico: "r-passive2", kind: "패시브", name: "마송", keys: [], made: true,
    tags: [],
    sum: "균열이 다 쌓인 상대를 향한 강공격은 모으지 않아도 된다. 누르는 순간 때를 맞춘 일격으로 나간다.",
    rows: () => [
      ["조건", `균열이 ${CRACK.max}개 쌓인 상대가 앞에 있을 때의 ${key("Alt", "좌클릭")}`],
      ["효과", `모으지 않고 곧바로 휩쓴다. 때를 맞춘 것으로 쳐서 강인도를 ${R.HEAVY.exact}배로 깎는다`],
    ],
  },
  {
    slot: "chain", ico: "r-chain", kind: "연계 스킬", name: "를레", keys: ["1 ~ 4"], made: true,
    tags: [["earth", "흙 피해"]],
    sum: "누군가 상대를 흐트러뜨린 직후에 교대해 들어오면, 옆에서 검을 끌며 달려들어 땅을 긁어 올려 치고, 그 기세로 떠올라 내리찍는다. 흙 피해를 입힌다.",
    rows: () => chainRows("rene"),
  },
  {
    slot: null, ico: "r-armskill", kind: "무기 스킬", name: "바야르", keys: ["Alt", "우클릭"], made: true,
    tags: [["earth", "흙 피해"]],
    sum: "대검 플랑베르주의 스킬. 검을 창처럼 옆구리에 끼고 멀리서 돌진해 꿰뚫고, 그대로 치켜올린다. 피해는 든 사람의 속성이다 (르네는 흙).",
    rows: () => [...LANCE_STEPS.flatMap((q) => q.rows()), ...LANCE_COMMON()],
  },
];

/** 대검 플랑베르주의 무기 스킬 (캐릭터 창의 무기 갈피). */
export const LANCE_STEPS: { name: string; sum: string; rows: () => [string, string][] }[] = [
  {
    name: "바야르",
    sum: "검을 창처럼 오른쪽 옆구리에 끼고 낮게 돌진해 꿰뚫고, 두 손으로 치켜올린다.",
    rows: () => [
      ["피해", `${R.LANCE.dmg.map(pct).join(" + ")} · 강인도 ${R.LANCE.poise.map((p) => `−${p}`).join(" ")}`],
      ["돌진", `${R.LANCE.lunge}칸까지 내달린다`],
      ["다시 쓰기", sec(R.LANCE.cool)],
    ],
  },
];
export const LANCE_COMMON = (): [string, string][] => [
  ["속성", `든 사람의 속성 (르네는 ${el("earth")})`],
  ["균열", `무기의 스킬이라 균열을 쌓지 않는다 <small>(균열은 르네의 것이다)</small>`],
  ["버스트 게이지", `타격마다 +${GAIN.art}`],
];

/** 화면에 적는 이름들 (캐릭터마다). 프리마의 이름은 고른 모습에 따라 리피르나 리프다. */
export interface Cast {
  /** 승급 단계마다 강해지는 것 (승급의 갈피에 적는다. 첫 칸은 비운다). */
  boosts: string[];
  name: string; role: string; skill1: string; skill2: string; burst: string; fatal: string; counter: string; rush: string; chain: string; skills: SkillText[];
  /** 무기: 이름, 갈래, 무기 스킬의 이름과 딱지와 설명 (캐릭터 창의 무기 갈피에 적는다). */
  arm: string; armKind: string; armSkill: string; armTags: [Tone, string][]; armNotes: [string, string]; armSteps: () => { name: string; sum: string; rows: () => [string, string][] }[]; armCommon: () => [string, string][];
}
export const CAST: Record<Who, Cast> = {
  prima: {
    boosts: ["", "용해가 1.5배 오래 가고, 속성흔을 더 멀리서 끌어온다", "수블리마티오가 둘레의 속성흔을 한꺼번에 흡수하고, 픽사티오가 두 배 오래 굳힌다", "카푸트 모르투움이 속성흔을 남기고, 프로이엑티오가 상태를 더 크게 터뜨리고, 흡수한 속성이 검에 깃든다"],
    name: "프리마", role: "프리마 · 에테르 · 롱소드 마테리아", skill1: "디솔루티오", skill2: "트란스무타티오", burst: "프로이엑티오", fatal: "카푸트 모르투움", counter: "픽사티오", rush: "수블리마티오", chain: "코니웅크티오", skills: SKILLS,
    arm: "마테리아", armKind: "롱소드 · 직검 · 프리마의 전용 무기", armSkill: "솔베 에트 코아굴라", armTags: [["ether", "에테르 피해"], ["held", "깃든 속성으로 바뀜"]],
    armNotes: ["무기 스킬은 무기에 달려 있다. 직검을 쓰는 누구든 이 무기를 들면 같은 스킬을 쓴다.", "피해의 속성은 든 사람의 속성이다 (프리마는 에테르). 검에 속성이 깃들어 있으면 그 속성이 된다."],
    armSteps: () => ARM_STEPS, armCommon: () => ARM_COMMON(),
  },
  rene: {
    boosts: ["", "균열이 1.5배 오래 남는다", "샤세로 부딪힌 상대가 두 배 오래 굳는다", "쿠 드 그라스가 마무리한 상대에게 균열 셋을 남기고, 균열이 다 쌓인 상대를 향한 강공격은 모으지 않는다"],
    name: "르네", role: "르네 드 몽토방 · 흙 · 대검 플랑베르주", skill1: "아플롱", skill2: "샤세", burst: "몽토방", fatal: "쿠 드 그라스", counter: "리포스트", rush: "에폴레", chain: "를레", skills: RENE_SKILLS,
    arm: "플랑베르주", armKind: "대검 · 르네의 전용 무기", armSkill: "바야르", armTags: [["earth", "흙 피해"]],
    armNotes: ["무기 스킬은 무기에 달려 있다. 대검을 쓰는 누구든 이 무기를 들면 같은 스킬을 쓴다.", "피해의 속성은 든 사람의 속성이다 (르네는 흙)."],
    armSteps: () => LANCE_STEPS, armCommon: () => LANCE_COMMON(),
  },
};

/** 무기 스킬의 세 단계 (캐릭터 창의 무기 갈피). */
export const ARM_STEPS: { name: string; sum: string; rows: () => [string, string][] }[] = [
  {
    name: "솔베",
    sum: "검을 내밀면 칼날이 조각으로 풀려 곧게 날아가, 앞의 첫 상대에게 박히며 피해를 입힌다. 맞은 상대가 없으면 그 끝의 바닥에 박힌다.",
    rows: () => [
      ["피해", `${pct(SOLVE.dmg[0])} · 강인도 −${SOLVE.poise[0]}`],
      ["범위", `보는 쪽으로 ${SOLVE.reach}칸. 길 위의 첫 상대 하나만 맞는다. 거의 정면에 있는 상대는 스스로 향한다`],
      ["다시 쓰기", `${sec(SOLVE.cool)} <small>(내쏜 순간부터 센다)</small>`],
    ],
  },
  {
    name: "복제",
    sum: `조각이 나가 있는 동안은 손에 맺은 검의 복제본으로 싸운다.`,
    rows: () => [
      ["길이", `조각이 나가 있는 ${sec(SOLVE.stay)}까지`],
      ["능력", `본래의 검과 같다 (피해도 닿는 거리도 달라지지 않는다)`],
    ],
  },
  {
    name: "코아굴라",
    sum: "다시 누르면 조각이 돌아오며 지나는 길의 상대를 모두 베고, 박혀 있던 상대를 끌어온다. 누르지 않으면 조각은 베지 않고 돌아온다.",
    rows: () => [
      ["피해", `${pct(COAGULA.dmg[0])} <small>(묵직한 타격)</small> · 강인도 −${COAGULA.poise[0]}`],
      ["범위", `조각이 박힌 자리에서 나에게 돌아오는 길, 양옆 ${COAGULA.width}칸`],
      ["끌어오기", `박혀 있던 상대가 ${COAGULA.pull}칸 끌려온다 (${COAGULA.keep}칸 앞에서 멈춘다)`],
    ],
  },
];
/** 무기 스킬의 세 단계에 두루 걸치는 것. */
export const ARM_COMMON = (): [string, string][] => [
  ["속성", `든 사람의 속성 (프리마는 ${el("ether")}). 검에 깃든 속성이 있으면 그 속성이고, 그때는 속성흔을 남기지 않는다`],
  ["버스트 게이지", `솔베와 코아굴라가 닿을 때마다 +${GAIN.art}`],
];

/** 피해의 갈래를 적은 딱지. */
export const tagsOf = (tags: [Tone, string][]): string => tags.map(([tone, text]) => `<span class="tag t-${tone}">${text}</span>`).join("");
/** 세부의 줄들. */
export const rowsOf = (rows: [string, string][]): string => (rows.length ? `<dl class="more">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>` : "");
