// 르네 (르네 드 몽토방). 위그드라실 샤를마뉴 분대의 분대원. 설정화: docs/character/sheets/rene.webp
// alles의 인물 규격을 따른다 (agent.ts와 같은 뼈대): 3등신 반, 머리 폭 10단위, 텍스처는 1단위에 3픽셀이고 얼굴만 4픽셀.
// 모델은 -Z(앞)를 보고 오른손이 +X다. 왼팔(-X)은 어깨부터 손끝까지 흰 돌을 깎은 듯한 갑옷이고, 금 간 자리에서 호박색 빛이 난다.
// 허벅지까지 오는 긴 머리는 두 마디(mantleA, mantleB)로 흔들린다. 치마는 다리를 따라 움직이도록 허벅지에 붙였다.
// 대검은 싸울 때만 손에 나타난다 (blade 뼈를 켜고 끈다).

import { arts } from "./arts";
import { placeFaces } from "./faces";
import { placeFlamberge } from "./flamberge";
import { greats } from "./greats";
import { flex, hash, hex, mat, on, type Paint, pick, ramp, sculpt, silk, steel, strands } from "./kit";
import { merged } from "./moves";
import { heroAnims } from "./strides";
import type { AnimDef, BoneDef, Key, ModelDef, RGBA, V3 } from "./types";

/** 골반과 턱의 높이. 리프보다 다리가 길다 (172cm). */
const HIP = 13, N = 23.6;
/** 몸통의 반폭. 가늘다. */
const W = 2.9;
const { boxes, add, pair, bar } = sculpt();
const C = {
  skin: ramp("#a8685e", "#d99a84", "#f4c3a8", "#ffe0c8", "#fff1e4"),
  hair: ramp("#06070b", "#0e1018", "#181b26", "#242838", "#363d52", "#66708c"),
  white: ramp("#8e92a4", "#b9bdca", "#dcdfe6", "#eff1f4", "#fafbfc", "#ffffff"),
  suit: ramp("#09090c", "#121217", "#1c1c23", "#292932"),
  strap: ramp("#150f0d", "#241a16", "#362821", "#4c392f", "#66503f"),
  gold: ramp("#5a3a18", "#946a26", "#c89a3e", "#edc866", "#fff0a8"),
  amber: ramp("#9c400a", "#e07c14", "#ffb62e", "#ffe28a", "#fff6d2"),
  stone: ramp("#6a6c78", "#9a9ca8", "#c5c7ce", "#e3e4e9", "#f5f5f7", "#ffffff"),
  hose: ramp("#110d0d", "#1e1715", "#2d231f", "#3f322c"),
  silver: ramp("#262a38", "#454c5e", "#6c7688", "#98a3b4", "#c6d0dc", "#f2f7fb"),
};
const white = (o: { lift?: number; fold?: number; trim?: number } = {}) => silk(C.white, { gold: C.gold, fold: 0.03, ...o });
const suit = (lift = 0) => silk(C.suit, { fold: 0, lift });
const lock = strands(C.hair, N);
const skin = (lift = 0): Paint => (t) => pick(C.skin, 0.74 + 0.1 * t.ny - 0.04 * t.nz + lift);
const gold = mat(C.gold, { edge: 0.24, grain: 0 });
/** 띠: 양 가장자리에 밝은 선이 서고 가운데는 짙다. */
const strap = (lift = 0): Paint => (t) => {
  const p = on(t), e = Math.min(p.top, p.low);
  return p.n !== 1 && e < 0.3 && p.h < 2 ? C.strap[4] : pick(C.strap, 0.46 + 0.12 * t.ny + lift);
};
/** 죔쇠: 놋쇠의 작은 판. 위는 밝고 아래는 짙다. */
const buckle: Paint = (t) => (Math.abs(t.nz) < 0.5 ? C.gold[2] : t.fy > 0.66 ? C.gold[4] : t.fy > 0.3 ? C.gold[3] : C.gold[1]);
/** 돌 갑옷: 매끈한 흰 돌에 위아래의 명암. seed마다 금 하나가 세로로 구불거리며 지나고 거기서 호박색 빛이 난다. glow면 아랫모서리도 달아 있다. */
const stone = (o: { lift?: number; seed?: number; crack?: boolean; glow?: boolean } = {}): Paint => (t) => {
  const p = on(t), s = o.seed ?? 0;
  if (p.n !== 1) {
    if (o.glow && p.low < 0.34) return C.amber[2];
    if (o.glow && p.low < 0.67) return C.amber[1];
    if (o.crack !== false && p.w > 1.4) {
      const at = p.w * (0.34 + 0.3 * hash(s, 1)) + Math.sin(p.v * 1.5 + s * 2.3) * 0.3, d = p.u - at, k = Math.floor(p.v / 1.7), f = p.v - k * 1.7, side = (k + s) % 2 ? 1 : -1;
      if (Math.abs(d) < 0.17) return C.amber[3];
      // 곁가지: 금에서 비스듬히 짧게 뻗는다
      if (f > 0.5 && f < 1.2 && d * side > 0 && Math.abs(Math.abs(d) - (f - 0.5) * 0.9) < 0.17) return C.amber[2];
    }
  }
  let v = 0.66 + 0.15 * t.ny - 0.07 * t.nz + (o.lift ?? 0) + (p.n === 1 ? 0 : 0.16 * (p.v / p.h - 0.55));
  if (p.n !== 1 && (p.top < 0.34 || p.side < 0.34)) v += 0.14;
  return pick(C.stone, v);
};
type Iris = [RGBA, RGBA, RGBA, RGBA];
const RED: Iris = [hex("#7a0c16"), hex("#d42226"), hex("#f4483a"), hex("#ffa692")];

