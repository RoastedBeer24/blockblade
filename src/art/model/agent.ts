// 위그드라실의 요원: 주인공 리피르(남)와 리프(여). 한 주인공의 두 모습이라 뼈대와 장비를 함께 쓴다.
// 설정화: docs/character/sheets/. alles의 인물 규격을 따른다: 3등신 반, 머리 폭 10단위, 텍스처는 1단위에 3픽셀이고 얼굴만 4픽셀.
// 모델은 -Z(앞)를 보고 오른손이 +X다. 오른팔은 철갑, 왼쪽 어깨에서 붉은 안감의 망토가 내려온다.
// 검은 싸울 때만 손에 나타난다 (blade 뼈를 켜고 끈다).

import { placeFaces } from "./faces";
import { flex, hex, leather, mat, on, type Paint, pick, R, ramp, sculpt, silk, steel, strands } from "./kit";
import { placeSword } from "./materia";
import { arts } from "./arts";
import { merged } from "./moves";
import { heroAnims } from "./strides";
import type { BoneDef, ModelDef, RGBA, V3 } from "./types";

type Iris = [RGBA, RGBA, RGBA, RGBA];

export function agent(kind: "lifir" | "lif"): ModelDef {
const F = kind === "lif";
/** 골반과 턱의 높이. 리프가 조금 작다. */
const HIP = F ? 12.2 : 12.8, N = F ? 22.4 : 23.6;
/** 몸통의 반폭과, 가슴 앞의 띠가 지나는 자리. 리프는 어깨가 좁고 가슴이 나와 띠가 더 앞에 걸린다. */
const W = F ? 2.95 : 3.3, SZ = F ? -3.7 : -2.85;
const { boxes, add, pair, bar, bars } = sculpt();
const C = {
  skin: F ? ramp("#a8685e", "#d99a84", "#f4c3a8", "#ffe0c8", "#fff1e4") : ramp("#8f5a50", "#c98a74", "#ecb598", "#fbd6ba", "#ffeadb"),
  hair: ramp("#0b0c14", "#161926", "#232838", "#343b50", "#4f5a76", "#8794b4"),
  ash: ramp("#3a4054", "#6a7288", "#a2aabb", "#d4d9e3", "#f4f6fa", "#ffffff"),
  jacket: ramp("#101412", "#1a211d", "#27312b", "#37443c", "#4b5a50"),
  shirt: ramp("#0c0c10", "#15151b", "#202028", "#2d2d38"),
  pants: ramp("#101116", "#1b1d25", "#282b36", "#383c4a", "#4b5062"),
  cape: ramp("#0c0c11", "#16161d", "#22222c", "#30303d", "#424252"),
  lining: ramp("#3a0a18", "#661224", "#931c2e", "#bd2c38", "#e2504a"),
  gold: ramp("#5a3a18", "#946a26", "#c89a3e", "#edc866", "#fff0a8"),
  plate: ramp("#262a38", "#454c5e", "#6c7688", "#98a3b4", "#c6d0dc", "#f2f7fb"),
  boot: ramp("#130f0f", "#211a19", "#322725", "#463733", "#5c4943"),
  core: ramp("#126a94", "#25a8d0", "#5cd8ee", "#b4f4fb", "#ffffff"),
  tights: ramp("#17121a", "#241c26", "#332833", "#453643"),
  navy: ramp("#12142a", "#1c2142", "#2a3160", "#3c467e"),
};
const gold = mat(C.gold, { edge: 0.24, grain: 0 });
const plate = (o: { trim?: number; lift?: number; rivet?: boolean } = {}) => steel({ ramp: C.plate, ...o });
const jacket = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(C.jacket, { gold: C.gold, fold: 0.04, ...o });
const pants = (lift = 0) => silk(C.pants, { fold: 0, lift });
const lock = strands(C.hair, N);
/** 은빛으로 센 머리끝. */
const tip = strands(C.ash, N);
const GOLD: Iris = [hex("#a8560e"), hex("#f0a820"), hex("#ffd040"), hex("#fff2a8")], RED: Iris = [hex("#8a1018"), hex("#dc2a2c"), hex("#f8503e"), hex("#ffb09a")];
const skin = (lift = 0): Paint => (t) => pick(C.skin, 0.74 + 0.1 * t.ny - 0.04 * t.nz + lift);

// ---- 얼굴: 표정은 faces.ts가 그린 판을 앞에 붙인다. 오른눈은 금색, 왼눈은 붉은색이고 눈동자에 고리가 있다
for (const [w, lo, hi, back] of [[5, 3, 10, 3.8], [4.75, 2, 3, 3], [4, 1, 2, 2.2], [2.75, 0.25, 1, 1.2]]) add("head", [-w, N + lo, -4.3], [w, N + hi, back], (t) => (Math.abs(t.nx) > 0.5 && (t.z > 0.2 || lo < 3) ? C.skin[2] : skin(-0.06)(t)));
const before = boxes.length;
const faces = placeFaces(add, N, -4.3, {
  skin: C.skin[3], shade: C.skin[2], lash: hex("#16131c"), brow: hex("#1c1e2a"), eyes: F ? "round" : "sharp", rings: true, stern: true, rosy: F,
  // 두 사람의 눈 색은 좌우가 반대다
  iris: F ? RED : GOLD, iris2: F ? GOLD : RED,
});
for (const b of boxes.slice(before)) b.density = 4;
pair("head", [4.8, N + 3.1, -1.5], [5.6, N + 5.2, -0.1], (t) => (Math.abs(t.nx) > 0.5 && t.fz > 0.3 && t.fz < 0.75 && t.fy > 0.25 && t.fy < 0.8 ? C.skin[1] : C.skin[3]), [0, -18, 0], [4.8, N + 4, -1.5]);
if (!F) {
  pair("head", [4.6, N + 3.0, 0.1], [5.45, N + 6.4, 1.2], lock(0.02));
  pair("head", [4.7, N + 1.8, 0.4], [5.3, N + 3.2, 1.1], tip(0.02));

  // ---- 머리카락: 짧고 삐친 검은 머리. 앞머리의 흰 가닥 하나, 옆과 목덜미의 끝은 은빛
  add("head", [-5.1, N + 8.6, -4], [5.1, N + 10.6, 4.4], lock());
  add("head", [-4.3, N + 10.6, -3.3], [4.3, N + 11.6, 3.8], lock(0.04));
  add("head", [-3, N + 11.6, -2.2], [3, N + 12.2, 2.8], lock(0.08));
  pair("head", [4.6, N + 6.2, -3.2], [5.6, N + 9.4, 4.2], lock());
  add("head", [-5, N + 3.6, 3], [5, N + 9.4, 4.7], lock(-0.02));
  /** 앞머리 한 가닥: 이마에서 내려와 끝이 뾰족해진다. */
  const strand = (x: number, low: number, a: number, i: number, w = 1, paint = lock, z0 = -5.05) => {
    const z = z0 + (i % 2) * 0.12, piv: V3 = [x, N + 10, -4.5];
    add("head", [x - 0.95 * w, N + 7.9, z], [x + 0.95 * w, N + 10.4, z + 1.1], paint(0.05), [0, 0, a], piv);
    add("head", [x - 0.65 * w, N + low + 0.7, z + 0.04], [x + 0.65 * w, N + Math.max(8, low + 0.9), z + 0.9], paint(0.1), [0, 0, a], piv);
    add("head", [x - 0.32 * w, N + low - 0.1, z + 0.08], [x + 0.32 * w, N + low + 0.8, z + 0.8], paint(0.14), [0, 0, a], piv);
  };
  ([[4.6, 5.6, 15], [3.1, 7.2, -14], [1.7, 6.4, 12], [0.3, 7.4, -16], [-2.1, 6.6, -12], [-3.3, 7.1, -18], [-4.5, 5.4, -8]] as const).forEach(([x, low, a], i) => strand(x, low, a, i));
  // 흰 가닥: 가르마에서 눈 사이로 길게 내려온다
  strand(-0.9, 5.5, 6, 0, 0.75, (l = 0) => tip(0.3 + l), -5.3);
  add("head", [-1.5, N + 10.3, -4.2], [-0.3, N + 10.75, -1.6], tip(0.34));
  /** 솟은 가닥: 밑동이 굵고 세 단으로 뾰족해진다. 뒤로 눕고(back) 옆으로 기운다(side). */
  const spike = (x: number, y: number, z: number, back: number, side: number, w = 1.3, h = 3.0) => {
    const piv: V3 = [x, N + y, z], r: V3 = [back, 0, side];
    add("head", [x - w, N + y - 0.6, z - 0.85], [x + w, N + y + h * 0.42, z + 0.85], lock(0.05), r, piv);
    add("head", [x - w * 0.62, N + y + h * 0.38, z - 0.6], [x + w * 0.62, N + y + h * 0.74, z + 0.6], lock(0.1), r, piv);
    add("head", [x - w * 0.3, N + y + h * 0.7, z - 0.36], [x + w * 0.3, N + y + h, z + 0.36], lock(0.16), r, piv);
  };
  spike(2.6, 10.9, -1.4, 16, -26, 1.3, 3.2);
  spike(-0.3, 11.5, -0.9, 12, 8, 1.2, 2.7);
  spike(-2.9, 10.9, -0.8, 18, 30, 1.25, 3.0);
  spike(1.5, 11.4, 1.1, 30, -14, 1.3, 2.9);
  spike(-1.5, 11.3, 1.5, 34, 16, 1.25, 3.1);
  spike(0.3, 11.0, 2.9, 44, -4, 1.4, 2.6);
  // 옆으로 뻗친 가닥: 귀 위에서 바깥 아래로 벌어지고 끝이 가늘어진다
  ([[-1.4, 8.9, 5.3, -16, -10], [1.0, 8.3, 4.2, -24, 12]] as const).forEach(([z, top, low, a, yaw], i) => {
    pair("head", [5.3, N + low + 1.1, z - 0.9], [6.35, N + top, z + 0.9], lock(0.04 + i * 0.03), [0, yaw, a], [5.5, N + top, z]);
    pair("head", [5.45, N + low, z - 0.5], [6.2, N + low + 1.3, z + 0.5], lock(0.12), [0, yaw, a], [5.5, N + top, z]);
  });
  pair("head", [4.7, N + 5.2, -3.0], [5.5, N + 6.4, 1.2], lock(0.05));
  // 뒤통수: 층층이 내려오는 가닥. 아래층일수록 짧고, 목덜미의 끝은 은빛이다
  ([[-3.5, 7.4, 9], [-1.2, 6.8, 3], [1.2, 7.1, -4], [3.5, 7.5, -10]] as const).forEach(([x, low, a]) => {
    add("head", [x - 1.25, N + low - 1.6, 4.4], [x + 1.25, N + 9.6, 5.2], lock(0.03), [8, 0, a], [x, N + 9.6, 4.6]);
    add("head", [x - 0.7, N + low - 2.7, 4.5], [x + 0.7, N + low - 1.4, 5.15], lock(0.1), [8, 0, a], [x, N + 9.6, 4.6]);
  });
  add("head", [-4.6, N + 1.8, 2.6], [4.6, N + 4, 4.6], lock(-0.02));
  pair("head", [4.4, N + 3.4, 1], [5.4, N + 6.4, 4.4], lock(0.02));
  ([[-3.4, 0.9, 12], [-1.1, 0.3, 4], [1.2, 0.5, -5], [3.4, 1, -13]] as const).forEach(([x, low, a]) => add("head", [x - 1.15, N + low, 2.9], [x + 1.15, N + 2.4, 4.4], tip(0.02), [16, 0, a], [x, N + 2.4, 3.6]));
  // 정수리의 한 올: 앞으로 솟았다가 끝이 왼쪽으로 굽는다
  bar("head", [-0.2, N + 11.9, -2.0], [-0.9, N + 14.3, -3.0], 0.75, 0.75, lock(0.14));
  bar("head", [-0.85, N + 14.1, -2.9], [-2.3, N + 15.0, -3.4], 0.6, 0.6, lock(0.2));
  // 귀 앞의 짧은 옆머리. 끝은 은빛이다
  pair("head", [4.5, N + 4.6, -4.6], [5.55, N + 9.4, -2.9], lock(0.03));
  pair("head", [4.65, N + 2.9, -4.5], [5.35, N + 4.8, -3.4], tip(0.02));
} else {
  // ---- 머리카락 (리프): 어깨에 닿는 검은 단발과 가지런한 앞머리. 왼쪽 옆머리가 통째로 희고, 끝은 은빛으로 센다
  add("head", [-5.1, N + 8.6, -4], [5.1, N + 10.6, 4.4], lock());
  add("head", [-4.3, N + 10.6, -3.3], [4.3, N + 11.6, 3.8], lock(0.04));
  add("head", [-3, N + 11.6, -2.2], [3, N + 12.2, 2.8], lock(0.08));
  pair("head", [4.6, N + 6.2, -3.2], [5.6, N + 9.4, 4.2], lock());
  add("head", [-5, N + 3.6, 3], [5, N + 9.4, 4.7], lock(-0.02));
  // 앞머리: 눈썹 위에서 가지런히 끝난다
  ([[4.5, 5.4, 4, 1], [3, 6.3, 2, 1.1], [1.3, 6.6, 1, 1.1], [-0.4, 6.4, 0, 1.1], [-2, 6.6, -1, 1.1], [-3.4, 6.2, -2, 1.05]] as const).forEach(([x, low, a, w], i) => {
    const z = -5.05 + (i % 2) * 0.12, piv: V3 = [x, N + 10, -4.5];
    add("head", [x - 0.95 * w, N + 7.9, z], [x + 0.95 * w, N + 10.4, z + 1.1], lock(0.05), [0, 0, a], piv);
    add("head", [x - 0.8 * w, N + low + 0.5, z + 0.04], [x + 0.8 * w, N + 8, z + 0.9], lock(0.1), [0, 0, a], piv);
    add("head", [x - 0.55 * w, N + low - 0.1, z + 0.08], [x + 0.55 * w, N + low + 0.7, z + 0.8], lock(0.14), [0, 0, a], piv);
  });
  // 단발: 귀를 덮고 턱 아래까지 내려와 안으로 살짝 말린다
  add("head", [-5, N + 0.4, 2.6], [5, N + 4, 5], lock());
  add("head", [4.4, N + 1, -1.8], [5.9, N + 6.6, 4.6], lock(0.02));
  add("head", [4.2, N - 0.6, -2.2], [5.7, N + 1.2, 4.4], tip(-0.22));
  add("head", [-5.9, N + 1, -1.8], [-4.4, N + 6.6, 4.6], lock(0.02));
  add("head", [-5.7, N - 0.6, -2.2], [-4.2, N + 1.2, 4.4], tip(-0.22));
  add("head", [-4.7, N - 0.8, 2.4], [4.7, N + 0.6, 4.8], tip(-0.22));
  ([[-3.4, -1.7, 6], [-1.1, -2.1, 2], [1.2, -1.9, -3], [3.4, -1.6, -7]] as const).forEach(([x, low, a]) => add("head", [x - 1.1, N + low, 2.7], [x + 1.1, N + 0.2, 4.5], tip(-0.08), [6, 0, a], [x, N + 0.2, 3.6]));
  // 오른쪽 옆머리: 검고 끝만 은빛
  add("head", [4.4, N + 3, -4.7], [5.6, N + 9.4, -2.9], lock(0.03));
  add("head", [4.6, N + 0.4, -4.6], [5.45, N + 3.1, -3.3], lock(0.1));
  add("head", [4.75, N - 1.4, -4.5], [5.3, N + 0.6, -3.6], tip(-0.1));
  // 왼쪽 옆머리: 정수리에서 어깨까지 흰 가닥
  const white = (l = 0) => tip(0.3 + l);
  add("head", [-5.75, N + 3, -4.8], [-4.3, N + 10.1, -2.9], white());
  add("head", [-5.55, N + 0.2, -4.7], [-4.4, N + 3.1, -3.1], white(0.04));
  add("head", [-5.35, N - 1.8, -4.55], [-4.6, N + 0.4, -3.5], white(0.1));
  // 정수리의 작은 한 올
  bar("head", [0.4, N + 12, -1.2], [1.3, N + 13.3, -2.0], 0.55, 0.55, lock(0.16));
}

// ---- 몸통: 검은 셔츠 위에 짧은 재킷. 금테의 깃이 V로 벌어져 가슴의 핵이 드러난다
const HEM = HIP + 4.6;
add("body", [-1.4, N - 1.6, -1.3], [1.4, N + 0.6, 1.4], skin(-0.12));
if (!F) add("body", [-2.6, HIP + 0.4, -1.9], [2.6, HIP + 5.4, 1.9], silk(C.shirt, { fold: 0 }));
else {
  // 리프의 허리: 잘록한 조끼. 가운데에 단추 두 줄, 앞자락은 금테를 두르고 뾰족하게 내려온다
  add("body", [-2.1, HIP + 0.8, -1.75], [2.1, HIP + 5.4, 1.75], jacket({ lift: 0.06, fold: 0 }));
  for (const y of [1.6, 2.7, 3.8]) pair("body", [0.3, HIP + y, -1.95], [0.75, HIP + y + 0.45, -1.7], gold);
  pair("body", [0, HIP - 1.2, -2.25], [2.5, HIP + 1.0, -1.9], jacket({ lift: 0.08, trim: 0.5, fold: 0 }), [0, 0, 18], [0, HIP - 1.2, -2.1]);
  add("body", [-2.5, HIP - 0.4, 1.8], [2.5, HIP + 1.0, 2.15], jacket({ lift: 0.04, trim: 0.5, fold: 0 }));
}
add("body", [-W, HEM, -2.2], [W, N - 1, 2.2], jacket({ fold: 0 }));
// 밑단의 금테
add("body", [-W - 0.15, HEM - 0.1, -2.35], [W + 0.15, HEM + 0.6, 2.35], (t) => pick(C.gold, on(t).n === 1 ? 0.6 : t.fy < 0.45 ? 0.38 : 0.74));
// 가슴: 드러난 살과 그 위의 핵, 금테를 두른 깃 두 장
add("body", [-1.9, N - 4.3, -2.34], [1.9, N - 1, -2.2], (t) => (t.y > N - 1.7 || Math.abs(t.x) > 1.4 ? C.skin[1] : Math.hypot(t.x, t.y - (N - 2.5)) < 1.1 ? C.skin[3] : C.skin[2]));
const lapel: Paint = (t) => {
  const inner = t.box.from[0] >= 0 ? t.fx : 1 - t.fx;
  if (Math.abs(t.nz) > 0.5 && inner < 0.24) return C.gold[3];
  if (Math.abs(t.nz) < 0.5) return C.gold[2];
  return pick(C.jacket, 0.72 + 0.2 * (t.fy - 0.5));
};
pair("body", [0.2, N - 4.5, -2.62], [1.7, N - 0.9, -2.3], lapel, [0, 0, -24], [0.2, N - 4.5, -2.45]);
/** 핵: 모로 세운 하늘색 결정. 왼쪽 위의 면이 가장 밝다. */
const core: Paint = (t) => (Math.abs(t.nz) < 0.5 ? C.core[1] : t.fx + t.fy > 1.34 ? C.core[4] : t.fx + t.fy > 1.0 ? C.core[3] : t.fx + t.fy > 0.6 ? C.core[2] : C.core[1]);
add("body", [-0.52, N - 2.82, -2.85], [0.52, N - 1.78, -2.34], core, [0, 0, 45]);
add("body", [-0.2, N - 1.62, -2.75], [0.2, N - 1.28, -2.34], () => C.core[3]);
add("body", [-0.2, N - 3.32, -2.75], [0.2, N - 2.98, -2.34], () => C.core[1]);
// 단추
if (!F) pair("body", [0.9, HEM + 0.95, -2.5], [1.5, HEM + 1.55, -2.2], gold);
if (F) {
  // 리프의 가슴: 재킷의 앞이 두 단으로 나온다. 아래는 그늘이 진다
  add("body", [-2.6, HEM + 0.55, -3.3], [2.6, N - 3.3, -2.1], (t) => (t.ny < -0.5 || (Math.abs(t.nz) > 0.5 && t.fy < 0.28) ? C.jacket[0] : jacket({ lift: 0.1, fold: 0 })(t)));
  add("body", [-2.35, N - 3.45, -2.9], [2.35, N - 2.6, -2.1], jacket({ lift: 0.14, fold: 0 }));
  add("body", [-0.12, HEM + 0.55, -3.35], [0.12, N - 3.3, -3.25], () => C.jacket[0]);
}
// 세운 깃: 안쪽은 붉고 윗모서리는 금테
const collar: Paint = (t) => {
  if (t.nx * t.x + t.nz * (t.z - 0.3) < -0.2) return pick(C.lining, 0.55 + 0.3 * (t.fy - 0.5));
  if (t.ny > 0.5 || on(t).top < 0.4) return C.gold[3];
  return jacket({ lift: 0.06 })(t);
};
add("body", [-2.6, N - 1.4, 1.5], [2.6, N + 1.3, 2.4], collar);
pair("body", [2.0, N - 1.4, -1.5], [2.9, N + 1.1, 2.0], collar, [0, 0, -12], [2.4, N - 1.4, 0]);
pair("body", [1.5, N - 1.6, -2.6], [2.7, N + 0.5, -1.3], collar, [0, 0, -24], [2.1, N - 1.6, -2]);
// 가죽띠: 왼쪽 어깨에서 오른쪽 옆구리로 비스듬히 하나, 오른쪽 어깨에서 곧게 내려오는 것 하나. 등에서 다시 만난다
/** 띠: 양 가장자리에 밝은 선이 서고 가운데는 짙다. */
const band: Paint = (t) => {
  const h = t.box.to[1] - t.box.from[1], e = Math.min(t.fy, 1 - t.fy) * h;
  return e < 0.3 ? R.leather[4] : pick(R.leather, 0.42 + 0.1 * t.ny);
};
const A: V3 = [-W + 0.3, N - 1.5, SZ], B: V3 = [W + 0.15, HEM + 0.3, SZ], onAB = (k: number, z: number): V3 => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, z];
bar("body", A, B, 0.4, 1.1, band);
bar("body", [B[0], B[1], 2.45], [A[0], A[1], 2.45], 0.4, 1.1, band);
// 리프는 띠가 가슴 위로 지나므로 어깨에서 등으로 넘어가는 자리를 잇는다
if (F) add("body", [A[0] - 0.55, A[1] - 0.2, SZ - 0.1], [A[0] + 0.55, A[1] + 0.5, 2.6], leather({ lift: 0.06 }));
add("body", [W, HEM - 0.2, SZ - 0.15], [W + 0.35, HEM + 0.9, 2.6], leather({ lift: 0.06 }));
const ring: Paint = (t) => (Math.min(t.fy, 1 - t.fy, t.fz, 1 - t.fz) < 0.27 || Math.abs(t.fx - 0.5) < 0.45 ? (t.fy > 0.5 ? C.plate[5] : C.plate[3]) : R.leather[0]);
bar("body", onAB(0.17, SZ - 0.1), onAB(0.33, SZ - 0.1), 0.5, 1.7, ring);
if (!F) add("body", [1.9, HEM + 2.3, -3.05], [2.8, N - 1, -2.6], leather({ lift: 0.08 }));
if (!F) add("body", [1.9, HEM + 1.6, 2.2], [2.8, N - 1, 2.65], leather({ lift: 0.08 }));
const buckle: Paint = (t) => (Math.min(t.fx, 1 - t.fx, t.fy, 1 - t.fy) < 0.3 || Math.abs(t.nz) < 0.5 ? (t.fy > 0.5 ? C.plate[5] : C.plate[3]) : R.leather[0]);
if (!F) add("body", [1.75, N - 2.7, -3.2], [2.95, N - 1.7, -2.95], buckle);
// 허리띠와 죔쇠, 골반
add("body", [F ? -3.35 : -3.1, HIP - 2, -2.2], [F ? 3.35 : 3.1, HIP + (F ? 0.9 : 0.6), 2.2], pants(-0.04));
if (!F) {
  add("body", [-2.9, HIP + 0.4, -2.3], [2.9, HIP + 1.6, 2.3], leather({ lift: 0.04 }));
  add("body", [-0.9, HIP + 0.15, -2.75], [0.9, HIP + 1.85, -2.25], buckle);
  for (const x of [-2.2, 1.7]) add("body", [x, HIP + 0.3, -2.45], [x + 0.5, HIP + 1.7, -2.25], leather({ lift: 0.16 }));
}

