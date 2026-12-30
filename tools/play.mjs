// 훈련장을 열어 장면을 records/play/*.png로 찍는다. 화면이나 동작을 고치면 이걸 돌려 눈으로 확인한다.
//   node tools/play.mjs          전부
//   node tools/play.mjs combo    이름에 combo가 들어간 것만
// ?shot으로 열어 규칙을 한 틱씩 돌리며 찍는다. 동작은 이어지는 여러 장을 한 장에 모아서 본다 (왼쪽 위부터 차례로).

import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = "records/play", only = process.argv[2], scale = Number(process.env.SHOT_SCALE ?? 1);
const FWD = { mz: -1 }, HIT = { attack: true };
/** n틱마다 한 장씩 count장을 찍는다. */
const every = (n, count, input = {}) => Array.from({ length: count }, () => [n, input, true]);
/** 장면: 누구로, 어디서 어디를 보며(없으면 게임의 기본 카메라), 무엇을 차례로 누르고, 어느 틱 뒤에 찍는가. */
const SCENES = [
  { name: "stand-lifir", kind: "lifir", run: [[10, {}, true]] },
  { name: "stand-lif", kind: "lif", run: [[10, {}, true]] },
  { name: "front", kind: "lifir", look: [Math.PI, 0.2, 4], run: [[10, {}, true]] },
  { name: "walk", kind: "lifir", run: [[14, FWD], ...every(3, 4, FWD)] },
  { name: "run", kind: "lifir", look: [0.5, 0.3], run: [[14, { ...FWD, run: true }], ...every(2, 4, { ...FWD, run: true })] },
  // 다섯 번 이어 베기: 베기마다 한 장에 모은다. 게임의 카메라와 옆에서 본 것
  ...[["combo", undefined], ["side", [1.25, 0.16, 3.4]]].flatMap(([tag, look]) => [
    { name: `${tag}-1`, kind: "lifir", look, at: [0, 0.9], run: [[1, HIT], ...every(1, 9)] },
    { name: `${tag}-2`, kind: "lifir", look, at: [0, 0.9], run: [[1, HIT], [9, HIT], ...every(1, 9)] },
    { name: `${tag}-3`, kind: "lifir", look, at: [0, 0.9], run: [[1, HIT], [10, HIT], [11, HIT], [1, {}], ...every(2, 9)] },
    { name: `${tag}-4`, kind: "lifir", look, at: [0, 0.9], run: [[1, HIT], [10, HIT], [11, HIT], [19, HIT], [1, {}], ...every(2, 9)] },
    { name: `${tag}-5`, kind: "lifir", look, at: [0, 0.9], run: [[1, HIT], [10, HIT], [11, HIT], [19, HIT], [18, HIT], [2, {}], ...every(3, 12)] },
  ]),
  { name: "lif-combo", kind: "lif", look: [0.9, 0.22, 4.6], at: [0, 0.9], run: [[1, HIT], [4, HIT, true], [6, HIT, true], [6, HIT, true], [5, HIT, true], [8, HIT, true], [9, HIT, true], [10, HIT, true], [12, HIT, true], [6, HIT, true], [6, HIT, true], [4, {}, true], [3, {}, true]] },
  { name: "summon", kind: "lifir", look: [2.6, 0.15, 3.2], at: [4, 3], run: [[1, { parry: true }, true], ...every(1, 7)] },
  { name: "dismiss", kind: "lifir", look: [2.6, 0.15, 3.2], at: [4, 3], run: [[1, { parry: true }], [116, {}], ...every(2, 12)] },
  { name: "jump", kind: "lif", look: [0.7, 0.25], at: [4, 3], run: [[1, { jump: true, jumpHeld: true, ...FWD }, true], ...every(3, 7, { ...FWD, jumpHeld: true })] },
  // 낮은 상자를 딛고 높은 상자 위로: 뛰어올라 서고, 다시 뛰어 옆의 높은 상자에 선다
  { name: "crate-top", kind: "lifir", look: [0.5, 0.3, 5], at: [6, 7.4], run: [[1, { jump: true, jumpHeld: true, ...FWD }], [7, { ...FWD, jumpHeld: true }, true], [7, { ...FWD, jumpHeld: true }], [12, {}, true], [1, { jump: true, jumpHeld: true, mx: 1 }], [8, { mx: 1, jumpHeld: true }, true], [8, { mx: 1, jumpHeld: true }], [12, {}, true]] },
  { name: "plunge", kind: "lifir", look: [0.9, 0.22, 5], at: [0, 0.4], run: [[1, { jump: true, jumpHeld: true }], [9, { jumpHeld: true }], [1, HIT, true], ...every(2, 11)] },
  { name: "rush", kind: "lifir", look: [1.1, 0.18, 4.6], at: [0, 3.2], run: [[1, { dodge: true, ...FWD }], [3, FWD, true], [1, { ...HIT, ...FWD }, true], ...every(1, 12), ...every(3, 3)] },
  { name: "rush-back", kind: "lifir", look: [0, 0.24, 4.8], at: [0, 3.2], run: [[1, { dodge: true, ...FWD }], [3, FWD], [1, { ...HIT, ...FWD }, true], ...every(1, 12), ...every(3, 2)] },
  { name: "walk-armed", kind: "lifir", look: [1.3, 0.16, 3.6], at: [3, 4], run: [[1, { parry: true }], [14, {}], [20, FWD], ...every(4, 6, FWD)] },
  { name: "dash", kind: "lifir", look: [1.0, 0.2, 4.4], at: [3, 2], run: [[1, { dodge: true, ...FWD }, true], ...every(1, 5, FWD), ...every(2, 3, { ...FWD, run: true })] },
  { name: "backstep", kind: "lif", look: [1.0, 0.2, 4.4], at: [3, 2], run: [[1, { dodge: true }, true], ...every(2, 5)] },
  // 검을 든 채 달리기: 받아치기 자세로 검을 꺼낸 뒤 달린다
  { name: "run-armed", kind: "lifir", look: [1.3, 0.16, 3.6], at: [3, 4], run: [[1, { parry: true }], [14, {}], [16, { ...FWD, run: true }], ...every(2, 6, { ...FWD, run: true })] },
  { name: "run-back", kind: "lifir", look: [0, 0.2, 3.6], at: [3, 6], run: [[1, { parry: true }], [14, {}], [16, { ...FWD, run: true }], ...every(2, 6, { ...FWD, run: true })] },
  { name: "heavy", kind: "lifir", look: [1.2, 0.18, 4.6], at: [0, 1.6], run: [[1, { heavy: true }], [4, {}, true], [5, {}, true], [4, {}, true], ...every(1, 5), ...every(3, 4), ...every(5, 3)] },
  { name: "skill", kind: "lifir", look: [1.2, 0.18, 4.4], at: [0, 1.6], run: [[1, { skill: true }], [3, {}, true], [5, {}, true], [3, {}, true], ...every(1, 5), ...every(3, 4)] },
  // 디솔루티오로 훈련 기계를 용해시키고, 불의 속성흔이 남아 흡수되는 데까지
  { name: "melt", kind: "lifir", look: [0.2, 0.22, 4.8], at: [6.1, -2, -Math.PI / 2], foe: true, js: "g.world.hero.safe = 99999; g.world.foes[0].mode = 'stun'; g.world.foes[0].t = 0", run: () => [[1, { skill: true }], [12, {}, true], [3, {}, true], [6, {}, true], [20, {}, true], [30, {}, true], [30, {}, true], [20, { mz: 1 }, true], [20, {}, true], [30, {}, true]] },
  { name: "emitters", kind: "lif", look: [Math.PI / 2, 0.3, 5.5], at: [-5, 0, Math.PI / 2], run: [[200, {}, true], [30, { mx: -1 }, true], [20, { mx: -1, mz: -1 }, true]] },
  { name: "lock", kind: "lifir", lock: 2, at: [1, 2], run: [[30, {}, true]] },
  { name: "crate", kind: "lifir", look: [0.6, 0.35, 5], at: [-4, 4], run: [[40, { mx: -1, mz: 0.55, run: true }, true]] },
  // 훈련 기계: 가만히 서서 맞기, 받아치고 반격하기, 대시로 흘리기. run은 닿는 틱까지 남은 틱을 받아 차례를 만든다
  { name: "foe-hit", kind: "lifir", look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], foe: true, run: (left) => [[left - 12, {}, true], [5, {}, true], [4, {}, true], [2, {}, true], [1, {}, true], [3, {}, true], [3, {}, true], [5, {}, true], [8, {}, true]] },
  { name: "foe-parry", kind: "lifir", look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], foe: true, run: (left) => [[left - 5, {}, true], [1, { parry: true }], [2, {}, true], [2, {}, true], [1, {}, true], [4, {}, true], [5, {}, true], [5, HIT, true], [5, HIT, true], [6, HIT, true], [8, HIT, true], [10, HIT, true]] },
  // 받아친 뒤의 반격 스킬, 강인도를 다 깎아 흐트러뜨린 뒤의 치명 스킬
  { name: "foe-counter", kind: "lifir", look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], foe: true, run: (left) => [[left - 5, {}], [1, { parry: true }], [6, {}, true], [8, {}], [1, HIT, true], ...every(1, 8), ...every(2, 6), ...every(3, 4)] },
  { name: "foe-counter-back", kind: "lifir", look: [-1.57, 0.3, 5.6], at: [6.1, -2, -Math.PI / 2], foe: true, run: (left) => [[left - 5, {}], [1, { parry: true }], [14, {}], [1, HIT, true], ...every(1, 8), ...every(2, 6), ...every(3, 4)] },
  { name: "foe-counter-front", kind: "lifir", look: [1.57, 0.24, 5.2], at: [6.1, -2, -Math.PI / 2], foe: true, run: (left) => [[left - 5, {}], [1, { parry: true }], [14, {}], [1, HIT, true], ...every(1, 8), ...every(2, 6), ...every(3, 4)] },
  { name: "foe-fatal", kind: "lifir", look: [0.25, 0.2, 5.2], at: [6.1, -2, -Math.PI / 2], foe: true, js: "g.world.foes[0].poise = 5; g.world.hero.safe = 999", run: () => [[1, HIT], [14, {}, true], [1, { fatal: true }], [3, {}, true], ...every(3, 4), ...every(4, 9), ...every(8, 3)] },
  { name: "foe-dodge", kind: "lif", look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], foe: true, run: (left) => [[left - 3, {}, true], [1, { dodge: true, mz: 1 }, true], [2, { mz: 1 }, true], [2, { mz: 1 }, true], [3, { mz: 1 }, true], [5, {}, true]] },
  // 성장의 창: 처음과, 루베도 60레벨. 그리고 레벨에 따른 피해의 숫자
  { name: "grow-1", kind: "lifir", js: "g.grow(1, 0, 1); g.panel()", run: [[2, {}, true]] },
  { name: "grow-60", kind: "lifir", js: "g.grow(60, 3, 60); g.panel()", run: [[2, {}, true]] },
  { name: "numbers", kind: "lifir", look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], js: "g.grow(30, 0, 1); g.world.hero.safe = 99999; g.world.foes[0].mode = 'stun'; g.world.foes[0].hold = 999", run: [[6, HIT], [1, HIT, true]] },
  // 마그눔 오푸스: 루베도에서 불의 속성흔을 흡수한 채 벤다. 궤적과 숫자가 불의 색이다
  { name: "infuse", kind: "lifir", look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], js: "g.grow(60, 3, 60); Object.assign(g.world.hero, { safe: 99999, infuse: 'fire' }); g.world.hero.buffs.fire = 9999; g.world.foes[0].mode = 'stun'; g.world.foes[0].hold = 999", run: [[1, HIT], [3, HIT, true], [2, HIT, true], [2, HIT, true], [4, HIT, true], [3, HIT, true], [3, HIT, true]] },
  // 스킬2 트란스무타티오: 불과 공기를 지닌 채 쓴다. 파동이 불의 색으로 날아가고 용해가 걸린다
  { name: "trans", kind: "lifir", look: [0, 0.2, 5.6], at: [4.6, -2, -Math.PI / 2], js: "Object.assign(g.world.hero.buffs, { fire: 300, air: 300 }); Object.assign(g.world.hero, { infuse: 'fire', safe: 99999 }); g.world.foes[0].mode = 'stun'; g.world.foes[0].hold = 999", run: [[1, { skill2: true }], [4, {}, true], [5, {}, true], [3, {}, true], [1, {}, true], [1, {}, true], [8, {}, true], [1, {}, true], [2, {}, true], [3, {}, true]] },
  { name: "trans-back", kind: "lifir", look: [-1.57, 0.26, 5.0], at: [4.6, -2, -Math.PI / 2], js: "Object.assign(g.world.hero.buffs, { fire: 300, air: 300 }); Object.assign(g.world.hero, { infuse: 'fire', safe: 99999 }); g.world.foes[0].mode = 'stun'; g.world.foes[0].hold = 999", run: [[1, { skill2: true }], [2, {}, true], [2, {}, true], [2, {}, true], [2, {}, true], [2, {}, true], [1, {}, true], [1, {}, true], [1, {}, true], [8, {}, true], [2, {}, true], [6, {}, true]] },
  // 버스트 프로이엑티오: 용해가 걸린 기계에게. 모으고, 찌르고, 세 번 솟구치고, 터진다
  { name: "solve", kind: "lifir", look: [0.12, 0.2, 6.2], at: [4.4, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; Object.assign(g.world.hero, { safe: 99999 }); Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 })", run: [[1, { weapon: true }], [5, {}, true], [4, {}, true], [1, {}, true], [1, {}, true], [3, {}, true], [3, {}, true], [4, {}, true], [4, {}, true], [5, {}, true], [8, {}, true], [20, {}, true], [1, { weapon: true }], [3, {}, true], [3, {}, true], [2, {}, true], [1, {}, true], [1, {}, true], [2, {}, true], [4, {}, true], [8, {}, true], [16, {}, true]] },
  { name: "replica", kind: "lifir", look: [0.9, 0.14, 2.9], at: [4.4, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; Object.assign(g.world.hero, { safe: 99999 }); Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 })", run: [[1, { weapon: true }], [6, {}, true], [3, {}, true], [3, {}, true], [4, {}, true], [1, {}, true], [1, {}, true], [1, {}, true], [1, {}, true], [1, {}, true], [2, {}, true], [2, {}, true], [3, {}, true], [8, {}, true], [20, { mz: 1 }, true], [1, { weapon: true }], [4, {}, true], [2, {}, true], [2, {}, true], [2, {}, true], [3, {}, true]] },
  { name: "replica-back", kind: "lifir", look: [-1.2, 0.2, 3.4], at: [4.4, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; Object.assign(g.world.hero, { safe: 99999 }); Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 })", run: [[1, { weapon: true }], [9, {}, true], [3, {}, true], [4, {}, true], [1, {}, true], [1, {}, true], [1, {}, true], [1, {}, true], [1, {}, true], [2, {}, true], [2, {}, true], [3, {}, true]] },
  { name: "solve-fire", kind: "lifir", look: [0.12, 0.2, 6.2], at: [4.4, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; Object.assign(g.world.hero, { safe: 99999, infuse: 'fire' }); g.world.hero.buffs.fire = 900; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 })", run: [[1, { weapon: true }], [10, {}, true], [3, {}, true], [14, {}, true], [20, {}, true], [1, { weapon: true }], [6, {}, true], [3, {}, true], [3, {}, true], [10, {}, true]] },
  { name: "burst", kind: "lifir", look: [0, 0.2, 6.4], at: [4.4, -2, -Math.PI / 2], js: "Object.assign(g.world.hero, { burst: 100, safe: 99999 }); Object.assign(g.world.foes[0], { mode: 'stun', hold: 999, melt: 400, burn: 490 })", run: [[1, { burst: true }], [14, {}, true], [8, {}, true], [8, {}, true], [5, {}, true], [1, {}, true], [4, {}, true], [4, {}, true], [8, {}, true], [5, {}, true], [1, {}, true], [4, {}, true], [8, {}, true], [16, {}, true], [14, {}, true]] },
  { name: "burst-fire", kind: "lifir", look: [0, 0.2, 6.4], at: [4.4, -2, -Math.PI / 2], js: "Object.assign(g.world.hero, { burst: 100, safe: 99999, infuse: 'fire' }); g.world.hero.buffs.fire = 600; Object.assign(g.world.foes[0], { mode: 'stun', hold: 999, melt: 400, burn: 490 })", run: [[1, { burst: true }], [14, {}, true], [8, {}, true], [8, {}, true], [5, {}, true], [1, {}, true], [4, {}, true], [4, {}, true], [8, {}, true], [5, {}, true], [1, {}, true], [4, {}, true], [8, {}, true], [16, {}, true], [14, {}, true]] },
  { name: "burst-earth", kind: "lifir", look: [0, 0.2, 6.4], at: [4.4, -2, -Math.PI / 2], js: "Object.assign(g.world.hero, { burst: 100, safe: 99999, infuse: 'earth' }); g.world.hero.buffs.earth = 600; Object.assign(g.world.foes[0], { mode: 'stun', hold: 999, melt: 400, burn: 490 })", run: [[1, { burst: true }], [14, {}, true], [8, {}, true], [8, {}, true], [5, {}, true], [1, {}, true], [4, {}, true], [4, {}, true], [8, {}, true], [5, {}, true], [1, {}, true], [4, {}, true], [8, {}, true], [16, {}, true], [14, {}, true]] },
  { name: "burst-air", kind: "lifir", look: [0, 0.2, 6.4], at: [4.4, -2, -Math.PI / 2], js: "Object.assign(g.world.hero, { burst: 100, safe: 99999, infuse: 'air' }); g.world.hero.buffs.air = 600; Object.assign(g.world.foes[0], { mode: 'stun', hold: 999, melt: 400, burn: 490 })", run: [[1, { burst: true }], [14, {}, true], [8, {}, true], [8, {}, true], [5, {}, true], [1, {}, true], [4, {}, true], [4, {}, true], [8, {}, true], [5, {}, true], [1, {}, true], [4, {}, true], [8, {}, true], [16, {}, true], [14, {}, true]] },
  // 쓰러졌다가 일어난다
  { name: "down", kind: "lifir", look: [0, 0.18, 4.6], at: [6.1, -2, -Math.PI / 2], foe: true, js: "g.world.hero.hp = 1", run: (left) => [[left - 1, {}], [2, {}, true], [4, {}, true], [4, {}, true], [4, {}, true], [8, {}, true], [34, {}, true], [8, {}, true], [8, {}, true], [8, {}, true]] },
  // 기둥 앞에 서도 카메라가 기둥 속으로 들어가지 않는다
  { name: "camera", kind: "lifir", at: [4.667, 9.3, 0], run: [[2, {}, true]] },
  { name: "camera-side", kind: "lifir", look: [Math.PI / 2, 0.26, 5.4], at: [3.3, 10.45, 0], run: [[2, {}, true]] },
  // 본부 지구: 훈련동 앞에서 시작해 시각을 바꿔 가며 본다. look은 [방향, 내려다보는 각도, 거리]
  { name: "district-start", kind: "lifir", js: "g.go('district'); g.clock(10)", run: [[2, {}, true]] },
  { name: "district-noon", kind: "lifir", look: [0.5, 0.3, 9], js: "g.go('district', 0, -1, 0); g.clock(13)", run: [[2, {}, true]] },
  { name: "district-dusk", kind: "lifir", look: [1.57, 0.2, 9], js: "g.go('district', 38, 24.3, 1.57); g.clock(18.4)", run: [[2, {}, true]] },
  { name: "district-night", kind: "lifir", look: [-1.57, 0.2, 8], js: "g.go('district', 9, 24.3, -1.57); g.clock(22)", run: [[2, {}, true]] },
  { name: "district-dawn", kind: "lifir", look: [2.6, 0.18, 9], js: "g.go('district', 0, -18, 0); g.clock(6.3)", run: [[2, {}, true]] },
  { name: "district-over", kind: "lifir", look: [0, 1.1, 88], js: "g.go('district', 0, 6, 0); g.clock(11)", run: [[2, {}, true]] },
  { name: "district-gate", kind: "lifir", look: [Math.PI, 0.18, 10], js: "g.go('district', 0, 29, Math.PI); g.clock(15.5)", run: [[2, {}, true]] },
  { name: "district-command", kind: "lifir", look: [0, 0.14, 11], js: "g.go('district', 0, -13, 0); g.clock(9)", run: [[30, { mz: -1 }, true]] },
  { name: "district-road", kind: "lifir", look: [1.57, 0.25, 10], js: "g.go('district', -20, 7, 1.57); g.clock(14)", run: [[2, {}, true]] },
  { name: "district-dorms", kind: "lifir", look: [Math.PI, 0.2, 9], js: "g.go('district', -24.25, 15, Math.PI); g.clock(16.5)", run: [[2, {}, true]] },
  { name: "hall-exit", kind: "lifir", look: [Math.PI, 0.2, 5.4], at: [0, 8.6, Math.PI], run: [[2, {}, true]] },
  { name: "wide", kind: "lif", look: [0.9, 0.5, 7], at: [3, 3], run: [[6, {}, true]] },
  // ---- 르네 (교대로 불러 낸다). 화면의 표시, 이어 베기, 모으는 강공격, 스킬, 균열, 교대
  { name: "rene-stand", kind: "lifir", js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; ", run: [[20, {}, true]] },
  { name: "rene-combo", kind: "lifir", look: [1.1, 0.18, 4.8], at: [0, 1.2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; ", run: [[1, HIT], ...every(5, 24, HIT)] },
  { name: "rene-combo-back", kind: "lifir", look: [0, 0.24, 5], at: [0, 1.2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; ", run: [[1, HIT], ...every(5, 24, HIT)] },
  { name: "rene-heavy", kind: "lifir", look: [1.1, 0.18, 4.8], at: [0, 1.6], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; ", run: [[1, { heavy: true, heavyHeld: true }], ...every(6, 4, { heavyHeld: true }), ...every(2, 8), ...every(4, 3)] },
  { name: "rene-charge", kind: "lifir", at: [0, 1.6], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; ", run: [[1, { heavy: true, heavyHeld: true }], [23, { heavyHeld: true }, true]] },
  { name: "rene-skill", kind: "lifir", look: [0.25, 0.2, 5.4], at: [5.6, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 })", run: [[1, { skill: true }], ...every(4, 5), ...every(2, 4), ...every(5, 3)] },
  // 스킬 2 밀어차기: 트인 데서 밀어내기, 벽 앞에서 차서 부딪히게 하기. 무기 스킬 바야르 (돌진)
  // 여러 대의 기계: 한 대만 치고 나머지는 둘레에서 기다린다. 방패 기계는 가벼운 베기를 앞에서 막는다
  { name: "pack", kind: "lifir", hud: true, pack: ["sword", "sword", "shield"], look: [-0.9, 0.42, 7.5], at: [4.6, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999", run: [[30, {}], ...every(22, 7)] },
  { name: "pack-four", kind: "lifir", hud: true, pack: ["sword", "sword", "sword", "shield"], look: [-0.5, 0.55, 8.5], at: [4.6, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999", run: [[60, {}], ...every(30, 5)] },
  { name: "pack-edge", kind: "lifir", hud: true, pack: ["sword", "sword", "shield"], look: [Math.PI / 2, 0.3, 1.7], at: [4.6, -2, Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999", foe: true, run: (left) => [[Math.max(1, left - 10), {}, true], ...every(3, 5)] },
  { name: "shield-block", kind: "lifir", hud: true, pack: ["shield"], look: [0.5, 0.24, 5.2], at: [6.0, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'chase', rest: 9999, yaw: Math.PI / 2 })", run: [[1, { attack: true }], ...every(3, 3), [1, { attack: true }], ...every(3, 3)] },
  { name: "shield-attack", kind: "lifir", pack: ["shield"], look: [0.9, 0.24, 5.2], at: [6.0, -2, -Math.PI / 2], foe: true, hud: true, js: "g.world.dummies.length = 0; g.world.hero.safe = 99999", run: (left) => [[Math.max(1, left - 14), {}, true], ...every(4, 8)] },
  // 르네의 조정: 밀어차기에 방패가 열린다 (머리 위에 "방패 열림"), 그 뒤의 베기는 막히지 않는다
  { name: "rene-open", kind: "lifir", hud: true, pack: ["shield"], look: [0.5, 0.24, 5.2], at: [6.0, -2, -Math.PI / 2], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999", js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'chase', rest: 9999, yaw: Math.PI / 2 })", run: [[1, { skill2: true }], [8, {}, true], [14, {}, true], [20, { mx: 1 }, true], [1, { attack: true }], [10, {}, true], [4, {}, true], [8, {}, true]] },
  // 점검에서 고친 것: 전투 중의 문 안내, 과제 중의 캐릭터 창(과제 포기), 모으는 중의 버팀, 구역을 벗어나 돌아가는 기계
  { name: "fix-door-busy", kind: "lifir", look: [Math.PI, 0.25, 4.6], at: [0, 9.6, Math.PI], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { x: 2.6, z: 8.4, mode: 'chase', rest: 9999, keen: 9999 })", run: [[4, {}, true]] },
  { name: "fix-quit", kind: "lifir", js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; g.trial().then(() => { g.panel(); g.tab('lab') })", run: [[6, {}, true]] },
  { name: "fix-brace", kind: "lifir", hud: true, look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999", foe: true, js: "g.world.foes[0].kind = 0", run: (left) => [[1, { heavy: true, heavyHeld: true }], [Math.max(1, left - 3), { heavyHeld: true }, true], [2, { heavyHeld: true }, true], [2, { heavyHeld: true }, true], [3, { heavyHeld: true }, true], [4, { heavyHeld: true }, true], [6, { heavyHeld: true }, true]] },
  { name: "fix-den", kind: "lifir", hud: true, pack: ["sword", "shield", "gun"], look: [-1.2, 0.6, 12], at: [-5, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; g.world.foes.forEach((f, k) => Object.assign(f, { x: 1 + k * 1.2, z: -3 + k, mode: 'chase', rest: 9999 }))", run: [[2, {}, true], ...every(40, 5)] },
  // 훈련 과제: 단말 앞, 첫 차례가 나오는 장면, 진행 표시, 결과 창 (이긴 것과 진 것)
  { name: "trial-terminal", kind: "lifir", look: [0.5 + Math.PI, 0.25, 4.2], at: [4.17, 8.11, 0.5 + Math.PI], run: [[4, {}, true]] },
  { name: "trial-start", kind: "lifir", look: [-1.1, 0.4, 8], at: [3.5, -1, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; g.trial()", run: [[20, {}, true]] },
  { name: "trial-run", kind: "lifir", look: [-1.1, 0.4, 8], at: [3.5, -1, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; g.trial().then(() => { g.world.trial.wave = 1; g.world.trial.gap = 1; g.world.trial.state = 'gap'; g.world.trial.t = 1830 })", run: [[90, {}], [60, {}, true]] },
  { name: "trial-won", kind: "lifir", look: [-1.1, 0.4, 8], at: [3.5, -1, -Math.PI / 2], js: "g.world.dummies.length = 0; g.trial().then(() => { Object.assign(g.world.trial, { wave: 2, t: 4712, taken: 1834, parries: 6, dodges: 3, chains: 2, best: 5210, downs: 5 }); g.world.foes.forEach((f) => Object.assign(f, { hp: 0, mode: 'down', t: 0 })) })", run: [[30, {}], [10, {}, true]] },
  { name: "trial-lost", kind: "lifir", look: [-1.1, 0.4, 8], at: [3.5, -1, -Math.PI / 2], js: "g.world.dummies.length = 0; g.trial().then(() => { Object.assign(g.world.trial, { wave: 1, t: 2260, taken: 4898, parries: 1, best: 1447, downs: 2 }); g.world.hero.hp = 1; g.world.hero.safe = 0 })", run: [[30, {}], [600, {}, true]] },
  // 사격 기계: 겨누고 쏘는 것, 받아쳐서 되돌려 보내는 것, 다른 기계와 섞인 것
  { name: "gun-shot", kind: "lifir", hud: true, pack: ["gun"], look: [0.5, 0.3, 7.5], at: [1.6, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999", foe: true, run: (left) => [[Math.max(1, left - 18), {}, true], [6, {}, true], [6, {}, true], [5, {}, true], [2, {}, true], [3, {}, true], [3, {}, true], [3, {}, true], [4, {}, true]] },
  { name: "gun-parry", kind: "lifir", hud: true, pack: ["gun"], look: [0.5, 0.3, 7.5], at: [1.6, -2, -Math.PI / 2], js: "g.world.dummies.length = 0", foe: true, run: (left) => [[left + 8, {}, true], [1, { parry: true }], [3, {}, true], [1, {}, true], [2, {}, true], [3, {}, true], [3, {}, true], [3, {}, true], [4, {}, true], [8, {}, true]] },
  { name: "gun-pack", kind: "lifir", hud: true, pack: ["sword", "shield", "gun"], look: [-0.9, 0.45, 8.5], at: [4.6, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999", run: [[40, {}], ...every(20, 8)] },
  { name: "rene-kick", kind: "lifir", look: [0.1, 0.2, 6.2], at: [5.9, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 }); Object.assign(g.world.foes[0], { mode: 'idle', rest: 9999 })", run: [[1, { skill2: true }], ...every(2, 9), ...every(4, 3)] },
  { name: "rene-kick-side", kind: "lifir", look: [1.3, 0.14, 4.4], at: [5.9, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 }); Object.assign(g.world.foes[0], { mode: 'idle', rest: 9999 })", run: [[1, { skill2: true }], ...every(1, 9), ...every(3, 3)] },
  { name: "rene-kick-wall", kind: "lifir", look: [0.1, 0.22, 6.4], at: [10.4, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 }); Object.assign(g.world.foes[0], { x: 12.0, z: -2, mode: 'idle', rest: 9999 })", run: [[1, { skill2: true }], ...every(2, 9), ...every(4, 3)] },
  { name: "rene-lance", kind: "lifir", look: [0.12, 0.22, 6.6], at: [2.6, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 })", run: [[1, { weapon: true }], ...every(4, 12)] },
  { name: "rene-arm-sheet", kind: "lifir", js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.panel(); g.tab('arm')", run: [[2, {}, true]] },
  { name: "rene-burst", kind: "lifir", look: [0.2, 0.24, 6.8], at: [5.4, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 }); g.world.hero.burst = 100; Object.assign(g.world.foes[0], { crack: 4, crackT: 9999 })", run: [[1, { burst: true }], ...every(8, 12)] },
  { name: "rene-rush", kind: "lifir", look: [0.3, 0.2, 5.4], at: [4.2, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 })", run: [[1, { dodge: true, mx: 1 }], [3, { mx: 1 }], [1, { ...HIT, mx: 1 }, true], ...every(2, 11)] },
  // 균열을 넷 쌓아 둔 기계의 강인도를 다 깎는다: 흐트러지며 균열이 터지고, 치명 스킬로 잇는다
  { name: "rene-fatal", kind: "lifir", look: [0.25, 0.22, 5.6], at: [5.8, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'idle', rest: 9999, poise: 5, crack: 4, crackT: 9999 })", run: [[1, HIT], [9, HIT, true], [2, {}, true], [3, {}, true], [1, { fatal: true }], ...every(7, 12)] },
  // 르네의 대검 몸놀림 (검을 든 채): 받아치기와 반격, 맞음, 쓰러졌다 일어나기, 내려찍기, 대시, 물러나기, 뛰어올랐다 내려서기, 검 거두기
  { name: "rene-parry", kind: "lifir", look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999", foe: true, run: (left) => [[left - 5, {}, true], [1, { parry: true }], [2, {}, true], [2, {}, true], [1, {}, true], [4, {}, true], [5, {}, true], [5, HIT, true], [5, HIT, true], [6, HIT, true], [8, HIT, true], [10, HIT, true]] },
  { name: "rene-hurt", kind: "lifir", look: [0, 0.18, 4.4], at: [6.1, -2, -Math.PI / 2], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999", foe: true, run: (left) => [[left - 2, {}, true], [2, {}, true], [2, {}, true], [2, {}, true], [2, {}, true], [3, {}, true], [3, {}, true], [4, {}, true], [8, {}, true]] },
  { name: "rene-down", kind: "lifir", look: [0, 0.18, 4.6], at: [6.1, -2, -Math.PI / 2], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999; g.world.hero.hp = 1", foe: true, run: (left) => [[left - 1, {}], [2, {}, true], [4, {}, true], [4, {}, true], [4, {}, true], [8, {}, true], [30, {}, true], [8, {}, true], [7, {}, true], [6, {}, true]] },
  { name: "rene-plunge", kind: "lifir", look: [0.9, 0.22, 5], at: [0, 0.4], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999", run: [[1, { jump: true, jumpHeld: true }], [9, { jumpHeld: true }], [1, HIT, true], ...every(2, 11)] },
  { name: "rene-dash", kind: "lifir", look: [1.0, 0.2, 4.4], at: [3, 2], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999", run: [[1, { dodge: true, ...FWD }, true], ...every(1, 5, FWD), ...every(2, 3, { ...FWD, run: true })] },
  { name: "rene-backstep", kind: "lifir", look: [1.0, 0.2, 4.4], at: [3, 2], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999", run: [[1, { dodge: true }, true], ...every(2, 5)] },
  { name: "rene-jump", kind: "lifir", look: [0.7, 0.25], at: [4, 3], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.hero.armed = 9999", run: [[1, { jump: true, jumpHeld: true, ...FWD }, true], ...every(3, 8, { ...FWD, jumpHeld: true })] },
  { name: "rene-dismiss", kind: "lifir", look: [2.6, 0.15, 3.2], at: [4, 3], pre: "g.step(1, { swap: 2 }); g.world.swapCool = 0", run: [[1, { parry: true }], [116, {}], ...every(2, 12)] },
  // 균열의 표식과 터지는 순간: 몸에 금이 쌓인 것(셋, 가득)과, 흐트러지며 바위와 돌 조각으로 터지는 것
  { name: "rene-crackmark", kind: "lifir", hud: true, pack: ["sword", "shield"], look: [-0.9, 0.3, 4.2], at: [6.2, -2.4, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; g.world.foes.forEach((f, k) => Object.assign(f, { x: 7.6 + k * 1.3, z: -2.2 - k * 0.9, mode: 'chase', rest: 9999, yaw: Math.PI / 2, crack: k ? 5 : 3, crackT: 9999 }))", run: [[2, {}, true], [8, {}, true], [1, { skill: true }], ...every(4, 7)] },
  { name: "rene-cracks", kind: "lifir", at: [5.6, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'stun', hold: 9999 }); Object.assign(g.world.foes[0], { mode: 'idle', rest: 9999 }); g.lock(0)", run: [[1, { skill: true }], [22, {}], [1, { heavy: true }], [30, {}, true]] },
  // 프리마가 흐트러뜨린 직후에 르네를 부른다: 연계 스킬로 들어온다
  { name: "swap-chain", kind: "lifir", look: [0.25, 0.22, 5.6], at: [6.0, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'idle', rest: 9999, poise: 5 })", run: [[1, HIT], [8, HIT, true], [1, { swap: 2 }, true], [8, {}, true], [7, {}, true], ...every(3, 10), ...every(5, 3)] },
  // 르네가 흐트러뜨린 직후에 프리마를 부른다: 프리마의 연계 스킬
  { name: "swap-chain-prima", kind: "lifir", look: [0.25, 0.22, 5.6], at: [6.0, -2, -Math.PI / 2], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'idle', rest: 9999, poise: 5 })", run: [[1, HIT], [16, {}, true], [1, { swap: 1 }, true], [8, {}, true], [7, {}, true], ...every(2, 8), ...every(4, 3)] },
  // 게임의 카메라로 본 연계: 띠가 지나가고 르네가 옆에서 달려든다
  { name: "swap-chain-cam", kind: "lifir", at: [6.0, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'idle', rest: 9999, poise: 5, crack: 3, crackT: 9999 })", run: [[1, HIT], [10, {}], [1, { swap: 2 }], [3, {}, true]] },
  { name: "swap-chain-hud", kind: "lifir", at: [6.0, -2, -Math.PI / 2], js: "g.world.dummies.length = 0; g.world.hero.safe = 99999; Object.assign(g.world.foes[0], { mode: 'idle', rest: 9999, poise: 5 })", run: [[1, HIT], [14, {}, true]] },
  // 기계의 공격이 닿기 직전에 르네를 부른다: 받아치며 들어온다
  { name: "swap-guard", kind: "lifir", look: [0, 0.18, 4.8], at: [6.1, -2, -Math.PI / 2], foe: true, run: (left) => [[left - 6, {}, true], [3, {}, true], [1, { swap: 2 }, true], [1, {}, true], [1, {}, true], [2, {}, true], [4, {}, true], [1, HIT], [8, {}, true], [8, {}, true]] },
  // 르네의 스킬 그림을 크게 늘어놓고 본다 (위는 네 배, 아래는 화면에서 쓰는 크기)
  { name: "rene-icons", kind: "lifir", js: "const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99;background:#141a28;display:flex;flex-wrap:wrap;gap:22px;padding:40px;align-content:flex-start'; d.innerHTML = ['weapon','passive1','skill1','skill2','rush','counter','fatal','burst','passive2','chain','armskill'].map((n) => `<canvas class=\"ico\" data-ico=\"r-${n}\" data-em=\"9\" style=\"background:#0c1220;outline:1px solid #2a3550\"></canvas>`).join('') + ['weapon','passive1','skill1','skill2','rush','counter','fatal','burst','passive2','chain','armskill'].map((n) => `<canvas class=\"ico\" data-ico=\"r-${n}\" data-em=\"3\" style=\"background:#0c1220\"></canvas>`).join(''); document.body.append(d); dispatchEvent(new Event('resize'))", run: [[2, {}, true]] },
  { name: "rene-sheet", kind: "lifir", js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; g.panel()", run: [[2, {}, true]] },
  { name: "rene-run", kind: "lifir", look: [1.3, 0.16, 4], at: [3, 4], js: "g.step(1, { swap: 2 }); g.world.swapCool = 0; ", run: [[16, { ...FWD, run: true }], ...every(2, 6, { ...FWD, run: true })] },
];

const server = await createServer({ server: { port: Number(process.env.SHOT_PORT ?? 4190), strictPort: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
mkdirSync(OUT, { recursive: true });
try {
  for (const s of SCENES) {
    if (only && !s.name.includes(only)) continue;
    const shots = s.foe ? 9 : s.run.filter((r) => r[2]).length, cols = shots > 1 ? 3 : 1, W = shots > 1 ? 640 : 1280, H = (W * 9) / 16;
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale });
    page.on("pageerror", (e) => console.log("페이지 오류:", String(e).slice(0, 300)));
    page.on("console", (m) => m.type() === "error" && console.log("콘솔:", m.text().slice(0, 300)));
    await page.goto(server.resolvedUrls.local[0] + "?shot");
    await page.waitForFunction(() => window.__game);
    await page.evaluate(() => window.__game.ready);
    await page.evaluate(({ kind, at }) => { const g = window.__game; if (at) Object.assign(g.world.hero, { x: at[0], z: at[1], yaw: at[2] ?? 0 }); g.pick(kind); }, { kind: s.kind, at: s.at });
    if (s.pre) await page.evaluate((code) => { const g = window.__game; eval(code); }, s.pre);
    if (s.pack) await page.evaluate((sorts) => window.__game.foes(sorts), s.pack);
    if (s.foe) s.run = s.run(await page.evaluate(() => window.__game.untilFoe()));
    if (s.js) await page.evaluate((code) => { const g = window.__game; eval(code); }, s.js);
    if (s.lock !== undefined) await page.evaluate((k) => window.__game.lock(k), s.lock);
    if (shots > 1) await page.addStyleTag({ content: s.hud ? "#hud > *:not(#foebars):not(#edges):not(#pops) { display: none !important }" : "#hud { display: none }" });
    const frames = [];
    for (const [n, input, snap] of s.run) {
      await page.evaluate(([n, input]) => window.__game.step(n, input), [n, input]);
      if (!snap) continue;
      await page.evaluate((look) => window.__game.look(...(look ?? [])), s.look);
      frames.push((await page.screenshot()).toString("base64"));
    }
    const path = `${OUT}/${s.name}.png`;
    if (frames.length === 1) await page.screenshot({ path });
    else {
      // 이어지는 장면을 한 장에 모은다
      const rows = Math.ceil(frames.length / cols), sheet = await browser.newPage({ viewport: { width: cols * 660, height: Math.ceil(rows * 660 * 9 / 16) } });
      await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},660px);background:#111">${frames.map((f) => `<img src="data:image/png;base64,${f}" style="width:660px;display:block">`).join("")}</body>`);
      await sheet.screenshot({ path });
      await sheet.close();
    }
    console.log(path);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