// ---- 얼굴: 표정은 faces.ts가 그린 판을 앞에 붙인다. 두 눈 모두 붉다. 눈꼬리가 조금 올라가고 입을 다문 차분한 얼굴
for (const [w, lo, hi, back] of [[5, 3, 10, 3.8], [4.75, 2, 3, 3], [4, 1, 2, 2.2], [2.75, 0.25, 1, 1.2]]) add("head", [-w, N + lo, -4.3], [w, N + hi, back], (t) => (Math.abs(t.nx) > 0.5 && (t.z > 0.2 || lo < 3) ? C.skin[2] : skin(-0.06)(t)));
const before = boxes.length;
const faces = placeFaces(add, N, -4.3, { skin: C.skin[3], shade: C.skin[2], lash: hex("#0e0c14"), brow: hex("#14151e"), eyes: "sharp", stern: true, iris: RED });
for (const b of boxes.slice(before)) b.density = 4;
pair("head", [4.8, N + 3.1, -1.5], [5.6, N + 5.2, -0.1], (t) => (Math.abs(t.nx) > 0.5 && t.fz > 0.3 && t.fz < 0.75 && t.fy > 0.25 && t.fy < 0.8 ? C.skin[1] : C.skin[3]), [0, -18, 0], [4.8, N + 4, -1.5]);

