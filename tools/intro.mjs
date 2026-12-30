// 캐릭터의 소개 영상을 찍는다. 게임을 ?shot으로 열어 규칙을 한 틱씩 돌리며 한 장씩 찍고, ffmpeg으로 묶는다.
//   node tools/intro.mjs rene                 르네의 영상 전부 (1920x1080, 60장/초) → records/intro/rene-intro.mp4
//   node tools/intro.mjs prima                프리마의 영상 (리프가 주인공이고, 처음과 끝에만 리피르가 함께 선다) → records/intro/prima-intro.mp4
//   node tools/intro.mjs rene burst,end       그 이름의 컷만 → records/intro/rene-burst,end.mp4
//   INTRO_DRAFT=1 node tools/intro.mjs rene   초안: 960x540, 30장/초. 컷마다 이어지는 장면을 한 장에 모은 그림도 남긴다 (records/intro/sheet-<누구>-<컷>.png)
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
const TINT = WHO === "rene" ? { hot: "${TINT.hot}", mid: "${TINT.mid}", ink: "${TINT.ink}" } : { hot: "#8cecff", mid: "#4aa8d8", ink: "#06131c" };
const W = DRAFT ? 960 : 1920, H = DRAFT ? 540 : 1080, FPS = DRAFT ? 30 : 60, OUT = "records/intro", TMP = `${OUT}/frames-${process.argv[2] === "prima" ? "prima" : "rene"}`;

// ---- 카메라를 놓는 데 쓰는 것들
const lerp = (a, b, u) => a + (b - a) * u, mix = (a, b, u) => a.map((v, k) => lerp(v, b[k], u));
const clamp = (u) => Math.max(0, Math.min(1, u)), ease = (u) => ((u = clamp(u)), u * u * (3 - 2 * u)), out = (u) => 1 - (1 - clamp(u)) ** 3;
/** (cx, cz)를 가운데로 각도 a(0이면 +Z 쪽), 거리 r, 높이 y에 선 자리. */
const ring = (cx, cz, a, r, y) => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
/** 주인공이 보는 쪽을 앞으로 한 자리: 앞으로 f, 오른쪽으로 r, 높이 y. */
const rel = (h, f, r, y) => [h.x - Math.sin(h.yaw) * f + Math.cos(h.yaw) * r, y, h.z - Math.cos(h.yaw) * f - Math.sin(h.yaw) * r];

// ---- 글: 이름 카드, 스킬의 딱지, 끝 카드. at은 컷 안에서 보이는 때 [나타남, 사라짐] (초)
const label = (kind, name, note, at) => ({ id: "label", at, html: `<small>${kind}</small><b>${name}</b>${note ? `<span>${note}</span>` : ""}` });
const NAME_P = { id: "name", html: `<small>위그드라실</small><b>프리마</b><em>리프</em><i></i><p><span class="el">에테르</span><span>롱소드 · 마테리아</span></p>` };
const END_P = { id: "end", html: `<b>프리마</b><em>리프 · 리피르</em><i></i><small>blockblade <span>가제</span></small>` };
const NAME = { id: "name", html: `<small>위그드라실 · 샤를마뉴 분대</small><b>르네</b><em>르네 드 몽토방</em><i></i><p><span class="el">흙</span><span>대검 · 플랑베르주</span></p>` };
const END = { id: "end", html: `<b>르네</b><em>르네 드 몽토방</em><i></i><small>blockblade <span>가제</span></small>` };

// ---- 자리: 훈련장. 붉은 깃발이 걸린 벽(-Z)을 등지게 세운다
// (기계는 60레벨이라 체력이 14220이다. 굳혀 두어 제자리에서 맞게 한다)
const STAND = { x: -5.4, z: 1.5, yaw: Math.PI }, FOE = "Object.assign(w.foes[0], { mode: 'stun', t: 0, hold: 99999, hp: 14220, poise: 100, crack: 0, melt: 0, flinch: 0 });";
const place = (x, z, yaw) => `Object.assign(h, { x: ${x}, z: ${z}, yaw: ${yaw}, y: 0, vy: 0, air: false, mode: 'free', t: 0, combo: 0, queued: false, speed: 0, cool: 0, cool2: 0, safe: 99999, armed: 9999 });`;
const foeAt = (x, z) => `Object.assign(w.foes[0], { x: ${x}, z: ${z}, homeX: ${x}, homeZ: ${z}, yaw: Math.PI / 2 });`;
const HIT = { attack: true };