// ---- 팔: 재킷의 소매. 오른팔에는 겹친 어깨판과 팔뚝 갑옷, 쇠장갑. 왼팔은 금줄 소맷부리와 맨손
pair("armR", [4, N - 5.8, -1.2], [6.3, N - 1, 1.2], jacket({ lift: 0.04 }));
// 오른쪽 어깨: 능선이 선 큰 덮개와 팔을 따라 좁아지는 두 겹
add("armR", [3.7, N - 1.6, -2.3], [7.6, N + 0.15, 2.3], plate({ lift: 0.04 }), [0, 0, -13], [3.9, N - 0.6, 0]);
add("armR", [4.2, N + 0.1, -0.45], [7.3, N + 0.5, 0.45], plate({ lift: 0.14 }), [0, 0, -13], [3.9, N - 0.6, 0]);
add("armR", [3.4, N - 0.6, -1.7], [4.35, N + 1.0, 1.7], plate({ lift: 0.08 }), [0, 0, 10], [3.9, N - 0.6, 0]);
add("armR", [4.1, N - 3.1, -2.05], [7.25, N - 1.45, 2.05], plate({ lift: -0.03 }), [0, 0, -9], [5.2, N - 1.5, 0]);
add("armR", [4.2, N - 4.3, -1.8], [6.9, N - 2.9, 1.8], plate({ lift: -0.08 }), [0, 0, -5], [5.2, N - 2.9, 0]);
add("armR", [3.9, N - 5.5, -1.3], [6.4, N - 4.8, 1.3], leather({ lift: 0.06 }));
add("armR", [4.7, N - 5.6, -1.5], [5.6, N - 4.7, -1.25], buckle);
// 왼쪽 어깨: 망토를 무는 덮개와 한 겹
add("armL", [-7.2, N - 1.55, -2.1], [-3.7, N + 0.1, 2.1], plate({ lift: 0.04 }), [0, 0, 13], [-3.9, N - 0.6, 0]);
add("armL", [-6.9, N + 0.05, -0.4], [-4.2, N + 0.42, 0.4], plate({ lift: 0.14 }), [0, 0, 13], [-3.9, N - 0.6, 0]);
add("armL", [-4.35, N - 0.6, -1.6], [-3.4, N + 0.9, 1.6], plate({ lift: 0.08 }), [0, 0, -10], [-3.9, N - 0.6, 0]);
add("armL", [-6.9, N - 2.95, -1.85], [-4.1, N - 1.4, 1.85], plate({ lift: -0.04 }), [0, 0, 8], [-5.2, N - 1.4, 0]);
// 오른팔: 팔꿈치 덮개, 가죽끈 두 줄을 두른 팔뚝 갑옷, 쇠장갑
add("foreR", [4.1, HIP + 3.6, -1.1], [6.2, N - 5.4, 1.1], silk(C.shirt, { fold: 0 }));
add("foreR", [3.75, HIP + 4.1, -1.6], [6.55, HIP + 5.7, 1.75], plate({ lift: 0.06 }));
add("foreR", [4.4, HIP + 4.4, 1.6], [5.9, HIP + 5.4, 2.3], plate({ lift: 0.12 }));
add("foreR", [3.9, HIP + 1.6, -1.45], [6.4, HIP + 4.3, 1.45], plate());
add("foreR", [3.8, HIP + 1.2, -1.55], [6.5, HIP + 1.9, 1.55], plate({ lift: 0.08 }));
for (const y of [2.3, 3.4]) add("foreR", [3.82, HIP + y, -1.52], [6.48, HIP + y + 0.5, 1.52], leather({ lift: 0.04 }));
add("foreR", [4.2, HIP - 0.1, -1.0], [6.2, HIP + 1.3, 1.0], plate({ lift: -0.08 }));
/** 쇠장갑의 손가락: 바깥 면에 마디의 선이 진다. */
const fingers: Paint = (t) => (Math.abs(t.nx) > 0.5 && (Math.abs(t.fz - 0.33) < 0.07 || Math.abs(t.fz - 0.67) < 0.07) ? C.plate[0] : pick(C.plate, 0.3 + 0.14 * t.ny + 0.1 * (t.fy - 0.5)));
add("foreR", [4.4, HIP - 1.1, -0.9], [6.0, HIP + 0.05, 0.9], fingers);
add("foreR", [4.15, HIP - 0.5, -1.35], [4.8, HIP + 0.6, -0.8], plate({ lift: -0.16 }));
// 왼팔: 금줄 두 줄의 소맷부리와 맨손
add("foreL", [-6.2, HIP + 2.2, -1.1], [-4.1, N - 5.4, 1.1], jacket({ lift: 0.04 }));
add("foreL", [-6.35, HIP + 1.3, -1.25], [-3.95, HIP + 2.9, 1.25], jacket({ lift: 0.1 }));
for (const y of [1.55, 2.2]) add("foreL", [-6.45, HIP + y, -1.35], [-3.85, HIP + y + 0.34, 1.35], () => C.gold[y > 2 ? 3 : 2]);
add("foreL", [-5.9, HIP - 0.2, -0.85], [-4.5, HIP + 1.5, 0.8], skin());
add("foreL", [-5.8, HIP - 1.0, -0.8], [-4.55, HIP - 0.1, 0.75], (t) => (t.nx < -0.5 && (Math.abs(t.fz - 0.33) < 0.08 || Math.abs(t.fz - 0.67) < 0.08) ? C.skin[1] : skin(-0.04)(t)));
add("foreL", [-4.75, HIP - 0.3, -1.25], [-4.2, HIP + 0.8, -0.75], skin(0.02));