// ---- 머리카락: 허벅지까지 오는 곧은 흑발. 앞머리는 눈 사이로 한 가닥이 길게 내려오고, 옆머리는 가슴까지 내려온다
add("head", [-5.1, N + 8.6, -4], [5.1, N + 10.6, 4.4], lock());
add("head", [-4.3, N + 10.6, -3.3], [4.3, N + 11.6, 3.8], lock(0.04));
add("head", [-3, N + 11.6, -2.2], [3, N + 12.2, 2.8], lock(0.08));
pair("head", [4.6, N + 6.2, -3.2], [5.6, N + 9.4, 4.2], lock());
add("head", [-5, N + 3.6, 3], [5, N + 9.4, 4.7], lock(-0.02));
// 앞머리: 가르마는 오른쪽에 있고 가닥이 왼쪽으로 흐른다. 가운데 가닥이 가장 길다
([[4.5, 5.0, 8, 1], [3.0, 6.1, 6, 1.1], [1.5, 5.4, 4, 1.05], [0.2, 4.3, 2, 0.9], [-1.3, 5.6, -3, 1.05], [-2.8, 6.3, -6, 1.1], [-4.3, 5.1, -9, 1]] as const).forEach(([x, low, a, w], i) => {
  const z = -5.05 + (i % 2) * 0.12, piv: V3 = [x, N + 10, -4.5];
  add("head", [x - 0.95 * w, N + 7.9, z], [x + 0.95 * w, N + 10.4, z + 1.1], lock(0.05), [0, 0, a], piv);
  add("head", [x - 0.72 * w, N + low + 0.7, z + 0.04], [x + 0.72 * w, N + 8, z + 0.9], lock(0.1), [0, 0, a], piv);
  add("head", [x - 0.4 * w, N + low - 0.1, z + 0.08], [x + 0.4 * w, N + low + 0.9, z + 0.8], lock(0.14), [0, 0, a], piv);
});
// 귀를 덮고 어깨 뒤로 넘어가는 옆머리
pair("head", [4.4, N + 0.6, -2.3], [5.9, N + 6.6, 4.6], lock(0.02));
add("head", [-5, N + 0.2, 2.6], [5, N + 4, 5], lock());
// 귀 앞의 긴 옆머리: 어깨 앞으로 가슴까지 내려오며 가늘어진다
pair("head", [4.4, N + 3, -4.7], [5.6, N + 9.4, -2.9], lock(0.03));
pair("head", [4.55, N - 0.6, -4.6], [5.5, N + 3.1, -3.2], lock(0.08));
pair("head", [4.65, N - 3.4, -4.5], [5.4, N - 0.4, -3.35], lock(0.12));
pair("head", [4.78, N - 5.0, -4.4], [5.3, N - 3.2, -3.5], lock(0.16));
// 뒷머리 (몸의 뼈에 달린 두 마디): 등을 덮고 허벅지까지 내려온다. 끝은 가닥마다 길이가 다르다
const mane = strands(C.hair, N - 30);
add("mantleA", [-4.4, N - 3.6, 2.9], [4.4, N + 1.2, 4.5], mane(0.02));
add("mantleA", [-3.9, HIP + 2.2, 3.0], [3.9, N - 3.4, 4.3], mane(0.04));
add("mantleB", [-3.4, HIP - 2.2, 3.05], [3.4, HIP + 2.4, 4.1], mane(0.05));
([[-2.6, -6.2, 5], [-1.3, -7.3, 2], [0, -6.8, 0], [1.3, -7.5, -2], [2.6, -6.0, -5]] as const).forEach(([x, low, a], i) => {
  add("mantleB", [x - 0.8, HIP + low + 1.6, 3.1 + (i % 2) * 0.1], [x + 0.8, HIP - 2.0, 4.0], mane(0.08), [0, 0, a], [x, HIP - 2.0, 3.6]);
  add("mantleB", [x - 0.45, HIP + low, 3.15 + (i % 2) * 0.1], [x + 0.45, HIP + low + 1.8, 3.85], mane(0.14), [0, 0, a], [x, HIP - 2.0, 3.6]);
});
// 머리핀: 왼쪽 머리의 은색 날개꼴. 가운데에 호박색 보석
const silver = steel({ ramp: C.silver, lift: 0.1 });
bar("head", [-5.75, N + 7.3, -3.4], [-5.95, N + 9.0, -2.0], 0.5, 0.95, silver);
bar("head", [-5.95, N + 8.8, -2.1], [-6.15, N + 10.4, -0.7], 0.42, 0.6, silver);
bar("head", [-5.8, N + 7.4, -2.9], [-5.95, N + 7.9, -1.3], 0.42, 0.55, silver);
add("head", [-6.2, N + 8.0, -3.0], [-5.8, N + 8.75, -2.25], (t) => (t.fy + t.fz > 1.1 ? C.amber[3] : C.amber[2]), [45, 0, 0]);

