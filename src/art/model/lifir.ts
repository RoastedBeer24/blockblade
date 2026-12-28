// 리피르 (주인공, 남). 설정화: docs/character/sheets/lifir*.webp
// alles의 인물 규격을 따른다: 3등신 반, 머리 폭 10단위, 텍스처는 1단위에 3픽셀이고 얼굴만 4픽셀. 수리나(alles)의 짜임을 바탕으로 했다.
// 모델은 -Z(앞)를 보고 오른손이 +X다. 오른팔은 철갑, 왼쪽 어깨에서 붉은 안감의 망토가 내려온다.
// 검은 싸울 때만 손에 나타난다 (blade 뼈를 켜고 끈다).

import { placeFaces } from "./faces";
import { flex, hex, leather, mat, on, type Paint, pick, R, ramp, sculpt, silk, steel, strands } from "./kit";
import { placeSword } from "./prima";
import { heroAnims } from "./strides";
import type { BoneDef, ModelDef, V3 } from "./types";

const HIP = 12.8, N = 23.6;
const { boxes, add, pair, bar, bars } = sculpt();
const C = {
  skin: ramp("#8f5a50", "#c98a74", "#ecb598", "#fbd6ba", "#ffeadb"),
  hair: ramp("#0b0c14", "#161926", "#232838", "#343b50", "#4f5a76", "#8794b4"),
  ash: ramp("#3a4054", "#6a7288", "#a2aabb", "#d4d9e3", "#f4f6fa", "#ffffff"),
  jacket: ramp("#101412", "#1a211d", "#27312b", "#37443c", "#4b5a50"),
  shirt: ramp("#0c0c10", "#15151b", "#202028", "#2d2d38"),
  pants: ramp("#101116", "#1b1d25", "#282b36", "#383c4a", "#4b5062"),
  cape: ramp("#0c0c11", "#16161d", "#22222c", "#30303d", "#424252"),
  lining: ramp("#3a0a18", "#661224", "#931c2e", "#bd2c38", "#e2504a"),
  gold: ramp("#5a3a18", "#946a26", "#c89a3e", "#edc866", "#fff0a8"),
  plate: ramp("#262a38", "#454c5e", "#6c7688", "#98a3b4", "#c6d0dc", "#f2f7fb"),
  boot: ramp("#140e10", "#22181a", "#332527", "#473436", "#5e4648"),
  core: ramp("#126a94", "#25a8d0", "#5cd8ee", "#b4f4fb", "#ffffff"),
};
const gold = mat(C.gold, { edge: 0.24, grain: 0 });
const plate = (o: { trim?: number; lift?: number; rivet?: boolean } = {}) => steel({ ramp: C.plate, ...o });
const jacket = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(C.jacket, { gold: C.gold, fold: 0.04, ...o });
const pants = (lift = 0) => silk(C.pants, { fold: 0, lift });
const boot = (lift = 0) => silk(C.boot, { fold: 0.04, lift });
const lock = strands(C.hair, N);
/** 은빛으로 센 머리끝. */
const tip = strands(C.ash, N);
const skin = (lift = 0): Paint => (t) => pick(C.skin, 0.74 + 0.1 * t.ny - 0.04 * t.nz + lift);