/** 컷: 찍기 전에 돌리는 코드(setup), 차례(beats: [틱, 입력, 빠르기]), 카메라(cam), 글(text), 기계의 체력 띠와 피해 숫자를 보일지(hud). */
const RENE = [
  {
    name: "intro", fadeIn: 0.9,
    setup: `${place(STAND.x, STAND.z, STAND.yaw)} h.armed = 0;`,
    beats: [[78, {}, 1], [1, { parry: true }, 1], [60, {}, 1]],
    // 등 뒤 낮은 곳에서 시작해 오른쪽으로 돌아 얼굴 앞에 선다
    cam: ({ u, h }) => {
      // (르네의 키는 1.1칸쯤이고 얼굴은 0.88칸 높이에 있다)
      const a = lerp(0.3, Math.PI - 0.45, ease(u * 1.05)), r = lerp(1.9, 2.5, ease(u)), y = lerp(0.3, 0.82, ease(u));
      return { p: ring(h.x, h.z, a + Math.PI, r, y), t: [h.x, lerp(0.7, 0.62, ease(u)), h.z], fov: 34 };
    },
  },
  {
    name: "name",
    setup: `h.armed = 9999; h.safe = 99999;`,
    beats: [[70, {}, 0.5]],
    // 얼굴 앞의 조금 옆에서, 르네를 화면 오른쪽에 두고 천천히 다가간다
    cam: ({ u, h }) => ({ p: rel(h, lerp(2.2, 2.0, u), lerp(0.75, 0.6, u), 0.86), t: rel(h, 0, 0.62, 0.7), fov: 30 }),
    text: [{ ...NAME, at: [0.35, 4.3] }],
  },
  {
    name: "combo", hud: true,
    setup: `${foeAt(-1.2, 0.5)} ${FOE} ${place(-3.4, 0.5, -Math.PI / 2)}`,
    // (4타가 시작되기 전에 단추를 뗀다. 누르고 있으면 4타 뒤에 다시 1타로 이어진다. 느려지는 것은 닿기 직전까지이고, 닿는 순간은 제 빠르기다)
    beats: [[14, {}, 1], [58, HIT, 1], [15, {}, 1], [6, {}, 0.25], [50, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      const mid = [(h.x + f.x) / 2, 0.95, (h.z + f.z) / 2];
      mem.cut = Math.max(mem.cut ?? 0, h.mode === "attack" ? Math.min(2, Math.max(0, h.combo - 1)) : 0);
      // 옆에서 넓게 (1타, 2타) → 등 뒤 낮게 (3타) → 등 뒤 옆의 높은 곳에서 내리찍는 것을 내려다보며 (4타)
      if (mem.cut === 0) return { p: [mid[0] - 0.4 + time * 0.25, 1.15, mid[2] + 4.6], t: mid, fov: 36 };
      if (mem.cut === 1) return { p: rel(h, -2.4, 1.3, 0.8), t: [f.x, 1.05, f.z], fov: 40 };
      return { p: [h.x - 1.3, 1.55, h.z + 3.0], t: [f.x - 0.3, 0.5, f.z], fov: 40 };
    },
    text: [label("기본기", "이어 베기", "대검으로 네 번, 느리고 무겁게", [0.5, 4.6])],
  },
  {
    name: "heavy", hud: true,
    setup: `${foeAt(-1.2, 0.5)} ${FOE} ${place(-3.6, 0.5, -Math.PI / 2)}`,
    beats: [[8, {}, 1], [1, { heavy: true, heavyHeld: true }, 1], [17, { heavyHeld: true }, 1], [7, { heavyHeld: true }, 0.25], [8, {}, 0.5], [3, {}, 0.25], [52, {}, 1]],
    // 모으는 동안은 끌어 둔 칼 쪽에서 가까이, 풀면 뒤로 물러나 휩쓰는 것을 넓게
    cam: ({ time, h, f, mem }) => {
      mem.cut ||= h.mode === "attack" ? 1 : 0;
      if (!mem.cut) return { p: rel(h, lerp(1.5, 1.2, time / 1.85), lerp(2.6, 2.3, time / 1.85), 0.5), t: rel(h, -0.45, 0.1, 0.52), fov: 40 };
      return { p: [h.x - 1.1, 1.5, h.z + 4.4], t: [(h.x + f.x) / 2, 0.9, h.z], fov: 38 };
    },
    text: [label("강공격", "모으기", "칼날이 번쩍이는 순간에 떼면 강인도를 더 깎는다", [0.3, 4.6])],
  },
  {
    name: "skill1", hud: true,
    setup: `${foeAt(-1.2, 0.5)} ${FOE} ${place(-3.2, 0.5, -Math.PI / 2)}`,
    beats: [[6, {}, 1], [1, { skill: true }, 1], [8, {}, 1], [8, {}, 0.5], [46, {}, 1]],
    // 기계의 어깨 너머로 르네의 얼굴을 본다
    cam: ({ u, h, f }) => ({ p: [f.x + lerp(1.9, 1.6, u), 0.95, f.z + lerp(2.1, 1.8, u)], t: [h.x + 0.5, 0.85, h.z], fov: 36 }),
    text: [label("스킬 1", "아플롱", "한 점에 떨어뜨린다 · 균열 둘", [0.3, 3.4])],
  },
  {
    name: "kick", hud: true,
    // 오른쪽 벽을 등진 기계를 걷어찬다: 밀려가 벽에 부딪히고 굳는다
    setup: `${foeAt(11.5, 0.5)} ${FOE} ${place(9.9, 0.5, -Math.PI / 2)}`,
    beats: [[10, {}, 1], [1, { skill2: true }, 1], [3, {}, 1], [3, {}, 0.5], [6, {}, 1], [6, {}, 0.5], [40, {}, 1]],
    cam: ({ u, h }) => ({ p: [h.x + lerp(0.2, 0.8, u), 1.05, h.z + 4.4], t: [h.x + 1.5, 0.8, h.z], fov: 38 }),
    text: [label("스킬 2", "샤세", "걷어차 밀어낸다 · 벽에 부딪히면 굳는다", [0.3, 3.0])],
  },
  {
    name: "lance", hud: true,
    setup: `${foeAt(0.2, 0.5)} ${FOE} ${place(-5.6, 0.5, -Math.PI / 2)}`,
    beats: [[8, {}, 1], [1, { weapon: true }, 1], [14, {}, 1], [8, {}, 0.5], [40, {}, 1]],
    // 옆에서 나란히 달리며 따라간다
    cam: ({ h }) => ({ p: [h.x + 0.6, 1.0, h.z + 4.2], t: [h.x + 0.9, 0.95, h.z], fov: 40 }),
    text: [label("무기 스킬 · 플랑베르주", "바야르", "창처럼 끼고 돌진해 꿰뚫는다", [0.3, 3.0])],
  },
  {
    name: "rush", hud: true,
    setup: `${foeAt(-0.6, 0.5)} ${FOE} ${place(-5.4, 0.5, -Math.PI / 2)}`,
    beats: [[8, {}, 1], [1, { dodge: true, mx: 1 }, 1], [5, { mx: 1 }, 1], [1, { attack: true, mx: 1 }, 1], [3, {}, 1], [10, {}, 0.5], [36, {}, 1]],
    // 대시부터 어깨로 받고 칼자루로 치는 데까지, 옆에서 가까이 따라간다
    cam: ({ h }) => ({ p: [h.x + 0.5, 0.85, h.z + 3.3], t: [h.x + 0.7, 0.7, h.z], fov: 40 }),
    text: [label("대시 스킬", "에폴레", "어깨로 받고, 칼자루로 친다", [0.3, 2.9])],
  },
  {
    name: "counter", hud: true, foe: true,
    // 기계를 깨워 휘두르게 한다. 닿기 직전에 받아치고, 곧바로 반격한다
    setup: `${foeAt(-1.2, 0.5)} Object.assign(w.foes[0], { mode: 'idle', t: 0, rest: 0, hold: 0, hp: 14220, poise: 100, crack: 0, melt: 0, flinch: 0 }); ${place(-2.9, 0.5, -Math.PI / 2)}`,
    beats: (left) => [[Math.max(1, left - 5), {}, 1], [1, { parry: true }, 1], [5, {}, 1], [5, {}, 0.5], [6, {}, 1], [1, HIT, 1], [6, {}, 1], [4, {}, 0.5], [44, {}, 1]],
    cam: ({ u, h, f }) => ({ p: [(h.x + f.x) / 2 + lerp(0.5, -0.2, u), 1.0, h.z + lerp(3.5, 3.9, u)], t: [(h.x + f.x) / 2, 0.85, h.z], fov: 38 }),
    text: [label("반격 스킬", "리포스트", "받아 낸 칼로 그대로 밀어 올려 친다", [0.3, 4.6])],
  },
  {
    name: "swap", hud: true,
    setup: `${foeAt(-1.2, 0.5)} ${FOE} Object.assign(w.foes[0], { poise: 5, crack: 3, crackT: 9999 }); w.swapCool = 0; g.step(1, { swap: 1 }); w.swapCool = 0; ${place(-2.9, 0.5, -Math.PI / 2)} g.step(30, {});`,
    beats: [[16, {}, 1], [1, HIT, 1], [12, {}, 1], [1, { swap: 2 }, 1], [22, {}, 1], [4, {}, 0.5], [10, {}, 1], [5, {}, 0.5], [50, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      mem.cut ||= h.who === "rene" ? 1 : 0;
      // 프리마가 흐트러뜨리는 것을 옆에서 → 르네가 옆에서 달려드는 것을 뒤로 물러나 넓게 (물러난 프리마의 허물, 달려드는 르네, 기계가 한 화면에 든다)
      if (!mem.cut) return { p: [(h.x + f.x) / 2 - 0.3, 1.1, h.z + 4.2], t: [(h.x + f.x) / 2, 0.95, h.z], fov: 38 };
      mem.t0 ??= time;
      const u = ease((time - mem.t0) / 2.6);
      return { p: [f.x + lerp(1.4, 0.7, u), lerp(1.55, 1.15, u), f.z + lerp(5.8, 4.4, u)], t: [f.x - lerp(1.1, 0.5, u), 0.8, f.z + lerp(0.9, 0.1, u)], fov: 40 };
    },
    text: [label("교대", "프리마 → 르네", "흐트러뜨린 직후에 바꾸면 연계 스킬로 들어온다", [0.3, 1.9])],
  },
  {
    name: "fatal", hud: true,
    // 흐트러진 기계를 그대로 끝낸다
    setup: `${foeAt(-1.2, 0.5)} Object.assign(w.foes[0], { mode: 'broken', t: 0, hold: 300, hp: 14220, poise: 0, crack: 0, melt: 0, flinch: 0 }); ${place(-3.6, 0.5, -Math.PI / 2)}`,
    beats: [[8, {}, 1], [1, { fatal: true }, 1], [50, {}, 1], [6, {}, 0.5], [30, {}, 1]],
    cam: ({ h, f, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "fatal" && h.mode === "attack" && h.t >= 34 ? 1 : 0);
      // 두 번의 내리치기는 옆에서, 뛰어올라 내리찍는 것은 기계의 뒤 낮은 곳에서 올려다본다
      if (!mem.cut) return { p: [(h.x + f.x) / 2 - 0.2, 1.0, h.z + 3.9], t: [(h.x + f.x) / 2, 0.85, h.z], fov: 38 };
      return { p: [f.x + 1.7, 0.45, f.z + 1.7], t: [h.x + 0.3, 1.0 + h.y * 0.5, h.z], fov: 40 };
    },
    text: [label("치명 스킬", "쿠 드 그라스", "흐트러진 상대를 세 번 내리친다", [0.3, 4.6])],
  },
  {
    name: "burst",
    setup: `${foeAt(-1.2, 0.5)} ${FOE} Object.assign(w.foes[0], { crack: 5, crackT: 9999 }); ${place(-3.4, 0.5, -Math.PI / 2)} h.burst = 100;`,
    beats: [[6, {}, 1], [1, { burst: true }, 1], [30, {}, 1], [14, {}, 0.5], [26, {}, 1], [4, {}, 0.25], [64, {}, 1]],
    cam: ({ h, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "burst" && h.mode === "attack" ? (h.t >= 63 ? 2 : h.t >= 39 ? 1 : 0) : 0);
      // 떠오르는 르네를 앞의 낮은 곳에서 올려다본다 → 높은 곳에서 둘레로 퍼지는 기둥을 본다 → 낮고 넓게 마지막 폭발을 본다
      if (mem.cut === 0) return { p: [h.x + 2.4, 0.35, h.z + 2.3], t: [h.x, 0.95 + h.y * 0.85, h.z], fov: 42 };
      if (mem.cut === 1) return { p: [h.x - 1.5, 6.4, h.z + 6.2], t: [h.x + 0.3, 0.4, h.z], fov: 42 };
      return { p: [h.x - 1.7, 0.8, h.z + 4.3], t: [h.x + 0.5, 1.0, h.z], fov: 44 };
    },
    text: [label("버스트", "몽토방", "남은 균열을 모두 터뜨린다", [0.4, 5.6])],
  },
  {
    name: "end", fadeOut: 0.9,
    setup: `${foeAt(9, -6)} w.foes[0].mode = 'idle'; ${place(STAND.x, STAND.z, STAND.yaw)}`,
    beats: [[56, {}, 0.5]],
    // 르네를 화면 왼쪽에 두고, 오른쪽에 이름을 적는다 (이름 카드의 좌우를 뒤집은 것)
    cam: ({ u, h }) => ({ p: rel(h, lerp(2.5, 2.3, u), lerp(0.95, 0.8, u), 0.8), t: rel(h, 0, -0.62, 0.64), fov: 30 }),
    text: [{ ...END, at: [0.3, 9] }],
  },
];


/** 옆에서 두 사람을 넓게 보는 자리. */
const side = (h, f, dx = 0, dz = 4.2, y = 1.1) => ({ p: [(h.x + f.x) / 2 + dx, y, h.z + dz], t: [(h.x + f.x) / 2, 0.9, h.z], fov: 38 });
const BUDDY = `g.extra("lifir", ${STAND.x + 1.1}, ${STAND.z - 0.45}, ${STAND.yaw});`;
/** 프리마의 컷. 리프가 주인공이고, 처음과 끝의 선 모습에만 리피르가 함께 선다. */
const PRIMA = [
  {
    name: "intro", fadeIn: 0.9,
    setup: `${place(STAND.x, STAND.z, STAND.yaw)} h.armed = 0; ${BUDDY}`,
    beats: [[78, {}, 1], [1, { parry: true }, 1, "g.extraArm()"], [66, {}, 1]],
    // 두 사람의 등 뒤 낮은 곳에서 시작해 돌아 앞에 선다. 리프가 앞이고 리피르는 그 왼쪽 뒤다
    cam: ({ u, h }) => {
      const a = lerp(0.35, Math.PI - 0.3, ease(u * 1.05)), r = lerp(2.3, 3.0, ease(u)), y = lerp(0.3, 0.85, ease(u)), cx = h.x + 0.5, cz = h.z - 0.2;
      return { p: ring(cx, cz, a + Math.PI, r, y), t: [cx, lerp(0.7, 0.62, ease(u)), cz], fov: 36 };
    },
  },
  {
    name: "name",
    setup: `g.extra(null); h.armed = 9999; h.safe = 99999;`,
    beats: [[70, {}, 0.5]],
    cam: ({ u, h }) => ({ p: rel(h, lerp(2.3, 2.1, u), lerp(0.7, 0.55, u), 0.84), t: rel(h, 0, 0.5, 0.68), fov: 30 }),
    text: [{ ...NAME_P, at: [0.35, 4.3] }],
  },
  {
    name: "combo", hud: true,
    setup: `${foeAt(-1.2, 0.5)} ${FOE} ${place(-3.2, 0.5, -Math.PI / 2)}`,
    beats: [[12, {}, 1], [50, HIT, 1], [16, {}, 1], [5, {}, 0.25], [44, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      const mid = [(h.x + f.x) / 2, 0.95, (h.z + f.z) / 2];
      mem.cut = Math.max(mem.cut ?? 0, h.mode === "attack" ? (h.combo >= 3 ? 2 : h.combo === 2 ? 1 : 0) : 0);
      // 옆에서 넓게 (1타, 2타) → 등 뒤 낮게 (회전 베기) → 등 뒤 옆의 높은 곳에서 (올려 베기와 내려찍기)
      if (mem.cut === 0) return { p: [mid[0] - 0.3 + time * 0.25, 1.1, mid[2] + 4.2], t: mid, fov: 36 };
      if (mem.cut === 1) return { p: rel(h, -2.3, 1.2, 0.8), t: [f.x, 0.9, f.z], fov: 40 };
      return { p: [h.x - 1.7, 1.75, h.z + 3.9], t: [f.x - 0.5, 0.75, f.z], fov: 42 };
    },
    text: [label("기본기", "이어 베기", "롱소드로 다섯 번", [0.4, 4.4])],
  },
  {
    name: "heavy", hud: true,
    setup: `${foeAt(-1.2, 0.5)} ${FOE} ${place(-3.9, 0.5, -Math.PI / 2)}`,
    beats: [[8, {}, 1], [1, { heavy: true }, 1], [10, {}, 1], [5, {}, 0.25], [44, {}, 1]],
    cam: ({ u, h, f }) => ({ p: [f.x + lerp(1.9, 1.6, u), 0.75, f.z + lerp(2.6, 2.3, u)], t: [h.x + 0.6, 0.9, h.z], fov: 38 }),
    text: [label("강공격", "가르기", "치켜들어 바닥까지 내리쪼갠다", [0.3, 3.0])],
  },
  {
    name: "skill1", hud: true,
    setup: `${foeAt(-1.2, 0.5)} ${FOE} ${place(-3.6, 0.5, -Math.PI / 2)}`,
    beats: [[6, {}, 1], [1, { skill: true }, 1], [8, {}, 1], [5, {}, 0.5], [50, {}, 1]],
    cam: ({ u, h, f }) => side(h, f, lerp(-0.4, 0.3, u), lerp(4.0, 3.6, u), 1.0),
    text: [label("스킬 1", "디솔루티오", "달군 검으로 그어 용해를 건다", [0.3, 3.2])],
  },
  {
    name: "passive", hud: true,
    // 속성흔 둘이 떠 있다. 다가가면 끌려와 흡수되고, 검에 그 속성이 깃든다
    setup: `${foeAt(0.5, 0.5)} ${FOE} ${place(-4.6, 0.5, -Math.PI / 2)} h.armed = 0; w.traces.push({ el: "ether", x: -1.8, z: 1.0, life: 9999 }, { el: "fire", x: -1.4, z: 0.0, life: 9999 }); Object.assign(h.buffs, { fire: 0, water: 0, air: 0, earth: 0, ether: 0 }); h.infuse = null;`,
    beats: [[24, {}, 1], [32, { mx: 1 }, 1], [14, {}, 1], [1, HIT, 1], [20, HIT, 1], [30, {}, 1]],
    cam: ({ u, h, f }) => ({ p: [h.x + lerp(1.6, 0.9, u), lerp(0.9, 1.05, u), h.z + lerp(3.3, 3.8, u)], t: [h.x + lerp(0.9, 0.6, u), 0.75, h.z + 0.2], fov: 38 }),
    text: [label("패시브", "알케미아 · 마그눔 오푸스", "속성흔을 흡수하면 그 속성이 검에 깃든다", [0.3, 3.9])],
  },
  {
    name: "skill2", hud: true,
    // 불과 공기의 강화를 지닌 채 쓴다: 둘을 태워 불의 파동이 멀리 나간다
    setup: `${foeAt(0.4, 0.5)} ${FOE} ${place(-4.2, 0.5, -Math.PI / 2)} Object.assign(h.buffs, { fire: 300, air: 300, water: 0, earth: 0, ether: 0 }); h.infuse = "fire";`,
    beats: [[10, {}, 1], [1, { skill2: true }, 1], [8, {}, 1], [5, {}, 0.5], [46, {}, 1]],
    cam: ({ u, h, f }) => ({ p: [h.x + lerp(1.2, 2.4, u), 1.2, h.z + 4.8], t: [h.x + 2.2, 0.85, h.z], fov: 40 }),
    text: [label("스킬 2", "트란스무타티오", "지닌 속성을 태워 참격의 파동을 내보낸다", [0.3, 3.0])],
  },
  {
    name: "weapon", hud: true,
    setup: `${foeAt(0.2, 0.5)} ${FOE} ${place(-4.2, 0.5, -Math.PI / 2)} Object.assign(h.buffs, { fire: 0, water: 0, air: 0, earth: 0, ether: 0 }); h.infuse = null; h.cool3 = 0;`,
    // 조각을 내쏘아 박고, 복제본으로 두 번 베고, 되모은다
    beats: [[8, {}, 1], [1, { weapon: true }, 1], [34, {}, 1], [1, { mx: 1, run: true }, 1], [16, { mx: 1, run: true }, 1], [1, HIT, 1], [10, HIT, 1], [12, {}, 1], [1, { weapon: true }, 1], [6, {}, 0.5], [44, {}, 1]],
    cam: ({ u, h, f }) => ({ p: [(h.x + f.x) / 2 + lerp(-0.6, 0.2, u), 1.15, h.z + lerp(4.9, 4.2, u)], t: [(h.x + f.x) / 2 + 0.2, 0.85, h.z], fov: 40 }),
    text: [label("무기 스킬 · 마테리아", "솔베 에트 코아굴라", "칼날의 조각을 내쏘고, 복제본으로 싸우고, 되모은다", [0.3, 5.6])],
  },
  {
    name: "rush", hud: true,
    setup: `${foeAt(-0.6, 0.5)} ${FOE} ${place(-5.2, 0.5, -Math.PI / 2)}`,
    beats: [[8, {}, 1], [1, { dodge: true, mx: 1 }, 1], [5, { mx: 1 }, 1], [1, { attack: true, mx: 1 }, 1], [3, {}, 1], [6, {}, 0.5], [34, {}, 1]],
    cam: ({ h }) => ({ p: [h.x + 0.5, 0.85, h.z + 3.3], t: [h.x + 0.7, 0.75, h.z], fov: 40 }),
    text: [label("대시 스킬", "수블리마티오", "미끄러져 들어가 솟구쳐 올려 벤다", [0.3, 2.6])],
  },
  {
    name: "counter", hud: true, foe: true,
    setup: `${foeAt(-1.2, 0.5)} Object.assign(w.foes[0], { mode: 'idle', t: 0, rest: 0, hold: 0, hp: 14220, poise: 100, crack: 0, melt: 0, flinch: 0 }); ${place(-2.9, 0.5, -Math.PI / 2)}`,
    beats: (left) => [[Math.max(1, left - 5), {}, 1], [1, { parry: true }, 1], [5, {}, 1], [5, {}, 0.5], [6, {}, 1], [1, HIT, 1], [4, {}, 1], [3, {}, 0.5], [44, {}, 1]],
    // 베며 지나가 등 뒤에 서는 것이 다 들게, 조금 물러나 넓게 본다
    cam: ({ u, f }) => ({ p: [f.x + lerp(-0.3, 0.3, u), 1.1, f.z + 4.9], t: [f.x + 0.2, 0.85, f.z], fov: 40 }),
    text: [label("반격 스킬", "픽사티오", "받아친 뒤, 베며 지나가 등 뒤에 선다", [0.3, 4.4])],
  },
  {
    name: "swap", hud: true,
    setup: `${foeAt(-1.2, 0.5)} ${FOE} Object.assign(w.foes[0], { poise: 5 }); w.swapCool = 0; g.step(1, { swap: 2 }); w.swapCool = 0; ${place(-2.9, 0.5, -Math.PI / 2)} g.step(30, {});`,
    beats: [[16, {}, 1], [1, HIT, 1], [18, {}, 1], [1, { swap: 1 }, 1], [18, {}, 1], [3, {}, 0.5], [4, {}, 1], [3, {}, 0.5], [46, {}, 1]],
    cam: ({ time, h, f, mem }) => {
      mem.cut ||= h.who === "prima" ? 1 : 0;
      if (!mem.cut) return { p: [(h.x + f.x) / 2 - 0.3, 1.1, h.z + 4.2], t: [(h.x + f.x) / 2, 0.95, h.z], fov: 38 };
      mem.t0 ??= time;
      const u = ease((time - mem.t0) / 2.4);
      return { p: [f.x + lerp(1.4, 0.7, u), lerp(1.55, 1.15, u), f.z + lerp(5.8, 4.4, u)], t: [f.x - lerp(1.1, 0.5, u), 0.8, f.z + lerp(0.9, 0.1, u)], fov: 40 };
    },
    text: [label("교대", "르네 → 프리마", "흐트러뜨린 직후에 바꾸면 연계 스킬로 들어온다", [0.3, 1.9])],
  },
  {
    name: "fatal", hud: true,
    setup: `${foeAt(-1.2, 0.5)} Object.assign(w.foes[0], { mode: 'broken', t: 0, hold: 300, hp: 14220, poise: 0, crack: 0, melt: 0, flinch: 0 }); ${place(-3.6, 0.5, -Math.PI / 2)}`,
    beats: [[8, {}, 1], [1, { fatal: true }, 1], [41, {}, 1], [5, {}, 0.5], [38, {}, 1]],
    cam: ({ h, f, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "fatal" && h.mode === "attack" && h.t >= 24 ? 1 : 0);
      if (!mem.cut) return { p: [(h.x + f.x) / 2 - 0.2, 1.0, h.z + 3.9], t: [(h.x + f.x) / 2, 0.85, h.z], fov: 38 };
      return { p: [f.x + 1.7, 0.45, f.z + 1.7], t: [h.x + 0.3, 1.0 + h.y * 0.5, h.z], fov: 40 };
    },
    text: [label("치명 스킬", "카푸트 모르투움", "흐트러진 상대를 네 번 베어 끝낸다", [0.3, 3.6])],
  },
  {
    name: "burst",
    setup: `${foeAt(-0.4, 0.5)} ${FOE} Object.assign(w.foes[0], { melt: 400, burn: 490 }); ${place(-4.4, 0.5, -Math.PI / 2)} h.burst = 100; Object.assign(h.buffs, { fire: 0, water: 0, air: 0, earth: 0, ether: 0 }); h.infuse = null;`,
    beats: [[6, {}, 1], [1, { burst: true }, 1], [28, {}, 1], [6, {}, 0.5], [21, {}, 1], [4, {}, 0.25], [56, {}, 1]],
    cam: ({ h, f, mem }) => {
      mem.cut = Math.max(mem.cut ?? 0, h.move === "burst" && h.mode === "attack" ? (h.t >= 46 ? 2 : h.t >= 25 ? 1 : 0) : 0);
      // 검을 세워 빛을 모으는 리프를 앞의 낮은 곳에서 → 줄지어 솟는 빛기둥을 옆의 높은 곳에서 → 마지막 폭발을 낮고 넓게
      if (mem.cut === 0) return { p: [h.x + 2.7, 0.45, h.z + 2.5], t: [h.x, 0.8, h.z], fov: 40 };
      if (mem.cut === 1) return { p: [h.x + 1.6, 3.6, h.z + 6.4], t: [h.x + 2.4, 0.6, h.z], fov: 42 };
      return { p: [h.x - 1.2, 0.8, h.z + 4.6], t: [h.x + 2.2, 1.1, h.z], fov: 44 };
    },
    text: [label("버스트", "프로이엑티오", "걸려 있는 상태를 모두 터뜨린다", [0.4, 5.2])],
  },
  {
    name: "end", fadeOut: 0.9,
    setup: `${foeAt(9, -6)} w.foes[0].mode = 'idle'; ${place(STAND.x, STAND.z, STAND.yaw)} ${BUDDY} g.extraArm();`,
    beats: [[56, {}, 0.5]],
    // 두 사람을 화면 왼쪽에 두고, 오른쪽에 이름을 적는다
    cam: ({ u, h }) => ({ p: rel(h, lerp(3.2, 3.0, u), lerp(0.6, 0.45, u), 0.85), t: rel(h, 0, -1.05, 0.62), fov: 32 }),
    text: [{ ...END_P, at: [0.3, 9] }],
  },
];
const SHOTS = WHO === "prima" ? PRIMA : RENE;

// ---- 화면에 얹는 것: 검은 띠, 어둠, 글. 한 장마다 밖에서 정해 준 대로만 그린다 (시간이 흐르지 않으므로 CSS의 움직임은 쓰지 않는다)
const CSS = `
#start, #veil, #grow, #help { display: none !important; }
#hud > *:not(#foebars):not(#pops):not(#cutin) { display: none !important; }
body.bare #hud { display: none !important; }
#pops span { animation: none !important; }
.foehp.stun { box-shadow: 0 0 0 1px #8a6a3a !important; }
.foehp > span { display: none !important; }
#cine { position: fixed; inset: 0; z-index: 50; pointer-events: none; font-size: ${H / 54}px; color: #f4f6fa; }
#cine .bar { position: absolute; left: 0; right: 0; height: 11%; background: #05070c; }
#cine .bar.b { bottom: 0; }
#cine .black { position: absolute; inset: 0; background: #05070c; opacity: 0; }
#cine > div[data-id] { position: absolute; opacity: 0; text-shadow: 0 0 0.5em #05070ccc, 0 0.08em 0.1em #05070c; }
#cine small { display: block; font-size: 1em; font-weight: 700; letter-spacing: 0.32em; color: ${TINT.hot}; }
#cine i { display: block; height: 0.14em; background: linear-gradient(90deg, ${TINT.hot}, ${TINT.hot}00); }
#cine [data-id="label"] { left: 6.5%; bottom: 16.5%; }
#cine [data-id="label"] b { display: block; margin: 0.12em 0 0.1em; font-size: 3.1em; font-weight: 800; letter-spacing: 0.04em; line-height: 1.1; }
#cine [data-id="label"] span { display: block; padding-top: 0.45em; border-top: 0.12em solid ${TINT.hot}; font-size: 1.05em; font-weight: 600; color: #e6e9f0; }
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
function overlay({ black, items, frame, fps, bare }) {
  let root = document.getElementById("cine");
  if (!root) {
    root = document.createElement("div");
    root.id = "cine";
    root.innerHTML = '<div class="bar"></div><div class="bar b"></div><div class="black"></div>';
    document.body.append(root);
  }
  document.body.classList.toggle("bare", bare);
  const seen = new Set();
  for (const it of items) {
    let el = root.querySelector(`[data-id="${it.id}"]`);
    if (!el) ((el = document.createElement("div")), (el.dataset.id = it.id), root.insertBefore(el, root.querySelector(".black")));
    if (el.dataset.html !== it.html) ((el.dataset.html = it.html), (el.innerHTML = it.html));
    el.style.opacity = String(it.o);
    el.style.transform = `translateX(${it.x}em)`;
    // 가는 줄은 글이 나타나는 동안 왼쪽에서부터 그어진다
    for (const line of el.querySelectorAll("i")) line.style.clipPath = it.id === "end" ? `inset(0 ${50 - it.o * 50}% 0 ${50 - it.o * 50}%)` : `inset(0 ${100 - it.grow * 100}% 0 0)`;
    seen.add(it.id);
  }
  for (const el of root.querySelectorAll("[data-id]")) if (!seen.has(el.dataset.id)) el.style.opacity = "0";
  root.querySelector(".black").style.opacity = String(black);
  // 피해의 숫자: 떠오르며 0.8초 뒤에 사라진다
  for (const p of document.querySelectorAll("#pops span")) {
    if (!p.dataset.born) p.dataset.born = String(frame);
    const age = (frame - Number(p.dataset.born)) / fps;
    if (age > 0.8) p.remove();
    else ((p.style.transform = `translate(-50%, calc(-50% - ${age * 3.2}em)) scale(${age < 0.08 ? 1.5 - age * 6 : 1})`), (p.style.opacity = String(Math.min(1, (0.8 - age) / 0.25))));
  }
}

// 찍는 동안 소스가 바뀌어도 페이지를 새로 읽지 않게 한다 (새로 읽으면 얹어 둔 띠와 글이 사라지고 게임이 처음으로 돌아간 채로 계속 찍힌다. 한 번 그렇게 망쳤다)
const server = await createServer({ server: { port: Number(process.env.SHOT_PORT ?? 4196), strictPort: false, hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
let total = 0;
const began = Date.now();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.log("페이지 오류:", String(e).slice(0, 300)));
  await page.goto(server.resolvedUrls.local[0] + "?shot");
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => window.__game.ready);
  await page.addStyleTag({ content: CSS });
  // 주인공을 불러 낸다. 프리마의 모습은 리프다. 속성 발생기는 꺼 둔다 (바닥에 흩어진 흔이 화면을 어지럽힌다).
  // 르네의 영상에서는 속성흔이 아예 남지 않게 한다 (연계의 컷에서 프리마가 잠깐 나올 때 보인다)
  await page.evaluate((who) => {
    const g = window.__game, w = g.world;
    g.pick(who === "prima" ? "lif" : "lifir");
    g.jumpless = true;
    if (who === "rene") g.step(1, { swap: 2 });
    w.emitters.length = 0;
    if (who === "rene") for (const el of Object.keys(w.traceGap)) w.traceGap[el] = 1e9;
    g.step(40, {});
    w.traces.length = 0;
    w.swapCool = 0;
  }, WHO);
  for (const s of SHOTS) {
    if (only && !only.split(",").includes(s.name)) continue;
    let st = await page.evaluate(([code, who]) => {
      const g = window.__game, w = g.world, h = w.hero;
      // 주인공이 나와 있어야 한다 (연계의 컷은 제 준비에서 다른 사람으로 바꾼다)
      if (h.who !== who) ((w.swapCool = 0), g.step(1, { swap: who === "rene" ? 2 : 1 }), g.step(30, {}));
      w.traces.length = 0;
      w.shard = null;
      g.extra(null);
      eval(code);
      document.querySelectorAll("#pops span").forEach((p) => p.remove());
      return g.film({ input: null, dt: 0, alpha: 1, snap: true });
    }, [s.setup, WHO]);
    // 기계가 휘두르는 컷: 휘두르기 시작할 때까지 돌리고, 닿기까지 남은 틱으로 차례를 짠다 (그동안은 찍지 않는다)
    if (s.foe) s.beats = s.beats(await page.evaluate(() => window.__game.untilFoe()));
    const fpt = (speed) => Math.max(1, Math.round(FPS / 30 / speed)), frames = s.beats.reduce((a, [n, , speed]) => a + n * fpt(speed), 0), dur = frames / FPS;
    if (s.foe) st = await page.evaluate(() => window.__game.film({ input: null, dt: 0, alpha: 1, snap: true }));
    const mem = {};
    const sheet = [];
    let k = 0;
    for (const [n, input, speed, js] of s.beats) {
      const sub = fpt(speed);
      // (차례에 코드가 딸려 있으면 그 차례의 첫 틱 앞에 돌린다: 곁에 선 사람이 검을 꺼내는 것 같은 일)
      if (js) await page.evaluate((code) => { const g = window.__game, w = g.world, h = w.hero; eval(code); }, js);
      for (let t = 0; t < n; t++) {
        for (let q = 1; q <= sub; q++) {
          const time = k / FPS, u = k / Math.max(1, frames - 1), cam = s.cam({ u, time, dur, h: st, f: { x: st.fx, z: st.fz }, mem });
          st = await page.evaluate((o) => window.__game.film(o), { input: q === 1 ? input : null, dt: 1 / 30 / sub, alpha: q / sub, cam });
          const black = Math.max(s.fadeIn ? 1 - ease(time / s.fadeIn) : 0, s.fadeOut ? ease((time - (dur - s.fadeOut)) / s.fadeOut) : 0);
          const items = (s.text ?? []).map((it) => {
            const a = out((time - it.at[0]) / 0.45), b = 1 - ease((time - it.at[1]) / 0.3);
            return { id: it.id, html: it.html, o: Math.min(a, b), x: (1 - a) * -1.6 - (1 - b) * 0.8, grow: out((time - it.at[0] - 0.1) / 0.7) };
          });
          await page.evaluate(overlay, { black, items, frame: total, fps: FPS, bare: !s.hud });
          if (k % 60 === 0 && !(await page.evaluate(() => !!document.getElementById("cine") && !!window.__game.jumpless))) throw new Error("페이지가 새로 읽혔다. 처음부터 다시 찍어야 한다");
          const shot = await page.screenshot({ type: "jpeg", quality: DRAFT ? 82 : 96 });
          writeFileSync(`${TMP}/f${String(total).padStart(5, "0")}.jpg`, shot);
          if (DRAFT && k % Math.max(1, Math.round(frames / 15)) === 0 && sheet.length < 15) sheet.push(shot.toString("base64"));
          k++;
          total++;
        }
      }
      // 초안에서는 차례의 끝마다 어디까지 왔는지 적는다 (느려지는 때와 컷이 바뀌는 때를 맞추는 데 쓴다)
      if (DRAFT) console.log(`  ${s.name} +${n}틱: ${st.who} ${st.mode} ${st.move}${st.mode === "attack" ? ` ${st.combo} t=${st.t}` : ` t=${st.t}`} x=${st.x.toFixed(1)} 기계=${st.fmode}`);
    }
    console.log(`${s.name}: ${dur.toFixed(2)}초 (${frames}장), 지금까지 ${(total / FPS).toFixed(1)}초, ${((Date.now() - began) / 1000).toFixed(0)}초 걸림`);
    if (DRAFT) {
      const p2 = await browser.newPage({ viewport: { width: 3 * 640, height: Math.ceil(sheet.length / 3) * 360 } });
      await p2.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px);background:#111">${sheet.map((f) => `<img src="data:image/jpeg;base64,${f}" style="width:640px;display:block">`).join("")}</body>`);
      await p2.screenshot({ path: `${OUT}/sheet-${WHO}-${s.name}.png` });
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
