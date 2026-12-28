// alles(앞선 게임)의 src/art/model/kit.ts를 그대로 가져왔다.
// 새 화풍의 모델(인물과 적)이 함께 쓰는 도구: 색띠와 재질의 색칠, 블록 놓기, 관절과 천을 얹은 동작.
// 텍스처는 1단위에 2픽셀(ModelDef.density 2)을 전제로 한다.

import type { AnimDef, BoneDef, BoxDef, Key, RGBA, Texel, V3 } from "./types";

export const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
/** 어두운 쪽은 보라로, 밝은 쪽은 노랑이나 하늘로 기우는 색띠. */
export const ramp = (...c: string[]) => c.map(hex);
export const R = {
  scale: ramp("#1a2350", "#263c74", "#355c98", "#4b82b8", "#72aed4", "#aee0ee"),
  belly: ramp("#5d4a52", "#8c7268", "#b99b80", "#dcc39c", "#f3e4bf"),
  steel: ramp("#232738", "#3d4559", "#626f85", "#91a1b4", "#c3d0dc", "#f4fafc"),
  gold: ramp("#4d2a1c", "#87521f", "#c18a2e", "#ecc052", "#fff0a4"),
  red: ramp("#3a1026", "#661a2c", "#962a30", "#c4443a", "#e67450"),
  leather: ramp("#241522", "#40261f", "#63402a", "#8c5f3a", "#b98a56"),
  horn: ramp("#33262e", "#5d4a46", "#8e7763", "#c3ac88", "#efe0bb"),
  mail: ramp("#1b1f2e", "#30384a", "#4c586c", "#76859a", "#aab8c6"),
  dark: ramp("#120d18", "#1d1624", "#2c2230", "#40323c"),
};
export type Ramp = RGBA[];
export const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** 색띠에서 v(0..1)의 자리를 고른다. 단계 사이는 바둑판 무늬로 섞는다. */
export const pick = (r: Ramp, v: number, odd = 0): RGBA => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * (r.length - 1) + 0.5 + (odd ? 0.16 : -0.16))))];