// ---- 얼굴: 표정은 faces.ts가 그린 판을 앞에 붙인다. 오른눈은 금색, 왼눈은 붉은색이고 눈동자에 고리가 있다
for (const [w, lo, hi, back] of [[5, 3, 10, 3.8], [4.75, 2, 3, 3], [4, 1, 2, 2.2], [2.75, 0.25, 1, 1.2]]) add("head", [-w, N + lo, -4.3], [w, N + hi, back], skin(-0.06));
const before = boxes.length;
const faces = placeFaces(add, N, -4.3, {
  skin: C.skin[3], shade: C.skin[2], lash: hex("#16131c"), brow: hex("#1c1e2a"), eyes: "sharp", rings: true, stern: true,
  iris: [hex("#a8560e"), hex("#f0a820"), hex("#ffd040"), hex("#fff2a8")],
  iris2: [hex("#8a1018"), hex("#dc2a2c"), hex("#f8503e"), hex("#ffb09a")],
});
for (const b of boxes.slice(before)) b.density = 4;
pair("head", [4.8, N + 3.2, -0.9], [5.6, N + 5.3, 0.5], skin(-0.02), [0, -18, 0], [4.8, N + 4, -0.9]);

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
// 삐죽 솟은 정수리
([[-3, 11, -1.6, 24], [-0.4, 11.8, -0.6, -8], [2.6, 11.2, 0.6, -26], [-1.8, 11.4, 2, 14], [1.4, 11.6, 2.6, -14]] as const).forEach(([x, y, z, a], i) => {
  add("head", [x - 0.95, N + y - 0.6, z - 0.95], [x + 0.95, N + y + 1.5, z + 0.95], lock(0.08), [i % 2 ? 16 : -12, 0, a], [x, N + y - 0.6, z]);
  add("head", [x - 0.5, N + y + 1.3, z - 0.5], [x + 0.5, N + y + 2.6, z + 0.5], lock(0.14), [i % 2 ? 16 : -12, 0, a], [x, N + y - 0.6, z]);
});
// 옆으로 뻗친 가닥
bars("head", [5.2, N + 8.2, 0.6], [7, N + 9.4, 1.8], 1.3, 1.3, lock(0.06));
bars("head", [5.2, N + 6.4, 2.2], [6.8, N + 5.8, 3.6], 1.1, 1.2, lock(0.08));
// 정수리의 한 올
bar("head", [-0.6, N + 12, -1.4], [-1.8, N + 13.6, -2.8], 0.6, 0.6, lock(0.16));
bar("head", [-1.7, N + 13.5, -2.7], [-3.1, N + 13.7, -3.5], 0.5, 0.5, lock(0.22));
// 귀 앞의 짧은 옆머리와 목덜미. 끝은 은빛이다
pair("head", [4.5, N + 4.6, -4.6], [5.55, N + 9.4, -2.9], lock(0.03));
pair("head", [4.7, N + 5.2, -3.0], [5.5, N + 6.4, 1.2], lock(0.05));
pair("head", [4.65, N + 2.9, -4.5], [5.35, N + 4.8, -3.4], tip(0.02));
add("head", [-4.6, N + 1.8, 2.6], [4.6, N + 4, 4.6], lock(-0.02));
pair("head", [4.4, N + 3.4, 1], [5.4, N + 6.4, 4.4], lock(0.02));
([[-3.4, 0.9, 12], [-1.1, 0.3, 4], [1.2, 0.5, -5], [3.4, 1, -13]] as const).forEach(([x, low, a]) => add("head", [x - 1.15, N + low, 2.9], [x + 1.15, N + 2.4, 4.4], tip(0.02), [16, 0, a], [x, N + 2.4, 3.6]));

// ---- 몸통: 검은 셔츠 위에 짧은 재킷. 금테의 깃이 V로 벌어져 가슴의 핵이 드러난다
add("body", [-1.4, N - 1.6, -1.3], [1.4, N + 0.6, 1.4], skin(-0.12));
add("body", [-2.6, HIP + 0.4, -1.9], [2.6, HIP + 5.4, 1.9], silk(C.shirt, { fold: 0 }));
const HEM = HIP + 4.6;
const coat: Paint = (t) => {
  const p = on(t), ax = Math.abs(t.x);
  if (p.n !== 1 && t.y < HEM + 0.7) return pick(C.gold, t.y < HEM + 0.34 ? 0.45 : 0.75);
  if (t.nz < -0.5) {
    const v = (t.y - (N - 4.2)) * 0.62;
    if (v > 0 && ax < v) {
      // 가슴의 살과 핵
      const d = ax / 0.5 + Math.abs(t.y - (N - 2.5)) / 0.84;
      if (d < 1) return C.core[d < 0.5 ? 4 : t.y > N - 2.5 ? 3 : 2];
      return d < 1.5 ? C.core[0] : v - ax < 0.4 ? C.skin[1] : C.skin[2];
    }
    if (v > -0.8 && ax < v + 1) return ax > v + 0.66 ? C.gold[3] : C.jacket[4];
    if (Math.abs(ax - 1.33) < 0.34 && (Math.abs(t.y - (HEM + 1.5)) < 0.34 || Math.abs(t.y - (HEM + 2.84)) < 0.34)) return C.gold[4];
  }
  return jacket({ fold: 0 })(t);
};
add("body", [-3.3, HEM, -2.2], [3.3, N - 1, 2.2], coat);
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
const belt = leather({ lift: 0.06 });
bar("body", [-3.0, N - 1.3, -2.45], [3.4, HEM + 0.6, -2.45], 0.5, 1.1, belt);
bar("body", [3.4, HEM + 0.6, 2.45], [-3.0, N - 1.3, 2.45], 0.5, 1.1, belt);
add("body", [3.2, HEM + 0.1, -2.5], [3.6, HEM + 1.2, 2.5], belt);
add("body", [1.9, HEM + 1.2, -2.6], [2.8, N - 1, -2.2], belt);
add("body", [1.9, HEM + 1.6, 2.2], [2.8, N - 1, 2.6], belt);
const clasp: Paint = (t) => (Math.min(t.fx, 1 - t.fx, t.fy, 1 - t.fy) < 0.3 || Math.abs(t.nz) < 0.5 ? C.plate[4] : R.leather[0]);
add("body", [-1.1, N - 3.9, -2.9], [0.3, N - 2.5, -2.5], clasp, [0, 0, 39]);
add("body", [1.8, N - 2.6, -2.85], [2.9, N - 1.6, -2.5], clasp);
// 허리띠와 죔쇠, 골반
add("body", [-3.1, HIP - 2, -2.2], [3.1, HIP + 0.6, 2.2], pants(-0.04));
add("body", [-2.9, HIP + 0.4, -2.3], [2.9, HIP + 1.6, 2.3], leather({ lift: 0.04 }));
add("body", [-1, HIP + 0.1, -2.9], [1, HIP + 1.9, -2.2], clasp);

