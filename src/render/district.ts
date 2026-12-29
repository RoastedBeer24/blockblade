// 위그드라실 본부 지구의 바깥 모습. 배치는 src/sim/district.ts에서 읽는다.
// 찻길은 한 장의 포장이고, 그 위에 터(lot)가 한 뼘 높이로 놓인다. 터의 윗면은 한 장의 그림으로 칠한다:
// 풀밭 위에 인도와 걷는 길을 얹어 칠하므로 길끼리 겹쳐 깔리는 일이 없다.
// 건물의 벽은 창 하나가 한 칸(bay)인 무늬를 벽의 너비에 꼭 맞게 되풀이한다 (모서리에서 창이 잘리지 않는다).
// 문은 벽 한가운데의 칸에 내고, 그 앞에 문틀과 차양과 문패를 세운다. 밑단, 층의 띠, 처마, 기둥 같은 요철은 따로 덩어리로 붙인다.
// 소품은 Blockbench 모델을 자리마다 한꺼번에 놓는다. 밤이 되면 창과 가로등에 불이 들어온다.

import * as THREE from "three";
import { BENCHES, BUILDINGS, CROSSWALKS, CURB, EXITS, FLOOR, GATE, HEDGES, HX, HZ, LAMPS, LANES, LOTS, PAVED, PLANTERS, PLAZA, POSTS, SIGNS, TERRACE, TREES, YARD, YARD_DUMMIES, type Building, type Lot, type Part, type Rect, type Side, type Spot, type Style } from "../sim/district";
import type { Model } from "./models";
import { emblem, hash, label, mix, paint } from "./stage";