// ---- 다리: 검은 바지와 정강이까지 오는 장화. 왼쪽 허벅지에는 띠와 주머니
/** 바지: 앞에 다림질 선이 서고 무릎 위에 주름 한 줄. */
const trouser = (lift = 0): Paint => (t) => {
  if (t.nz < -0.5 && Math.abs(Math.abs(t.x) - 1.8) < 0.17) return C.pants[3];
  if (on(t).n !== 1 && Math.abs(t.y - (HIP - 5.4)) < 0.17 && on(t).side > 0.6) return C.pants[1];
  return pants(lift)(t);
};
/** 장화: 얼룩 없이 위아래로만 가라앉는다. 윗모서리에 밝은 선. */
const hide = (lift = 0): Paint => (t) => {
  const p = on(t);
  return pick(C.boot, 0.5 + 0.16 * t.ny - 0.06 * t.nz + lift + (p.n === 1 ? 0 : 0.14 * (p.v / p.h - 0.5) + (p.top < 0.34 ? 0.16 : 0)));
};
const boot = hide;
if (!F) {
  pair("legR", [0.4, HIP - 6.4, -1.5], [3.2, HIP, 1.5], trouser());
  pair("shinR", [0.55, 4, -1.35], [3.05, HIP - 5.8, 1.35], trouser(-0.04));
  pair("shinR", [0.35, 1.6, -1.65], [3.25, HIP - 7.2, 1.65], boot());
  // 접어 내린 윗단과 발목의 끈, 바깥쪽의 죔쇠
  pair("shinR", [0.2, HIP - 8.0, -1.85], [3.4, HIP - 6.9, 1.85], boot(0.14));
  pair("shinR", [0.25, 2.3, -1.8], [3.35, 3.0, 1.8], boot(0.14));
  pair("shinR", [3.3, HIP - 7.85, -0.5], [3.6, HIP - 7.05, 0.5], buckle);
  pair("shinR", [3.25, 2.25, -0.45], [3.55, 3.05, 0.45], buckle);
  pair("shinR", [0.3, 0.45, -3.0], [3.3, 1.9, 1.75], boot(0.02));
  pair("shinR", [0.6, 0.45, -3.85], [3.0, 1.5, -2.9], boot(0.1));
  pair("shinR", [0.25, 0, -3.95], [3.35, 0.5, 1.85], () => C.boot[0]);
  pair("shinR", [0.25, 0, 0.5], [3.35, 0.9, 1.85], () => C.boot[0]);
  add("legL", [-3.35, HIP - 4.4, -1.65], [-0.25, HIP - 3.6, 1.65], leather({ lift: 0.08 }));
  add("legL", [-4.1, HIP - 5.6, -1.0], [-3.3, HIP - 3.2, 1.0], leather({ stitch: true, lift: -0.04 }));
  add("legL", [-4.2, HIP - 4.0, -1.1], [-3.25, HIP - 3.1, 1.1], leather({ lift: 0.12 }));
  add("legL", [-2.3, HIP - 4.55, -1.9], [-1.4, HIP - 3.45, -1.6], buckle);
} else {
  // 리프의 다리: 단을 접은 반바지와 비치지 않는 스타킹, 발목까지 오는 장화
  const tights = (lift = 0): Paint => (t) => pick(C.tights, 0.55 + 0.14 * t.ny - 0.05 * t.nz + lift + (on(t).n === 1 ? 0 : 0.2 * (t.fy - 0.5)));
  pair("legR", [0.5, HIP - 6.4, -1.4], [3.1, HIP, 1.4], tights());
  pair("legR", [0.3, HIP - 2.9, -1.7], [3.35, HIP + 0.2, 1.7], trouser());
  pair("legR", [0.2, HIP - 3.4, -1.8], [3.45, HIP - 2.6, 1.8], pants(0.12));
  pair("shinR", [0.6, 4, -1.3], [3.0, HIP - 5.8, 1.3], tights(-0.04));
  pair("shinR", [0.4, 1.6, -1.6], [3.2, 4.4, 1.6], boot());
  pair("shinR", [0.25, 3.7, -1.8], [3.35, 4.7, 1.8], boot(0.14));
  pair("shinR", [3.25, 3.8, -0.5], [3.55, 4.6, 0.5], buckle);
  pair("shinR", [0.3, 0.45, -3.0], [3.3, 1.9, 1.75], boot(0.02));
  pair("shinR", [0.6, 0.45, -3.75], [3.0, 1.5, -2.9], boot(0.1));
  pair("shinR", [0.25, 0, -3.85], [3.35, 0.5, 1.85], () => C.boot[0]);
  pair("shinR", [0.25, 0, 0.5], [3.35, 1.0, 1.85], () => C.boot[0]);
  // 뒷자락: 허리에서 두 갈래로 갈라져 종아리까지 내려온다. 안감은 남색이고 가장자리에 금테. 두 마디로 흔들린다
  const tail = (edge: number): Paint => (t) => {
    if (t.nz < -0.5) return silk(C.navy, { fold: 0.1 })(t);
    if (t.nz > 0.5 && Math.abs(Math.abs(t.x) - edge) < 0.34) return C.gold[2];
    return silk(C.cape, { fold: 0.08, lift: 0.04 })(t);
  };
  for (const s of [1, -1]) {
    const x = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    const [a0, a1] = x(0.25, 3.7), [b0, b1] = x(0.35, 4.1), [c0, c1] = x(1.6, 4.1);
    add("scarfTail", [a0, HIP - 3.6, 2.2], [a1, HIP + 0.6, 2.65], tail(3.7));
    add("cape", [b0, HIP - 7.2, 2.3], [b1, HIP - 3.5, 2.75], tail(4.1));
    add("cape", [c0, HIP - 8.6, 2.34], [c1, HIP - 7.1, 2.79], tail(4.1));
  }
}