// ---- 팔: 재킷의 소매. 오른팔에는 겹친 어깨판과 팔뚝 갑옷, 쇠장갑. 왼팔은 금줄 소맷부리와 맨손
pair("armR", [4, N - 5.8, -1.2], [6.3, N - 1, 1.2], jacket({ lift: 0.04 }));
add("armR", [3.7, N - 3.2, -1.8], [6.9, N - 0.8, 1.8], plate(), [0, 0, -9]);
add("armR", [4, N - 4.4, -1.6], [6.9, N - 3, 1.6], plate({ lift: -0.06 }), [0, 0, -5]);
add("armR", [3.8, N - 1.5, -2.1], [7.4, N + 0.1, 2.1], plate({ lift: 0.04, rivet: true }), [0, 0, -12]);
add("armR", [3.9, N - 5.5, -1.3], [6.4, N - 4.8, 1.3], leather({ lift: 0.06 }));
add("armL", [-7.0, N - 1.6, -1.95], [-3.8, N - 0.1, 1.95], plate({ lift: 0.04, rivet: true }), [0, 0, 12]);
add("armL", [-6.7, N - 3.0, -1.7], [-3.8, N - 1.2, 1.7], plate({ lift: -0.04 }), [0, 0, 8]);
add("foreR", [4.1, HIP + 3.6, -1.1], [6.2, N - 5.4, 1.1], silk(C.shirt, { fold: 0 }));
add("foreR", [3.9, HIP + 1.4, -1.45], [6.4, HIP + 4.4, 1.45], plate());
add("foreR", [3.8, HIP + 3.9, -1.55], [6.5, HIP + 5.1, 1.7], plate({ lift: 0.06, rivet: true }));
add("foreR", [3.85, HIP + 2.5, -1.5], [6.45, HIP + 3.0, 1.5], leather({ lift: 0.04 }));
add("foreR", [4.3, HIP - 0.1, -0.95], [6.1, HIP + 1.5, 0.95], plate({ lift: -0.1 }));
add("foreR", [4.5, HIP - 1.0, -0.8], [5.9, HIP + 0.1, 0.8], steel({ ramp: C.plate, lift: -0.3 }));
add("foreL", [-6.2, HIP + 2.2, -1.1], [-4.1, N - 5.4, 1.1], jacket({ lift: 0.04 }));
add("foreL", [-6.35, HIP + 1.4, -1.25], [-3.95, HIP + 2.7, 1.25], (t) => (on(t).n !== 1 && (Math.abs(t.y - HIP - 1.75) < 0.17 || Math.abs(t.y - HIP - 2.4) < 0.17) ? C.gold[3] : jacket({ lift: 0.08 })(t)));
add("foreL", [-5.9, HIP - 0.9, -0.8], [-4.5, HIP + 1.5, 0.8], skin());
add("foreL", [-4.75, HIP - 0.2, -1.0], [-4.2, HIP + 0.9, -0.45], skin(0.04));