/** 면 위에서의 자리: 가로 u와 세로 v(단위), 네 가장자리까지의 거리. */
export function on(t: Texel) {
  const f = [t.fx, t.fy, t.fz], size = [0, 1, 2].map((k) => t.box.to[k] - t.box.from[k]);
  const n = f.reduce((b, q, k) => (Math.abs(q - 0.5) > Math.abs(f[b] - 0.5) ? k : b), 0), a = n === 0 ? 2 : 0, b = n === 1 ? 2 : 1;
  const u = f[a] * size[a], v = f[b] * size[b];
  return { n, u, v, w: size[a], h: size[b], side: Math.min(u, size[a] - u), top: size[b] - v, low: v, odd: (Math.floor(u * 2) + Math.floor(v * 2)) & 1 };
}
/** 빛은 앞쪽 왼편 위에서 온다. 윗면과 윗모서리는 밝고 아랫모서리는 어둡다. */
export function light(t: Texel, edge = 0.16): number {
  const o = on(t);
  let v = 0.5 + 0.2 * t.ny - 0.07 * t.nz + 0.05 * t.nx;
  if (o.n !== 1) v += 0.16 * (o.v / o.h - 0.5) + (o.top < 0.5 ? edge : 0) - (o.low < 0.5 ? edge : 0);
  else v += o.side < 0.5 || o.top < 0.5 || o.low < 0.5 ? edge * 0.6 : 0;
  return v - (o.side < 0.5 && o.w > 1.6 && o.n !== 1 ? edge * 0.35 : 0);
}
export type Paint = BoxDef["paint"];
export const mat = (r: Ramp, o: { edge?: number; grain?: number; lift?: number } = {}): Paint => (t) => {
  const p = on(t);
  return pick(r, light(t, o.edge) + (o.lift ?? 0) + (hash(Math.floor(t.x * 2) + t.nx * 9, Math.floor(t.y * 2), Math.floor(t.z * 2) + t.nz * 9) - 0.5) * (o.grain ?? 0.08), p.odd);
};
/** 비늘: 한 줄씩 어긋나게 겹친 조각. 조각의 위는 밝고 겹친 아래는 어둡다. */
export const scaly = (r: Ramp = R.scale, lift = 0): Paint => (t) => {
  const p = on(t), row = Math.floor(p.v), x = p.u + (row & 1) * 1, near = Math.floor(x / 2), fu = (x / 2) % 1, fv = p.v % 1;
  let v = light(t, 0.1) + lift + (hash(near, row, t.nx * 3 + t.nz) - 0.5) * 0.16;
  if (fv < 0.5) v -= fu < 0.25 || fu >= 0.75 ? 0.22 : 0.04;
  else if (fu >= 0.25 && fu < 0.5) v += 0.13;
  return pick(r, v);
};
/** 배와 목의 넓은 비늘판. */
export const plates: Paint = (t) => pick(R.belly, light(t, 0.06) + ((((on(t).v * 2) | 0) % 3) === 0 ? -0.26 : 0.06), on(t).odd);
/** 쇠판: 비스듬히 흐르는 윤, 잔흠집, 가장자리의 금테. trim은 테의 폭(단위). */
export const steel = (o: { trim?: number; rivet?: boolean; lift?: number; ramp?: Ramp } = {}): Paint => (t) => {
  const p = on(t);
  if (o.trim && p.n !== 1 && p.low < o.trim) return pick(R.gold, light(t, 0.1) + 0.12, p.odd);
  if (o.rivet && p.n !== 1 && Math.abs(p.side - 1.25) < 0.26 && Math.abs(p.top - 1.25) < 0.26) return R.gold[3];
  // 판마다 빛줄기 하나. 위는 밝고 아래로 갈수록 가라앉는다
  const at = p.w * 0.3 + p.v * 0.5, d = p.u - at;
  let v = light(t, 0.14) - 0.02 + (o.lift ?? 0) + (p.n === 1 ? 0.08 : 0.2 * (p.v / p.h - 0.5));
  if (p.n !== 1 && p.w > 2.8 && p.h > 2 && d > 0 && d < 1) v += 0.2;
  return pick(o.ramp ?? R.steel, v);
};
export const mail: Paint = (t) => {
  const p = on(t), a = Math.floor(p.u * 2), b = Math.floor(p.v * 2);
  return pick(R.mail, light(t, 0.08) + ((a + (b >> 1)) & 1 ? 0.14 : -0.1) - (b & 1 ? 0.12 : 0));
};
/** 천: 세로 주름과 아랫단의 줄무늬, 낡은 자리. */
export const cloth = (o: { stripe?: boolean; torn?: boolean; ramp?: Ramp; fold?: number } = {}): Paint => (t) => {
  const p = on(t);
  if (o.stripe && p.n !== 1 && p.low > 0.5 && p.low < 1.5) return pick(R.gold, 0.55 + (p.low < 1 ? -0.14 : 0.1), p.odd);
  const fold = Math.sin(t.x * 1.5 + Math.sin(t.y * 0.45) * 0.8) * (o.fold ?? 0.17);
  return pick(o.ramp ?? R.red, light(t, 0.1) + fold - (o.torn && p.low < 2 ? 0.16 : 0), o.ramp ? 1 : p.odd);
};
export const leather = (o: { stitch?: boolean; lift?: number } = {}): Paint => (t) => {
  const p = on(t);
  if (o.stitch && p.n !== 1 && Math.abs(Math.min(p.top, p.low) - 0.75) < 0.26 && Math.floor(p.u * 2) % 3 === 0) return R.leather[4];
  return mat(R.leather, { grain: 0.18, lift: o.lift })(t);
};
export const gold = mat(R.gold, { edge: 0.26 });
/** 뿔: 마디가 지고 끝으로 갈수록 밝다. */
export const horn = (from: number, to: number): Paint => (t) => {
  const ring = Math.floor(t.fz * (t.box.to[2] - t.box.from[2]) * 2) % 3 === 0;
  return pick(R.horn, light(t, 0.1) * 0.5 + from + (to - from) * t.fz - (ring ? 0.17 : 0));
};