const GLOW = "#6fe3f5", WARM = "#ffd98a";
type G = CanvasRenderingContext2D;
const tile = (t: THREE.Texture): THREE.Texture => ((t.wrapS = t.wrapT = THREE.RepeatWrapping), t);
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
  if (lot.kind !== "belt") for (let x = Math.floor(r.x0 / 8) * 8; x < r.x1; x += 8) fill({ x0: x, x1: x + 4, z0: r.z0, z1: r.z1 }, "#ffffff0b");
  // 꽃밭: 건물 앞길의 가장자리와 안뜰
  const beds: Rect[] = lot.id === "campus" ? [-1, 1].flatMap((s) => [{ x0: s < 0 ? -34 : 12, x1: s < 0 ? -12 : 34, z0: -32.1, z1: -31.2 }, { x0: s < 0 ? -34 : 4, x1: s < 0 ? -4 : 34, z0: 2.2, z1: 3 }]) : lot.id === "dorms" ? [{ x0: -72, x1: -8, z0: 31.9, z1: 32.6 }, { x0: -72, x1: -8, z0: 37.4, z1: 38.1 }] : [];
  for (const b of beds) {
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
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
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
  paint(8, 2.8, (g, w, h) => {
    g.fillStyle = "#dfe3e8";
    for (let x = 10; x < w - 10; x += 32) g.fillRect(x, 3, 18, h - 6);
  });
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
  paint(PLAZA.half * 2, PLAZA.half * 2, (g, w, h) => {
    const T = 48;
    for (let j = 0; j * T < h; j++) for (let i = 0; i * T < w; i++) ((g.fillStyle = mix("#9aa1ac", "#b0b7c2", hash(i, j, 7))), g.fillRect(i * T, j * T, T, T), (g.fillStyle = "#737b88"), g.fillRect(i * T, j * T + T - 1, T, 1), g.fillRect(i * T + T - 1, j * T, 1, T));
    g.fillStyle = "#5c6470";
    g.fillRect(0, 0, w, 5), g.fillRect(0, h - 5, w, 5), g.fillRect(0, 0, 5, h), g.fillRect(w - 5, 0, 5, h);
    const cx = w / 2, cy = h / 2;
    g.fillStyle = "#6e1523";
    g.beginPath(), g.arc(cx, cy, 6.2 * 32, 0, 7), g.fill();
    g.fillStyle = "#4a0e1a";
    g.beginPath(), g.arc(cx, cy, 5.7 * 32, 0, 7), g.fill();
    emblem(g, cx, cy, 4 * 32, "#edc866");
    for (let a = 0; a < 16; a++) ((g.fillStyle = "#d4ab52"), g.fillRect(Math.round(cx + Math.cos((a * Math.PI) / 8) * 7.1 * 32) - 3, Math.round(cy + Math.sin((a * Math.PI) / 8) * 7.1 * 32) - 3, 6, 6));
  });

// ---------------------------------------------------------------- 건물의 벽
/** 건물의 겉: 벽과 요철의 색, 유리와 밤의 불빛, 창 하나가 차지하는 너비(bay)와 그 안의 창 (너비의 비율, 창턱의 높이, 창의 높이). */
interface Look { wall: string; dark: string; trim: string; glass: string; lit: string; bay: number; win: [number, number, number]; brick?: boolean; ribs?: boolean; fins?: boolean }
type Kind = Style | "cityA" | "cityB" | "cityC";
const LOOKS: Record<Kind, Look> = {
  command: { wall: "#8b95ae", dark: "#59647f", trim: "#d4ab52", glass: "#86b8d8", lit: "#ffe7a8", bay: 3.2, win: [0.56, 0.95, 1.75], fins: true },
  training: { wall: "#a8705a", dark: "#74493a", trim: "#d8c4a0", glass: "#90acbc", lit: "#ffdca0", bay: 4, win: [0.62, 1.55, 1.15], brick: true },
  workshop: { wall: "#9a9784", dark: "#69675a", trim: "#e0a84a", glass: "#8c9ca6", lit: "#ffd080", bay: 4, win: [0.66, 1.75, 0.9], ribs: true },
  research: { wall: "#6f9aa6", dark: "#46707c", trim: "#b4f0f8", glass: "#8cd0de", lit: "#d8f8ff", bay: 3.2, win: [0.84, 0.75, 2.05], fins: true },
  medical: { wall: "#d2d6da", dark: "#9aa1aa", trim: "#4ab8a0", glass: "#8cbace", lit: "#fff0c8", bay: 3.4, win: [0.58, 0.95, 1.6] },
  dorm: { wall: "#b4a48e", dark: "#84745e", trim: "#e8dcc4", glass: "#8ca6c0", lit: "#ffd890", bay: 3.6, win: [0.5, 0.95, 1.55] },
  shop: { wall: "#e2d8c6", dark: "#a89a84", trim: "#ffffff", glass: "#9cc2d2", lit: "#ffe0a0", bay: 3.87, win: [0.5, 0.95, 1.5] },
  cityA: { wall: "#8e8a84", dark: "#625e5a", trim: "#b8b4ac", glass: "#7c9cb4", lit: "#ffe0a0", bay: 3.4, win: [0.56, 0.95, 1.6] },
  cityB: { wall: "#6c7c90", dark: "#48566a", trim: "#a8b8cc", glass: "#84b0cc", lit: "#fff0c8", bay: 3.2, win: [0.8, 0.8, 1.95] },
  cityC: { wall: "#a07c64", dark: "#6c5444", trim: "#d0b8a0", glass: "#88a4b8", lit: "#ffd890", bay: 3.6, win: [0.5, 1.0, 1.5], brick: true },
};
/** 벽의 무늬 한 장: 가로로 창 넷, 세로로 rows층. ground면 1층의 모습이다 (가게의 진열창, 정비동의 셔터). lit이면 밤에 불 켜진 창만 남긴다. */
function wallTile(kind: Kind, rows: number, ground: boolean, lit: boolean): THREE.Texture {
  const L = LOOKS[kind], P = 32, bw = Math.round(L.bay * P), fh = Math.round(FLOOR * P);
  return tile(paint(L.bay * 4, FLOOR * rows, (g) => {
    const W = bw * 4, H = fh * rows;
    g.fillStyle = lit ? "#000000" : L.wall;
    g.fillRect(0, 0, W, H);
    if (!lit) {
      if (L.brick) {
        // 벽돌: 줄마다 엇갈리고, 낱장마다 빛깔이 조금 다르다
        for (let y = 0; y < H; y += 8) for (let x = -16; x < W; x += 16) {
          const ox = (y / 8) % 2 ? 8 : 0;
          g.fillStyle = mix(L.wall, L.dark, hash(x, y, 3) * 0.45);
          g.fillRect(x + ox, y, 15, 7);
        }
        g.fillStyle = mix(L.dark, "#000000", 0.25);
        for (let y = 7; y < H; y += 8) g.fillRect(0, y, W, 1);
      } else if (L.ribs) {
        // 골이 진 쇠판
        for (let x = 0; x < W; x += 6) ((g.fillStyle = L.dark), g.fillRect(x, 0, 1, H), (g.fillStyle = mix(L.wall, "#ffffff", 0.16)), g.fillRect(x + 1, 0, 2, H));
      } else {
        // 바른 벽: 옅은 얼룩과 판의 이음매
        for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) if (hash(x, y, 11) > 0.84) ((g.fillStyle = mix(L.wall, L.dark, 0.22)), g.fillRect(x, y, 4, 2));
        for (let b = 0; b < 4; b++) ((g.fillStyle = mix(L.wall, L.dark, 0.5)), g.fillRect(b * bw, 0, 1, H));
      }
    }
    for (let f = 0; f < rows; f++)
      for (let b = 0; b < 4; b++) {
        const y0 = H - (f + 1) * fh, front = ground && kind === "shop", shutter = ground && kind === "workshop" && b % 2 === 0;
        const [wf, sill, wh] = front ? [0.86, 0.45, 2.15] : shutter ? [0.8, 0, 2.6] : L.win;
        const cw = Math.round(bw * wf), ch = Math.round(wh * P), x = b * bw + Math.round((bw - cw) / 2), y = y0 + fh - Math.round((sill + wh) * P), on = front || hash(b + f * 7, kind.length * 13 + f, 21) > 0.45;
        if (lit) {
          if (!on || shutter) continue;
          g.fillStyle = L.lit;
          g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
          // 안쪽의 그늘: 아래는 가구에 가려 어둡다. 진열창에는 선반과 물건의 윤곽이 선다
          g.fillStyle = "#00000070";
          g.fillRect(x + 2, y + Math.round(ch * 0.6), cw - 4, Math.round(ch * 0.4) - 2);
          if (front) {
            g.fillStyle = "#00000050";
            g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            g.fillStyle = "#00000080";
            for (let q = 0; q < 6; q++) g.fillRect(x + 6 + Math.round((cw - 12) * (q / 6)), y + ch - 8 - Math.round(hash(q, b, 31) * ch * 0.45), Math.round(cw / 9), ch);
          }
          continue;
        }
        // 층의 띠: 창 위로 한 줄
        g.fillStyle = mix(L.wall, L.dark, 0.6);
        g.fillRect(b * bw, y0, bw, 2);
        if (shutter) {
          // 정비동의 셔터: 가로로 골이 진 큰 문
          g.fillStyle = "#3a3c40";
          g.fillRect(x - 3, y - 3, cw + 6, ch + 3);
          for (let r = 0; r < ch; r += 5) ((g.fillStyle = r % 10 ? "#8a8e94" : "#767a80"), g.fillRect(x, y + r, cw, 4));
          g.fillStyle = L.trim;
          g.fillRect(x, y + ch - 10, cw, 3);
          continue;
        }
        // 창틀과 유리: 위가 밝고 아래가 짙다. 비스듬한 빛줄기가 한 줄 지난다
        g.fillStyle = L.dark;
        g.fillRect(x - 3, y - 3, cw + 6, ch + 6);
        for (let r = 0; r < ch; r += 2) ((g.fillStyle = mix(L.glass, "#20304a", 0.12 + (r / ch) * 0.5)), g.fillRect(x, y + r, cw, 2));
        g.fillStyle = "#ffffff48";
        for (let r = 0; r < ch; r++) g.fillRect(x + Math.round(cw * 0.22 + (ch - r) * 0.4), y + r, 3, 1);
        g.fillStyle = L.dark;
        const bars = Math.max(1, Math.round((L.bay * wf) / 1.1));
        for (let q = 1; q < bars; q++) g.fillRect(x + Math.round((cw * q) / bars) - 1, y, 2, ch);
        if (wh > 1.3 && !front) g.fillRect(x, y + Math.round(ch * 0.36), cw, 2);
        // 창턱과 위의 돌림띠
        g.fillStyle = L.trim;
        g.fillRect(x - 5, y + ch + 3, cw + 10, 4);
        g.fillStyle = mix(L.trim, "#000000", 0.35);
        g.fillRect(x - 5, y + ch + 7, cw + 10, 1);
        g.fillStyle = mix(L.wall, "#ffffff", 0.22);
        g.fillRect(x - 3, y - 5, cw + 6, 2);
        if (front) ((g.fillStyle = L.dark), g.fillRect(x - 3, y + ch + 3, cw + 6, Math.round(sill * P) - 3));
      }
  }));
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

/** 모델 하나를 여러 자리에 한꺼번에 놓는다. 뼈마다 몸과 외곽선을 한 번씩만 그린다. */
function scatter(model: Model, spots: Spot[], y: number, shadow = true): THREE.Group {
  const out = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  model.scene.updateMatrixWorld(true);
  for (const [list, order] of [[model.bodies, 1], [model.hulls, 2]] as const)
    for (const src of list) {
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

  // ---- 건물: 벽은 무늬를 입힌 판, 요철은 색을 칠한 덩어리
  const walls = new Map<string, { batch: Batch; mat: THREE.MeshLambertMaterial }>(), glows: THREE.MeshLambertMaterial[] = [];
  const wallOf = (kind: Kind, ground: boolean): Batch => {
    const key = `${kind}:${ground}`;
    if (!walls.has(key)) {
      const rows = ground ? 1 : 4, mat = new THREE.MeshLambertMaterial({ map: wallTile(kind, rows, ground, false), vertexColors: true, emissive: new THREE.Color("#ffffff"), emissiveMap: wallTile(kind, rows, ground, true), emissiveIntensity: 0 });
      glows.push(mat);
      walls.set(key, { batch: new Batch(), mat });
    }
    return walls.get(key)!.batch;
  };
  /** 덩어리 하나의 네 벽과 지붕, 밑단과 띠와 처마와 기둥. door가 이 덩어리의 벽에 있으면 그 벽의 칸 수를 홀수로 맞춘다 (문이 한가운데의 칸에 든다). */
  const raise = (p: Part, kind: Kind, base: number, tint: string, door: Building["door"] | null, seed: number, to = near): void => {
    const L = LOOKS[kind], H = p.floors * FLOOR, top = base + H, trim = to.trim, roofs = to.roofs;
    for (const side of ["s", "n", "e", "w"] as Side[]) {
      const f = faceOf(p, side), { ax, out } = SIDES[side], has = door && door.side === side && Math.abs(door.x - f.cx) < 0.01 + (ax[0] ? p.hw : 0) && Math.abs(door.z - f.cz) < 0.01 + (ax[1] ? p.hd : 0);
      let n = Math.max(1, Math.round(f.w / L.bay));
      if (has && n % 2 === 0) n += f.w / L.bay > n ? 1 : -1;
      const at = (a: number, y: number, o = 0) => [f.cx + ax[0] * a + out[0] * o, y, f.cz + ax[1] * a + out[1] * o], nrm = [out[0], 0, out[1]], u0 = Math.floor(hash(seed, side.charCodeAt(0), 5) * 4) / 4;
      wallOf(kind, true).quad(at(-f.w / 2, base), at(f.w / 2, base), at(f.w / 2, base + FLOOR), at(-f.w / 2, base + FLOOR), nrm, u0, 0, u0 + n / 4, 1, tint);
      if (p.floors > 1) wallOf(kind, false).quad(at(-f.w / 2, base + FLOOR), at(f.w / 2, base + FLOOR), at(f.w / 2, top), at(-f.w / 2, top), nrm, u0, 0, u0 + n / 4, (p.floors - 1) / 4, tint);
      // 요철: 밑단, 1층 위의 띠, 처마. 벽의 너비대로 가로지른다
      const bar = (y: number, h: number, o: number, color: string) => {
        const c = at(0, y, o / 2);
        trim.box(c[0], c[1], c[2], ax[0] ? f.w + o * 2 : o, h, ax[1] ? f.w + o * 2 : o, color);
      };
      if (to.detail > 0) {
        bar(base + 0.22, 0.44, 0.14, mix(L.dark, "#000000", 0.25));
        if (p.floors > 1) bar(base + FLOOR - 0.02, 0.2, 0.1, L.trim);
        bar(top + 0.12, 0.44, 0.22, mix(L.dark, "#000000", 0.15));
      }
      // 모서리의 기둥과, 창 사이의 세로 기둥 (지휘동과 연구동)
      const fin = (a: number, w: number, o: number, color: string) => {
        const c = at(a, base + H / 2, o / 2);
        trim.box(c[0], c[1], c[2], ax[0] ? w : o, H, ax[1] ? w : o, color);
      };
      if (to.detail > 1) for (const s of [-1, 1]) fin(s * (f.w / 2 - 0.2), 0.4, 0.12, mix(L.wall, L.dark, 0.35));
      if (L.fins && to.detail > 1) for (let k = 1; k < n; k++) fin(-f.w / 2 + (f.w * k) / n, 0.2, 0.16, mix(L.wall, L.dark, 0.5));
      // 숙소의 발코니: 2층부터 창마다 난간 달린 바닥이 나온다 (문이 난 면과 그 뒷면)
      if (kind === "dorm" && (side === "n" || side === "s"))
        for (let fl = 1; fl < p.floors; fl++) for (let k = 0; k < n; k++) {
          const a = -f.w / 2 + (f.w * (k + 0.5)) / n, c = at(a, base + fl * FLOOR + 0.82, 0.4), r = at(a, base + fl * FLOOR + 1.3, 0.78), bw = (f.w / n) * 0.72;
          trim.box(c[0], c[1], c[2], ax[0] ? bw : 0.8, 0.12, ax[1] ? bw : 0.8, L.trim);
          trim.box(r[0], r[1], r[2], ax[0] ? bw : 0.06, 0.9, ax[1] ? bw : 0.06, "#4c4438");
        }
    }
    // 지붕과 그 위의 설비
    roofs.quad([p.x - p.hw, top, p.z + p.hd], [p.x + p.hw, top, p.z + p.hd], [p.x + p.hw, top, p.z - p.hd], [p.x - p.hw, top, p.z - p.hd], [0, 1, 0], 0, 0, 1, 1, "#565c68");
    const units = to.detail > 0 ? Math.max(1, Math.round((p.hw * p.hd) / 70)) : 0;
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: label(w, h, text, ink, bg, 48) }));
    m.position.set(x, y, z);
    m.rotation.y = side === "s" ? 0 : side === "n" ? Math.PI : side === "e" ? Math.PI / 2 : -Math.PI / 2;
    group.add(m);
  };
  BUILDINGS.forEach((b, bi) => {
    const L = LOOKS[b.style], tint = b.tint ? mix("#ffffff", b.tint, 0.22) : "#ffffff";
    b.parts.forEach((p, pi) => raise(p, b.style, CURB, tint, b.door, bi * 7 + pi));
    // ---- 문: 벽 한가운데의 칸에 낸다. 문틀, 유리문, 차양(또는 기둥이 받친 현관), 문패
    const { side } = b.door, { ax, out } = SIDES[side], grand = b.id === "command", shop = b.style === "shop", open = b.id === "training", y0 = CURB + (grand ? TERRACE.rise : 0);
    const at = (a: number, y: number, o: number): [number, number, number] => [b.door.x + ax[0] * a + out[0] * o, y, b.door.z + ax[1] * a + out[1] * o];
    const put = (a: number, y: number, o: number, w: number, h: number, d: number, color: string) => trim.box(...at(a, y, o), ax[0] ? w : d, h, ax[1] ? w : d, color);
    const leaves = grand ? [-1.25, 1.25] : [0];
    // 정비동은 셔터가 넓어서 문틀도 그만큼 넓힌다 (셔터의 가장자리가 삐져나오지 않게)
    put(0, y0 + 1.35, 0.14, grand ? 5.4 : b.style === "workshop" ? 3.6 : 2.7, 2.7, 0.3, "#262b36");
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
      const w = b.parts[0].hw * 2 - 0.7, c = at(0, CURB + 2.72, 0.85), awn = new THREE.Mesh(new THREE.BoxGeometry(ax[0] ? w : 1.7, 0.12, ax[1] ? w : 1.7), lit(null, b.tint));
      awn.position.set(...c);
      awn.rotation[ax[0] ? "x" : "z"] = (ax[0] ? out[1] : -out[0]) * 0.24;
      awn.castShadow = true;
      group.add(awn);
      const sw = Math.min(w - 1, 2.2 + b.name.length * 1.0);
      put(0, CURB + 3.42 + (b.parts[0].floors > 1 ? 0 : -0.1), 0.1, sw + 0.24, 0.94, 0.12, "#2a2f3a");
      board(b.name, sw, 0.7, "#ffffff", b.tint!, ...at(0, CURB + 3.42 + (b.parts[0].floors > 1 ? 0 : -0.1), 0.17), side);
    } else {
      // 차양: 문 위로 내민 판. 지휘동은 기둥 넷이 받친 큰 현관이다
      const cw = grand ? 9 : 4.2, cd = grand ? 2.6 : 1.5, ch = grand ? 3.5 : 2.95;
      put(0, y0 + ch, cd / 2 + 0.05, cw, 0.2, cd, mix(L.dark, "#000000", 0.2));
      put(0, y0 + ch + 0.14, cd / 2 + 0.05, cw + 0.2, 0.1, cd + 0.2, L.trim);
      if (grand) for (const a of [-4, -1.4, 1.4, 4]) put(a, y0 + ch / 2, cd - 0.3, 0.5, ch, 0.5, "#a4abb6");
      else if (b.style === "dorm" || b.style === "medical") for (const a of [-1.9, 1.9]) put(a, y0 + ch / 2, cd - 0.15, 0.16, ch, 0.16, L.dark);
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
  for (const k of [-5, -3, 3, 5]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.2), flag);
    m.position.set(hq.x + (k * hq.hw * 2) / 13, CURB + FLOOR * 2.4, hq.z + hq.hd + 0.2);
    group.add(m);
  }
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshLambertMaterial({ map: paint(4.4, 4.4, (g, w) => {
    g.fillStyle = "#4a0e1a";
    g.beginPath(), g.arc(w / 2, w / 2, w / 2, 0, 7), g.fill();
    emblem(g, w / 2, w / 2, w * 0.36, "#edc866");
  }), transparent: true, alphaTest: 0.5 }));
  crest.position.set(hq.x, CURB + FLOOR * 4.9, hq.z + hq.hd + 0.2);
  group.add(crest);
  const med = BUILDINGS[4].parts[0], mark = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: paint(2.2, 2.2, (g, w) => {
    g.fillStyle = "#f4f6f8";
    g.fillRect(0, 0, w, w);
    g.fillStyle = "#2f9c86";
    g.fillRect(w * 0.4, w * 0.16, w * 0.2, w * 0.68), g.fillRect(w * 0.16, w * 0.4, w * 0.68, w * 0.2);
  }) }));
  mark.position.set(med.x - med.hw - 0.14, CURB + FLOOR * 2.5, med.z + med.hd - 2.4);
  mark.rotation.y = -Math.PI / 2;
  group.add(mark);
  // 훈련 마당의 울타리: 남쪽과 서쪽. 기둥 사이에 가로대 둘
  for (let x = YARD.x0; x <= YARD.x1 + 0.01; x += 2.6) trim.box(x, CURB + 0.6, YARD.z1 - 0.1, 0.14, 1.2, 0.14, "#4a5160");
  for (let z = YARD.z0; z <= YARD.z1 + 0.01; z += 2.33) trim.box(YARD.x0 + 0.1, CURB + 0.6, z, 0.14, 1.2, 0.14, "#4a5160");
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
  trim.box(9.4, CURB + 1.3, GATE.z - 0.2, 2.6, 2.6, 2.6, "#59647f"), trim.box(9.4, CURB + 2.72, GATE.z - 0.2, 3.1, 0.24, 3.1, "#262c38"), trim.box(9.4, CURB + 1.6, GATE.z - 1.52, 1.8, 1, 0.06, "#7fa6c0");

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
      ...cut(-X1, X1, [[-4, 4]]).map(([a, b]) => ({ x0: a, x1: b, z0: Z0, z1: Z1 })),
      ...cut(-Z0 + 8, Z0 - 8, [[6, 14]]).flatMap(([a, b]) => [{ x0: -X1, x1: -X0, z0: a, z1: b }, { x0: X0, x1: X1, z0: a, z1: b }]),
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

  for (const [key, { batch, mat }] of walls) group.add(batch.mesh(mat, !key.startsWith("city")));
  group.add(trim.mesh(solid), roofs.mesh(bothSides), far.trim.mesh(solid, false), far.roofs.mesh(solid, false));

  // ---- 소품
  group.add(scatter(models.tree, TREES, CURB), scatter(models.lamp, LAMPS, CURB), scatter(models.bench, BENCHES, CURB), scatter(models.sign, SIGNS, CURB), scatter(models.post, POSTS, CURB, false), scatter(models.hedge, HEDGES, CURB), scatter(models.planter, PLANTERS, CURB), scatter(models.dummy, YARD_DUMMIES, CURB));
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

  return {
    group,
    light(night: number, x: number, z: number): void {
      let best = LAMPS[0], d = Infinity;
      for (const l of LAMPS) {
        const k = (l.x - x) ** 2 + (l.z - z) ** 2;
        if (k < d) ((d = k), (best = l));
      }
      const [hx, hz] = head(best);
      glowNear.position.set(hx, CURB + 3.2 * best.s, hz);
      glowNear.intensity = night * 26;
      // 창은 해가 기울 때 서서히 밝아진다
      for (const g of glows) g.emissiveIntensity = night ** 1.3 * 0.8;
      bulb.opacity = Math.min(1, night * 1.6);
      pool.opacity = night * 0.55;
    },
  };
}
