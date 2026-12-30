// 성장: 레벨, 승급, 능력치, 승급으로 열리고 강해지는 것. 구조는 docs/character/structure.md에 있다.
// 숫자는 임시다 (사용자가 "적절히"라고 맡겼다).

import type { Who, World } from "./types";

/** 승급의 단계. 처음은 니그레도이고, 단계마다 최대 레벨이 10씩 오른다. */
export const STAGES = [
  { id: "nigredo", name: "니그레도", cap: 30 },
  { id: "albedo", name: "알베도", cap: 40 },
  { id: "citrinitas", name: "치트리니타스", cap: 50 },
  { id: "rubedo", name: "루베도", cap: 60 },
] as const;
export const MAX_LEVEL = 60;
/** 스킬의 자리가 열리는 단계. */
/** 르네의 승급이 강하게 하는 것: 균열이 남는 틱(알베도), 밀어차기로 부딪힌 상대가 굳는 시간의 배수(치트리니타스), 치명 스킬의 마지막 타격이 남기는 균열(루베도). */
export const RBOOST = {
  life: (stage: number) => (stage >= 1 ? 540 : 360),
  crash: (stage: number) => (stage >= 2 ? 2 : 1),
  coup: (stage: number) => (stage >= 3 ? 3 : 0),
};
export const UNLOCK = { passive1: 0, skill1: 0, dash: 0, fatal: 0, counter: 0, chain: 0, burst: 1, skill2: 2, passive2: 3 } as const;
export const unlocked = (stage: number, slot: keyof typeof UNLOCK): boolean => stage >= UNLOCK[slot];

export interface Stats { hp: number; atk: number; def: number }
/** 1레벨의 능력치. 프리마와 훈련 기계. */
export const PRIMA: Stats = { hp: 1000, atk: 100, def: 60 };
export const SPARBOT: Stats = { hp: 3600, atk: 100, def: 150 };
/** 레벨 하나에 처음 값의 5%, 승급 하나에 8%가 오른다 (60레벨 루베도에서 처음의 4.9배쯤). */
export const grown = (base: Stats, level: number, stage = 0): Stats => {
  const k = (1 + 0.05 * (level - 1)) * (1 + 0.08 * stage);
  return { hp: Math.round(base.hp * k), atk: Math.round(base.atk * k), def: Math.round(base.def * k) };
};
/** 공격력은 캐릭터의 몫과 무기의 몫으로 나뉜다. 둘 다 같은 레벨과 단계면 합이 나누기 전과 같다 (60레벨 루베도에 60레벨 3차 승급의 무기면 490). */
export const ARM_SHARE = 0.4;
/** 무기의 승급: 단계마다 최대 레벨만 오른다 (캐릭터와 같은 30, 40, 50, 60). 새로 열리는 것은 없다. */
export const ARM_STAGES = ["처음", "1차 승급", "2차 승급", "3차 승급"] as const;
export const armCap = (stage: number): number => STAGES[Math.max(0, Math.min(STAGES.length - 1, stage))].cap;
/** 무기 마테리아가 더하는 공격력. */
export const armAtk = (level: number, stage: number): number => grown({ hp: 0, atk: PRIMA.atk * ARM_SHARE, def: 0 }, level, stage).atk;
/** 1레벨의 능력치 (캐릭터마다). 르네는 프리마보다 단단하고 공격력이 조금 낮다 (임시). */
export const BASE: Record<Who, Stats> = { prima: PRIMA, rene: { hp: 1150, atk: 94, def: 76 } };
/** 나와 있는 캐릭터의 능력치 (who를 주면 그 캐릭터의 것). 레벨과 무기의 성장은 지금은 팀이 함께 쓴다. */
export const heroStats = (w: World, who: Who = w.hero?.who ?? "prima"): Stats => {
  const base = BASE[who], s = grown({ ...base, atk: base.atk * (1 - ARM_SHARE) }, w.grow.level, w.grow.stage), arm = w.arms?.[who] ?? { level: 1, stage: 0 };
  return { ...s, atk: s.atk + armAtk(arm.level, arm.stage) };
};
export const foeStats = (level: number): Stats => grown(SPARBOT, level);
/** 방어력이 막아 내는 비율. 때리는 쪽의 레벨이 높을수록 같은 방어력이 덜 막는다: 레벨이 같으면 막는 비율이 레벨과 상관없이 같다
 *  (그러지 않으면 둘 다 자랄수록 싸움이 끝없이 길어진다). 1레벨끼리는 방어력 300이 절반을 막는다. */
export const guard = (def: number, level = 1): number => def / (def + 300 * (1 + 0.05 * (level - 1)));
/** 공격의 세기(공격력의 10분의 몇)와 공격력, 상대의 방어력, 때리는 쪽의 레벨로 피해를 셈한다. */
export const damage = (power: number, atk: number, def: number, more = 1, level = 1): number => Math.max(1, Math.round(((power * atk) / 10) * (1 - guard(def, level)) * more));

/** 다음 레벨까지 필요한 경험치, 훈련 기계를 쓰러뜨려 얻는 경험치. */
export const xpNeed = (level: number): number => Math.round(40 * level ** 1.5);
export const xpFor = (foeLevel: number): number => Math.round(60 + 30 * foeLevel ** 1.35);

/** 승급으로 강해지는 것 (프리마). 알베도: 용해가 오래 가고 속성흔을 멀리서 끌어온다. 치트리니타스: 수블리마티오가 둘레의 속성흔을 한꺼번에 흡수하고, 픽사티오가 오래 굳힌다.
 *  루베도: 카푸트 모르투움이 속성흔을 남기고, 마그눔 오푸스(패시브2)가 열려 흡수한 속성이 검에 깃든다. */
export const BOOST = {
  melt: (stage: number) => (stage >= 1 ? 1.5 : 1),
  pull: (stage: number) => (stage >= 1 ? 4.2 : 2.6),
  sweep: (stage: number) => (stage >= 2 ? 4 : 0),
  fix: (stage: number) => (stage >= 2 ? 50 : 24),
  residue: (stage: number) => stage >= 3,
  /** 프로이엑티오가 상대에게 걸린 상태 하나를 터뜨릴 때 더하는 피해의 비율. 루베도에서 는다. */
  pop: (stage: number) => (stage >= 3 ? 0.6 : 0.4),
  /** 검에 깃든 속성이 기본기에 더하는 피해의 비율. */
  infuse: (stage: number) => (stage >= 3 ? 0.25 : 0),
};
