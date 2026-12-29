// 스킬의 설명. 요약(sum)은 늘 보이고, 세부(rows)는 Shift를 누르고 있는 동안 보인다.
// 세부의 숫자는 규칙(src/sim/rules.ts, growth.ts)에서 읽어 적는다. 손으로 옮겨 적으면 규칙을 고칠 때 어긋난다.

import { BOOST, STAGES, UNLOCK } from "./sim/growth";
import { BUFF, BURST, COAGULA, COMBO, COUNTER, DASH, FATAL, FOE, HEAVY, MELT, PLUNGE, RUSH, SKILL, SOLVE, TRACE, TRANS } from "./sim/rules";
import { TICK_HZ, type Element } from "./sim/types";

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
    slot: "chain", ico: "chain", kind: "연계 스킬", name: "코니웅크티오", keys: [], made: false,
    tags: [],
    sum: "교대하며 잇는 스킬. 두 번째 캐릭터와 함께 만든다.",
    rows: () => [],
  },
  {
    slot: null, ico: "armskill", kind: "무기 스킬", name: "솔베 에트 코아굴라", keys: ["Alt", "우클릭"], made: true,
    tags: [["ether", "에테르 피해"], ["held", "깃든 속성으로 바뀜"]],
    sum: "무기 마테리아의 스킬. 칼날의 조각을 내쏘아 첫 상대에게 박고, 그동안은 검의 복제본으로 싸운다. 다시 누르면 조각이 돌아오며 길 위의 상대를 베고 박혀 있던 상대를 끌어온다. 피해는 든 사람의 속성이다 (프리마는 에테르).",
    rows: () => [...ARM_STEPS.flatMap((q) => q.rows().map(([a, b], k): [string, string] => [k === 0 ? `${q.name} · ${a}` : a, b])), ...ARM_COMMON()],
  },
];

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
