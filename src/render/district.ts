// 위그드라실 본부 지구의 바깥 모습. 배치는 src/sim/district.ts에서 읽는다.
// 찻길은 한 장의 포장이고, 그 위에 터(lot)가 한 뼘 높이로 놓인다. 터의 윗면은 한 장의 그림으로 칠한다:
// 풀밭 위에 인도와 걷는 길을 얹어 칠하므로 길끼리 겹쳐 깔리는 일이 없다.
// 건물의 벽은 맨벽의 무늬 위에 창과 문을 하나씩 붙여 짠다: 건물의 쓰임과 벽의 앞·뒤·옆에 따라 무엇을 붙일지가 다르다.
// 문은 벽 한가운데의 칸에 내고, 그 앞에 문틀과 차양과 문패를 세운다. 밑단, 층의 띠, 처마, 기둥 같은 요철은 따로 덩어리로 붙인다.
// 소품은 Blockbench 모델을 자리마다 한꺼번에 놓는다. 밤이 되면 창과 가로등에 불이 들어온다.

import * as THREE from "three";
import { AVENUE, AWNING, BEDS, BENCHES, BOOTH, BUILDINGS, CANOPY, CROSSWALKS, CROWN, CURB, EXITS, FLOOR, GATE, HEDGES, HX, HZ, LAMPS, LANES, LOTS, PAVED, PLANTERS, PLAZA, PORTICO, POSTS, SIGNS, STREET, TERRACE, TREES, YARD, YARD_DUMMIES, type Building, type Lot, type Part, type Rect, type Side, type Spot, type Style } from "../sim/district";
import type { Model } from "./models";
import { emblem, hash, label, mix, paint } from "./stage";

const GLOW = "#6fe3f5", WARM = "#ffd98a";
type G = CanvasRenderingContext2D;
/** 멀리서 무늬가 자글거리지 않게 한다: 가까이에서는 픽셀이 또렷하고(확대는 그대로), 멀어져 줄어들 때는 여러 크기로 미리 줄여 둔 그림을 섞어 쓴다. */
export const calm = <T extends THREE.Texture>(t: T): T => {
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
};
const tile = (t: THREE.Texture): THREE.Texture => ((t.wrapS = t.wrapT = THREE.RepeatWrapping), calm(t));
const rgb = (c: string): [number, number, number] => {
  const k = new THREE.Color(c);
  return [k.r, k.g, k.b];
};

// ---------------------------------------------------------------- 땅
/** 터의 그림은 한 칸에 24픽셀로 칠한다. 큰 터는 여러 장으로 나눈다 (한 장이 너무 커지지 않게). */
const S = 24, CHUNK = 96;
/** 되풀이되는 바닥의 무늬 (픽셀). 세계의 원점에 맞춰 깔리므로 터가 달라도 줄이 이어진다. */
function patterns(g: G): Record<"grass" | "walk" | "path" | "plaza" | "court", CanvasPattern> {
  const make = (size: number, draw: (c: G) => void): CanvasPattern => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    draw(cv.getContext("2d")!);
    return g.createPattern(cv, "repeat")!;
  };
  return {
    // 풀밭: 짙고 옅은 얼룩 위에 밝은 잎과 그늘진 잎이 드문드문 선다
    grass: make(96, (c) => {
      for (let y = 0; y < 96; y += 2) for (let x = 0; x < 96; x += 2) ((c.fillStyle = mix("#4a783f", "#5a8a4a", hash(x >> 3, y >> 3) * 0.55 + hash(x, y, 2) * 0.45)), c.fillRect(x, y, 2, 2));
      for (let i = 0; i < 70; i++) ((c.fillStyle = i % 3 ? "#74a85a" : "#356038"), c.fillRect(Math.floor(hash(i, 1) * 96), Math.floor(hash(i, 2) * 96), 1, 2));
    }),
    // 인도: 한 칸짜리 밝은 판돌
    walk: make(96, (c) => {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const x = i * 24, y = j * 24;
        c.fillStyle = mix("#aeb3ba", "#c2c7ce", hash(i, j, 4));
        c.fillRect(x, y, 24, 24);
        c.fillStyle = "#d4d8de";
        c.fillRect(x + 1, y + 1, 22, 1), c.fillRect(x + 1, y + 1, 1, 22);
        c.fillStyle = "#8b9098";
        c.fillRect(x, y + 23, 24, 1), c.fillRect(x + 23, y, 1, 24);
      }
    }),
    // 걷는 길: 따뜻한 빛깔의 벽돌을 엇갈려 깐다
    path: make(96, (c) => {
      for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) {
        const x = i * 24 + (j % 2 ? 12 : 0), y = j * 12;
        c.fillStyle = mix("#b89a78", "#cfb490", hash(i + 9, j, 6));
        c.fillRect(x, y, 24, 12);
        c.fillStyle = "#8e7458";
        c.fillRect(x, y + 11, 24, 1), c.fillRect(x + 23, y, 1, 12);
        if (x < 0) (c.fillStyle = mix("#b89a78", "#cfb490", hash(i + 9, j, 6))), c.fillRect(x + 96, y, 24, 12), (c.fillStyle = "#8e7458"), c.fillRect(x + 96, y + 11, 24, 1), c.fillRect(x + 119, y, 1, 12);
      }
    }),
    // 광장: 두 칸짜리 큰 돌
    plaza: make(96, (c) => {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const x = i * 48, y = j * 48;
        c.fillStyle = mix("#9aa1ac", "#b0b7c2", hash(i, j, 7));
        c.fillRect(x, y, 48, 48);
        for (let k = 0; k < 14; k++) ((c.fillStyle = "#8d95a0"), c.fillRect(x + Math.floor(hash(k, i + j * 2, 8) * 46), y + Math.floor(hash(k, i, 9) * 46), 2, 1));
        c.fillStyle = "#c6ccd6";
        c.fillRect(x + 1, y + 1, 46, 1), c.fillRect(x + 1, y + 1, 1, 46);
        c.fillStyle = "#737b88";
        c.fillRect(x, y + 47, 48, 1), c.fillRect(x + 47, y, 1, 48);
      }
    }),
    // 훈련 마당: 붉은 고무 바닥
    court: make(48, (c) => {
      for (let y = 0; y < 48; y += 2) for (let x = 0; x < 48; x += 2) ((c.fillStyle = mix("#8a5648", "#9c6656", hash(x, y, 12))), c.fillRect(x, y, 2, 2));
    }),
  };
}
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
/** 터의 한 조각(r)을 칠한다. 풀밭을 깔고, 포장한 바닥을 테두리부터 얹는다. 겹친 포장은 하나로 이어진다. */
function lotTexture(lot: Lot, r: Rect): THREE.Texture {
  const cv = document.createElement("canvas");
  cv.width = Math.round((r.x1 - r.x0) * S);
  cv.height = Math.round((r.z1 - r.z0) * S);
  const g = cv.getContext("2d")!, P = patterns(g), px = (v: number) => Math.round(v * S);
  g.imageSmoothingEnabled = false;
  g.setTransform(1, 0, 0, 1, -px(r.x0), -px(r.z0));
  const fill = (q: Rect, style: string | CanvasPattern, m = 0) => ((g.fillStyle = style), g.fillRect(px(q.x0) - m, px(q.z0) - m, px(q.x1) - px(q.x0) + m * 2, px(q.z1) - px(q.z0) + m * 2));
  fill(r, P.grass);
  // 깎은 줄: 네 칸마다 밝기가 살짝 갈린다
  for (let x = Math.floor(r.x0 / 8) * 8; x < r.x1; x += 8) fill({ x0: x, x1: x + 4, z0: r.z0, z1: r.z1 }, "#ffffff0b");
  // 꽃밭: 건물 앞길의 가장자리와 안뜰
  for (const b of BEDS.filter((b) => overlaps(b, r))) {
    fill(b, "#4a3828");
    for (let i = 0; i < (b.x1 - b.x0) * 5; i++) ((g.fillStyle = ["#e86a7a", "#f0c040", "#f4f0e8", "#b070d0", "#3f7a3c", "#3f7a3c"][Math.floor(hash(i, b.z0, 3) * 6)]), g.fillRect(px(b.x0) + Math.floor(hash(i, b.x0, 1) * (px(b.x1) - px(b.x0) - 3)), px(b.z0) + Math.floor(hash(i, 2, b.x0) * (px(b.z1) - px(b.z0) - 3)), 3, 3));
  }
  const mine = PAVED.filter((p) => overlaps(p, r));
  for (const p of mine) fill(p, p.kind === "walk" ? "#7d838c" : "#6e5a44", 2);
  for (const p of mine) fill(p, P[p.kind]);
  // 인도의 턱: 찻길 쪽 가장자리의 밝은 돌
  for (const side of lot.walk) {
    const e: Rect = side === "n" ? { ...lot, z1: lot.z0 + 0.22 } : side === "s" ? { ...lot, z0: lot.z1 - 0.22 } : side === "w" ? { ...lot, x1: lot.x0 + 0.22 } : { ...lot, x0: lot.x1 - 0.22 };
    fill(e, "#d0d4da");
    fill(side === "n" ? { ...e, z0: e.z1 - 0.05 } : side === "s" ? { ...e, z1: e.z0 + 0.05 } : side === "w" ? { ...e, x0: e.x1 - 0.05 } : { ...e, x1: e.x0 + 0.05 }, "#868c96");
  }
  // 훈련 마당의 줄: 둘레의 흰 줄과 허수아비 앞의 자리
  if (overlaps(YARD, r)) {
    g.fillStyle = "#e8e4dc";
    const m = 0.4, t = 3;
    g.fillRect(px(YARD.x0 + m), px(YARD.z0 + m), px(YARD.x1 - YARD.x0 - m * 2), t), g.fillRect(px(YARD.x0 + m), px(YARD.z1 - m) - t, px(YARD.x1 - YARD.x0 - m * 2), t);
    g.fillRect(px(YARD.x0 + m), px(YARD.z0 + m), t, px(YARD.z1 - YARD.z0 - m * 2)), g.fillRect(px(YARD.x1 - m) - t, px(YARD.z0 + m), t, px(YARD.z1 - YARD.z0 - m * 2));
    for (const d of YARD_DUMMIES) (g.fillRect(px(d.x - 1.6), px(d.z + 2.2), px(3.2), t), g.fillRect(px(d.x) - 1, px(d.z + 1.2), t, px(1)));
  }
  // 경계의 줄: 둘레의 띠 바깥 가장자리를 따라 하늘색 줄이 지난다. 장벽은 없다
  g.fillStyle = GLOW;
  if (lot.x0 <= -HX) g.fillRect(px(-HX), px(r.z0), 4, cv.height);
  if (lot.x1 >= HX) g.fillRect(px(HX) - 4, px(r.z0), 4, cv.height);
  if (lot.z0 <= -HZ) g.fillRect(px(r.x0), px(-HZ), cv.width, 4);
  if (lot.z1 >= HZ) g.fillRect(px(r.x0), px(HZ) - 4, cv.width, 4);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return calm(t);
}
/** 찻길의 포장 (되풀이), 가운뎃줄, 건널목, 도시 쪽 터의 바닥. */
const tar = (): THREE.Texture =>
  tile(paint(4, 4, (g, w, h) => {
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) ((g.fillStyle = mix("#3e444f", "#4a515d", hash(x, y, 5))), g.fillRect(x, y, 2, 2));
    for (let i = 0; i < 26; i++) ((g.fillStyle = i % 2 ? "#565d6a" : "#353a44"), g.fillRect(Math.floor(hash(i, 3) * w), Math.floor(hash(i, 4) * h), 3, 1));
  }));