// ---- 망토: 왼쪽 어깨 갑옷 아래에서 등의 왼쪽 반을 덮으며 두 마디로 내려온다. 겉은 검고 금테, 안은 붉다
// 세로로 세 폭을 앞뒤로 어긋나게 놓아 주름을 세운다. 밑단은 바깥으로 갈수록 길다
/** x0과 x1은 망토 전체의 바깥과 안쪽 가장자리. hem이면 밑단에 금테. */
const cloak = (x0: number, x1: number, hem: boolean): Paint => (t) => {
  if (t.nz < -0.5) return silk(C.lining, { fold: 0.1 })(t);
  if (t.nz > 0.5 && (t.x - x0 < 0.34 || x1 - t.x < 0.34 || (hem && on(t).low < 0.67 && on(t).low > 0.33))) return C.gold[t.x - x0 < 0.34 || x1 - t.x < 0.34 ? 2 : 3];
  return silk(C.cape, { fold: 0.08, lift: 0.02 })(t);
};
([[-7.2, -5.1, 0], [-5.1, -2.9, 0.22], [-2.9, -0.8, 0]] as const).forEach(([a, b, dz]) => add("mantleA", [a, HIP + 0.2, 2.5 + dz], [b, N - 1.4, 3.0 + dz], cloak(-7.2, -0.8, false)));
([[-7.7, -5.3, 0, 9.4], [-5.3, -2.9, 0.24, 8.0], [-2.9, -0.5, 0, 6.6]] as const).forEach(([a, b, dz, len]) => add("mantleB", [a, HIP - len + (F ? 2.2 : 0), 2.6 + dz + (F ? 0.4 : 0)], [b, HIP + 0.3, 3.1 + dz + (F ? 0.4 : 0)], cloak(-7.7, -0.5, true)));