// ---- 몸통: 호박색 선이 든 검은 옷 위에 목을 높이 감싸는 짧은 흰 재킷. 허리 옆이 트여 살이 보인다
const HEM = HIP + 5.1;
add("body", [-1.4, N - 1.6, -1.3], [1.4, N + 0.6, 1.4], skin(-0.12));
/** 검은 옷: 앞에 호박색의 가는 선 두 줄. 옆구리의 아래쪽은 트여 있다. */
const under: Paint = (t) => {
  if (Math.abs(t.nx) > 0.5 && t.y < HIP + 2.5 && Math.abs(t.z) < 1.3) return skin(-0.04)(t);
  if (t.nz < -0.5 && Math.abs(Math.abs(t.x) - 1.25) < 0.17 && t.y < HIP + 3.6) return C.amber[1];
  if (t.nz > 0.5 && Math.abs(Math.abs(t.x) - 1.1) < 0.17 && t.y < HIP + 3.4) return C.amber[1];
  return suit()(t);
};
add("body", [-2.15, HIP + 0.6, -1.75], [2.15, HEM + 0.2, 1.75], under);
/** 재킷: 앞은 지퍼를 따라 벌어져 검은 옷이 보인다. */
const coat = (lift = 0): Paint => (t) => {
  if (t.nz < -0.5 && Math.abs(t.x) < 0.5) return suit(0.04)(t);
  if (t.nz < -0.5 && Math.abs(t.x) < 0.84) return C.white[1];
  return white({ lift })(t);
};
add("body", [-W, HEM, -2.2], [W, N - 1, 2.2], coat());
// 가슴: 재킷의 앞이 두 단으로 조금 나온다. 아래는 그늘이 진다
add("body", [-2.5, HEM + 0.6, -3.0], [2.5, N - 3.4, -2.1], (t) => (t.ny < -0.5 || (Math.abs(t.nz) > 0.5 && t.fy < 0.26) ? C.white[1] : coat(0.06)(t)));
add("body", [-2.3, N - 3.5, -2.75], [2.3, N - 2.7, -2.1], coat(0.1));
// 밑단을 두르는 띠와 죔쇠
add("body", [-W - 0.12, HEM - 0.15, -2.35], [W + 0.12, HEM + 0.65, 2.35], strap());
add("body", [-0.5, HEM - 0.2, -2.6], [0.5, HEM + 0.7, -2.3], buckle);
// 가슴 띠와 죔쇠, 어깨에서 허리띠까지 내려오는 멜빵
add("body", [-W - 0.08, N - 3.05, -3.12], [W + 0.08, N - 2.35, -2.05], strap(0.02));
add("body", [-0.5, N - 3.15, -3.36], [0.5, N - 2.25, -3.08], buckle);
pair("body", [1.55, HEM + 0.6, -3.18], [2.15, N - 3.0, -2.95], strap(0.04));
pair("body", [1.55, N - 2.4, -2.9], [2.15, N - 1.0, -2.15], strap(0.04));
pair("body", [1.55, HIP + 0.9, -1.95], [2.15, HEM - 0.1, -1.72], strap(0.04));
pair("body", [1.55, HIP + 0.9, 1.72], [2.15, N - 1.0, 2.5], strap(0.04));
// 등판: 멜빵이 모이는 짙은 갈색의 판. 그 아래 흰 재킷에 금색 세모
add("body", [-2.3, N - 4.6, 2.2], [2.3, N - 2.2, 2.62], strap(-0.04));
add("body", [-0.6, N - 5.9, 2.2], [0.6, N - 5.3, 2.32], () => C.gold[3]);
// 세운 깃: 겉은 희고 안쪽은 호박색, 윗모서리에 금색 선
const collar: Paint = (t) => {
  if (t.nx * t.x + t.nz * (t.z - 0.3) < -0.2) return pick(C.gold, 0.5 + 0.3 * (t.fy - 0.5));
  if (t.ny > 0.5 || on(t).top < 0.34) return C.gold[3];
  return white({ lift: 0.06, fold: 0 })(t);
};
add("body", [-2.6, N - 1.4, 1.5], [2.6, N + 1.7, 2.4], collar);
pair("body", [2.0, N - 1.4, -1.5], [2.9, N + 1.5, 2.0], collar, [0, 0, -10], [2.4, N - 1.4, 0]);
pair("body", [1.2, N - 1.6, -2.6], [2.7, N + 1.0, -1.3], collar, [0, 0, -18], [2.1, N - 1.6, -2]);