const dashes = (): THREE.Texture =>
  tile(paint(4, 0.25, (g, w, h) => {
    g.fillStyle = "#e8d48a";
    g.fillRect(10, 1, 70, h - 2);
  }));
const zebra = (): THREE.Texture =>
  calm(paint(8, 2.8, (g, w, h) => {
    g.fillStyle = "#dfe3e8";
    for (let x = 10; x < w - 10; x += 32) g.fillRect(x, 3, 18, h - 6);
  }));
const slab = (): THREE.Texture =>
  tile(paint(4, 4, (g, w) => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const x = i * 64, y = j * 64;
      g.fillStyle = mix("#8f949c", "#a2a7af", hash(i, j, 9));
      g.fillRect(x, y, 64, 64);
      g.fillStyle = "#757a83";
      g.fillRect(x, y + 63, 64, 1), g.fillRect(x + 63, y, 1, 64);
    }
    void w;
  }));
/** 문장의 광장: 둥근 바탕에 기구의 문장을 새긴 돌바닥. */
const plazaTop = (): THREE.Texture =>
  calm(paint(PLAZA.half * 2, PLAZA.half * 2, (g, w, h) => {
    const T = 48;
    for (let j = 0; j * T < h; j++) for (let i = 0; i * T < w; i++) ((g.fillStyle = mix("#9aa1ac", "#b0b7c2", hash(i, j, 7))), g.fillRect(i * T, j * T, T, T), (g.fillStyle = "#737b88"), g.fillRect(i * T, j * T + T - 1, T, 1), g.fillRect(i * T + T - 1, j * T, 1, T));
    g.fillStyle = "#5c6470";
    g.fillRect(0, 0, w, 5), g.fillRect(0, h - 5, w, 5), g.fillRect(0, 0, 5, h), g.fillRect(w - 5, 0, 5, h);
    const cx = w / 2, cy = h / 2, u = PLAZA.half * 4;
    g.fillStyle = "#6e1523";
    g.beginPath(), g.arc(cx, cy, 6.2 * u, 0, 7), g.fill();
    g.fillStyle = "#4a0e1a";
    g.beginPath(), g.arc(cx, cy, 5.7 * u, 0, 7), g.fill();
    emblem(g, cx, cy, 4 * u, "#edc866");
    for (let a = 0; a < 16; a++) ((g.fillStyle = "#d4ab52"), g.fillRect(Math.round(cx + Math.cos((a * Math.PI) / 8) * 7.1 * u) - 2, Math.round(cy + Math.sin((a * Math.PI) / 8) * 7.1 * u) - 2, 4, 4));
  }));

// ---------------------------------------------------------------- 건물의 벽
// 벽은 두 겹이다. 바탕은 창이 없는 맨벽의 무늬(벽돌, 골진 쇠판, 돌, 바른 벽)이고, 그 위에 창과 문을 하나씩 따로 붙인다.
// 무엇을 어디에 붙일지는 건물의 쓰임과, 그 벽이 앞(문이 난 쪽)인지 뒤인지 옆인지에 따라 정한다 (plan).
// 창 하나하나는 가리개와 커튼의 모양이 다르고, 밤에는 저마다 켜지거나 꺼진다.
type Surface = "brick" | "ribs" | "stone" | "plain";
/** 건물의 겉: 벽과 요철의 색, 창틀과 유리와 밤의 불빛, 맨벽의 무늬, 창 하나가 차지하는 너비(bay), 모서리에 남기는 맨벽(edge), 보통 창의 크기 (너비, 높이, 창턱의 높이). */
interface Look { wall: string; dark: string; trim: string; frame: string; glass: string; lit: string; surface: Surface; bay: number; edge: number; win: [number, number, number]; fins?: boolean }
type Kind = Style | "cityA" | "cityB" | "cityC";
const LOOKS: Record<Kind, Look> = {
  command: { wall: "#8b95ae", dark: "#59647f", trim: "#d4ab52", frame: "#343c50", glass: "#86b8d8", lit: "#ffe7a8", surface: "stone", bay: 3.1, edge: 1.3, win: [1.5, 1.75, 0.9], fins: true },
  training: { wall: "#a8705a", dark: "#74493a", trim: "#d8c4a0", frame: "#e4dccc", glass: "#90acbc", lit: "#ffdca0", surface: "brick", bay: 4.2, edge: 1.6, win: [1.5, 1.5, 1.0] },
  workshop: { wall: "#9a9784", dark: "#69675a", trim: "#e0a84a", frame: "#3c3e42", glass: "#8c9ca6", lit: "#ffd080", surface: "ribs", bay: 4.4, edge: 1.0, win: [1.7, 1.3, 1.1] },
  research: { wall: "#6f9aa6", dark: "#46707c", trim: "#b4f0f8", frame: "#2c4650", glass: "#8cd0de", lit: "#d8f8ff", surface: "plain", bay: 3.2, edge: 1.2, win: [1.4, 1.7, 0.9], fins: true },
  medical: { wall: "#d2d6da", dark: "#9aa1aa", trim: "#4ab8a0", frame: "#eef2f4", glass: "#8cbace", lit: "#fff0c8", surface: "plain", bay: 3.3, edge: 1.4, win: [1.5, 1.6, 0.95] },
  dorm: { wall: "#b4a48e", dark: "#84745e", trim: "#e8dcc4", frame: "#f0e8d8", glass: "#8ca6c0", lit: "#ffd890", surface: "plain", bay: 3.2, edge: 1.0, win: [1.3, 1.45, 0.95] },
  shop: { wall: "#e2d8c6", dark: "#a89a84", trim: "#ffffff", frame: "#5c4c3c", glass: "#9cc2d2", lit: "#ffe0a0", surface: "plain", bay: 3.4, edge: 0.7, win: [1.3, 1.45, 0.95] },
  cityA: { wall: "#8e8a84", dark: "#625e5a", trim: "#b8b4ac", frame: "#44464c", glass: "#7c9cb4", lit: "#ffe0a0", surface: "plain", bay: 3.4, edge: 1.4, win: [1.5, 1.6, 0.95] },
  cityB: { wall: "#6c7c90", dark: "#48566a", trim: "#a8b8cc", frame: "#2c3848", glass: "#84b0cc", lit: "#fff0c8", surface: "plain", bay: 3.2, edge: 1.2, win: [2.4, 1.9, 0.8] },
  cityC: { wall: "#a07c64", dark: "#6c5444", trim: "#d0b8a0", frame: "#e8e0d0", glass: "#88a4b8", lit: "#ffd890", surface: "brick", bay: 3.6, edge: 1.5, win: [1.4, 1.5, 1.0] },
};
/** 맨벽의 무늬. 밝은 회색으로 칠해 두고 벽의 색은 꼭짓점에 실어 곱한다 (무늬 한 장을 여러 건물이 나눠 쓴다). 네 칸에 한 번 되풀이된다. */
const SURF_H: Record<Surface, number> = { brick: 4, stone: 4, ribs: FLOOR, plain: FLOOR };
function surface(kind: Surface): THREE.Texture {
  return tile(paint(4, SURF_H[kind], (g, W, H) => {
    const gray = (k: number) => mix("#ffffff", "#000000", k);
    g.fillStyle = gray(0.04);
    g.fillRect(0, 0, W, H);
    if (kind === "brick") {
      // 벽돌: 줄마다 엇갈리고, 낱장마다 빛깔이 조금 다르다
      for (let y = 0; y < H; y += 8) for (let x = -16; x < W; x += 16) ((g.fillStyle = gray(0.02 + hash(x, y, 3) * 0.2)), g.fillRect(x + ((y / 8) % 2 ? 8 : 0), y, 15, 7));
      g.fillStyle = gray(0.42);
      for (let y = 7; y < H; y += 8) g.fillRect(0, y, W, 1);
    } else if (kind === "ribs") {
      // 골이 진 쇠판: 세로 골과, 판과 판이 겹친 가로 이음매
      for (let x = 0; x < W; x += 8) ((g.fillStyle = gray(0.3)), g.fillRect(x, 0, 1, H), (g.fillStyle = gray(0.14)), g.fillRect(x + 1, 0, 1, H), (g.fillStyle = "#ffffff"), g.fillRect(x + 4, 0, 2, H));
      g.fillStyle = gray(0.34);
      g.fillRect(0, H - 1, W, 1), g.fillRect(0, H / 2, W, 1);
    } else if (kind === "stone") {
      // 다듬은 돌: 두 칸 너비의 돌을 줄마다 엇갈려 쌓는다
      for (let j = 0; j * 26 < H + 26; j++) for (let i = -1; i < 2; i++) {
        const x = i * 64 + (j % 2 ? 32 : 0), y = Math.round((j * H) / 5);
        g.fillStyle = gray(0.02 + hash(i + 5, j, 17) * 0.1);
        g.fillRect(x, y, 64, 26);
        g.fillStyle = gray(0.3);
        g.fillRect(x, y + 25, 64, 1), g.fillRect(x + 63, y, 1, 26);
        g.fillStyle = "#ffffff";
        g.fillRect(x, y, 63, 1);
      }
    } else {
      // 바른 벽: 옅은 얼룩과, 층마다의 가는 이음매
      for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) if (hash(x, y, 11) > 0.86) ((g.fillStyle = gray(0.12)), g.fillRect(x, y, 4, 2));
      g.fillStyle = gray(0.2);
      g.fillRect(0, H - 1, W, 1);
    }
  }));
}