// 리프의 팔: 어깨가 좁고 팔과 갑옷이 가늘다. 리피르의 것을 다 놓은 뒤에 어깨 쪽으로 당기고 줄인다
const SH = F ? 4.55 : 5.2, THIN = F ? 0.84 : 1;
if (F)
  for (const b of boxes) {
    if (!/^(arm|fore)[RL]$/.test(b.bone)) continue;
    const s = b.bone.endsWith("R") ? 1 : -1, at = (p: V3): V3 => [s * SH + (p[0] - s * 5.15) * THIN, p[1], p[2] * (THIN + 0.04)];
    const lo = at(b.from), hi = at(b.to);
    b.from = [Math.min(lo[0], hi[0]), lo[1], lo[2]];
    b.to = [Math.max(lo[0], hi[0]), hi[1], hi[2]];
    if (b.pivot) b.pivot = at(b.pivot);
  }

// ---- 검: 프리마 마테리아
const G = HIP + 0.1, X = SH, firstBlade = boxes.length;
placeSword(add, bar, "blade", X, G, 0.72, 1 / 6);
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
  { name: "mantleA", parent: "body", pivot: [-3.8, N - 1.6, 2.6] },
  { name: "mantleB", parent: "mantleA", pivot: [-3.8, HIP + 0.3, 2.8] },
  ...(F ? ([{ name: "scarfTail", parent: "body", pivot: [0, HIP + 0.4, 2.3] }, { name: "cape", parent: "scarfTail", pivot: [0, HIP - 3.6, 2.5] }] as BoneDef[]) : []),
  { name: "legR", parent: "tumble", pivot: [1.8, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-1.8, HIP, 0] },
  { name: "shinR", parent: "legR", pivot: [1.8, HIP - 6, 0] },
  { name: "shinL", parent: "legL", pivot: [-1.8, HIP - 6, 0] },
];

  return { name: kind, bones, boxes, anims: merged(heroAnims.map(flex(bones)), arts(bones, HIP)), density: 3 };
}