// ---- 허리: 검은 속바지 위에 엇갈린 허리띠 두 줄. 왼쪽 허리에 주머니, 끝에 고리가 달린 띠가 늘어진다
add("body", [-3.2, HIP - 2.2, -2.05], [3.2, HIP + 0.9, 2.05], suit(-0.02));
// 치마의 윗단 (허리에 붙은 부분)
add("body", [-3.42, HIP - 1.0, -2.3], [3.42, HIP + 0.35, 2.3], white({ lift: 0.02 }));
bar("body", [-3.5, HIP + 1.25, -2.45], [3.5, HIP + 0.05, -2.45], 0.35, 0.8, strap(0.04));
bar("body", [-3.5, HIP - 0.15, -2.52], [3.5, HIP + 1.05, -2.52], 0.35, 0.8, strap());
bar("body", [3.5, HIP + 1.25, 2.45], [-3.5, HIP + 0.05, 2.45], 0.35, 0.8, strap(0.04));
bar("body", [3.5, HIP - 0.15, 2.52], [-3.5, HIP + 1.05, 2.52], 0.35, 0.8, strap());
pair("body", [3.3, HIP - 0.3, -2.4], [3.62, HIP + 1.2, 2.4], strap(0.02));
add("body", [-1.5, HIP + 0.1, -2.85], [-0.4, HIP + 1.15, -2.6], buckle);
// 주머니 (왼쪽 허리)
add("body", [-4.75, HIP - 2.5, -1.05], [-3.55, HIP - 0.1, 1.05], mat(C.strap, { grain: 0.06, lift: 0.04 }));
add("body", [-4.85, HIP - 1.0, -1.15], [-3.5, HIP + 0.0, 1.15], mat(C.strap, { grain: 0.06, lift: 0.12 }));
add("body", [-4.95, HIP - 1.35, -0.35], [-4.7, HIP - 0.55, 0.35], buckle);
// 늘어진 띠: 앞에 둘, 끝에 놋쇠 고리
for (const [x, len] of [[1.1, 2.6], [-2.4, 3.4]] as const) {
  add("body", [x - 0.3, HIP - len, -2.62], [x + 0.3, HIP + 0.2, -2.42], strap(0.06));
  add("body", [x - 0.42, HIP - len - 0.7, -2.66], [x + 0.42, HIP - len + 0.1, -2.44], (t) => (Math.min(t.fx, 1 - t.fx, t.fy, 1 - t.fy) < 0.3 ? C.gold[3] : C.strap[1]));
}