/** 벽에 붙이는 것의 종류. */
type El = "win" | "tall" | "small" | "low" | "wide" | "ribbon" | "slit" | "hall" | "atrium" | "front" | "lobby" | "balc" | "shutter" | "svc" | "vent";
/** 크기 (너비, 높이)와 창턱의 높이 (그 층의 바닥에서). win은 건물의 겉마다 다르다 (Look.win). */
const SIZE: Record<El, [number, number, number]> = {
  win: [1.5, 1.6, 0.95], tall: [1.5, 1.95, 0.9], small: [0.9, 0.8, 1.75], low: [1.5, 1.0, 1.25], wide: [2.5, 1.8, 0.85], ribbon: [3.3, 0.95, 1.8], slit: [0.85, 2.3, 0.6],
  hall: [2.4, 4.1, 0.9], atrium: [1.9, 5.2, 0.9], front: [2.8, 2.15, 0.45], lobby: [2.3, 2.3, 0.28], balc: [1.5, 2.2, 0.08], shutter: [3.4, 2.9, 0.02], svc: [1.1, 2.15, 0.02], vent: [0.9, 0.55, 2.35],
};
const sizeOf = (L: Look, el: El): [number, number, number] => (el === "win" ? L.win : SIZE[el]);
/** 창 안의 모습이 몇 가지인가 (맑은 유리, 반쯤 내린 가리개, 다 내린 가리개, 양옆으로 걷은 커튼, 닫은 커튼, 창가의 화분). 문과 셔터는 한 가지뿐이다. */
const LOOKN: Record<El, number> = { win: 6, tall: 6, small: 2, low: 4, wide: 6, ribbon: 3, slit: 1, hall: 1, atrium: 1, front: 5, lobby: 2, balc: 6, shutter: 2, svc: 1, vent: 1 };
/** 밤에 불이 켜지는 비율. 1이면 언제나 켜진다 (계단, 가게의 진열창, 뒷문의 등). 0이면 빛이 없다. */
const LIT: Record<El, number> = { win: 0.5, tall: 0.45, small: 0.35, low: 0.4, wide: 0.5, ribbon: 0.5, slit: 1, hall: 1, atrium: 1, front: 1, lobby: 1, balc: 0.55, shutter: 0, svc: 1, vent: 0 };
const CURTAINS = ["#d8cdb8", "#b8c4d4", "#d4b8b0", "#c4d0b4", "#e4dcd0"];
/** 벽에 붙이는 것 하나를 (0, 0)부터 W×H 픽셀로 그린다. glow면 밤의 불빛만 그린다 (검은 바탕 위에). look은 창 안의 모습이다. */
function drawEl(g: G, W: number, H: number, el: El, L: Look, look: number, glow: boolean): void {
  const F = L.frame, dark = mix(F, "#000000", 0.35);
  g.fillStyle = glow ? "#000000" : F;
  g.fillRect(0, 0, W, H);
  if (el === "shutter") {
    if (glow) return;
    // 셔터: 가로로 골이 진 큰 문. 밑에는 노랗고 검은 줄
    g.fillStyle = "#33363c";
    g.fillRect(0, 0, W, H);
    for (let r = 4; r < H - 8; r += 5) ((g.fillStyle = look ? (r % 10 ? "#7c848e" : "#69717b") : r % 10 ? "#8a8e94" : "#767a80"), g.fillRect(4, r, W - 8, 4));
    for (let x = 4; x < W - 4; x += 8) ((g.fillStyle = (x >> 3) % 2 ? "#e0b040" : "#26282c"), g.fillRect(x, H - 8, Math.min(8, W - 4 - x), 5));
    g.fillStyle = "#50545c";
    g.fillRect(W / 2 - 6, H - 22, 12, 3);
    return;
  }
  if (el === "svc") {
    // 뒷문: 쇠로 된 외짝 문. 위에 작은 등이 달렸다
    if (glow) return void ((g.fillStyle = "#ffe0a0"), g.fillRect(W / 2 - 4, 2, 8, 4));
    g.fillStyle = "#2c3038";
    g.fillRect(0, 0, W, H);
    g.fillStyle = mix(L.dark, "#59606c", 0.6);
    g.fillRect(3, 9, W - 6, H - 9);
    g.fillStyle = mix(L.dark, "#353a44", 0.6);
    g.fillRect(6, 13, W - 12, 20), g.fillRect(6, 38, W - 12, H - 44);
    g.fillStyle = "#8cacc0";
    g.fillRect(W / 2 - 5, 16, 10, 13);
    g.fillStyle = "#d8dce4";
    g.fillRect(W - 10, Math.round(H * 0.55), 3, 8);
    g.fillStyle = "#e8e0c8";
    g.fillRect(W / 2 - 4, 2, 8, 4);
    return;
  }
  if (el === "vent") {
    if (glow) return;
    g.fillStyle = "#3c4048";
    g.fillRect(0, 0, W, H);
    for (let r = 3; r < H - 3; r += 4) ((g.fillStyle = "#9ca2aa"), g.fillRect(3, r, W - 6, 2), (g.fillStyle = "#24262c"), g.fillRect(3, r + 2, W - 6, 1));
    return;
  }
  // ---- 유리가 든 것들. 틀의 두께, 창턱, 유리의 자리
  const t = el === "front" || el === "lobby" || el === "hall" || el === "atrium" ? 4 : 3, sill = el === "front" || el === "lobby" || el === "balc" ? 0 : 3;
  const x0 = t, y0 = t, w = W - t * 2, h = H - t * 2 - sill;
  if (!glow && sill) ((g.fillStyle = L.trim), g.fillRect(0, H - sill, W, sill), (g.fillStyle = mix(L.trim, "#000000", 0.3)), g.fillRect(0, H - 1, W, 1));
  const frosted = el === "small", cool = el === "slit" || el === "hall" || el === "atrium" || el === "lobby" || (look % 2 === 1 && (L.surface === "stone" || L === LOOKS.research || L === LOOKS.cityB));
  const light = cool ? mix(L.lit, "#d4e6ff", 0.6) : L.lit;
  if (glow) {
    g.fillStyle = light;
    g.fillRect(x0, y0, w, h);
    // 안쪽의 그늘: 아래는 가구에 가려 어둡다
    if (!frosted) ((g.fillStyle = "#00000058"), g.fillRect(x0, y0 + Math.round(h * 0.62), w, h - Math.round(h * 0.62)));
  } else {
    for (let r = 0; r < h; r += 2) ((g.fillStyle = frosted ? mix("#c4d2d8", "#8fa2ac", r / h) : mix(L.glass, "#1c2a44", 0.14 + (r / h) * 0.5)), g.fillRect(x0, y0 + r, w, 2));
    if (!frosted) {
      // 비스듬한 빛줄기 둘
      g.fillStyle = "#ffffff44";
      for (let r = 0; r < h; r++) (g.fillRect(x0 + Math.round(w * 0.2 + (h - r) * 0.38) % w, y0 + r, 3, 1), g.fillRect(x0 + Math.round(w * 0.2 + (h - r) * 0.38 + 7) % w, y0 + r, 1, 1));
    }
  }
  const shade = (c: string, a: string) => (glow ? a : c);
  // ---- 창 안의 모습
  if (el === "front") {
    // 진열창: 위의 띠, 선반과 그 위의 물건. 가게마다 물건이 다르다
    const band = Math.round(h * 0.2);
    // 진열대 둘: 아래의 넓은 단과, 가운데 높이의 선반. 그 위에 작은 물건들이 드문드문 놓인다
    const tones = [["#c05848", "#e8e4dc", "#d8b048"], ["#4878b0", "#e8e4dc", "#8fb0d0"], ["#58a070", "#d8b048", "#e8e4dc"], ["#8858a8", "#e0a0b0", "#e8e4dc"], ["#b88a5a", "#e8dcc0", "#6a4a3a"]][look % 5];
    g.fillStyle = shade(mix(L.wall, "#000000", 0.45), "#00000070");
    g.fillRect(x0, y0 + h - 10, w, 10);
    g.fillStyle = shade(mix(L.wall, "#000000", 0.3), "#00000060");
    g.fillRect(x0 + 6, y0 + Math.round(h * 0.56), w - 12, 2);
    for (const [base, n, tall] of [[y0 + h - 10, 12, 13], [y0 + Math.round(h * 0.56), 9, 9]] as const)
      for (let q = 0; q < n; q++) {
        if (hash(q, look + base, 34) < 0.25) continue;
        const iw = 4 + Math.floor(hash(q, look, 31) * 4), ih = 4 + Math.floor(hash(look, q + base, 32) * tall), ix = x0 + 8 + Math.round(((w - 22) * q) / (n - 1));
        g.fillStyle = shade(tones[Math.floor(hash(q + base, look, 33) * 3)], "#00000090");
        g.fillRect(ix, base - ih, iw, ih);
        if (ih > 8) g.fillRect(ix + 1, base - ih - 2, iw - 2, 2);
      }
    g.fillStyle = shade(F, "#000000");
    g.fillRect(x0, y0 + band, w, 3), g.fillRect(Math.round(W / 2) - 2, y0, 4, h);
    if (glow) ((g.fillStyle = "#00000030"), g.fillRect(x0, y0, w, h));
    return;
  }
  if (el === "hall" || el === "atrium") {
    // 큰 창: 잘게 나눈 창살
    const cols = el === "hall" ? 3 : 2, rows = el === "hall" ? 5 : 6;
    g.fillStyle = shade(F, "#000000");
    for (let c = 1; c < cols; c++) g.fillRect(x0 + Math.round((w * c) / cols) - 1, y0, 2, h);
    for (let r = 1; r < rows; r++) g.fillRect(x0, y0 + Math.round((h * r) / rows) - 1, w, 2);
    return;
  }
  if (el === "slit") {
    g.fillStyle = shade(F, "#000000");
    for (let r = 1; r < 3; r++) g.fillRect(x0, y0 + Math.round((h * r) / 3) - 1, w, 2);
    // 계단의 난간이 비스듬히 비친다
    g.fillStyle = shade("#00000030", "#00000050");
    for (let r = 0; r < h; r++) g.fillRect(x0 + ((r * 2) % w), y0 + r, 3, 1);
    return;
  }
  const kind = frosted ? 0 : el === "lobby" ? 0 : el === "ribbon" ? [0, 1, 2][look % 3] : el === "low" ? [0, 2, 0, 5][look % 4] : look % 6, fabric = CURTAINS[(look * 3 + Math.round(W)) % CURTAINS.length];
  const slats = (to: number) => {
    for (let r = 0; r < to; r += 3) ((g.fillStyle = shade("#dfe3e6", "#00000048")), g.fillRect(x0, y0 + r, w, 2), (g.fillStyle = shade("#a4aab2", "#000000a8")), g.fillRect(x0, y0 + r + 2, w, 1));
  };
  const drape = (x: number, cw: number) => {
    g.fillStyle = shade(fabric, "#00000078");
    g.fillRect(x, y0, cw, h);
    g.fillStyle = shade(mix(fabric, "#000000", 0.22), "#00000030");
    for (let q = 2; q < cw; q += 4) g.fillRect(x + q, y0, 1, h);
  };
  if (kind === 1) slats(Math.round(h * 0.45));
  else if (kind === 2) slats(h);
  else if (kind === 3) (drape(x0, Math.round(w * 0.24)), drape(x0 + w - Math.round(w * 0.24), Math.round(w * 0.24)));
  else if (kind === 4) drape(x0, w);
  else if (kind === 5) {
    // 창가의 화분과 책 더미
    g.fillStyle = shade("#3f7a3c", "#000000b0");
    g.fillRect(x0 + 5, y0 + h - 12, 8, 7), g.fillRect(x0 + 7, y0 + h - 16, 4, 4);
    g.fillStyle = shade("#a05a3c", "#000000b0");
    g.fillRect(x0 + 6, y0 + h - 5, 6, 5);
    g.fillStyle = shade("#c8b890", "#000000a0");
    g.fillRect(x0 + w - 16, y0 + h - 6, 10, 6);
  }
  if (el === "lobby" && !glow) {
    // 현관 옆의 유리: 안쪽의 화분과 안내대가 어렴풋이 비친다
    g.fillStyle = "#00000030";
    g.fillRect(x0, y0 + h - 22, w, 22);
    if (look) ((g.fillStyle = "#3f7a3c80"), g.fillRect(x0 + 8, y0 + h - 34, 10, 14));
  }
  // 창의 위쪽과 왼쪽에 지는 벽의 그늘 (창이 벽보다 들어가 보인다)
  if (!glow) ((g.fillStyle = "#00000040"), g.fillRect(x0, y0, w, 2), g.fillRect(x0, y0, 1, h));
  // 창살: 너비에 맞춰 세로로 나누고, 키가 큰 창은 위에 가로대를 하나 둔다
  const cols = el === "wide" ? 3 : el === "ribbon" ? 4 : el === "small" ? 1 : el === "lobby" ? 2 : 2;
  g.fillStyle = shade(F, "#000000");
  for (let c = 1; c < cols; c++) g.fillRect(x0 + Math.round((w * c) / cols) - 1, y0, 2, h);
  if (el === "tall" || el === "balc" || el === "lobby" || (el === "win" && H > 46 && L.surface !== "plain")) g.fillRect(x0, y0 + Math.round(h * 0.3), w, 2);
  if (el === "balc" && !glow) ((g.fillStyle = dark), g.fillRect(0, H - 3, W, 3));
}

