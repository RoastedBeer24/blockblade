// 캐릭터의 소개 영상을 찍는다. 게임을 ?shot으로 열어 규칙을 한 틱씩 돌리며 한 장씩 찍고, ffmpeg으로 묶는다.
//   node tools/intro.mjs rene                 르네의 영상 전부 (1920x1080, 60장/초) → records/intro/rene-intro.mp4
//   node tools/intro.mjs prima                프리마의 영상 (리프가 주인공이고, 처음과 끝에만 리피르가 함께 선다) → records/intro/prima-intro.mp4
//   node tools/intro.mjs rene burst,end       그 이름의 컷만 → records/intro/rene-burst,end.mp4
//   INTRO_DRAFT=1 node tools/intro.mjs rene   초안: 960x540, 30장/초. 컷마다 이어지는 장면 열다섯 장을 모아 세 컷씩 한 장에 남긴다 (records/intro/sheet-<누구>-<컷+컷+컷>.png)
//                                             초안에는 잔상을 넣지 않는다 (INTRO_BLUR=1이면 넣는다)
// 빛과 번짐은 영상에만 얹는다 (src/film.ts). 허수아비는 치우고, 기계는 굳히지 않고 살아 있는 채로 맞게 한다.
// 카메라는 컷마다 따로 놓는다 (게임의 카메라가 아니다). 위아래의 검은 띠와 글은 영상에만 얹는다.
// 느린 장면은 틱 사이를 더 잘게 나눠 그려서 만든다 (speed 0.5면 한 틱을 두 배의 장으로 그린다).
// 찍는 동안에는 src를 고치지 않는다 (새로 읽지는 않게 해 두었지만, 고친 것이 영상에 반만 들어간다).

import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const DRAFT = !!process.env.INTRO_DRAFT, WHO = process.argv[2] === "prima" ? "prima" : "rene", only = ["prima", "rene"].includes(process.argv[2]) ? process.argv[3] : process.argv[2];
/** 글과 줄의 빛깔: 르네는 호박빛, 프리마는 에테르의 하늘빛. */
const TINT = WHO === "rene" ? { hot: "#ffd9a0", mid: "#d99a4e", ink: "#1c1206" } : { hot: "#8cecff", mid: "#4aa8d8", ink: "#06131c" };
const W = DRAFT ? 960 : 1920, H = DRAFT ? 540 : 1080, FPS = DRAFT ? 30 : 60, OUT = "records/intro", TMP = `${OUT}/frames-${process.argv[2] === "prima" ? "prima" : "rene"}`;

// ---- 카메라를 놓는 데 쓰는 것들
const lerp = (a, b, u) => a + (b - a) * u, mix = (a, b, u) => a.map((v, k) => lerp(v, b[k], u));
const clamp = (u) => Math.max(0, Math.min(1, u)), ease = (u) => ((u = clamp(u)), u * u * (3 - 2 * u)), out = (u) => 1 - (1 - clamp(u)) ** 3;
/** (cx, cz)를 가운데로 각도 a(0이면 +Z 쪽), 거리 r, 높이 y에 선 자리. */
const ring = (cx, cz, a, r, y) => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
/** 주인공이 보는 쪽을 앞으로 한 자리: 앞으로 f, 오른쪽으로 r, 높이 y. */
const rel = (h, f, r, y) => [h.x - Math.sin(h.yaw) * f + Math.cos(h.yaw) * r, y, h.z - Math.cos(h.yaw) * f - Math.sin(h.yaw) * r];
/** 싸우는 두 사람을 잇는 줄을 기준으로 놓는 카메라.
 *  ang: 0이면 주인공의 등 뒤, π/2면 옆(+면 북쪽 벽과 깃발이, -면 남쪽 문이 배경), π에 가까우면 상대의 어깨 너머로 주인공의 얼굴을 본다.
 *  d: 거리, y: 높이. bias: 보는 점이 주인공(0)과 상대(1) 사이 어디인가. ty: 보는 점의 높이. */
const duo = (h, f, ang, d, y, { bias = 0.5, ty = 0.85, fov = 36, side = 0 } = {}) => {
  const ax = Math.atan2(f.x - h.x, f.z - h.z), cx = lerp(h.x, f.x, bias) + Math.cos(ax) * side, cz = lerp(h.z, f.z, bias) - Math.sin(ax) * side, a = ax + Math.PI + ang;
  return { p: [cx + Math.sin(a) * d, y, cz + Math.cos(a) * d], t: [cx, ty, cz], fov };
};

// ---- 글: 이름 카드, 스킬의 딱지, 끝 카드. at은 컷 안에서 보이는 때 [나타남, 사라짐] (초). ico는 스킬의 그림 (src/art/ui/icons.ts)
const label = (ico, kind, name, note, at) => ({ id: "label", at, ico, html: `<div><small>${kind}</small><b>${name}</b>${note ? `<span>${note}</span>` : ""}</div>` });
const NAME_P = { id: "name", html: `<small>위그드라실</small><b>프리마</b><em>리프</em><i></i><p><span class="el">에테르</span><span>롱소드 · 마테리아</span></p>` };
const END_P = { id: "end", html: `<b>프리마</b><em>리프 · 리피르</em><i></i><small>blockblade <span>가제</span></small>` };
const NAME = { id: "name", html: `<small>위그드라실 · 샤를마뉴 분대</small><b>르네</b><em>르네 드 몽토방</em><i></i><p><span class="el">흙</span><span>대검 · 플랑베르주</span></p>` };
const END = { id: "end", html: `<b>르네</b><em>르네 드 몽토방</em><i></i><small>blockblade <span>가제</span></small>` };

// ---- 자리: 훈련장. 허수아비는 치우고, 빛은 싸우는 자리에만 떨어진다 (src/film.ts)
// 기계는 굳혀 두지 않는다: 칼을 들고 주인공을 보며 서 있다가, 맞으면 휘청이고 밀려난다. 먼저 휘두르지는 않는다 (rest를 길게 둔다).
// 훈련 구역(DEN) 밖에서도 돌아가지 않게 keen을 길게 준다.
const STAND = { x: -2.6, z: 1.5, yaw: Math.PI };
const fresh = (more = "") => `for (const q of w.foes) Object.assign(q, { mode: 'chase', t: 0, rest: 99999, hold: 0, hp: g.fullHp(q), poise: g.fullPoise(q), calm: 999, crack: 0, crackT: 0, melt: 0, flinch: 0, keen: 99999, steady: 0, open: 0, kick: 0, slide: 0 }); w.bolts.length = 0; ${more}`;
const FOE = fresh();
const place = (x, z, yaw) => `Object.assign(h, { x: ${x}, z: ${z}, yaw: ${yaw}, y: 0, vy: 0, air: false, mode: 'free', t: 0, combo: 0, queued: false, speed: 0, cool: 0, cool2: 0, cool3: 0, safe: 99999, armed: 9999, hp: g.fullHero() });`;
const foeAt = (x, z, k = 0, yaw = Math.PI / 2) => `Object.assign(w.foes[${k}], { x: ${x}, z: ${z}, homeX: ${x}, homeZ: ${z}, yaw: ${yaw} });`;
/** 기계를 멀리 치워 둔다 (선 모습만 찍는 컷). */
const AWAY = `await g.foes(["sword"]); ${foeAt(11, -8)} w.foes[0].mode = 'idle'; w.bolts.length = 0;`;
const ONE = `if (w.foes.length !== 1 || w.foes[0].sort !== "sword") await g.foes(["sword"]);`;
const HIT = { attack: true };
const E = -Math.PI / 2; // 동쪽(+X)을 본다

/** 컷: 찍기 전에 돌리는 코드(setup), 차례(beats: [틱, 입력, 빠르기]), 카메라(cam), 글(text), 기계의 체력 띠와 피해 숫자를 보일지(hud),
 *  잔상을 넣을지(blur), 앞 컷에서 번쩍이며 넘어올지(flash. 기본은 넘어온다). 카메라가 돌려주는 cut이 바뀌면 그 자리로 곧바로 옮긴다 (아니면 부드럽게 따라간다). */