// ---- 서브컬처풍 인물에 쓰는 매끈한 칠. 얼룩을 넣지 않고 위아래 명암과 몇 줄의 결만 쓴다
/** 천: 위에서 아래로 가라앉는 명암에 부드러운 주름 몇 줄. trim은 금단의 폭. */
export const silk = (r: Ramp, o: { trim?: number; fold?: number; lift?: number; gold?: Ramp } = {}): Paint => (t) => {
  const p = on(t);
  if (o.trim && p.n !== 1 && p.low < o.trim) return pick(o.gold ?? R.gold, p.low < o.trim / 2 ? 0.45 : 0.72);
  const fold = Math.sin(p.u * 2.1 + 0.6) * (o.fold ?? 0.07);
  return pick(r, 0.62 + 0.14 * t.ny - 0.06 * t.nz + 0.03 * t.nx + (o.lift ?? 0) + (p.n === 1 ? 0 : fold + 0.16 * (p.v / p.h - 0.6)));
};
/** 결이 흐르는 머리카락: 뿌리는 짙고 끝은 밝다. 정수리 둘레에 윤기가 톱니처럼 한 줄 걸린다. N은 목의 높이. */
export const strands = (r: Ramp, N: number) => (lift = 0): Paint => (t) => {
  const p = on(t), s = Math.floor((t.nx !== 0 && p.n === 0 ? t.z : t.x) * 3 + 40), h = hash(s, Math.round(t.nx * 3 + t.nz * 5), 7);
  let v = 0.5 + 0.16 * t.ny + lift + (h > 0.8 ? 0.1 : h < 0.16 ? -0.15 : 0);
  if (p.n !== 1) {
    v += Math.max(0, N + 3 - t.y) * 0.022;
    const ring = t.y - (N + 8.9) - Math.abs((s % 6) - 3) * 0.2;
    if (ring > -0.5 && ring < 0.35) v += 0.27;
    if (p.low < 0.34) v -= 0.14;
  }
  return pick(r, v);
};

// ---- 적에게 쓰는 칠
/** 글자 그림을 얼굴 앞면에 붙이는 칠. 1단위 4픽셀. half는 얼굴의 반폭, top은 윗변의 높이. */
export function visage(half: number, top: number, base: Paint, ink: Record<string, RGBA>, stamps: [string[], number, number, boolean?][]): Paint {
  const px = new Map<string, RGBA>();
  for (const [art, x, y, flip] of stamps) art.forEach((row, j) => [...row].forEach((ch, i) => ch !== "." && px.set(`${x + (flip ? row.length - 1 - i : i)},${y + j}`, ink[ch])));
  return (t) => (t.nz < -0.5 && px.get(`${Math.floor((half - t.x) * 4)},${Math.floor((top - t.y) * 4)}`)) || base(t);
}
/** 살갗: 매끈하고 위아래로만 어두워진다. */
export const flesh = (r: RGBA[]) => (lift = 0): Paint => (t) => { const p = on(t); return pick(r, 0.62 + lift + 0.13 * t.ny - 0.05 * t.nz + (p.n === 1 ? 0 : 0.1 * (p.v / p.h - 0.6))); };
/** from번째부터 놓은 블록의 텍스처를 d배로 촘촘히 한다. */
export const setDensity = (boxes: BoxDef[], from: number, d: number) => { for (const b of boxes.slice(from)) b.density = d; };
/** 이름이 names로 시작하는 동작에서는 bones의 관절을 곧게 편다. */
export const straight = (names: string[], bones: string[]) => (a: AnimDef): AnimDef => (names.some((n) => a.name.startsWith(n)) ? { ...a, tracks: { ...a.tracks, ...Object.fromEntries(bones.map((b) => [b, { rot: [[0, 0, 0, 0], [a.length, 0, 0, 0]] }])) } } : a);