/** 벽에 붙일 것들의 그림을 한 장에 모은다 (낮의 그림 한 장, 밤의 불빛 한 장). 같은 것은 한 번만 그리고 여러 벽이 나눠 쓴다. */
interface Cell { w: number; h: number; x: number; y: number; draw: (g: G, glow: boolean) => void; u0: number; v0: number; u1: number; v1: number }
class Atlas {
  private cells = new Map<string, Cell>();
  cell(kind: Kind, el: El, look: number, on: boolean): Cell {
    const key = `${kind}:${el}:${look}:${on ? 1 : 0}`;
    let c = this.cells.get(key);
    if (!c) {
      const L = LOOKS[kind], [w, h] = sizeOf(L, el), W = Math.round(w * 32), H = Math.round(h * 32);
      c = { w: W, h: H, x: 0, y: 0, u0: 0, v0: 0, u1: 0, v1: 0, draw: (g, glow) => (glow && !on ? ((g.fillStyle = "#000000"), g.fillRect(0, 0, W, H)) : drawEl(g, W, H, el, L, look, glow)) };
      this.cells.set(key, c);
    }
    return c;
  }
  /** 모은 그림들을 키 순서로 줄지어 채우고 칠한다. 그 뒤에야 칸마다의 uv가 정해진다. */
  bake(): { map: THREE.Texture; glow: THREE.Texture } {
    // 칸과 칸 사이를 넉넉히 띄우고 그 틈을 칸의 가장자리 색으로 메운다. 멀리서 줄여 그릴 때 옆 칸의 색이 번져 들지 않는다
    const list = [...this.cells.values()].sort((a, b) => b.h - a.h), CW = 2048, PAD = 6;
    let x = PAD, y = PAD, row = 0;
    for (const c of list) {
      if (x + c.w + PAD > CW) ((x = PAD), (y += row + PAD * 2), (row = 0));
      (c.x = x), (c.y = y), (x += c.w + PAD * 2), (row = Math.max(row, c.h));
    }
    const CH = Math.max(4, y + row + PAD), one = document.createElement("canvas"), make = (glow: boolean): THREE.Texture => {
      const cv = document.createElement("canvas");
      cv.width = CW;
      cv.height = CH;
      const g = cv.getContext("2d")!;
      g.imageSmoothingEnabled = false;
      g.fillStyle = "#000000";
      g.fillRect(0, 0, CW, CH);
      for (const c of list) {
        // 칸 하나를 따로 그린 뒤, 틈까지 늘여 한 번 깔고 제 크기로 그 위에 얹는다
        one.width = c.w;
        one.height = c.h;
        const og = one.getContext("2d")!;
        og.imageSmoothingEnabled = false;
        c.draw(og, glow);
        g.drawImage(one, c.x - PAD, c.y - PAD, c.w + PAD * 2, c.h + PAD * 2);
        g.drawImage(one, c.x, c.y);
      }
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.NearestFilter;
      return calm(t);
    };
    for (const c of list) ((c.u0 = c.x / CW), (c.u1 = (c.x + c.w) / CW), (c.v1 = 1 - c.y / CH), (c.v0 = 1 - (c.y + c.h) / CH));
    return { map: make(false), glow: make(true) };
  }
}
/** 먼 도시의 높은 건물은 창을 하나씩 붙이지 않고 무늬 한 장으로 그린다: 가로로 창 넷, 세로로 네 층. 창마다 안의 모습이 다르다. */
function towerTile(kind: Kind, glow: boolean): THREE.Texture {
  const L = LOOKS[kind], [w, h, sill] = L.win, bw = Math.round(L.bay * 32), fh = Math.round(FLOOR * 32), W = Math.round(w * 32), H = Math.round(h * 32);
  return tile(paint(L.bay * 4, FLOOR * 4, (g, TW, TH) => {
    g.fillStyle = glow ? "#000000" : L.wall;
    g.fillRect(0, 0, TW, TH);
    if (!glow) {
      if (L.surface === "brick") for (let y = 0; y < TH; y += 8) for (let x = -16; x < TW; x += 16) ((g.fillStyle = mix(L.wall, L.dark, hash(x, y, 3) * 0.45)), g.fillRect(x + ((y / 8) % 2 ? 8 : 0), y, 15, 7));
      for (let f = 0; f < 4; f++) ((g.fillStyle = mix(L.wall, L.dark, 0.55)), g.fillRect(0, f * fh, TW, 2));
    }
    for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) {
      const look = Math.floor(hash(b + f * 5, kind.length + f, 41) * 6), on = hash(b * 3 + f, kind.length, 43) > 0.5;
      g.save();
      g.translate(b * bw + Math.round((bw - W) / 2), TH - f * fh - Math.round(sill * 32) - H);
      if (!glow || on) drawEl(g, W, H, "win", L, look, glow);
      g.restore();
    }
  }));
}
/** 벽 한 면에 붙일 것 하나: 무엇을, 면의 가운데에서 얼마나 옆(a)에, 몇 층(f)에. dy는 창턱의 높이를 바꿀 때 쓴다. */
interface Item { el: El; a: number; f: number; dy?: number }
/** 벽 한 면: 어느 건물의 몇째 덩어리의 어느 쪽인가, 앞(문이 난 벽과 나란히 밖을 보는 벽)인가 뒤인가 옆인가, 너비와 층수, 문의 자리 (면의 가운데에서 옆으로; 문이 없으면 null). */
interface Face { kind: Kind; id: string; pi: number; role: "front" | "back" | "end"; outer: boolean; w: number; floors: number; door: number | null; seed: number; /** 옆에 붙은 덩어리가 가리는 층수 (지휘동의 가운데 채). */ cover: number }
/** 그 면에 무엇을 붙일지 정한다. 모서리에는 맨벽을 남기고, 그 사이를 고른 칸으로 나눈다. 칸마다 쓰임이 있다: 방의 창, 계단, 문, 맨벽. */
function grid(kind: Kind, w: number, door: boolean): { n: number; bw: number; usable: number } {
  const L = LOOKS[kind], usable = w - L.edge * 2;
  let n = Math.max(1, Math.round(usable / L.bay));
  // 문이 난 벽은 칸의 수를 홀수로 맞춘다 (문이 한가운데의 칸에 든다)
  if (door && n % 2 === 0) n += usable / L.bay > n ? 1 : -1;
  return { n, bw: usable / n, usable };
}
function plan(fc: Face): Item[] {
  const out: Item[] = [], F = fc.floors, { n, bw, usable } = grid(fc.kind, fc.w, fc.door !== null);
  const mid = (n - 1) / 2, A = (k: number) => -usable / 2 + bw * (k + 0.5);
  const put = (el: El, k: number, f: number, dy?: number) => void (f >= 0 && f < F && out.push({ el, a: A(k), f, dy }));
  /** 칸 k를 f0층부터 f1층까지 같은 것으로 채운다. */
  const stack = (el: El, k: number, f0 = 0, f1 = F - 1) => {
    for (let f = f0; f <= f1; f++) put(el, k, f);
  };
  /** 벽의 한가운데에 f0층부터 한 줄로 (좁은 옆벽). */
  const center = (el: El, f0 = 0) => {
    for (let f = f0; f < F; f++) out.push({ el, a: 0, f });
  };
  const front = fc.role === "front", back = fc.role === "back", pick = (m: number) => Math.floor(hash(fc.seed, m, 51) * 1000);
  switch (fc.kind) {
    case "command": {
      if (fc.pi === 0) {
        // 가운데 채. 앞: 현관 위는 맨돌의 벽이다 (큰 창 하나와 문장, 양옆에 깃발). 1층은 키 큰 창, 꼭대기 층은 낮은 창
        if (front) for (let k = 0; k < n; k++) {
          const d = Math.abs(k - mid);
          if (d < 0.5) put("atrium", k, 1);
          else if (d > 1.5) (put("tall", k, 0), stack("win", k, 1, F - 2), put("low", k, F - 1));
        }
        else if (back) for (let k = 0; k < n; k++) {
          if (k === 1 || k === n - 2) stack("slit", k);
          else if (k === Math.floor(mid)) (put("svc", k, 0), stack("win", k, 1, F - 2), put("low", k, F - 1));
          else (put("small", k, 0), stack("win", k, 1, F - 2), put("low", k, F - 1));
        }
        // 옆: 날개가 가리는 층까지는 비우고, 그 위에만 가운데에 창을 낸다
        else center("win", fc.cover);
      } else if (front) for (let k = 0; k < n; k++) (put("tall", k, 0), stack("win", k, 1));
      else if (back) for (let k = 0; k < n; k++) (k === 1 ? stack("slit", k) : k === n - 2 ? (put("svc", k, 0), stack("win", k, 1)) : (put("small", k, 0), stack("win", k, 1)));
      // 날개의 바깥쪽 끝: 복도 끝의 창이 한 줄. 안쪽 끝은 가운데 채에 붙어 보이지 않는다
      else if (fc.outer) center("win");
      break;
    }
    case "training": {
      // 벽돌의 체육관. 긴 벽에는 두 층 높이의 큰 창이 늘어서고, 1층은 맨벽에 작은 창이 드문드문 난다
      if (front) for (let k = 0; k < n; k++) {
        if (k === mid) (put("wide", k, 1, 0.35), put("vent", k, 2, -1.2));
        else (put("win", k, 0), put("win", k, 1));
      }
      else if (back) (put("svc", Math.round(mid), 0), put("vent", 0, 1), put("vent", n - 1, 1), put("vent", Math.round(mid), 2, -1.2));
      else for (let k = 0; k < n; k++) (put("hall", k, 1), k === n - 2 ? put("svc", k, 0) : k % 2 === 0 && put("small", k, 0));
      break;
    }
    case "workshop": {
      // 정비동: 앞에는 차가 드나드는 셔터, 2층에는 높이 낸 띠창
      if (front) for (let k = 0; k < n; k++) (put("ribbon", k, 1), k === mid ? 0 : k === n - 1 ? put("win", k, 0) : put("shutter", k, 0));
      else if (back) for (let k = 0; k < n; k++) (put("ribbon", k, 1), k === 1 ? put("svc", k, 0) : k === n - 2 && put("vent", k, 0));
      else out.push({ el: "ribbon", a: 0, f: 1 }, { el: "vent", a: 0, f: 0 });
      break;
    }
    case "research": {
      // 연구동: 넓은 창이 층마다 이어진다. 현관의 양옆은 문틀보다 낮은 유리벽
      if (front) for (let k = 0; k < n; k++) (stack("wide", k, k === mid ? 2 : 1), k === mid ? 0 : Math.abs(k - mid) === 1 ? put("lobby", k, 0) : put("wide", k, 0));
      else if (back) for (let k = 0; k < n; k++) (k === 1 ? stack("slit", k) : (stack("win", k, 1), k === n - 2 ? put("svc", k, 0) : put("small", k, 0)));
      else center("slit");
      break;
    }
    case "medical": {
      // 의무동: 문 위의 칸은 2층을 비워 표시를 달고, 3층에 창 하나. 옆벽의 한 칸은 계단
      if (front) for (let k = 0; k < n; k++) (k === mid ? put("win", k, 2) : stack("win", k));
      else if (back) for (let k = 0; k < n; k++) (k === mid ? (put("shutter", k, 0), stack("win", k, 1)) : k === mid + 2 ? (put("svc", k, 0), stack("win", k, 1)) : (put("small", k, 0), stack("win", k, 1)));
      else for (let k = 0; k < n; k++) (k === (fc.seed % 2 ? 1 : n - 2) ? stack("slit", k) : stack("win", k));
      break;
    }
    case "dorm": {
      // 숙소: 앞은 문 위로 계단의 창이 한 줄, 양옆은 방의 창. 뒤는 발코니가 달린 방과 가운데의 작은 창 (욕실)
      // (계단의 창은 층과 층 사이의 참에 난다: 반 층씩 어긋난다)
      if (front) for (let k = 0; k < n; k++) {
        if (k !== mid) stack("win", k);
        else for (let f = 1; f < F - 1; f++) put("slit", k, f, 1.0);
      }
      else if (back) for (let k = 0; k < n; k++) (k === mid ? stack("small", k) : (put("win", k, 0), stack("balc", k, 1)));
      else center("win");
      break;
    }
    case "shop": {
      // 가게: 앞은 문의 양옆에 진열창. 2층은 살림집의 창 셋. 뒤는 뒷문과 높은 작은 창
      const h = fc.w / 2;
      if (front) {
        for (const s of [-1, 1]) out.push({ el: "front", a: s * (h - 0.6 - SIZE.front[0] / 2), f: 0 });
        if (F > 1) for (const a of [-h * 0.6, 0, h * 0.6]) out.push({ el: "win", a, f: 1 });
      } else if (back) {
        const s = pick(1) % 2 ? 1 : -1;
        out.push({ el: "svc", a: s * h * 0.45, f: 0 }, { el: "small", a: -s * h * 0.2, f: 0 }, { el: "vent", a: -s * h * 0.7, f: 0 });
        if (F > 1) for (const a of [-h * 0.5, h * 0.5]) out.push({ el: "win", a, f: 1 });
      }
      break;
    }
    default: {
      // 지구 밖의 도시: 1층은 넓은 창(가게와 사무실), 위는 방의 창. 넓은 벽에는 계단의 칸이 하나 든다
      const stair = n >= 5 ? 1 + (pick(2) % (n - 2)) : -1, ground: El = fc.kind === "cityC" ? "win" : "wide";
      for (let k = 0; k < n; k++) (k === stair ? stack("slit", k) : (bw >= 2.9 ? put(ground, k, 0) : put("win", k, 0), stack("win", k, 1)));
    }
  }
  return out;
}
/** 문짝: 두 짝의 유리문. 위그드라실의 건물은 짙은 쇠틀, 민간의 가게는 밝은 나무틀이다. */
const doorLeaf = (frame: string, glass: string, lit: boolean): THREE.Texture =>
  paint(2.1, 2.35, (g, w, h) => {
    g.fillStyle = lit ? "#000000" : frame;
    g.fillRect(0, 0, w, h);
    for (const x of [3, w / 2 + 2]) {
      const cw = w / 2 - 5;
      if (lit) ((g.fillStyle = "#ffe7a8"), g.fillRect(x + 3, 6, cw - 6, h - 22));
      else {
        for (let r = 0; r < h - 16; r += 2) ((g.fillStyle = mix(glass, "#1c2c44", 0.2 + (r / h) * 0.5)), g.fillRect(x, 3 + r, cw, 2));
        g.fillStyle = "#ffffff40";
        for (let r = 0; r < h - 16; r++) g.fillRect(x + 6 + Math.round((h - r) * 0.2), 3 + r, 2, 1);
        g.fillStyle = "#d8dce4";
        g.fillRect(x === 3 ? x + cw - 5 : x + 2, h * 0.42, 3, 16);
      }
    }
    if (!lit) ((g.fillStyle = mix(frame, "#000000", 0.3)), g.fillRect(0, h - 12, w, 12));
  });