// ---- 다리: 검은 바지와 정강이까지 오는 장화. 왼쪽 허벅지에는 띠와 주머니
pair("legR", [0.4, HIP - 6.4, -1.5], [3.2, HIP, 1.5], pants());
pair("shinR", [0.55, 4, -1.35], [3.05, HIP - 5.8, 1.35], pants(-0.04));
pair("shinR", [0.4, 1.6, -1.6], [3.2, HIP - 7.4, 1.6], boot());
pair("shinR", [0.3, HIP - 8.0, -1.8], [3.3, HIP - 7.0, 1.8], (t) => (t.nx * t.x > 0.5 && Math.abs(t.z) < 0.5 ? C.plate[4] : boot(0.14)(t)));
pair("shinR", [0.3, 2.3, -1.75], [3.3, 3.0, 1.75], (t) => (t.nx * t.x > 0.5 && Math.abs(t.z) < 0.5 ? C.plate[4] : boot(0.14)(t)));
pair("shinR", [0.35, 0.4, -3], [3.25, 1.9, 1.7], boot(0.04));
pair("shinR", [0.8, 0.4, -3.7], [2.8, 1.4, -2.9], boot(0.1));
pair("shinR", [0.35, 0, -3.1], [3.25, 0.5, -0.8], () => C.boot[0]);
pair("shinR", [0.6, 0, 0.2], [3, 0.5, 1.8], () => C.boot[0]);
add("legL", [-3.35, HIP - 4.4, -1.65], [-0.25, HIP - 3.6, 1.65], leather({ lift: 0.08 }));
add("legL", [-4.1, HIP - 5.6, -1.0], [-3.3, HIP - 3.2, 1.0], leather({ stitch: true, lift: -0.04 }));
add("legL", [-2.3, HIP - 4.55, -1.85], [-1.4, HIP - 3.45, -1.6], clasp);

// ---- 망토: 왼쪽 어깨 갑옷 아래에서 등의 왼쪽 반을 덮으며 두 마디로 내려온다. 겉은 검고 금테, 안은 붉다
const cloak = (o: { hem?: boolean } = {}): Paint => (t) => (t.nz < -0.5 ? silk(C.lining, { fold: 0.14 })(t) : silk(C.cape, { gold: C.gold, fold: 0.12, lift: 0.04, trim: o.hem ? 0.7 : 0 })(t));
const edge = mat(C.gold, { edge: 0.2, grain: 0 });
add("mantleA", [-7.0, HIP + 0.2, 2.5], [-0.7, N - 1.6, 3.0], cloak());
add("mantleA", [-7.3, HIP + 0.2, 2.4], [-6.9, N - 1.9, 3.1], edge);
add("mantleA", [-0.8, HIP + 0.2, 2.4], [-0.4, N - 1.9, 3.1], edge);
add("mantleB", [-7.3, HIP - 6.2, 2.6], [-0.5, HIP + 0.3, 3.1], cloak());
add("mantleB", [-7.6, HIP - 9.2, 2.5], [-7.2, HIP + 0.3, 3.2], edge);
add("mantleB", [-0.6, HIP - 5.4, 2.5], [-0.2, HIP + 0.3, 3.2], edge);
// 밑단은 바깥으로 갈수록 길어지는 계단이다
([[-2.8, -0.5, 5.4], [-5.0, -2.8, 6.8], [-7.3, -5.0, 8.2]] as const).forEach(([x0, x1, low], i) => {
  add("mantleB", [x0, HIP - low - 1, 2.6 + i * 0.04], [x1, HIP - 6.1, 3.1 + i * 0.04], cloak({ hem: true }));
});

// ---- 검: 프리마 마테리아
const G = HIP + 0.1, X = 5.2, firstBlade = boxes.length;
placeSword(add, bar, "blade", X, G, 0.72, 1 / 6);
for (const b of boxes.slice(firstBlade)) b.density = 6;

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 15, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  ...faces.map((name): BoneDef => ({ name, parent: "head", pivot: [0, N, 0] })),
  { name: "armR", parent: "body", pivot: [5.2, N - 1.4, 0] },
  { name: "armL", parent: "body", pivot: [-5.2, N - 1.4, 0] },
  { name: "foreR", parent: "armR", pivot: [5.2, N - 5.7, 0.3] },
  { name: "foreL", parent: "armL", pivot: [-5.2, N - 5.7, 0.3] },
  { name: "blade", parent: "foreR", pivot: [X, G, 0] },
  { name: "mantleA", parent: "body", pivot: [-3.8, N - 1.6, 2.6] },
  { name: "mantleB", parent: "mantleA", pivot: [-3.8, HIP + 0.3, 2.8] },
  { name: "legR", parent: "tumble", pivot: [1.8, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-1.8, HIP, 0] },
  { name: "shinR", parent: "legR", pivot: [1.8, HIP - 6, 0] },
  { name: "shinL", parent: "legL", pivot: [-1.8, HIP - 6, 0] },
];

export const lifir: ModelDef = { name: "lifir", bones, boxes, anims: heroAnims.map(flex(bones)), density: 3 };
