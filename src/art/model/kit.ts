// 모델이 함께 쓰는 도구: 색띠, 셀 칠, 블록 놓기.
// 텍스처는 1단위에 8픽셀(ModelDef.density 8)을 전제로 한다. 자리와 크기는 1/8단위의 배수로 적는다.
// alles(앞선 게임)의 kit.ts에서 가져와 이 게임의 화풍(또렷한 셀 명암, 가는 선)에 맞게 고쳤다.

import type { BoxDef, RGBA, Texel, V3 } from "./types";

/** 텍스처 1픽셀의 크기 (단위). */
export const PX = 1 / 8;
export const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
export type Ramp = RGBA[];
/** 어두운 쪽에서 밝은 쪽으로 가는 색띠. */
export const ramp = (...c: string[]): Ramp => c.map(hex);
export const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** 색띠에서 v(0..1)의 자리를 고른다. 셀 칠이므로 단계 사이를 섞지 않는다. */
export const pick = (r: Ramp, v: number): RGBA => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * (r.length - 1) + 0.5)))];
export const mix = (a: RGBA, b: RGBA, k: number): RGBA => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 255];

/** 면 위에서의 자리: 가로 u와 세로 v(단위), 가장자리까지의 거리. n은 면이 보는 축. */
export function on(t: Texel) {
  const f = [t.fx, t.fy, t.fz], size = [0, 1, 2].map((k) => t.box.to[k] - t.box.from[k]);
  const n = f.reduce((b, q, k) => (Math.abs(q - 0.5) > Math.abs(f[b] - 0.5) ? k : b), 0), a = n === 0 ? 2 : 0, b = n === 1 ? 2 : 1;
  const u = f[a] * size[a], v = f[b] * size[b];
  return { n, u, v, w: size[a], h: size[b], side: Math.min(u, size[a] - u), top: size[b] - v, low: v };
}
export type Paint = BoxDef["paint"];

/** 면의 방향에 따른 밝기. 빛은 앞쪽 위, 조금 오른편(+X)에서 온다. */
export const facing = (t: Texel) => 0.17 * t.ny - 0.05 * t.nz + 0.035 * t.nx;
/**
 * 셀 칠: 면의 방향과 위아래로만 명암이 갈린다.
 * lift는 전체를 밝히는 양, grad는 옆면에서 위아래로 가라앉는 양, rim은 윗모서리 한 줄의 빛.
 */
export const cel = (r: Ramp, o: { lift?: number; grad?: number; rim?: number; base?: number } = {}): Paint => (t) => {
  const p = on(t);
  let v = (o.base ?? 0.5) + facing(t) + (o.lift ?? 0);
  if (p.n !== 1) v += (o.grad ?? 0.16) * (p.v / p.h - 0.55) + (o.rim && p.top < PX * 1.01 ? o.rim : 0);
  return pick(r, v);
};
/** 한 가지 색. */
export const flat = (c: RGBA): Paint => () => c;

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
  /** 두 점을 잇는 막대. 블록의 +Z가 p에서 q로 간다. w는 블록의 X 두께, h는 Y 두께. */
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