/** 네모 판과 상자를 모아 한 덩어리로 만든다. 색은 꼭짓점에 싣는다 (재질 하나로 여러 색을 그린다). */
class Batch {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  /** 네 꼭짓점(a, b, c, d: 바깥에서 볼 때 왼쪽 아래부터 시계 반대 방향)과 그 uv의 범위. */
  quad(a: number[], b: number[], c: number[], d: number[], n: number[], u0: number, v0: number, u1: number, v1: number, color: string): void {
    const k = this.pos.length / 3, [r, g, bl] = rgb(color);
    this.pos.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) (this.nor.push(...n), this.col.push(r, g, bl));
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** 축에 나란한 상자. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string): void {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - d / 2, z1 = z + d / 2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 0, 0, 1, 1, color);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 0, 0, 1, 1, color);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 0, 0, 1, 1, color);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 0, 0, 1, 1, color);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 0, 0, 1, 1, color);
  }
  get empty(): boolean {
    return this.idx.length === 0;
  }
  mesh(mat: THREE.Material, shadow = true): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    geo.setIndex(this.idx);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    return m;
  }
}
/** 벽의 한 면: 밖을 보는 방향(side)과, 그 면의 가운데에서 a만큼 옆, o만큼 밖으로 나온 자리를 세계의 자리로 바꾼다. */
const SIDES: Record<Side, { ax: [number, number]; out: [number, number] }> = { s: { ax: [1, 0], out: [0, 1] }, n: { ax: [-1, 0], out: [0, -1] }, e: { ax: [0, -1], out: [1, 0] }, w: { ax: [0, 1], out: [-1, 0] } };
const faceOf = (p: Part, side: Side) => ({ cx: p.x + SIDES[side].out[0] * p.hw, cz: p.z + SIDES[side].out[1] * p.hd, w: (side === "n" || side === "s" ? p.hw : p.hd) * 2 });

/** 재질이 자리마다의 aFade(0은 안 보임, 1은 다 보임)를 따라 점점이 비쳐 보이게 한다. 몸과 외곽선이 같은 값과 같은 화면의 점을 쓰므로 함께 사라진다. 그림자는 남는다. */
function dissolve(mat: THREE.Material): void {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.vertexShader = "attribute float aFade;\nvarying float vFade;\n" + sh.vertexShader.replace("void main() {", "void main() {\n  vFade = aFade;");
    sh.fragmentShader = "varying float vFade;\n" + sh.fragmentShader.replace("void main() {", "void main() {\n  if (vFade < 0.999 && vFade <= fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;");
  };
  mat.customProgramCacheKey = () => key() + "|dissolve";
  mat.needsUpdate = true;
}
/** 모델 하나를 여러 자리에 한꺼번에 놓는다. 뼈마다 몸과 외곽선을 한 번씩만 그린다. fade를 주면 자리마다 비쳐 보이는 정도를 바꿀 수 있다. */
function scatter(model: Model, spots: Spot[], y: number, shadow = true, fade?: THREE.InstancedBufferAttribute): THREE.Group {
  const out = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  model.scene.updateMatrixWorld(true);
  if (fade) for (const mat of new Set([...model.bodies, ...model.hulls].map((o) => o.material as THREE.Material))) dissolve(mat);
  for (const [list, order] of [[model.bodies, 1], [model.hulls, 2]] as const)
    for (const src of list) {
      if (fade) src.geometry.setAttribute("aFade", fade);
      const inst = new THREE.InstancedMesh(src.geometry, src.material, spots.length);
      spots.forEach((s, i) => inst.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, y, s.z), q.setFromAxisAngle(up, s.yaw), new THREE.Vector3(s.s, s.s, s.s)).multiply(src.matrixWorld)));
      inst.renderOrder = order;
      inst.castShadow = shadow && order === 1;
      inst.frustumCulled = false;
      inst.matrixAutoUpdate = false;
      out.add(inst);
    }
  return out;
}