// ---- 팔. 오른팔: 흰 소매, 금색 선이 든 검은 토시, 손가락이 나온 검은 장갑
add("armR", [4, N - 5.8, -1.2], [6.3, N - 1, 1.2], white({ lift: 0.04 }));
add("armR", [6.2, N - 4.6, -0.75], [6.75, N - 3.0, 0.75], mat(C.strap, { grain: 0.06, lift: 0.06 }));
add("armR", [3.9, N - 4.9, -1.3], [6.4, N - 4.35, 1.3], strap());
add("foreR", [4.1, HIP + 3.4, -1.1], [6.2, N - 5.4, 1.1], white({ lift: 0.02 }));
/** 토시: 위아래에 금색 선, 가운데에 은색 띠. */
const bracer: Paint = (t) => {
  const p = on(t);
  if (p.n !== 1 && (p.top < 0.34 || p.low < 0.34)) return C.gold[3];
  if (p.n !== 1 && Math.abs(p.v - p.h * 0.5) < 0.2) return C.silver[3];
  return suit(0.04)(t);
};
add("foreR", [3.95, HIP + 1.3, -1.3], [6.35, HIP + 3.7, 1.3], bracer);
add("foreR", [4.45, HIP - 0.2, -0.88], [5.95, HIP + 1.5, 0.82], suit(0.06));
add("foreR", [4.55, HIP - 1.0, -0.8], [5.8, HIP - 0.1, 0.75], (t) => (t.nx > 0.5 && (Math.abs(t.fz - 0.33) < 0.08 || Math.abs(t.fz - 0.67) < 0.08) ? C.skin[1] : skin(-0.04)(t)));
add("foreR", [4.2, HIP - 0.3, -1.25], [4.75, HIP + 0.8, -0.75], skin(0.02));
// 왼팔: 돌 갑옷. 뿔이 솟은 견갑, 겹겹의 위팔 판(판 사이가 달아 있다), 팔꿈치 너머로 뾰족하게 솟은 팔뚝 판, 쇠 손가락
add("armL", [-6.3, N - 5.8, -1.2], [-4, N - 1, 1.2], suit(0.04));
add("armL", [-8.9, N - 2.3, -3.0], [-3.6, N + 0.6, 3.0], stone({ lift: 0.04, seed: 1 }), [0, 0, 16], [-3.9, N - 0.6, 0]);
add("armL", [-8.3, N + 0.55, -1.9], [-4.6, N + 1.2, 1.9], stone({ lift: 0.12, crack: false }), [0, 0, 16], [-3.9, N - 0.6, 0]);
add("armL", [-4.4, N - 0.7, -1.9], [-3.4, N + 1.2, 1.9], stone({ lift: 0.08, crack: false }), [0, 0, -10], [-3.9, N - 0.6, 0]);
// 뿔 둘: 앞의 것이 크다
bar("armL", [-6.0, N + 0.2, -1.9], [-7.3, N + 3.4, -2.7], 1.25, 1.25, stone({ lift: 0.1, crack: false }));
bar("armL", [-7.15, N + 3.0, -2.6], [-7.8, N + 4.7, -3.0], 0.7, 0.7, stone({ lift: 0.16, crack: false }));
bar("armL", [-6.0, N + 0.2, 1.7], [-7.1, N + 2.7, 2.5], 1.05, 1.05, stone({ lift: 0.06, crack: false }));
// 견갑 앞의 금색 둥근 못
add("armL", [-7.0, N - 1.5, -3.22], [-5.8, N - 0.3, -2.95], (t) => (Math.hypot(t.fx - 0.5, t.fy - 0.5) < 0.24 ? C.strap[1] : C.gold[3]), [0, 0, 16], [-3.9, N - 0.6, 0]);
add("armL", [-8.1, N - 3.7, -2.5], [-4.0, N - 1.9, 2.5], stone({ lift: -0.02, seed: 2, glow: true }), [0, 0, 10], [-5.2, N - 1.5, 0]);
add("armL", [-7.5, N - 5.1, -2.15], [-4.1, N - 3.4, 2.15], stone({ lift: -0.06, seed: 3, glow: true }), [0, 0, 5], [-5.2, N - 2.9, 0]);
add("foreL", [-6.2, HIP + 3.6, -1.1], [-4.1, N - 5.4, 1.1], suit());
add("foreL", [-7.0, HIP + 1.4, -1.85], [-3.7, HIP + 4.7, 1.85], stone({ seed: 4 }));
add("foreL", [-7.6, HIP + 2.4, -1.15], [-6.8, HIP + 6.8, 1.15], stone({ lift: 0.1, seed: 5 }));
add("foreL", [-7.45, HIP + 6.6, -0.65], [-6.95, HIP + 7.9, 0.65], stone({ lift: 0.16, crack: false }));
add("foreL", [-6.85, HIP + 1.0, -1.7], [-3.85, HIP + 1.7, 1.7], stone({ lift: 0.1, crack: false, glow: true }));
add("foreL", [-6.2, HIP - 0.1, -1.05], [-4.2, HIP + 1.2, 1.05], stone({ lift: -0.04, crack: false }));
/** 쇠 손가락: 바깥 면에 마디의 선이 진다. */
const fingers: Paint = (t) => (Math.abs(t.nx) > 0.5 && (Math.abs(t.fz - 0.33) < 0.07 || Math.abs(t.fz - 0.67) < 0.07) ? C.silver[0] : pick(C.silver, 0.42 + 0.14 * t.ny + 0.1 * (t.fy - 0.5)));
add("foreL", [-6.0, HIP - 1.15, -0.9], [-4.4, HIP + 0.05, 0.9], fingers);
add("foreL", [-4.8, HIP - 0.5, -1.35], [-4.15, HIP + 0.6, -0.8], steel({ ramp: C.silver, lift: -0.06 }));