/** 블록을 놓는 손. add는 하나, pair는 좌우로, bar는 두 점을 잇는 막대. */
export function sculpt() {
  const boxes: BoxDef[] = [];
  let count = 0;
  const add = (bone: string, from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3) =>
    void boxes.push({ name: `${bone}_b${count++}`, bone, from, to, paint, ...(rot ? { rot, pivot: pivot ?? ([0, 1, 2].map((k) => (from[k] + to[k]) / 2) as V3) } : {}) });
  const flip = (b: string) => b.replace(/R$/, "L");
  /** 오른쪽(+X)에 적으면 왼쪽에도 놓는다. */
  const pair = (bone: string, from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3) => {
    add(bone, from, to, paint, rot, pivot);
    add(flip(bone), [-to[0], from[1], from[2]], [-from[0], to[1], to[2]], paint, rot && [rot[0], -rot[1], -rot[2]], pivot && [-pivot[0], pivot[1], pivot[2]]);
  };
  /** 두 점을 잇는 막대. 블록의 +Z가 p에서 q로 간다. */
  const bar = (bone: string, p: V3, q: V3, w: number, h: number, paint: Paint) => {
    const d = [0, 1, 2].map((k) => q[k] - p[k]), l = Math.hypot(...d), m = [0, 1, 2].map((k) => (p[k] + q[k]) / 2), deg = 180 / Math.PI;
    add(bone, [m[0] - w / 2, m[1] - h / 2, m[2] - l / 2], [m[0] + w / 2, m[1] + h / 2, m[2] + l / 2], paint, [-Math.asin(d[1] / l) * deg, Math.atan2(d[0], d[2]) * deg, 0], m as V3);
  };
  const bars = (bone: string, p: V3, q: V3, w: number, h: number, paint: Paint) => {
    bar(bone, p, q, w, h, paint);
    bar(flip(bone), [-p[0], p[1], p[2]], [-q[0], q[1], q[2]], w, h, paint);
  };
  return { boxes, add, pair, bar, bars };
}

// ---- 동작: 주인공의 것에 팔꿈치, 무릎, 천, 꼬리를 얹는다
/** 한 바퀴 도는 동안 물결치는 값. shift는 늦게 따라오는 정도(바퀴의 몇 분의 몇). */
const wave = (len: number, base: V3, amp: V3, shift = 0, times = 1): Key[] =>
  Array.from({ length: 9 }, (_, i) => {
    const s = Math.sin((i / 8 * times - shift) * 2 * Math.PI);
    return [(i / 8) * len, base[0] + amp[0] * s, base[1] + amp[1] * s, base[2] + amp[2] * s];
  });