export interface District {
  group: THREE.Group;
  /** 밤인 정도(0..1)에 맞춰 창과 가로등의 불을 켠다. (x, z)는 주인공의 자리다: 가장 가까운 가로등이 주인공을 비춘다. */
  light(night: number, x: number, z: number): void;
  /** 카메라(eye)와 주인공의 머리(head) 사이에 든 나무를 비쳐 보이게 한다. 카메라가 잎 속에 들어가도 주인공이 가려지지 않는다. */
  see(eye: THREE.Vector3, head: THREE.Vector3, snap?: boolean): void;
}
export function buildDistrict(models: { tree: Model; lamp: Model; bench: Model; sign: Model; post: Model; hedge: Model; planter: Model; dummy: Model }): District {
  const group = new THREE.Group(), lit = (map: THREE.Texture | null, color = "#ffffff") => new THREE.MeshLambertMaterial({ map, color });
  const flat = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number, lift = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    // 찻길 위에 얹는 줄은 포장과 같은 높이라서, 깊이를 조금 당겨 위에 그린다
    if (lift) ((mat.polygonOffset = true), (mat.polygonOffsetFactor = -lift), (mat.polygonOffsetUnits = -lift * 4));
    group.add(m);
    return m;
  };
  /** 판의 무늬가 칸마다 되풀이되게 한다 (u칸, v칸에 한 번). */
  const span = (m: THREE.Mesh, u: number, v: number): THREE.Mesh => {
    const uv = m.geometry.attributes.uv as THREE.BufferAttribute, p = (m.geometry as THREE.PlaneGeometry).parameters;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * p.width) / u, (uv.getY(i) * p.height) / v);
    return m;
  };
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true }), bothSides = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // 지구 안의 것(그림자를 드리운다)과 먼 도시의 것(드리우지 않는다)을 따로 모은다
  // detail: 요철을 얼마나 붙이는가 (2는 모두, 1은 밑단과 띠와 처마만, 0은 벽과 지붕뿐)
  const near = { trim: new Batch(), roofs: new Batch(), detail: 2 }, far = { trim: new Batch(), roofs: new Batch(), detail: 1 }, trim = near.trim, roofs = near.roofs;

  // ---- 찻길: 포장 한 장, 가운뎃줄, 건널목, 길이 경계를 지나는 자리의 줄
  span(flat(1400, 1400, lit(tar()), 0, 0, 0), 4, 4);
  const dash = lit(dashes()), cross = new THREE.MeshLambertMaterial({ map: zebra(), transparent: true, alphaTest: 0.5 });
  dash.transparent = true;
  dash.alphaTest = 0.5;
  for (const l of LANES) {
    const alongX = l.z0 === l.z1, len = alongX ? l.x1 - l.x0 : l.z1 - l.z0, m = span(flat(len, 0.25, dash, (l.x0 + l.x1) / 2, 0.01, (l.z0 + l.z1) / 2, 2), 4, 0.25);
    if (!alongX) m.rotation.z = Math.PI / 2;
  }
  for (const c of CROSSWALKS) flat(8, 2.8, cross, c.x, 0.012, c.z, 3).rotation.z = c.alongX ? 0 : Math.PI / 2;
  const line = new THREE.MeshBasicMaterial({ color: GLOW });
  for (const e of EXITS) flat(Math.max(0.18, e.x1 - e.x0 - 0.22), Math.max(0.18, e.z1 - e.z0 - 0.22), line, (e.x0 + e.x1) / 2, 0.014, (e.z0 + e.z1) / 2, 4);

  // ---- 터: 윗면은 칠한 그림, 옆은 턱의 돌
  for (const l of LOTS) {
    const nx = Math.ceil((l.x1 - l.x0) / CHUNK), nz = Math.ceil((l.z1 - l.z0) / CHUNK);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const r: Rect = { x0: l.x0 + ((l.x1 - l.x0) * i) / nx, x1: l.x0 + ((l.x1 - l.x0) * (i + 1)) / nx, z0: l.z0 + ((l.z1 - l.z0) * j) / nz, z1: l.z0 + ((l.z1 - l.z0) * (j + 1)) / nz };
        flat(r.x1 - r.x0, r.z1 - r.z0, lit(lotTexture(l, r)), (r.x0 + r.x1) / 2, CURB, (r.z0 + r.z1) / 2);
      }
    // 턱의 옆면 (윗면은 그림이 덮는다)
    const cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2, w = l.x1 - l.x0, d = l.z1 - l.z0;
    trim.box(cx, CURB / 2 - 0.01, l.z0 + 0.02, w, CURB, 0.04, "#b6bac2"), trim.box(cx, CURB / 2 - 0.01, l.z1 - 0.02, w, CURB, 0.04, "#b6bac2");
    trim.box(l.x0 + 0.02, CURB / 2 - 0.01, cz, 0.04, CURB, d, "#b6bac2"), trim.box(l.x1 - 0.02, CURB / 2 - 0.01, cz, 0.04, CURB, d, "#b6bac2");
  }

  // ---- 문장의 광장과 지휘동 앞의 단
  const dais = new THREE.Mesh(new THREE.BoxGeometry(PLAZA.half * 2, PLAZA.rise, PLAZA.half * 2), [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? lit(plazaTop()) : lit(null, "#737b88"))));
  dais.position.set(PLAZA.x, CURB + PLAZA.rise / 2, PLAZA.z);
  dais.receiveShadow = true;
  group.add(dais);
  trim.box(TERRACE.x, CURB + TERRACE.rise / 2, TERRACE.z, TERRACE.hw * 2, TERRACE.rise, TERRACE.hd * 2, "#a4abb6");
  for (let k = 0; k < TERRACE.steps - 1; k++) {
    const top = ((k + 1) * TERRACE.rise) / TERRACE.steps;
    trim.box(TERRACE.x, CURB + top / 2, TERRACE.z + TERRACE.hd + (TERRACE.steps - 1.5 - k) * TERRACE.tread, TERRACE.hw * 2, top, TERRACE.tread, k % 2 ? "#a4abb6" : "#8f97a4");
  }
  // 계단 양옆의 낮은 돌난간
  for (const s of [1, -1]) trim.box(TERRACE.x + s * (TERRACE.hw + 0.25), CURB + 0.55, TERRACE.z + 0.6, 0.5, 1.1, TERRACE.hd * 2 + 1.2, "#7e8794");

  // ---- 건물: 맨벽의 판 위에 창과 문을 하나씩 붙이고, 요철은 색을 칠한 덩어리로 붙인다
  const glows: THREE.MeshLambertMaterial[] = [], atlas = new Atlas(), jobs: (() => void)[] = [], els = { near: new Batch(), far: new Batch() };
  const surfaces = new Map<string, Batch>(), towers = new Map<Kind, Batch>();
  const pick = <K, V>(m: Map<K, V>, k: K, make: () => V): V => (m.has(k) || m.set(k, make()), m.get(k)!);
  const times = (a: string, b: string) => "#" + new THREE.Color(a).multiply(new THREE.Color(b)).getHexString();
  /** 덩어리 하나의 네 벽과 지붕. 벽마다 맨벽을 깔고, 쓰임에 맞춰 창과 문을 붙이고(plan), 밑단과 띠와 처마와 기둥을 붙인다.
   *  own은 지구 안의 건물일 때 그 건물과 덩어리의 차례다. 먼 도시의 건물은 own이 없다. */
  const raise = (p: Part, kind: Kind, base: number, tint: string, own: { b: Building; pi: number } | null, seed: number, to = near, flatRoof = true): void => {
    const L = LOOKS[kind], H = p.floors * FLOOR, top = base + H, trim = to.trim, roofs = to.roofs, wallC = times(L.wall, tint), nearby = to === near, door = own?.b.door ?? null;
    const opposite: Record<Side, Side> = { n: "s", s: "n", e: "w", w: "e" };
    for (const side of ["s", "n", "e", "w"] as Side[]) {
      const f = faceOf(p, side), { ax, out } = SIDES[side], nrm = [out[0], 0, out[1]];
      const has = !!door && door.side === side && Math.abs(door.x - f.cx) < 0.01 + (ax[0] ? p.hw : 0) && Math.abs(door.z - f.cz) < 0.01 + (ax[1] ? p.hd : 0), doorA = has ? (door!.x - f.cx) * ax[0] + (door!.z - f.cz) * ax[1] : null;
      const at = (a: number, y: number, o = 0) => [f.cx + ax[0] * a + out[0] * o, y, f.cz + ax[1] * a + out[1] * o];
      /** 벽에 붙는 상자: 면의 가운데에서 a만큼 옆, 높이 y, 벽에서 o만큼 나온 자리가 가운데다. along은 벽을 따라가는 길이, deep은 벽에서 나오는 깊이. */
      const ob = (a: number, y: number, o: number, along: number, h: number, deep: number, color: string) => {
        const c = at(a, y, o);
        trim.box(c[0], c[1], c[2], ax[0] ? along : deep, h, ax[1] ? along : deep, color);
      };
      const u0 = Math.floor(hash(seed, side.charCodeAt(0), 5) * 4) / 4, sh = SURF_H[L.surface], { n, bw, usable } = grid(kind, f.w, has);
      if (to.detail === 0) {
        // 먼 도시: 창이 든 무늬 한 장을 가운데에 깔고, 모서리는 기둥이 덮는다
        const v0 = Math.floor(hash(seed, side.charCodeAt(0), 6) * 4) / 4;
        pick(towers, kind, () => new Batch()).quad(at(-usable / 2, base), at(usable / 2, base), at(usable / 2, top), at(-usable / 2, top), nrm, u0, v0, u0 + n / 4, v0 + p.floors / 4, tint);
        for (const s of [-1, 1]) ob(s * (f.w / 2 - L.edge / 2), base + H / 2, 0.13, L.edge, H, 0.26, times(mix(L.wall, L.dark, 0.3), tint));
        ob(0, top + 0.1, 0.13, f.w + 0.52, 0.5, 0.26, times(mix(L.dark, "#000000", 0.15), tint));
        continue;
      }
      // 맨벽: 1층과 그 위. 돌과 바른 벽의 건물은 1층의 빛깔이 조금 짙다
      const wall = pick(surfaces, `${L.surface}:${nearby ? "near" : "far"}`, () => new Batch()), lowC = kind === "command" || kind === "dorm" || kind === "cityA" ? times(mix(L.wall, L.dark, 0.3), tint) : wallC;
      wall.quad(at(-f.w / 2, base), at(f.w / 2, base), at(f.w / 2, base + FLOOR), at(-f.w / 2, base + FLOOR), nrm, u0, 0, u0 + f.w / 4, FLOOR / sh, lowC);
      if (p.floors > 1) wall.quad(at(-f.w / 2, base + FLOOR), at(f.w / 2, base + FLOOR), at(f.w / 2, top), at(-f.w / 2, top), nrm, u0, FLOOR / sh, u0 + f.w / 4, H / sh, wallC);
      // 창과 문
      const front = own ? own.b.door.side : null, role = side === front ? "front" : front && side === opposite[front] ? "back" : "end";
      // 지휘동의 날개는 가운데 채에 붙은 쪽 끝이 보이지 않는다
      const outer = !own || own.b.id !== "command" || own.pi === 0 || (own.pi === 1 ? side === "w" : side === "e");
      const items = plan({ kind, id: own?.b.id ?? "", pi: own?.pi ?? 0, role, outer, w: f.w, floors: p.floors, door: doorA, seed, cover: own && own.b.parts.length > 1 ? own.b.parts[1].floors : 0 });
      /** 밑단이 지나가지 못하는 자리 (문, 셔터, 바닥까지 내려온 유리). */
      const gaps: [number, number][] = doorA !== null ? [[doorA - (own!.b.id === "command" ? 2.75 : 1.4), doorA + (own!.b.id === "command" ? 2.75 : 1.4)]] : [];
      const hallOn = hash(seed, 3, 71) < 0.7;
      items.forEach((it, i) => {
        const [w, h, sill] = sizeOf(L, it.el), y0 = base + it.f * FLOOR + sill + (it.dy ?? 0), k = Math.round(it.a * 13) + it.f * 31 + side.charCodeAt(0);
        const look = Math.floor(hash(seed, k, 61) * LOOKN[it.el]), on = it.el === "hall" ? hallOn : hash(k, seed, 62) < LIT[it.el], cell = atlas.cell(kind, it.el, look, on), batch = nearby ? els.near : els.far, O = 0.03;
        jobs.push(() => batch.quad(at(it.a - w / 2, y0, O), at(it.a + w / 2, y0, O), at(it.a + w / 2, y0 + h, O), at(it.a - w / 2, y0 + h, O), nrm, cell.u0, cell.v0, cell.u1, cell.v1, "#ffffff"));
        if (it.f === 0 && sill + (it.dy ?? 0) < 0.5) gaps.push([it.a - w / 2 - 0.04, it.a + w / 2 + 0.04]);
        if (to.detail < 2) return;
        // 가까운 건물의 요철: 창턱, 발코니, 벽에 달린 실외기
        if (it.el === "balc") {
          const yf = base + it.f * FLOOR, bwid = 1.9, rail = "#3c3a36";
          ob(it.a, yf + 0.03, 0.42, bwid, 0.12, 0.84, L.trim);
          ob(it.a, yf + 1.04, 0.8, bwid, 0.08, 0.08, rail);
          for (const s of [-1, 1]) ob(it.a + s * (bwid / 2 - 0.04), yf + 1.04, 0.42, 0.08, 0.08, 0.8, rail);
          for (let q = 0; q <= 5; q++) ob(it.a - bwid / 2 + 0.04 + ((bwid - 0.08) * q) / 5, yf + 0.56, 0.8, 0.07, 0.96, 0.07, rail);
        } else if (it.el !== "shutter" && it.el !== "svc" && it.el !== "vent" && it.el !== "front" && it.el !== "lobby") ob(it.a, y0 + 0.02, 0.08, w + 0.18, 0.09, 0.16, L.trim);
        if (it.el === "svc") (ob(it.a, y0 + h + 0.2, 0.25, 1.5, 0.08, 0.5, mix(L.dark, "#000000", 0.3)), ob(it.a, base + 0.05, 0.3, 1.5, 0.1, 0.6, "#8f97a4"));
        if (it.el === "win" && role !== "front" && (kind === "shop" || kind === "dorm" || kind === "medical") && hash(k, i, 63) < 0.22) (ob(it.a + 0.2, y0 - 0.36, 0.2, 0.8, 0.5, 0.36, "#c4c9ce"), ob(it.a + 0.2, y0 - 0.36, 0.385, 0.5, 0.34, 0.02, "#6a7078"));
      });
      // 요철: 밑단(문과 셔터의 자리는 끊는다), 1층 위의 띠, 처마. 벽의 너비대로 가로지른다
      if (to.detail > 0) {
        gaps.sort((p, q) => p[0] - q[0]);
        let a = -f.w / 2 - 0.14;
        for (const [g0, g1] of [...gaps, [f.w / 2 + 0.14, 0] as [number, number]]) {
          if (g0 - a > 0.05) ob((a + g0) / 2, base + 0.22, 0.07, g0 - a, 0.44, 0.14, times(mix(L.dark, "#000000", 0.25), tint));
          a = Math.max(a, g1);
        }
        if (p.floors > 1) ob(0, base + FLOOR - 0.02, 0.05, f.w + 0.2, 0.2, 0.1, L.trim);
        ob(0, top + 0.12, 0.11, f.w + 0.44, 0.44, 0.22, times(mix(L.dark, "#000000", 0.15), tint));
      }
      if (to.detail > 1) {
        // 모서리의 기둥과, 창의 칸 사이의 세로 기둥 (지휘동과 연구동은 2층부터 위로), 뒤와 옆의 빗물받이 홈통
        for (const s of [-1, 1]) ob(s * (f.w / 2 - 0.2), base + H / 2, 0.06, 0.4, H, 0.12, mix(L.wall, L.dark, 0.35));
        if (L.fins && p.floors > 1 && items.length > 2) for (let k = 0; k <= n; k++) ob(-usable / 2 + bw * k, base + FLOOR + (H - FLOOR) / 2, 0.08, 0.2, H - FLOOR, 0.16, mix(L.wall, L.dark, 0.5));
        if (role !== "front" && outer) ob(f.w / 2 - 0.62, base + H / 2, 0.06, 0.12, H, 0.12, mix(L.dark, "#000000", 0.25));
      }
    }
    // 지붕과 그 위의 설비
    roofs.quad([p.x - p.hw, top, p.z + p.hd], [p.x + p.hw, top, p.z + p.hd], [p.x + p.hw, top, p.z - p.hd], [p.x - p.hw, top, p.z - p.hd], [0, 1, 0], 0, 0, 1, 1, "#565c68");
    const units = to.detail > 0 && flatRoof ? Math.max(1, Math.round((p.hw * p.hd) / 70)) : 0;
    for (let k = 0; k < units; k++) {
      const s = 0.9 + hash(seed + k, 3, 3) * 1.1;
      trim.box(p.x + (hash(seed, k, 5) - 0.5) * p.hw * 1.2, top + 0.34 + s * 0.4, p.z + (hash(k, seed, 6) - 0.5) * p.hd * 1.1, s * 1.8, s * 0.8, s * 1.1, "#8a929e");
    }
  };
  /** 박공지붕: 긴 쪽으로 마루가 달린다 (훈련동). */
  const gable = (p: Part, base: number, rise: number, color: string): void => {
    const y = base + p.floors * FLOOR + 0.34, alongX = p.hw >= p.hd, e = 0.5, a = (alongX ? p.hw : p.hd) + e, b = (alongX ? p.hd : p.hw) + e, V = (u: number, h: number, v: number) => (alongX ? [p.x + u, y + h, p.z + v] : [p.x + v, y + h, p.z + u]);
    const k = Math.hypot(b, rise), n1 = alongX ? [0, b / k, rise / k] : [rise / k, b / k, 0], n2 = alongX ? [0, b / k, -rise / k] : [-rise / k, b / k, 0];
    roofs.quad(V(-a, 0, b), V(a, 0, b), V(a, rise, 0), V(-a, rise, 0), n1, 0, 0, 1, 1, color);
    roofs.quad(V(a, 0, -b), V(-a, 0, -b), V(-a, rise, 0), V(a, rise, 0), n2, 0, 0, 1, 1, mix(color, "#000000", 0.18));
    // 양 끝의 세모난 벽
    for (const s of [1, -1]) roofs.quad(V(s * (a - e), 0, s * (b - e)), V(s * (a - e), 0, -s * (b - e)), V(s * (a - e), rise * 0.94, 0), V(s * (a - e), rise * 0.94, 0), alongX ? [s, 0, 0] : [0, 0, s], 0, 0, 1, 1, mix(color, "#ffffff", 0.2));
  };

  // 문과 문패의 재질: 짙은 쇠틀의 문(기구), 밝은 틀의 문(가게)
  const orgDoor = new THREE.MeshLambertMaterial({ map: doorLeaf("#2a303c", "#7fa6c0", false), emissive: new THREE.Color("#ffffff"), emissiveMap: doorLeaf("", "", true), emissiveIntensity: 0 });
  const shopDoor = new THREE.MeshLambertMaterial({ map: doorLeaf("#6a5a48", "#9cc2d2", false), emissive: new THREE.Color("#ffffff"), emissiveMap: doorLeaf("", "", true), emissiveIntensity: 0 });
  glows.push(orgDoor, shopDoor);
  const frame = new THREE.MeshBasicMaterial({ color: GLOW });
  const board = (text: string, w: number, h: number, ink: string, bg: string, x: number, y: number, z: number, side: Side): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: calm(label(w, h, text, ink, bg, 48)) }));
    m.position.set(x, y, z);
    m.rotation.y = side === "s" ? 0 : side === "n" ? Math.PI : side === "e" ? Math.PI / 2 : -Math.PI / 2;
    group.add(m);
  };
  BUILDINGS.forEach((b, bi) => {
    const L = LOOKS[b.style], tint = b.tint ? mix("#ffffff", b.tint, 0.22) : "#ffffff";
    b.parts.forEach((p, pi) => raise(p, b.style, CURB, tint, { b, pi }, bi * 7 + pi + 1, near, b.id !== "training"));
    // ---- 문: 벽 한가운데의 칸에 낸다. 문틀, 유리문, 차양(또는 기둥이 받친 현관), 문패
    const { side } = b.door, { ax, out } = SIDES[side], grand = b.id === "command", shop = b.style === "shop", open = b.id === "training", y0 = CURB + (grand ? TERRACE.rise : 0);
    const at = (a: number, y: number, o: number): [number, number, number] => [b.door.x + ax[0] * a + out[0] * o, y, b.door.z + ax[1] * a + out[1] * o];
    const put = (a: number, y: number, o: number, w: number, h: number, d: number, color: string) => trim.box(...at(a, y, o), ax[0] ? w : d, h, ax[1] ? w : d, color);
    const leaves = grand ? [-1.25, 1.25] : [0];
    put(0, y0 + 1.35, 0.14, grand ? 5.4 : 2.7, 2.7, 0.3, "#262b36");
    for (const a of leaves) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.35), shop ? shopDoor : orgDoor);
      m.position.set(...at(a, y0 + 1.2, 0.3));
      m.rotation.y = side === "s" ? 0 : side === "n" ? Math.PI : side === "e" ? Math.PI / 2 : -Math.PI / 2;
      group.add(m);
    }
    if (open) {
      // 들어갈 수 있는 문은 문틀이 하늘색으로 빛난다
      for (const s of [1, -1]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(ax[0] ? 0.1 : 0.06, 2.72, ax[1] ? 0.1 : 0.06), frame);
        m.position.set(...at(s * 1.3, y0 + 1.36, 0.32));
        group.add(m);
      }
      const m = new THREE.Mesh(new THREE.BoxGeometry(ax[0] ? 2.7 : 0.06, 0.1, ax[1] ? 2.7 : 0.06), frame);
      m.position.set(...at(0, y0 + 2.72, 0.32));
      group.add(m);
    }
    if (shop) {
      // 가게: 벽의 너비만 한 비스듬한 차양과 그 위의 간판
      const w = b.parts[0].hw * 2 - 0.7, c = at(0, CURB + AWNING.h, AWNING.d / 2), awn = new THREE.Mesh(new THREE.BoxGeometry(ax[0] ? w : AWNING.d, 0.12, ax[1] ? w : AWNING.d), lit(null, b.tint));
      awn.position.set(...c);
      awn.rotation[ax[0] ? "x" : "z"] = (ax[0] ? out[1] : -out[0]) * 0.24;
      awn.castShadow = true;
      group.add(awn);
      // 간판: 단층 가게는 처마의 앞에 건다 (처마에 묻히지 않게). 이층 가게는 층 사이의 벽에 붙인다
      const sw = Math.min(w - 1, 2.2 + b.name.length * 1.0), low = b.parts[0].floors < 2, sy = CURB + (low ? 3.36 : 3.46), so = low ? 0.3 : 0.14;
      put(0, sy, so, sw + 0.24, 0.94, 0.12, "#2a2f3a");
      board(b.name, sw, 0.7, "#ffffff", b.tint!, ...at(0, sy, so + 0.075), side);
    } else {
      // 차양: 문 위로 내민 판. 지휘동은 기둥 넷이 받친 큰 현관이다
      const K = grand ? PORTICO : CANOPY, cw = K.w, cd = K.d, ch = K.h;
      put(0, y0 + ch, cd / 2 + 0.05, cw, 0.2, cd, mix(L.dark, "#000000", 0.2));
      put(0, y0 + ch + 0.14, cd / 2 + 0.05, cw + 0.2, 0.1, cd + 0.2, L.trim);
      if (grand) for (const a of PORTICO.cols) put(a, y0 + ch / 2, cd - 0.3, PORTICO.col, ch, PORTICO.col, "#a4abb6");
      else if (b.style === "dorm" || b.style === "medical") for (const a of CANOPY.cols) put(a, y0 + ch / 2, cd - 0.15, CANOPY.col, ch, CANOPY.col, L.dark);
      // 문패: 차양의 앞머리에 세운다
      const sw = Math.max(2.6, 1.2 + b.name.length * 0.72), sy = y0 + ch + 0.56;
      put(0, sy, cd + 0.02, sw + 0.2, 0.74, 0.1, "#1a1f2a");
      board(b.name, sw, 0.56, open ? GLOW : grand ? "#edc866" : "#e8ecf2", "#141a26", ...at(0, sy, cd + 0.08), side);
    }
  });
  // 훈련동의 박공지붕, 지휘동의 깃발과 문장, 의무동의 표시
  gable(BUILDINGS[1].parts[0], CURB, 2.6, "#6a4a40");
  const hq = BUILDINGS[0].parts[0], flag = new THREE.MeshLambertMaterial({ map: paint(1.6, 4.2, (g, w, h) => {
    g.fillStyle = "#6e1523";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#d4ab52";
    g.fillRect(0, 0, w, 4), g.fillRect(3, 0, 2, h), g.fillRect(w - 5, 0, 2, h);
    emblem(g, w / 2, h * 0.4, 18, "#edc866");
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 20; i++) g.fillRect(w / 2 - i, h - 20 + i, i * 2, 1);
  }), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  // 깃발은 현관 위의 큰 창 양옆, 창이 없는 칸에 건다. 문장은 그 위의 맨벽에 단다
  const hqGrid = grid("command", hq.hw * 2, true);
  for (const k of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.2), flag);
    m.position.set(hq.x + k * hqGrid.bw, CURB + FLOOR * 2.4, hq.z + hq.hd + 0.2);
    group.add(m);
  }
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshLambertMaterial({ map: paint(3.6, 3.6, (g, w) => {
    g.fillStyle = "#4a0e1a";
    g.beginPath(), g.arc(w / 2, w / 2, w / 2, 0, 7), g.fill();
    emblem(g, w / 2, w / 2, w * 0.36, "#edc866");
  }), transparent: true, alphaTest: 0.5 }));
  crest.position.set(hq.x, CURB + FLOOR * (hq.floors - 1.02), hq.z + hq.hd + 0.2);
  group.add(crest);
  const med = BUILDINGS[4].parts[0], mark = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: paint(1.9, 1.9, (g, w) => {
    g.fillStyle = "#f4f6f8";
    g.fillRect(0, 0, w, w);
    g.fillStyle = "#2f9c86";
    g.fillRect(w * 0.4, w * 0.16, w * 0.2, w * 0.68), g.fillRect(w * 0.16, w * 0.4, w * 0.68, w * 0.2);
  }) }));
  // 의무동의 표시는 문 위, 2층의 창이 없는 칸에 단다
  mark.position.set(med.x - med.hw - 0.14, CURB + FLOOR * 1.67, BUILDINGS[4].door.z);
  mark.rotation.y = -Math.PI / 2;
  group.add(mark);
  // 훈련 마당의 울타리: 남쪽과 서쪽. 기둥 사이에 가로대 둘
  const fx = Math.round((YARD.x1 - YARD.x0) / 2.4), fz = Math.round((YARD.z1 - YARD.z0) / 2.1);
  for (let k = 0; k <= fx; k++) trim.box(YARD.x0 + ((YARD.x1 - YARD.x0) * k) / fx, CURB + 0.6, YARD.z1 - 0.1, 0.14, 1.2, 0.14, "#4a5160");
  for (let k = 0; k <= fz; k++) trim.box(YARD.x0 + 0.1, CURB + 0.6, YARD.z0 + ((YARD.z1 - YARD.z0) * k) / fz, 0.14, 1.2, 0.14, "#4a5160");
  for (const y of [0.5, 1.05]) (trim.box((YARD.x0 + YARD.x1) / 2, CURB + y, YARD.z1 - 0.1, YARD.x1 - YARD.x0, 0.08, 0.06, "#6c7482"), trim.box(YARD.x0 + 0.1, CURB + y, (YARD.z0 + YARD.z1) / 2, 0.06, 0.08, YARD.z1 - YARD.z0, "#6c7482"));

  // ---- 관문: 길 양옆의 기둥과 그 사이를 가로지른 보, 길가의 초소
  for (const s of [1, -1]) {
    const x = GATE.x + s * (GATE.span + GATE.post);
    trim.box(x, GATE.height / 2, GATE.z, GATE.post * 2, GATE.height, 2.2, "#39414f");
    trim.box(x, 0.3, GATE.z, GATE.post * 2 + 0.3, 0.6, 2.5, "#262c38");
    const m = new THREE.Mesh(new THREE.BoxGeometry(GATE.post * 2 + 0.06, 0.12, 2.26), frame);
    m.position.set(x, 2.3, GATE.z);
    group.add(m);
  }
  trim.box(GATE.x, GATE.height + 0.6, GATE.z, (GATE.span + GATE.post * 2) * 2 + 0.5, 1.2, 2.5, "#39414f");
  for (const s of [1, -1] as const) board("위그드라실 본부", 9.2, 0.84, "#edc866", "#141a26", GATE.x, GATE.height + 0.6, GATE.z + s * 1.27, s > 0 ? "s" : "n");
  trim.box(BOOTH.x, CURB + BOOTH.height / 2, BOOTH.z, BOOTH.half * 2, BOOTH.height, BOOTH.half * 2, "#59647f"), trim.box(BOOTH.x, CURB + BOOTH.height + 0.12, BOOTH.z, BOOTH.half * 2 + 0.5, 0.24, BOOTH.half * 2 + 0.5, "#262c38"), trim.box(BOOTH.x, CURB + 1.6, BOOTH.z - BOOTH.half - 0.03, 1.8, 1, 0.06, "#7fa6c0");

  // ---- 지구 밖의 도시: 길 하나를 건너 터와 건물이 이어진다. 가까운 고리는 낮고, 멀수록 높다
  const town = slab(), cityGround = new Batch(), kinds: Kind[] = ["cityA", "cityB", "cityC"];
  for (let ring = 0; ring < 4; ring++) {
    const d0 = 8 + ring * 44, d1 = d0 + 36, X0 = HX + d0, X1 = HX + d1, Z0 = HZ + d0, Z1 = HZ + d1;
    // 고리의 네 변을 길이 36칸 남짓의 터로 자른다. 지구에서 나오는 길(서쪽, 동쪽, 남쪽)의 자리는 비운다
    const cut = (from: number, to: number, gaps: [number, number][]): [number, number][] => {
      const out: [number, number][] = [];
      let a = from;
      for (const [g0, g1] of [...gaps.filter(([g0]) => g0 > from && g0 < to).sort((p, q) => p[0] - q[0]), [to, to] as [number, number]]) {
        const n = Math.max(1, Math.round((g0 - a) / 44));
        for (let k = 0; k < n; k++) out.push([a + ((g0 - a) * k) / n + (k ? 4 : 0), a + ((g0 - a) * (k + 1)) / n - (k < n - 1 ? 4 : 0)]);
        a = g1;
      }
      return out.filter(([p, q]) => q - p > 8);
    };
    const lots: Rect[] = [
      ...cut(-X1, X1, []).map(([a, b]) => ({ x0: a, x1: b, z0: -Z1, z1: -Z0 })),
      ...cut(-X1, X1, [[AVENUE.x0, AVENUE.x1]]).map(([a, b]) => ({ x0: a, x1: b, z0: Z0, z1: Z1 })),
      ...cut(-Z0 + 8, Z0 - 8, [[STREET.z0, STREET.z1]]).flatMap(([a, b]) => [{ x0: -X1, x1: -X0, z0: a, z1: b }, { x0: X0, x1: X1, z0: a, z1: b }]),
    ];
    lots.forEach((l, li) => {
      const cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2, w = l.x1 - l.x0, d = l.z1 - l.z0;
      cityGround.box(cx, CURB / 2, cz, w, CURB, d, "#ffffff");
      // 터마다 건물 하나나 둘: 인도만큼 물러나 선다
      const split = w > d ? w > 30 && hash(li, ring, 2) > 0.35 : d > 30 && hash(li, ring, 2) > 0.35, pieces: Rect[] = split ? (w > d ? [{ ...l, x1: cx - 1.5 }, { ...l, x0: cx + 1.5 }] : [{ ...l, z1: cz - 1.5 }, { ...l, z0: cz + 1.5 }]) : [l];
      pieces.forEach((q, qi) => {
        const m = 3 + hash(li, qi, 4) * 2;
        if ((q.x1 - q.x0) / 2 - m < 3 || (q.z1 - q.z0) / 2 - m < 3) return;
        const floors = Math.round(ring === 0 ? 3 + hash(li, qi + ring, 7) * 4 : ring === 1 ? 5 + hash(li, qi, 8) * 9 : 9 + hash(li, qi, 9) ** 1.5 * 22);
        raise({ x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, hw: (q.x1 - q.x0) / 2 - m, hd: (q.z1 - q.z0) / 2 - m, floors }, kinds[Math.floor(hash(li * 3 + qi, ring, 11) * 3)], CURB, mix("#ffffff", ["#d8c8b0", "#b8c8d8", "#c8d8c0", "#e0d8d0"][Math.floor(hash(li, qi, 13) * 4)], 0.5), null, li * 31 + qi + ring * 977, { ...far, detail: ring === 0 ? 1 : 0 });
      });
    });
  }
  const ground = cityGround.mesh(lit(town), false), guv = ground.geometry.attributes.uv as THREE.BufferAttribute, gp = ground.geometry.attributes.position as THREE.BufferAttribute;
  // 도시의 바닥은 세계의 자리대로 무늬를 깐다 (네 칸에 한 번)
  for (let i = 0; i < guv.count; i++) guv.setXY(i, gp.getX(i) / 4, gp.getZ(i) / 4);
  group.add(ground);

  // 벽의 재질: 맨벽은 무늬마다 하나, 창과 문은 모은 그림 한 장, 먼 건물은 겉마다 무늬 한 장
  for (const [key, batch] of surfaces) group.add(batch.mesh(new THREE.MeshLambertMaterial({ map: surface(key.split(":")[0] as Surface), vertexColors: true }), key.endsWith("near")));
  const baked = atlas.bake(), elMat = new THREE.MeshLambertMaterial({ map: baked.map, emissive: new THREE.Color("#ffffff"), emissiveMap: baked.glow, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  for (const j of jobs) j();
  glows.push(elMat);
  for (const b of [els.near, els.far]) if (!b.empty) group.add(b.mesh(elMat, false));
  for (const [kind, batch] of towers) {
    const mat = new THREE.MeshLambertMaterial({ map: towerTile(kind, false), vertexColors: true, emissive: new THREE.Color("#ffffff"), emissiveMap: towerTile(kind, true), emissiveIntensity: 0 });
    glows.push(mat);
    group.add(batch.mesh(mat, false));
  }
  group.add(trim.mesh(solid), roofs.mesh(bothSides), far.trim.mesh(solid, false), far.roofs.mesh(solid, false));

  // ---- 소품. 멀리 선 나무의 잎과 가로등의 무늬도 자글거리지 않게 한다
  for (const m of Object.values(models)) calm(m.map);
  const treeFade = new THREE.InstancedBufferAttribute(new Float32Array(TREES.length).fill(1), 1);
  treeFade.setUsage(THREE.DynamicDrawUsage);
  group.add(scatter(models.tree, TREES, CURB, true, treeFade), scatter(models.lamp, LAMPS, CURB), scatter(models.bench, BENCHES, CURB), scatter(models.sign, SIGNS, CURB), scatter(models.post, POSTS, CURB, false), scatter(models.hedge, HEDGES, CURB), scatter(models.planter, PLANTERS, CURB), scatter(models.dummy, YARD_DUMMIES, CURB));
  // 가로등의 불: 등갓 밑의 빛과, 바닥에 떨어진 빛의 웅덩이
  const bulb = new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0 }), pool = new THREE.MeshBasicMaterial({ map: paint(4, 4, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, "#ffe0a0"), grad.addColorStop(0.35, "#a8843c"), grad.addColorStop(1, "#000000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  }), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.12, 0.5), bulb, LAMPS.length), pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), pool, LAMPS.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const head = (l: Spot): [number, number] => [l.x - Math.sin(l.yaw) * 0.5 * l.s, l.z - Math.cos(l.yaw) * 0.5 * l.s];
  LAMPS.forEach((l, i) => {
    const [hx, hz] = head(l);
    bulbs.setMatrixAt(i, m4.compose(new THREE.Vector3(hx, CURB + 3.47 * l.s, hz), q.setFromAxisAngle(up, l.yaw), new THREE.Vector3(1, 1, 1)));
    // 빛의 웅덩이는 등이 선 터의 바닥에 놓인다 (찻길 쪽으로 넘어간 만큼은 턱 위에 뜬다)
    pools.setMatrixAt(i, m4.compose(new THREE.Vector3(hx, CURB + 0.04, hz), q.identity(), new THREE.Vector3(l.s, 1, l.s)));
  });
  bulbs.frustumCulled = pools.frustumCulled = false;
  pools.renderOrder = 3;
  group.add(bulbs, pools);
  // 가로등의 빛을 모두 진짜 빛으로 켜면 무겁다. 주인공에게 가장 가까운 등 하나만 진짜 빛으로 비춘다
  const glowNear = new THREE.PointLight(WARM, 0, 11, 1.6);
  group.add(glowNear);
  // 움직이지 않는 것들이다: 자리를 한 번만 셈한다
  group.traverse((o) => {
    if (o !== glowNear) (o.updateMatrix(), (o.matrixAutoUpdate = false));
  });

  let lampNow = LAMPS[0], lampOn = 0;
  return {
    group,
    see(eye: THREE.Vector3, head: THREE.Vector3, snap = false): void {
      const a = treeFade.array as Float32Array;
      let changed = false;
      TREES.forEach((t, i) => {
        // 카메라에서 주인공까지의 선을 여덟 토막으로 나눠 본다: 잎의 높이를 지나는 토막은 잎의 너비만큼, 그 밑을 지나는 토막은 줄기의 굵기만큼 나무의 축에서 떨어져 있어야 한다
        let want = 1;
        for (let k = 0; k <= 8; k++) {
          const u = k / 8, d = Math.hypot(eye.x + (head.x - eye.x) * u - t.x, eye.z + (head.z - eye.z) * u - t.z), h = eye.y + (head.y - eye.y) * u;
          want = Math.min(want, (d - (h > CURB + 1.5 * t.s ? 1.3 * t.s : 0.4)) / 0.7);
        }
        const next = snap ? Math.max(0, want) : a[i] + Math.max(-0.12, Math.min(0.12, Math.max(0, want) - a[i]));
        if (next !== a[i]) ((a[i] = next), (changed = true));
      });
      if (changed) treeFade.needsUpdate = true;
    },
    light(night: number, x: number, z: number): void {
      let best = LAMPS[0], d = Infinity;
      for (const l of LAMPS) {
        const k = (l.x - x) ** 2 + (l.z - z) ** 2;
        if (k < d) ((d = k), (best = l));
      }
      // 가까운 등이 바뀌면 빛을 줄였다가 옮겨서 다시 밝힌다 (빛이 툭 튀지 않게)
      if (best !== lampNow && (lampOn = Math.max(0, lampOn - 0.1)) === 0) lampNow = best;
      else if (best === lampNow) lampOn = Math.min(1, lampOn + 0.1);
      const [hx, hz] = head(lampNow);
      glowNear.position.set(hx, CURB + 3.2 * lampNow.s, hz);
      glowNear.intensity = night * 26 * lampOn;
      // 창은 해가 기울 때 서서히 밝아진다
      for (const g of glows) g.emissiveIntensity = night ** 1.3 * 0.8;
      bulb.opacity = Math.min(1, night * 1.6);
      pool.opacity = night * 0.55;
    },
  };
}