// ---- 다리: 치마, 드러난 허벅지, 위에 금색 테가 있는 긴 양말, 굽이 있는 흰 발목 부츠
/** 치마: 세로 주름과 밑단의 금색 두 줄. */
const skirt = (lift = 0): Paint => (t) => {
  const p = on(t);
  if (p.n !== 1 && (p.low < 0.34 || (p.low > 0.67 && p.low < 1.0))) return C.gold[p.low < 0.34 ? 2 : 3];
  if (p.n !== 1 && Math.floor(p.u * 1.5 + 0.3) % 2 === 0 && p.u % 0.667 < 0.34) return C.white[2];
  return white({ lift, fold: 0 })(t);
};
/** 허벅지: 양말의 윗단 위로는 살이다. 윗단에 금색 선. */
const thigh: Paint = (t) => {
  const top = HIP - 5.0;
  if (t.y > top + 0.34) return skin(-0.02)(t);
  if (t.y > top) return C.gold[3];
  return pick(C.hose, 0.55 + 0.14 * t.ny - 0.05 * t.nz + (on(t).n === 1 ? 0 : 0.2 * (t.fy - 0.5)));
};
const hose = (lift = 0): Paint => (t) => pick(C.hose, 0.55 + 0.14 * t.ny - 0.05 * t.nz + lift + (on(t).n === 1 ? 0 : 0.2 * (t.fy - 0.5)));
pair("legR", [0.5, HIP - 6.4, -1.4], [3.1, HIP, 1.4], thigh);
// 왼쪽은 무릎 위까지 오는 긴 자락
add("legL", [-3.8, HIP - 5.6, -2.2], [-0.02, HIP - 0.8, 2.2], skirt());
add("legL", [-3.95, HIP - 5.75, -0.9], [-3.7, HIP - 0.8, 0.9], skirt(0.04));
// 오른쪽은 짧다. 그 아래로 금색 테의 검은 속치마가 보인다
add("legR", [0.02, HIP - 2.3, -2.15], [3.72, HIP - 0.8, 2.15], skirt());
add("legR", [0.1, HIP - 2.95, -1.95], [3.55, HIP - 2.2, 1.95], (t) => (on(t).n !== 1 && on(t).low < 0.34 ? C.gold[2] : suit(0.02)(t)));
// 오른쪽 허벅지의 띠와 작은 집
add("legR", [0.35, HIP - 4.3, -1.55], [3.25, HIP - 3.8, 1.55], strap(0.04));
add("legR", [3.2, HIP - 4.8, -0.7], [3.75, HIP - 3.6, 0.7], mat(C.strap, { grain: 0.06, lift: 0.08 }));
pair("shinR", [0.6, 4, -1.3], [3.0, HIP - 5.8, 1.3], hose(-0.04));
/** 부츠: 흰 가죽. 윗모서리에 밝은 선. */
const boot = (lift = 0): Paint => (t) => {
  const p = on(t);
  return pick(C.white, 0.62 + 0.14 * t.ny - 0.06 * t.nz + lift + (p.n === 1 ? 0 : 0.16 * (p.v / p.h - 0.55) + (p.top < 0.34 ? 0.12 : 0)));
};
pair("shinR", [0.4, 1.7, -1.6], [3.2, 4.3, 1.6], boot());
pair("shinR", [0.25, 3.7, -1.8], [3.35, 4.6, 1.8], boot(0.1));
pair("shinR", [0.3, 2.55, -1.75], [3.3, 3.2, 1.75], strap());
pair("shinR", [3.25, 2.5, -0.45], [3.55, 3.25, 0.45], buckle);
pair("shinR", [0.3, 1.0, -3.0], [3.3, 2.0, 1.75], boot(0.02));
// 앞코: 금색 덮개
pair("shinR", [0.6, 1.0, -3.75], [3.0, 1.65, -2.9], (t) => (t.nz < -0.5 || t.ny > 0.5 ? pick(C.gold, 0.6 + 0.2 * t.ny) : boot(0.08)(t)));
// 밑창과 굵은 굽
pair("shinR", [0.25, 0.5, -3.85], [3.35, 1.05, -0.4], () => C.suit[0]);
pair("shinR", [0.45, 0, 0.2], [3.15, 1.05, 1.85], (t) => (t.ny < 0.5 && on(t).low < 0.34 ? C.gold[2] : C.suit[1]));
pair("shinR", [0.25, 0, -3.85], [3.35, 0.5, -1.2], () => C.suit[0]);