const held = (len: number, r: V3): Key[] => [[0, ...r], [len, ...r]];
export const flex = (bones: BoneDef[]) => (a: AnimDef): AnimDef => {
  const known = new Set(bones.map((b) => b.name));
  const L = a.length, tracks: AnimDef["tracks"] = Object.fromEntries(Object.entries(a.tracks).filter(([b]) => known.has(b))), go = a.name === "run" ? 1.6 : 1, set = (b: string, rot: Key[]) => void (known.has(b) && (tracks[b] = { rot }));
  if (["walk", "run", "stalk", "sneak"].includes(a.name)) {
    // 다리가 앞으로 나올 때 무릎을 굽힌다
    set("shinR", wave(L, [-20 * go, 0, 0], [18 * go, 0, 0], 0));
    set("shinL", wave(L, [-20 * go, 0, 0], [18 * go, 0, 0], 0.5));
    set("foreR", wave(L, [22 * go, 0, 0], [8 * go, 0, 0], 0.25));
    set("foreL", wave(L, [22 * go, 0, 0], [8 * go, 0, 0], 0.75));
    set("scarfTail", wave(L, [-14 * go, 0, 0], [5, 3, 0], 0.1, 2));
    set("cape", wave(L, [-9 * go, 0, 0], [7, 0, 0], 0.35, 2));
    set("braidR", wave(L, [6 * go, 0, 0], [5, 0, 3], 0.15, 2));
    set("braidL", wave(L, [6 * go, 0, 0], [5, 0, 3], 0.4, 2));
    set("hairA", wave(L, [-7 * go, 0, 0], [4, 2, 0], 0.15, 2));
    set("hairB", wave(L, [-7 * go, 0, 0], [6, 0, 2], 0.4, 2));
    set("locksA", wave(L, [-7 * go, 0, 0], [4, 2, 0], 0.15, 2));
    set("locksB", wave(L, [-7 * go, 0, 0], [6, 0, 2], 0.4, 2));
    set("mantleA", wave(L, [-11 * go, 0, 0], [4, 1.5, 0], 0.1, 2));
    set("mantleB", wave(L, [-10 * go, 0, 0], [7, 0, 0], 0.35, 2));
    set("tail1", wave(L, [-5, 0, 0], [0, 9, 0], 0.1));
    set("tail2", wave(L, [-6, 0, 0], [0, 13, 0], 0.25));
    set("tail3", wave(L, [-6, 0, 0], [0, 17, 0], 0.4));
  } else {
    const calm = a.loop === "loop", w = calm ? 1 : 0.3;
    set("foreR", held(L, [a.name === "idle" ? 14 : a.name.startsWith("attack") ? 6 : 16, 0, 0]));
    set("foreL", held(L, [a.name === "idle" ? 14 : 28, 0, 0]));
    if (a.name === "guard") set("shinR", held(L, [-10, 0, 0])), set("shinL", held(L, [-14, 0, 0]));
    set("scarfTail", wave(L, [-4, 0, 0], [2 * w, 0, 0]));
    set("cape", wave(L, [-3, 0, 0], [3 * w, 0, 0], 0.2));
    set("braidR", wave(L, [0, 0, 0], [1.5 * w, 0, 1.5 * w], 0.1));
    set("braidL", wave(L, [0, 0, 0], [1.5 * w, 0, 1.5 * w], 0.3));
    set("hairA", wave(L, [0, 0, 0], [1.2 * w, 0, 0], 0.1));
    set("hairB", wave(L, [-2, 0, 0], [2.4 * w, 0, 1.2 * w], 0.3));
    set("locksA", wave(L, [0, 0, 0], [1 * w, 0, 0], 0.1));
    set("locksB", wave(L, [-1, 0, 0], [2 * w, 0, 1 * w], 0.3));
    set("mantleA", wave(L, [-2, 0, 0], [1.5 * w, 0, 0]));
    set("mantleB", wave(L, [-2, 0, 0], [2.5 * w, 0, 0], 0.2));
    // 활을 당길 때: 활을 든 팔은 곧게 펴고, 시위를 당기는 팔은 접었다 놓는다
    if (a.name === "attack4") set("foreL", held(L, [4, 0, 0])), set("foreR", [[0, 16, 0, 0], [L * 0.2, 50, 0, 0], [L * 0.45, 96, 0, 0], [L * 0.6, 70, 0, 0], [L, 16, 0, 0]]);
    set("tail1", wave(L, [0, 0, 0], [0, 7 * w, 0]));
    set("tail2", wave(L, [0, 0, 0], [0, 11 * w, 0], 0.18));
    set("tail3", wave(L, [0, 0, 0], [3 * w, 15 * w, 0], 0.36));
  }
  return { ...a, tracks };
};