const RENE = [
  {
    name: "intro", fadeIn: 0.9, flash: false,
    setup: `${AWAY} ${place(STAND.x, STAND.z, STAND.yaw)} h.armed = 0;`,
    beats: [[78, {}, 1], [1, { parry: true }, 1], [60, {}, 1]],
    // 등 뒤 낮은 곳에서 시작해 오른쪽으로 돌아 얼굴 앞에 선다
    cam: ({ u, h }) => {
      // (르네의 키는 1.1칸쯤이고 얼굴은 0.88칸 높이에 있다)
      const a = lerp(0.3, Math.PI - 0.45, ease(u * 1.05)), r = lerp(1.7, 2.3, ease(u)), y = lerp(0.3, 0.82, ease(u));
      return { p: ring(h.x, h.z, a + Math.PI, r, y), t: [h.x, lerp(0.7, 0.62, ease(u)), h.z], fov: 34 };
    },
  },
  {
    name: "name", flash: false, keep: true,
    setup: `h.armed = 9999; h.safe = 99999;`,
    beats: [[70, {}, 0.5]],
    // 얼굴 앞의 조금 옆에서, 르네를 화면 오른쪽에 두고 천천히 다가간다
    cam: ({ u, h }) => ({ p: rel(h, lerp(2.1, 1.9, u), lerp(0.75, 0.6, u), 0.86), t: rel(h, 0, 0.62, 0.7), fov: 30 }),
    text: [{ ...NAME, at: [0.35, 4.3] }],
  },
  {
    name: "combo", hud: true,
    setup: `${ONE} ${foeAt(-1.4, 0.5)} ${FOE} ${place(-3.4, 0.5, E)}`,
    // (4타가 시작되기 전에 단추를 뗀다. 누르고 있으면 4타 뒤에 다시 1타로 이어진다. 느려지는 것은 닿기 직전까지이고, 닿는 순간은 제 빠르기다)
    beats: [[14, {}, 1], [58, HIT, 1], [15, {}, 1], [6, {}, 0.25], [50, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.mode === "attack" ? Math.min(2, Math.max(0, h.combo - 1)) : 0);
      // 등 뒤 옆에서 가까이 (1타, 2타) → 기계의 어깨 너머로 르네의 얼굴과 휘두르는 대검 (3타) → 옆의 낮은 곳에서 내리찍는 것을 올려다보며 (4타)
      if (mem.cut === 0) return { cut: 0, ...duo(h, f, 1.05, 3.1 - time * 0.12, 0.95, { ty: 0.8, fov: 38 }) };
      if (mem.cut === 1) return { cut: 1, ...duo(h, f, 2.55, 2.9, 0.8, { bias: 0.35, ty: 0.85, fov: 38 }) };
      return { cut: 2, ...duo(h, f, 1.8, 2.7, 0.42, { ty: 0.9, fov: 40 }) };
    },
    text: [label("r-weapon", "기본기", "이어 베기", "대검으로 네 번, 느리고 무겁게", [0.5, 4.6])],
  },
  {
    name: "heavy", hud: true,
    setup: `${ONE} ${foeAt(-1.4, 0.5)} ${FOE} ${place(-3.6, 0.5, E)}`,
    beats: [[8, {}, 1], [1, { heavy: true, heavyHeld: true }, 1], [17, { heavyHeld: true }, 1], [7, { heavyHeld: true }, 0.25], [8, {}, 0.5], [3, {}, 0.25], [52, {}, 1]],
    // 모으는 동안은 끌어 둔 칼 쪽에서 가까이, 풀면 기계의 옆 낮은 곳에서 휩쓰는 것을 본다
    cam: ({ time, h, f, mem }) => {
      mem.cut ||= h.mode === "attack" ? 1 : 0;
      if (!mem.cut) return { cut: 0, p: rel(h, lerp(1.5, 1.2, time / 1.85), lerp(2.3, 2.0, time / 1.85), 0.5), t: rel(h, -0.45, 0.1, 0.52), fov: 40 };
      return { cut: 1, ...duo(h, f, 2.05, 2.7, 0.55, { bias: 0.4, ty: 0.85, fov: 38 }) };
    },
    text: [label("r-weapon", "강공격", "모으기", "칼날이 번쩍이는 순간에 떼면 피해와 강인도 피해가 는다", [0.3, 4.6])],
  },
  {
    name: "skill1", hud: true,
    setup: `${ONE} ${foeAt(-1.4, 0.5)} ${FOE} ${place(-3.2, 0.5, E)}`,
    beats: [[6, {}, 1], [1, { skill: true }, 1], [8, {}, 1], [8, {}, 0.5], [46, {}, 1]],
    // 기계의 어깨 너머로 르네의 얼굴을 본다
    cam: ({ u, h, f }) => duo(h, f, lerp(2.45, 2.6, u), lerp(3.0, 2.7, u), 0.95, { bias: 0.4, ty: 0.85, fov: 36 }),
    text: [label("r-skill1", "스킬 1", "아플롱", "한 점에 떨어뜨린다 · 균열 둘", [0.3, 3.4])],
  },
  {
    name: "crack", hud: true,
    // 균열이 넷 쌓인 기계: 내려찍기로 다섯을 채우며 흐트러뜨리면 한꺼번에 터진다
    setup: `${ONE} ${foeAt(-1.4, 0.5)} ${FOE} Object.assign(w.foes[0], { crack: 4, crackT: 9999, poise: 10 }); ${place(-3.3, 0.5, E)}`,
    beats: [[18, {}, 1], [1, { jump: true, jumpHeld: true, mx: 1 }, 1], [9, { jumpHeld: true, mx: 1 }, 1], [1, HIT, 1], [5, {}, 1], [6, {}, 0.25], [56, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      mem.cut ||= h.y > 0.15 || h.mode === "plunge" ? 1 : 0;
      // 금이 간 기계를 가까이에서 → 뛰어올라 내려찍는 르네를 기계의 뒤 낮은 곳에서 올려다본다
      if (!mem.cut) return { cut: 0, pan: 0, p: [f.x + 1.0 - time * 0.2, 0.8, f.z + 1.5], t: [f.x - 0.1, 0.7, f.z], fov: 34 };
      return { cut: 1, ...duo(h, f, 2.2, 2.9, 0.4, { bias: 0.55, ty: 0.85 + h.y * 0.45, fov: 42 }) };
    },
    text: [label("r-passive1", "패시브", "피쉬르", "쌓인 균열은 흐트러지는 순간 한꺼번에 터진다", [0.3, 4.4])],
  },
  {
    name: "kick", hud: true,
    // 오른쪽 벽을 등진 기계를 걷어찬다: 밀려가 벽에 부딪히고 굳는다
    setup: `${ONE} ${foeAt(11.2, 0.5)} ${FOE} ${place(9.6, 0.5, E)}`,
    beats: [[10, {}, 1], [1, { skill2: true }, 1], [3, {}, 1], [3, {}, 0.5], [6, {}, 1], [6, {}, 0.5], [40, {}, 1]],
    // 르네의 등 뒤 옆 낮은 곳에서: 걷어차는 다리와, 벽까지 밀려가는 기계가 한 화면에 든다
    cam: ({ u, h }) => ({ p: [h.x - lerp(1.5, 1.2, u), 0.75, h.z + lerp(2.5, 2.2, u)], t: [h.x + 1.9, 0.75, h.z], fov: 40 }),
    text: [label("r-skill2", "스킬 2", "샤세", "걷어차 밀어낸다 · 벽에 부딪히면 굳는다", [0.3, 3.0])],
  },
  {
    name: "open", hud: true, tags: true,
    // 방패 기계: 앞에서 치면 막힌다 → 걷어차 방패를 연다 → 달려가 앞에서 내리친다
    setup: `await g.foes(["shield"]); ${foeAt(-1.2, 0.5)} ${FOE} ${place(-3.0, 0.5, E)}`,
    beats: [[10, {}, 1], [1, HIT, 1], [24, {}, 1], [1, { skill2: true }, 1], [30, {}, 1], [10, { mx: 1, run: true }, 1], [1, { skill: true }, 1], [9, {}, 1], [7, {}, 0.5], [50, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "skill" && h.mode === "attack" ? 2 : h.move === "trans" && h.mode === "attack" ? 1 : 0);
      // 방패에 막히는 것을 옆에서 → 걷어차 밀어내는 것을 넓게 → 열린 방패의 앞에서 내리치는 것을 기계의 뒤에서
      if (mem.cut === 0) return { cut: 0, ...duo(h, f, 1.3, 2.9, 0.85, { ty: 0.8, fov: 38 }) };
      if (mem.cut === 1) return { cut: 1, p: [h.x - 1.4, 0.8, h.z + 2.3], t: [h.x + 2.1, 0.75, h.z], fov: 42 };
      return { cut: 2, ...duo(h, f, 2.5, 2.8, 0.7, { bias: 0.45, ty: 0.9, fov: 38 }) };
    },
    text: [label("r-skill2", "스킬 2", "샤세", "방패를 걷어차면 열린다 · 열린 동안은 앞에서도 막지 못한다", [0.3, 5.4])],
  },
  {
    name: "lance", hud: true, blur: true,
    setup: `${ONE} ${foeAt(0.2, 0.5)} ${FOE} ${place(-5.6, 0.5, E)}`,
    beats: [[8, {}, 1], [1, { weapon: true }, 1], [14, {}, 1], [8, {}, 0.5], [40, {}, 1]],
    // 돌진해 오는 것을 기계의 옆 낮은 곳에서 마주 본다
    cam: ({ u, time, h, f, mem }) => {
      mem.cut ||= h.move === "lance" && h.mode === "attack" && h.t >= 7 ? 1 : 0;
      // 검을 창처럼 끼는 르네를 앞의 낮은 곳에서 가까이 → 돌진해 오는 것을 기계의 옆 낮은 곳에서 마주 본다
      if (!mem.cut) return { cut: 0, p: [h.x + 2.1 - time * 0.3, 0.55, h.z + 1.5], t: [h.x + 0.1, 0.78, h.z], fov: 38 };
      return { cut: 1, p: [f.x + lerp(1.5, 1.1, u), 0.6, f.z + lerp(2.2, 1.9, u)], t: [lerp(h.x, f.x, 0.6), 0.85, h.z], fov: 42 };
    },
    text: [label("r-armskill", "무기 스킬 · 플랑베르주", "바야르", "창처럼 끼고 돌진해 꿰뚫는다", [0.3, 3.0])],
  },
  {
    name: "rush", hud: true, blur: true,
    setup: `${ONE} ${foeAt(-0.6, 0.5)} ${FOE} ${place(-5.4, 0.5, E)}`,
    beats: [[8, {}, 1], [1, { dodge: true, mx: 1 }, 1], [5, { mx: 1 }, 1], [1, { attack: true, mx: 1 }, 1], [3, {}, 1], [10, {}, 0.5], [36, {}, 1]],
    // 대시부터 어깨로 받고 칼자루로 치는 데까지, 옆에서 가까이 따라간다
    cam: ({ h }) => ({ p: [h.x + 0.5, 0.8, h.z + 2.7], t: [h.x + 0.7, 0.72, h.z], fov: 40 }),
    text: [label("r-rush", "대시 스킬", "에폴레", "어깨로 받고, 칼자루로 친다", [0.3, 2.9])],
  },
  {
    name: "counter", hud: true, foe: true,
    // 기계가 휘두른다. 닿기 직전에 받아치고, 곧바로 반격한다
    setup: `${ONE} ${foeAt(-1.3, 0.5)} ${fresh("w.foes[0].rest = 0;")} ${place(-2.9, 0.5, E)}`,
    beats: (left) => [[Math.max(1, left - 5), {}, 1], [1, { parry: true }, 1], [5, {}, 1], [5, {}, 0.5], [6, {}, 1], [1, HIT, 1], [6, {}, 1], [4, {}, 0.5], [44, {}, 1]],
    cam: ({ u, h, f, mem }) => {
      mem.cut ||= h.move === "counter" && h.mode === "attack" ? 1 : 0;
      // 르네의 어깨 너머로 휘두르는 기계를 본다 → 반격은 옆에서
      if (!mem.cut) return { cut: 0, ...duo(h, f, 1.1, 2.7, 0.9, { bias: 0.5, ty: 0.85, fov: 38 }) };
      return { cut: 1, ...duo(h, f, 1.95, 2.9, 0.65, { bias: 0.4, ty: 0.9, fov: 38 }) };
    },
    text: [label("r-counter", "반격 스킬", "리포스트", "받아 낸 칼로 그대로 밀어 올려 친다", [0.3, 4.6])],
  },
  {
    name: "swap", hud: true,
    setup: `${ONE} ${foeAt(-1.2, 0.5)} ${FOE} Object.assign(w.foes[0], { poise: 2, calm: 0, crack: 3, crackT: 9999 }); w.swapCool = 0; g.step(1, { swap: 1 }); w.swapCool = 0; ${place(-2.9, 0.5, E)} g.step(30, {});`,
    beats: [[16, {}, 1], [1, HIT, 1], [12, {}, 1], [1, { swap: 2 }, 1], [22, {}, 1], [4, {}, 0.5], [10, {}, 1], [5, {}, 0.5], [50, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      mem.cut ||= h.who === "rene" ? 1 : 0;
      // 프리마가 흐트러뜨리는 것을 옆에서 → 르네가 옆에서 달려드는 것을 뒤로 물러나 넓게 (물러난 프리마의 허물, 달려드는 르네, 기계가 한 화면에 든다)
      if (!mem.cut) return { cut: 0, ...duo(h, f, 1.35, 3.2, 0.95, { ty: 0.85, fov: 38 }) };
      mem.t0 ??= time;
      const u = ease((time - mem.t0) / 2.6);
      return { cut: 1, p: [f.x + lerp(1.3, 0.6, u), lerp(1.4, 1.0, u), f.z + lerp(4.9, 3.6, u)], t: [f.x - lerp(1.0, 0.5, u), 0.8, f.z + lerp(0.8, 0.1, u)], fov: 40 };
    },
    text: [label("r-chain", "연계 스킬", "를레", "흐트러뜨린 직후에 바꾸면 연계 스킬로 들어온다", [0.3, 4.2])],
  },
  {
    name: "fatal", hud: true,
    // 흐트러진 기계를 그대로 끝낸다
    setup: `${ONE} ${foeAt(-1.2, 0.5)} ${FOE} Object.assign(w.foes[0], { mode: 'broken', t: 0, hold: 300, poise: 0 }); ${place(-3.6, 0.5, E)}`,
    beats: [[8, {}, 1], [1, { fatal: true }, 1], [50, {}, 1], [6, {}, 0.5], [30, {}, 1]],
    cam: ({ h, f, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "fatal" && h.mode === "attack" && h.t >= 34 ? 1 : 0);
      // 두 번의 내리치기는 옆에서, 뛰어올라 내리찍는 것은 기계의 뒤 낮은 곳에서 올려다본다
      if (!mem.cut) return { cut: 0, ...duo(h, f, 1.4, 2.9, 0.85, { ty: 0.85, fov: 38 }) };
      return { cut: 1, p: [f.x + 1.5, 0.4, f.z + 1.5], t: [h.x + 0.3, 1.0 + h.y * 0.5, h.z], fov: 40 };
    },
    text: [label("r-fatal", "치명 스킬", "쿠 드 그라스", "흐트러진 상대를 세 번 내리친다", [0.3, 4.6])],
  },
  {
    name: "burst",
    setup: `${ONE} ${foeAt(-1.2, 0.5)} ${FOE} Object.assign(w.foes[0], { crack: 5, crackT: 9999 }); ${place(-3.4, 0.5, E)} h.burst = 100;`,
    beats: [[6, {}, 1], [1, { burst: true }, 1], [30, {}, 1], [14, {}, 0.5], [26, {}, 1], [4, {}, 0.25], [64, {}, 1]],
    cam: ({ h, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "burst" && h.mode === "attack" ? (h.t >= 63 ? 2 : h.t >= 39 ? 1 : 0) : 0);
      // 떠오르는 르네를 앞의 낮은 곳에서 올려다본다 → 높은 곳에서 둘레로 퍼지는 기둥을 본다 → 낮고 넓게 마지막 폭발을 본다
      if (mem.cut === 0) return { cut: 0, p: [h.x + 2.2, 0.35, h.z + 2.1], t: [h.x, 0.95 + h.y * 0.85, h.z], fov: 42 };
      if (mem.cut === 1) return { cut: 1, p: [h.x - 1.2, 4.3, h.z + 4.6], t: [h.x + 0.4, 0.4, h.z], fov: 42 };
      return { cut: 2, p: [h.x - 1.3, 0.65, h.z + 3.2], t: [h.x + 0.6, 0.95, h.z], fov: 44 };
    },
    text: [label("r-burst", "버스트", "몽토방", "남은 균열을 모두 터뜨린다", [0.4, 5.6])],
  },
  {
    name: "end", fadeOut: 0.9, flash: false,
    setup: `${AWAY} ${place(STAND.x, STAND.z, STAND.yaw)}`,
    beats: [[56, {}, 0.5]],
    // 르네를 화면 왼쪽에 두고, 오른쪽에 이름을 적는다 (이름 카드의 좌우를 뒤집은 것)
    cam: ({ u, h }) => ({ p: rel(h, lerp(2.5, 2.3, u), lerp(0.95, 0.8, u), 0.8), t: rel(h, 0, -0.62, 0.64), fov: 30 }),
    text: [{ ...END, at: [0.3, 9] }],
  },
];

const BUDDY = `g.extra("lifir", ${STAND.x + 1.1}, ${STAND.z - 0.45}, ${STAND.yaw});`;
const NOBUFF = `Object.assign(h.buffs, { fire: 0, water: 0, air: 0, earth: 0, ether: 0 }); h.infuse = null;`;
/** 프리마의 컷. 리프가 주인공이고, 처음과 끝의 선 모습에만 리피르가 함께 선다. */
const PRIMA = [
  {
    name: "intro", fadeIn: 0.9, flash: false,
    setup: `${AWAY} ${place(STAND.x, STAND.z, STAND.yaw)} h.armed = 0; ${BUDDY}`,
    beats: [[78, {}, 1], [1, { parry: true }, 1, "g.extraArm()"], [66, {}, 1]],
    // 두 사람의 등 뒤 낮은 곳에서 시작해 돌아 앞에 선다. 리프가 앞이고 리피르는 그 왼쪽 뒤다
    cam: ({ u, h }) => {
      const a = lerp(0.35, Math.PI - 0.3, ease(u * 1.05)), r = lerp(2.1, 2.8, ease(u)), y = lerp(0.3, 0.85, ease(u)), cx = h.x + 0.5, cz = h.z - 0.2;
      return { p: ring(cx, cz, a + Math.PI, r, y), t: [cx, lerp(0.7, 0.62, ease(u)), cz], fov: 36 };
    },
  },
  {
    name: "name", flash: false, keep: true,
    setup: `g.extra(null); h.armed = 9999; h.safe = 99999;`,
    beats: [[70, {}, 0.5]],
    cam: ({ u, h }) => ({ p: rel(h, lerp(2.2, 2.0, u), lerp(0.7, 0.55, u), 0.84), t: rel(h, 0, 0.5, 0.68), fov: 30 }),
    text: [{ ...NAME_P, at: [0.35, 4.3] }],
  },
  {
    name: "combo", hud: true,
    setup: `${ONE} ${foeAt(-1.4, 0.5)} ${FOE} ${place(-3.2, 0.5, E)} ${NOBUFF}`,
    beats: [[12, {}, 1], [50, HIT, 1], [16, {}, 1], [5, {}, 0.25], [44, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.mode === "attack" ? (h.combo >= 3 ? 2 : h.combo === 2 ? 1 : 0) : 0);
      // 등 뒤 옆에서 가까이 (1타, 2타) → 기계의 어깨 너머로 (회전 베기) → 옆의 낮은 곳에서 (올려 베기와 내려찍기)
      if (mem.cut === 0) return { cut: 0, ...duo(h, f, 1.05, 3.0 - time * 0.12, 0.95, { ty: 0.8, fov: 38 }) };
      if (mem.cut === 1) return { cut: 1, ...duo(h, f, 2.55, 2.9, 0.8, { bias: 0.35, ty: 0.85, fov: 38 }) };
      return { cut: 2, ...duo(h, f, 1.8, 2.8, 0.42, { ty: 0.9 + h.y * 0.4, fov: 40 }) };
    },
    text: [label("weapon", "기본기", "이어 베기", "롱소드로 다섯 번", [0.4, 4.4])],
  },
  {
    name: "heavy", hud: true,
    setup: `${ONE} ${foeAt(-1.4, 0.5)} ${FOE} ${place(-3.9, 0.5, E)} ${NOBUFF}`,
    beats: [[8, {}, 1], [1, { heavy: true }, 1], [10, {}, 1], [5, {}, 0.25], [44, {}, 1]],
    cam: ({ u, h, f }) => duo(h, f, lerp(2.3, 2.45, u), lerp(3.0, 2.7, u), 0.6, { bias: 0.45, ty: 0.9, fov: 38 }),
    text: [label("weapon", "강공격", "가르기", "치켜들어 바닥까지 내리쪼갠다", [0.3, 3.0])],
  },
  {
    name: "skill1", hud: true,
    setup: `${ONE} ${foeAt(-1.4, 0.5)} ${FOE} ${place(-3.6, 0.5, E)} ${NOBUFF}`,
    beats: [[6, {}, 1], [1, { skill: true }, 1], [8, {}, 1], [5, {}, 0.5], [50, {}, 1]],
    cam: ({ u, h, f }) => duo(h, f, lerp(1.25, 1.5, u), lerp(3.3, 3.0, u), 0.9, { ty: 0.85, fov: 38 }),
    text: [label("skill1", "스킬 1", "디솔루티오", "달군 검으로 그어 용해를 건다", [0.3, 3.2])],
  },
  {
    name: "passive", hud: true,
    // 속성흔 둘이 떠 있다. 다가가면 끌려와 흡수되고, 검에 그 속성이 깃든다
    setup: `${ONE} ${foeAt(0.5, 0.5)} ${fresh("w.foes[0].mode = 'idle'; w.foes[0].keen = 0;")} ${place(-4.6, 0.5, E)} h.armed = 0; w.traces.push({ el: "ether", x: -1.8, z: 1.0, life: 9999 }, { el: "fire", x: -1.4, z: 0.0, life: 9999 }); ${NOBUFF}`,
    beats: [[24, {}, 1], [32, { mx: 1 }, 1], [14, {}, 1], [1, HIT, 1], [20, HIT, 1], [30, {}, 1]],
    cam: ({ u, h }) => ({ p: [h.x + lerp(1.5, 0.9, u), lerp(0.85, 1.0, u), h.z + lerp(2.8, 3.1, u)], t: [h.x + lerp(0.9, 0.6, u), 0.75, h.z + 0.2], fov: 38 }),
    text: [label("passive1", "패시브", "알케미아 · 마그눔 오푸스", "속성흔을 흡수하면 그 속성이 검에 깃든다", [0.3, 3.9])],
  },
  {
    name: "skill2", hud: true,
    // 불과 공기의 강화를 지닌 채 쓴다: 둘을 태워 불의 파동이 멀리 나간다
    setup: `${ONE} ${foeAt(0.4, 0.5)} ${FOE} ${place(-4.2, 0.5, E)} Object.assign(h.buffs, { fire: 300, air: 300, water: 0, earth: 0, ether: 0 }); h.infuse = "fire";`,
    beats: [[10, {}, 1], [1, { skill2: true }, 1], [8, {}, 1], [5, {}, 0.5], [46, {}, 1]],
    // 파동이 날아가는 길을 따라, 리프의 등 뒤 옆에서 기계까지 본다
    cam: ({ u, h, f }) => duo(h, f, lerp(0.85, 1.0, u), lerp(4.3, 4.0, u), 1.05, { bias: 0.45, ty: 0.8, fov: 40 }),
    text: [label("skill2", "스킬 2", "트란스무타티오", "지닌 속성을 태워 참격의 파동을 내보낸다", [0.3, 3.0])],
  },
  {
    name: "weapon", hud: true,
    setup: `${ONE} ${foeAt(0.2, 0.5)} ${FOE} ${place(-4.2, 0.5, E)} ${NOBUFF} h.cool3 = 0;`,
    // 조각을 내쏘아 박고, 복제본으로 두 번 베고, 되모은다
    beats: [[8, {}, 1], [1, { weapon: true }, 1], [34, {}, 1], [1, { mx: 1, run: true }, 1], [16, { mx: 1, run: true }, 1], [1, HIT, 1], [10, HIT, 1], [12, {}, 1], [1, { weapon: true }, 1], [6, {}, 0.5], [44, {}, 1]],
    cam: ({ u, h, f }) => duo(h, f, lerp(1.2, 1.5, u), lerp(4.4, 3.5, u), 1.05, { ty: 0.85, fov: 40 }),
    text: [label("armskill", "무기 스킬 · 마테리아", "솔베 에트 코아굴라", "칼날의 조각을 내쏘고, 복제본으로 싸우고, 되모은다", [0.3, 5.6])],
  },
  {
    name: "rush", hud: true, blur: true,
    setup: `${ONE} ${foeAt(-0.6, 0.5)} ${FOE} ${place(-5.2, 0.5, E)} ${NOBUFF}`,
    beats: [[8, {}, 1], [1, { dodge: true, mx: 1 }, 1], [5, { mx: 1 }, 1], [1, { attack: true, mx: 1 }, 1], [3, {}, 1], [6, {}, 0.5], [34, {}, 1]],
    cam: ({ h }) => ({ p: [h.x + 0.5, 0.8, h.z + 2.8], t: [h.x + 0.7, 0.78, h.z], fov: 40 }),
    text: [label("rush", "대시 스킬", "수블리마티오", "미끄러져 들어가 솟구쳐 올려 벤다", [0.3, 2.6])],
  },
  {
    name: "counter", hud: true, foe: true,
    setup: `${ONE} ${foeAt(-1.3, 0.5)} ${fresh("w.foes[0].rest = 0;")} ${place(-2.9, 0.5, E)} ${NOBUFF}`,
    beats: (left) => [[Math.max(1, left - 5), {}, 1], [1, { parry: true }, 1], [5, {}, 1], [5, {}, 0.5], [6, {}, 1], [1, HIT, 1], [4, {}, 1], [3, {}, 0.5], [44, {}, 1]],
    cam: ({ u, h, f, mem }) => {
      mem.cut ||= h.move === "counter" && h.mode === "attack" ? 1 : 0;
      // 리프의 어깨 너머로 휘두르는 기계를 본다 → 베며 지나가 등 뒤에 서는 것이 다 들게, 옆에서 넓게
      if (!mem.cut) return { cut: 0, ...duo(h, f, 1.1, 2.7, 0.9, { bias: 0.5, ty: 0.85, fov: 38 }) };
      return { cut: 1, p: [f.x + lerp(-0.3, 0.3, u), 0.95, f.z + 4.0], t: [f.x + 0.2, 0.85, f.z], fov: 40 };
    },
    text: [label("counter", "반격 스킬", "픽사티오", "받아친 뒤, 베며 지나가 등 뒤에 선다", [0.3, 4.4])],
  },
  {
    name: "reflect", hud: true, foe: true,
    // 사격 기계가 겨누고 쏜다. 탄이 닿는 순간에 받아치면 쏜 기계에게 되돌아간다
    setup: `await g.foes(["gun"]); ${foeAt(2.6, 0.5)} ${fresh("w.foes[0].rest = 0;")} ${place(-3.2, 0.5, E)} ${NOBUFF}`,
    beats: (left) => [[left, {}, 1], [BOLT - 4, {}, 1], [1, { parry: true }, 1], [3, {}, 1], [6, {}, 0.25], [10, {}, 0.5], [44, {}, 1]],
    cam: ({ u, h, f, st, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, st.foes[0].mode === "stun" ? 2 : h.mode === "parry" ? 1 : 0);
      // 조준선이 깔리는 것을 기계의 어깨 너머로 → 받아쳐 돌려보내는 것을 리프의 옆 가까이에서 → 제 탄에 맞는 기계를 가까이에서
      if (mem.cut === 0) return { cut: 0, pan: 0, ...duo(h, f, 2.85, 3.6, 0.95, { bias: 0.8, ty: 0.75, fov: 38 }) };
      if (mem.cut === 1) return { cut: 1, ...duo(h, f, 0.75, 3.3, 0.9, { bias: 0.3, ty: 0.85, fov: 40 }) };
      return { cut: 2, pan: -0.04, ...duo(h, f, 2.0, 2.7, 0.8, { bias: 1, ty: 0.8, fov: 38 }) };
    },
    text: [label("counter", "받아치기", "탄 되돌리기", "닿는 순간에 받아친 탄은 쏜 쪽으로 돌아간다", [0.3, 4.6])],
  },
  {
    name: "pack", hud: true, drive: { skill: 3, team: "prima", seed: 7, noBurst: true },
    // 기계 셋 사이에서: 규칙을 읽고 스스로 싸우는 손(tools/bot.ts의 실수 없는 봇)이 받아치고 흘리고 벤다
    setup: `await g.foes(["sword", "sword", "shield"]); ${foeAt(-0.6, -0.6, 0)} ${foeAt(-0.4, 1.8, 1)} ${foeAt(0.4, 0.4, 2)} ${fresh("w.foes.forEach((q, k) => (q.rest = 6 + k * 26)); w.seed = 20260107;")} ${place(-3.0, 0.5, E)} ${NOBUFF}`,
    beats: [[230, "drive", 1]],
    // 싸움의 가운데를 천천히 돌며 본다
    cam: ({ time, h, st }) => {
      const cx = lerp(h.x, st.foes.reduce((a, q) => a + q.x, 0) / st.foes.length, 0.4), cz = lerp(h.z, st.foes.reduce((a, q) => a + q.z, 0) / st.foes.length, 0.4);
      return { p: ring(cx, cz, 0.5 - time * 0.11, 3.9, 1.2), t: [cx, 0.8, cz], fov: 40 };
    },
    text: [label("weapon", "전투", "받아치고, 흘리고, 벤다", "신호가 뜨면 받아치거나 흘린다 · 한 번에 한 대만 덤빈다", [0.3, 6.6])],
  },
  {
    name: "swap", hud: true,
    setup: `${ONE} ${foeAt(-1.2, 0.5)} ${FOE} Object.assign(w.foes[0], { poise: 2, calm: 0 }); w.swapCool = 0; g.step(1, { swap: 2 }); w.swapCool = 0; ${place(-2.9, 0.5, E)} g.step(30, {});`,
    beats: [[16, {}, 1], [1, HIT, 1], [18, {}, 1], [1, { swap: 1 }, 1], [18, {}, 1], [3, {}, 0.5], [4, {}, 1], [3, {}, 0.5], [46, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      mem.cut ||= h.who === "prima" ? 1 : 0;
      if (!mem.cut) return { cut: 0, ...duo(h, f, 1.35, 3.2, 0.95, { ty: 0.85, fov: 38 }) };
      mem.t0 ??= time;
      const u = ease((time - mem.t0) / 2.4);
      return { cut: 1, p: [f.x + lerp(1.3, 0.6, u), lerp(1.4, 1.0, u), f.z + lerp(4.9, 3.6, u)], t: [f.x - lerp(1.0, 0.5, u), 0.8, f.z + lerp(0.8, 0.1, u)], fov: 40 };
    },
    text: [label("chain", "연계 스킬", "코니웅크티오", "흐트러뜨린 직후에 바꾸면 연계 스킬로 들어온다", [0.3, 4.0])],
  },
  {
    name: "fatal", hud: true,
    setup: `${ONE} ${foeAt(-1.2, 0.5)} ${FOE} Object.assign(w.foes[0], { mode: 'broken', t: 0, hold: 300, poise: 0 }); ${place(-3.6, 0.5, E)} ${NOBUFF}`,
    beats: [[8, {}, 1], [1, { fatal: true }, 1], [41, {}, 1], [5, {}, 0.5], [38, {}, 1]],
    cam: ({ h, f, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "fatal" && h.mode === "attack" && h.t >= 24 ? 1 : 0);
      if (!mem.cut) return { cut: 0, ...duo(h, f, 1.4, 2.9, 0.85, { ty: 0.85, fov: 38 }) };
      return { cut: 1, p: [f.x + 1.5, 0.4, f.z + 1.5], t: [h.x + 0.3, 1.0 + h.y * 0.5, h.z], fov: 40 };
    },
    text: [label("fatal", "치명 스킬", "카푸트 모르투움", "흐트러진 상대를 네 번 베어 끝낸다", [0.3, 3.6])],
  },
  {
    name: "burst",
    setup: `${ONE} ${foeAt(-0.4, 0.5)} ${FOE} Object.assign(w.foes[0], { melt: 400, burn: 490 }); ${place(-4.4, 0.5, E)} h.burst = 100; ${NOBUFF}`,
    beats: [[6, {}, 1], [1, { burst: true }, 1], [28, {}, 1], [6, {}, 0.5], [21, {}, 1], [4, {}, 0.25], [56, {}, 1]],
    cam: ({ h, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "burst" && h.mode === "attack" ? (h.t >= 46 ? 2 : h.t >= 25 ? 1 : 0) : 0);
      // 검을 세워 빛을 모으는 리프를 앞의 낮은 곳에서 → 줄지어 솟는 빛기둥을 옆의 높은 곳에서 → 마지막 폭발을 낮고 넓게
      if (mem.cut === 0) return { cut: 0, p: [h.x + 2.4, 0.42, h.z + 2.2], t: [h.x, 0.8, h.z], fov: 40 };
      if (mem.cut === 1) return { cut: 1, p: [h.x + 1.4, 2.7, h.z + 4.6], t: [h.x + 2.2, 0.7, h.z], fov: 42 };
      return { cut: 2, p: [h.x - 0.8, 0.65, h.z + 3.5], t: [h.x + 2.0, 1.0, h.z], fov: 44 };
    },
    text: [label("burst", "버스트", "프로이엑티오", "걸려 있는 상태를 모두 터뜨린다", [0.4, 5.2])],
  },
  {
    name: "end", fadeOut: 0.9, flash: false,
    setup: `${AWAY} ${place(STAND.x, STAND.z, STAND.yaw)} ${BUDDY} g.extraArm();`,
    beats: [[56, {}, 0.5]],
    // 두 사람을 화면 왼쪽에 두고, 오른쪽에 이름을 적는다
    cam: ({ u, h }) => ({ p: rel(h, lerp(3.2, 3.0, u), lerp(0.6, 0.45, u), 0.85), t: rel(h, 0, -1.05, 0.62), fov: 32 }),
    text: [{ ...END_P, at: [0.3, 9] }],
  },
];
/** 사격 기계의 탄이 리프에게 닿기까지의 틱 (reflect 컷. 거리 5.8칸, 탄의 빠르기는 1틱에 0.43칸). */
const BOLT = 12;
const SHOTS = WHO === "prima" ? PRIMA : RENE;

// ---- 화면에 얹는 것: 검은 띠, 가장자리의 어둠, 번쩍임, 글. 한 장마다 밖에서 정해 준 대로만 그린다 (시간이 흐르지 않으므로 CSS의 움직임은 쓰지 않는다)
const BAR = 9; // 위아래 검은 띠의 높이 (%)
const CSS = `
#start, #veil, #grow, #help, #result { display: none !important; }
#hud > *:not(#foebars):not(#pops):not(#cutin) { display: none !important; }
body.bare #hud { display: none !important; }
#pops span { animation: none !important; }
.foehp.stun { box-shadow: 0 0 0 1px #8a6a3a !important; }
body:not(.tags) .foehp > span { display: none !important; }
#view, #acc { filter: contrast(1.07) saturate(1.14); }
#acc { position: fixed; inset: 0; width: 100vw; height: 100vh; display: none; pointer-events: none; }
body.blur #acc { display: block; }
#cine { position: fixed; inset: 0; z-index: 50; pointer-events: none; font-size: ${H / 54}px; color: #f4f6fa; }
#cine .vig { position: absolute; inset: 0; background: radial-gradient(ellipse 75% 70% at 50% 50%, #05070c00 52%, #05070c70 86%, #05070cb0 100%); }
#cine .flash { position: absolute; inset: 0; background: ${TINT.hot}; opacity: 0; mix-blend-mode: screen; }
#cine .bar { position: absolute; left: 0; right: 0; height: ${BAR}%; background: #05070c; }
#cine .bar.b { bottom: 0; }
#cine .black { position: absolute; inset: 0; background: #05070c; opacity: 0; }
#cine > div[data-id] { position: absolute; opacity: 0; text-shadow: 0 0 0.5em #05070ccc, 0 0.08em 0.1em #05070c; }
#cine small { display: block; font-size: 1em; font-weight: 700; letter-spacing: 0.32em; color: ${TINT.hot}; }
#cine i { display: block; height: 0.14em; background: linear-gradient(90deg, ${TINT.hot}, ${TINT.hot}00); }
#cine [data-id="label"] { left: 5.5%; bottom: ${BAR + 4.5}%; display: flex; align-items: flex-end; gap: 1.1em; }
#cine [data-id="label"] img { width: 5.4em; height: 5.4em; padding: 0.35em; box-sizing: border-box; image-rendering: pixelated; border: 0.14em solid ${TINT.hot}; border-radius: 0.6em; background: #05070cc8; box-shadow: 0 0 1.4em ${TINT.mid}66; }
#cine [data-id="label"] b { display: block; margin: 0.1em 0 0.12em; font-size: 3.2em; font-weight: 800; letter-spacing: 0.04em; line-height: 1.1; }
#cine [data-id="label"] span { display: block; padding-top: 0.4em; border-top: 0.12em solid ${TINT.hot}; font-size: 1.3em; font-weight: 600; color: #eef1f6; }
#cine [data-id="name"] { left: 9%; top: 31%; width: 34%; }
#cine [data-id="name"] b { display: block; margin-top: 0.1em; font-size: 7.2em; font-weight: 800; line-height: 1.05; letter-spacing: 0.06em; }
#cine [data-id="name"] em { display: block; margin: 0.2em 0 0.9em; font-size: 1.5em; font-style: normal; font-weight: 600; letter-spacing: 0.22em; color: #e6e9f0; }
#cine [data-id="name"] p { display: flex; gap: 0.6em; margin: 1em 0 0; font-size: 1.15em; font-weight: 700; }
#cine [data-id="name"] p span { padding: 0.3em 0.9em; border: 0.1em solid #f4f6fa90; border-radius: 0.3em; background: #05070c90; text-shadow: none; }
#cine [data-id="name"] p .el { border-color: ${TINT.mid}; background: ${TINT.mid}; color: ${TINT.ink}; }
#cine [data-id="end"] { left: 52%; right: 2%; top: 26%; padding: 10% 0; text-align: center; background: radial-gradient(ellipse at center, #05070ce0 0%, #05070ca0 38%, #05070c00 70%); }
#cine [data-id="end"] b { display: block; font-size: 4.6em; font-weight: 800; letter-spacing: 0.3em; margin-right: -0.3em; line-height: 1.1; }
#cine [data-id="end"] em { display: block; margin: 0.25em 0 0.8em; font-size: 1.2em; font-style: normal; font-weight: 600; letter-spacing: 0.3em; color: #e6e9f0; }
#cine [data-id="end"] i { width: 15em; margin: 0 auto 0.9em; background: linear-gradient(90deg, ${TINT.hot}00, ${TINT.hot}, ${TINT.hot}00); }
#cine [data-id="end"] small { letter-spacing: 0.4em; color: #f4f6fa; }
#cine [data-id="end"] small span { color: #9aa3b5; letter-spacing: 0.1em; }
`;
/** 페이지 안에서 도는 것: 글과 어둠을 놓고, 피해의 숫자를 떠올렸다 지운다. */
function overlay({ black, flash, items, frame, fps, bare, blur, tags }) {
  let root = document.getElementById("cine");
  if (!root) {
    root = document.createElement("div");
    root.id = "cine";
    root.innerHTML = '<div class="vig"></div><div class="flash"></div><div class="bar"></div><div class="bar b"></div><div class="black"></div>';
    document.body.append(root);
  }
  document.body.classList.toggle("bare", bare);
  document.body.classList.toggle("blur", blur);
  document.body.classList.toggle("tags", tags);
  const seen = new Set();
  for (const it of items) {
    let el = root.querySelector(`[data-id="${it.id}"]`);
    if (!el) ((el = document.createElement("div")), (el.dataset.id = it.id), root.insertBefore(el, root.querySelector(".bar")));
    if (el.dataset.html !== it.html) ((el.dataset.html = it.html), (el.innerHTML = it.html));
    el.style.opacity = String(it.o);
    el.style.transform = `translateX(${it.x}em)`;
    // 가는 줄은 글이 나타나는 동안 왼쪽에서부터 그어진다
    for (const line of el.querySelectorAll("i")) line.style.clipPath = it.id === "end" ? `inset(0 ${50 - it.o * 50}% 0 ${50 - it.o * 50}%)` : `inset(0 ${100 - it.grow * 100}% 0 0)`;
    seen.add(it.id);
  }
  for (const el of root.querySelectorAll("[data-id]")) if (!seen.has(el.dataset.id)) el.style.opacity = "0";
  root.querySelector(".black").style.opacity = String(black);
  root.querySelector(".flash").style.opacity = String(flash);
  // 피해의 숫자: 떠오르며 0.8초 뒤에 사라진다
  for (const p of document.querySelectorAll("#pops span")) {
    if (!p.dataset.born) p.dataset.born = String(frame);
    const age = (frame - Number(p.dataset.born)) / fps;
    if (age > 0.8) p.remove();
    else ((p.style.transform = `translate(-50%, calc(-50% - ${age * 3.2}em)) scale(${age < 0.08 ? 1.5 - age * 6 : 1})`), (p.style.opacity = String(Math.min(1, (0.8 - age) / 0.25))));
  }
}
/** 페이지 안에서 도는 것: 한 장을 그린다. samples가 1보다 크면 그만큼 나눠 그려 겹친다 (잔상). */
function frameIn({ input, dt, a0, a1, cam, samples }) {
  const g = window.__game;
  let st;
  for (let j = 1; j <= samples; j++) {
    st = g.film({ input: j === 1 ? input : null, dt: dt / samples, alpha: a0 + ((a1 - a0) * j) / samples, cam });
    if (samples > 1) {
      const view = document.getElementById("view");
      let acc = document.getElementById("acc");
      if (!acc) ((acc = document.createElement("canvas")), (acc.id = "acc"), view.after(acc));
      if (acc.width !== view.width) ((acc.width = view.width), (acc.height = view.height));
      const c = acc.getContext("2d");
      c.globalAlpha = 1 / j;
      c.drawImage(view, 0, 0);
    }
  }
  return st;
}

// 찍는 동안 소스가 바뀌어도 페이지를 새로 읽지 않게 한다 (새로 읽으면 얹어 둔 띠와 글이 사라지고 게임이 처음으로 돌아간 채로 계속 찍힌다. 한 번 그렇게 망쳤다)
const server = await createServer({ server: { port: Number(process.env.SHOT_PORT ?? 4196), strictPort: false, hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
let total = 0;
const began = Date.now(), sheets = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.log("페이지 오류:", String(e).slice(0, 300)));
  await page.goto(server.resolvedUrls.local[0] + "?shot");
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => window.__game.ready);
  await page.addStyleTag({ content: CSS });
  // 주인공을 불러 낸다. 프리마의 모습은 리프다. 속성 발생기는 꺼 둔다 (바닥에 흩어진 흔이 화면을 어지럽힌다).
  // 르네의 영상에서는 속성흔이 아예 남지 않게 한다 (연계의 컷에서 프리마가 잠깐 나올 때 보인다)
  const ICONS = await page.evaluate(async ([who, tint, names]) => {
    const g = window.__game, w = g.world;
    const sim = await import("/src/sim/game.ts"), rules = await import("/src/sim/rules.ts"), growth = await import("/src/sim/growth.ts"), icons = await import("/src/art/ui/icons.ts");
    // (봇은 node에서 돌리려고 쓴 것이라 process를 찾는다)
    window.process ??= { argv: [] };
    g.bot = await import("/tools/bot.ts");
    g.fullHp = (q) => sim.foeHp(q);
    g.fullPoise = (q) => rules.SORTS[q.sort].poise;
    g.fullHero = () => growth.heroStats(w).hp;
    g.pick(who === "prima" ? "lif" : "lifir");
    g.jumpless = true;
    if (who === "rene") g.step(1, { swap: 2 });
    w.emitters.length = 0;
    if (who === "rene") for (const el of Object.keys(w.traceGap)) w.traceGap[el] = 1e9;
    g.step(40, {});
    w.traces.length = 0;
    w.swapCool = 0;
    // 영상의 빛: 둘레는 어둡고 싸우는 자리만 밝다. 테두리 빛은 그 사람의 색이다. 허수아비는 치운다
    await g.cine({ tint });
    g.props({ dummies: false });
    return Object.fromEntries(names.map((n) => [n, icons.icon(n, 96).toDataURL()]));
  }, [WHO, TINT.hot, [...new Set(SHOTS.flatMap((s) => (s.text ?? []).map((t) => t.ico).filter(Boolean)))]]);
  for (const s of SHOTS) {
    if (only && !only.split(",").includes(s.name)) continue;
    let st = await page.evaluate(async ([code, who, drive, keep]) => {
      const g = window.__game, w = g.world, h = w.hero;
      // 주인공이 나와 있어야 한다 (연계의 컷은 제 준비에서 다른 사람으로 바꾼다)
      if (h.who !== who) ((w.swapCool = 0), g.step(1, { swap: who === "rene" ? 2 : 1 }), g.step(30, {}));
      w.traces.length = 0;
      w.shard = null;
      g.extra(null);
      await new (Object.getPrototypeOf(async () => {}).constructor)("g", "w", "h", code)(g, w, h);
      if (drive) {
        const b = g.bot.makeBot(g.bot.SKILLS[drive.skill], drive.team, drive.seed);
        // (버스트는 마지막 컷에서 따로 보여 준다)
        g.drive = (world, ev) => (drive.noBurst && (world.hero.burst = 0), b.watch(ev, world), b.act(world));
      }
      // 앞 컷에서 남은 먼지와 불꽃을 흘려보낸다 (앞 컷과 이어지는 컷은 그대로 둔다)
      if (!keep) g.film({ input: null, dt: 5, alpha: 1 });
      document.querySelectorAll("#pops span").forEach((p) => p.remove());
      return g.film({ input: null, dt: 0, alpha: 1, snap: true });
    }, [s.setup, WHO, s.drive ?? null, !!s.keep]);
    // 기계가 휘두르는 컷: 휘두르기 시작할 때까지 돌리고, 닿기까지 남은 틱으로 차례를 짠다 (그동안은 찍지 않는다)
    if (s.foe) s.beats = s.beats(await page.evaluate(() => window.__game.untilFoe()));
    const fpt = (speed) => Math.max(1, Math.round(FPS / 30 / speed)), frames = s.beats.reduce((a, [n, , speed]) => a + n * fpt(speed), 0), dur = frames / FPS;
    if (s.foe) st = await page.evaluate(() => window.__game.film({ input: null, dt: 0, alpha: 1, snap: true }));
    const mem = {}, blur = !!s.blur && (!DRAFT || !!process.env.INTRO_BLUR);
    const sheet = [];
    let k = 0, now = null, was;
    for (const [n, input, speed, js] of s.beats) {
      const sub = fpt(speed);
      // (차례에 코드가 딸려 있으면 그 차례의 첫 틱 앞에 돌린다: 곁에 선 사람이 검을 꺼내는 것 같은 일)
      if (js) await page.evaluate((code) => { const g = window.__game, w = g.world, h = w.hero; eval(code); }, js);
      for (let t = 0; t < n; t++) {
        for (let q = 1; q <= sub; q++) {
          const time = k / FPS, u = k / Math.max(1, frames - 1), want = s.cam({ u, time, dur, h: st, f: { x: st.fx, z: st.fz }, st, mem });
          // 카메라: 같은 구도 안에서는 부드럽게 따라가고, 구도가 바뀌면 곧바로 옮긴다. 손으로 든 듯 아주 조금 흔들린다
          const a = now && want.cut === was ? 1 - Math.exp(-14 / FPS) : 1;
          now = now && a < 1 ? { p: mix(now.p, want.p, a), t: mix(now.t, want.t, a), fov: lerp(now.fov, want.fov, a) } : { p: want.p, t: want.t, fov: want.fov };
          was = want.cut;
          const sway = [Math.sin(time * 1.3) * 0.012 + Math.sin(time * 2.9 + 1) * 0.005, Math.sin(time * 1.7 + 2) * 0.009, Math.sin(time * 1.1 + 4) * 0.012], pos = now.p.map((v, i) => v + sway[i]), pan = want.pan ?? s.pan ?? (s.text?.some((it) => it.id === "label") ? 0.075 : 0), dx = now.t[0] - pos[0], dz = now.t[2] - pos[2];
          // 딱지가 왼쪽 아래에 놓이므로, 카메라를 왼쪽으로 조금 틀어 싸우는 사람들을 오른쪽으로 보낸다
          const cam = { p: pos, t: [pos[0] + dx * Math.cos(pan) + dz * Math.sin(pan), now.t[1], pos[2] - dx * Math.sin(pan) + dz * Math.cos(pan)], fov: now.fov };
          // 잔상은 제 빠르기로 도는 장면에만 넣는다 (느린 장면은 이미 잘게 나눠 그린다)
          const samples = blur && speed >= 1 ? 8 : 1;
          st = await page.evaluate(frameIn, { input: q === 1 ? input : null, dt: 1 / 30 / sub, a0: (q - 1) / sub, a1: q / sub, cam, samples });
          const black = Math.max(s.fadeIn ? 1 - ease(time / s.fadeIn) : 0, s.fadeOut ? ease((time - (dur - s.fadeOut)) / s.fadeOut) : 0);
          // 컷이 넘어올 때 한순간 번쩍인다
          const flash = s.flash === false ? 0 : 0.26 * (1 - clamp(time / 0.1)) ** 2;
          const items = (s.text ?? []).map((it) => {
            const a = out((time - it.at[0]) / 0.45), b = 1 - ease((time - it.at[1]) / 0.3);
            return { id: it.id, html: it.ico ? `<img src="${ICONS[it.ico]}">${it.html}` : it.html, o: Math.min(a, b), x: (1 - a) * -1.6 - (1 - b) * 0.8, grow: out((time - it.at[0] - 0.1) / 0.7) };
          });
          await page.evaluate(overlay, { black, flash, items, frame: total, fps: FPS, bare: !s.hud, blur: samples > 1, tags: !!s.tags });
          if (k % 60 === 0 && !(await page.evaluate(() => !!document.getElementById("cine") && !!window.__game.jumpless))) throw new Error("페이지가 새로 읽혔다. 처음부터 다시 찍어야 한다");
          const shot = await page.screenshot({ type: "jpeg", quality: DRAFT ? 82 : 96 });
          writeFileSync(`${TMP}/f${String(total).padStart(5, "0")}.jpg`, shot);
          if (DRAFT && k % Math.max(1, Math.round(frames / 15)) === 0 && sheet.length < 15) sheet.push(shot.toString("base64"));
          k++;
          total++;
        }
      }
      // 초안에서는 차례의 끝마다 어디까지 왔는지 적는다 (느려지는 때와 컷이 바뀌는 때를 맞추는 데 쓴다)
      if (DRAFT) console.log(`  ${s.name} +${n}틱: ${st.who} ${st.mode} ${st.move}${st.mode === "attack" ? ` ${st.combo} t=${st.t}` : ` t=${st.t}`} x=${st.x.toFixed(1)} 체력=${Math.round(st.life)} | 기계 ${st.foes.map((q) => `${q.sort[0]}:${q.mode} ${Math.round(q.hp)}`).join(", ")} 강인도=${Math.round(st.fpoise)} 균열=${st.fcrack}`);
    }
    console.log(`${s.name}: ${dur.toFixed(2)}초 (${frames}장), 지금까지 ${(total / FPS).toFixed(1)}초, ${((Date.now() - began) / 1000).toFixed(0)}초 걸림`);
    if (DRAFT) sheets.push({ name: s.name, frames: sheet });
  }
  // 초안: 컷마다 이어지는 장면 열다섯 장을 한 줄씩(다섯 장씩 세 줄) 모으고, 세 컷씩 한 장에 담는다 (검은 띠는 잘라 낸다)
  if (DRAFT) {
    const FW = 384, FH = Math.round((FW * 9) / 16), CUT = Math.round((FH * BAR) / 100), per = 3;
    for (let i = 0; i < sheets.length; i += per) {
      const part = sheets.slice(i, i + per), p2 = await browser.newPage({ viewport: { width: FW * 5, height: part.reduce((a, c) => a + 26 + Math.ceil(c.frames.length / 5) * (FH - CUT * 2), 0) } });
      await p2.setContent(`<body style="margin:0;background:#111;color:#fff;font:600 16px sans-serif">${part.map((c) => `<div style="height:26px;line-height:26px;padding-left:8px;background:#333">${WHO} · ${c.name}</div><div style="display:grid;grid-template-columns:repeat(5,${FW}px)">${c.frames.map((f) => `<div style="height:${FH - CUT * 2}px;overflow:hidden"><img src="data:image/jpeg;base64,${f}" style="width:${FW}px;display:block;margin-top:-${CUT}px"></div>`).join("")}</div>`).join("")}</body>`);
      await p2.screenshot({ path: `${OUT}/sheet-${WHO}-${part.map((c) => c.name).join("+")}.png` });
      await p2.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
const file = `${OUT}/${WHO}${only ? `-${only}` : "-intro"}${DRAFT ? "-draft" : ""}.mp4`;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", `${TMP}/f%05d.jpg`, "-c:v", "libx264", "-preset", DRAFT ? "veryfast" : "slow", "-crf", DRAFT ? "24" : "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", file]);
rmSync(TMP, { recursive: true, force: true });
console.log(`${file}  ${(total / FPS).toFixed(1)}초`);