// 팔을 가늘게: 어깨가 좁다. 다 놓은 뒤에 어깨 쪽으로 당기고 줄인다 (agent.ts의 리프와 같다)
const SH = 4.55, THIN = 0.84;
for (const b of boxes) {
  if (!/^(arm|fore)[RL]$/.test(b.bone)) continue;
  // 왼팔은 줄이지 않는다 (돌 갑옷이 커야 한다). 어깨 쪽으로 당기기만 한다
  const s = b.bone.endsWith("R") ? 1 : -1, k = s > 0 ? THIN : 1, at = (p: V3): V3 => [s * SH + (p[0] - s * 5.15) * k, p[1], p[2] * (s > 0 ? THIN + 0.04 : 1)];
  const lo = at(b.from), hi = at(b.to);
  b.from = [Math.min(lo[0], hi[0]), lo[1], lo[2]];
  b.to = [Math.max(lo[0], hi[0]), hi[1], hi[2]];
  if (b.pivot) b.pivot = at(b.pivot);
}

// ---- 대검: 플랑베르주. 오른손이 날밑 바로 아래를 쥔다
const G = HIP + 0.1, X = SH, firstBlade = boxes.length;
placeFlamberge(add, bar, "blade", X, G, 0.9, 1 / 6);
for (const b of boxes.slice(firstBlade)) b.density = 6;

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 15, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  ...faces.map((name): BoneDef => ({ name, parent: "head", pivot: [0, N, 0] })),
  { name: "armR", parent: "body", pivot: [SH, N - 1.4, 0] },
  { name: "armL", parent: "body", pivot: [-SH, N - 1.4, 0] },
  { name: "foreR", parent: "armR", pivot: [SH, N - 5.7, 0.3] },
  { name: "foreL", parent: "armL", pivot: [-SH, N - 5.7, 0.3] },
  { name: "blade", parent: "foreR", pivot: [X, G, 0] },
  { name: "mantleA", parent: "body", pivot: [0, N + 0.6, 3.4] },
  { name: "mantleB", parent: "mantleA", pivot: [0, HIP + 2.3, 3.7] },
  { name: "legR", parent: "tumble", pivot: [1.8, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-1.8, HIP, 0] },
  { name: "shinR", parent: "legR", pivot: [1.8, HIP - 6, 0] },
  { name: "shinL", parent: "legL", pivot: [-1.8, HIP - 6, 0] },
];

// 동작: 주인공과 함께 쓰는 것(걷기, 뛰기, 맞기) 위에 대검의 동작(greats.ts)을 덮는다. 아직 대검의 것으로 바꾸지 않은 동작은 프리마의 것이 남아 있다
// 긴 머리는 망토보다 무겁고 길다. 망토에 맞춰 적은 값을 그대로 쓰면 벨 때마다 판자처럼 수평으로 뻗으므로 덜 들리게 한다
const calm = (k: Key[] | undefined, f: number): Key[] | undefined => k?.map(([t, x, y, z]) => [t, x * f, y * f, z * f]);
const anims = merged(merged(heroAnims.map(flex(bones)), arts(bones, HIP)), greats(bones, HIP)).map((a): AnimDef => ({ ...a, tracks: { ...a.tracks, ...(a.tracks.mantleA ? { mantleA: { rot: calm(a.tracks.mantleA.rot, 0.5) } } : {}), ...(a.tracks.mantleB ? { mantleB: { rot: calm(a.tracks.mantleB.rot, 0.75) } } : {}) } }));
export const rene: ModelDef = { name: "rene", bones, boxes, anims, density: 3 };
