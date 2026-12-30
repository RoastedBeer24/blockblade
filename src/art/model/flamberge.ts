// 르네의 전용 무기인 대검 플랑베르주. 설정화: docs/character/sheets/flamberge.webp
// 대리석 같은 흰 칼몸의 양날이 느리게 물결치고, 가운데로 호박색의 금이 가지를 치며 달린다. 날밑은 금색의 각진 십자다.
// 칼은 -Z(앞)를 본다. 날의 폭은 Y, 두께는 X다. 오른손이 쥐는 자리의 가운데가 [X, G, 0]이고, 왼손은 그 아래(+Z)를 쥔다.

import { hash, on, type Paint, pick, ramp, sculpt } from "./kit";
import type { BoneDef, ModelDef, V3 } from "./types";

const C = {
  stone: ramp("#63677a", "#9499a8", "#c2c6d0", "#e0e3e9", "#f3f4f7", "#ffffff"),
  amber: ramp("#9c400a", "#e07c14", "#ffb62e", "#ffe28a", "#fff6d2"),
  gold: ramp("#4a2e14", "#8a5e22", "#c0903a", "#e8c062", "#fff0a8"),
  grip: ramp("#120f14", "#1e1a22", "#2c2732", "#3e3846"),
  wrap: ramp("#8a8274", "#b8b0a0", "#ddd6c6"),
};
/** 날밑에서 칼끝까지의 길이와, 손잡이의 길이 (두 손으로 쥔다). */
export const GREAT = 23, GRIP = 6;

type Add = ReturnType<typeof sculpt>["add"];
type Bar = ReturnType<typeof sculpt>["bar"];

/** k는 크기의 배율. PX는 텍스처 한 픽셀의 크기(단위). */
export function placeFlamberge(add0: Add, bar0: Bar, bone: string, X: number, G: number, k = 1, PX = 1 / 6): void {
  const at = (p: V3): V3 => [X + (p[0] - X) * k, G + (p[1] - G) * k, p[2] * k];
  const add: Add = (b, from, to, paint, rot, pivot) => add0(b, at(from), at(to), paint, rot, pivot && at(pivot));
  const bar: Bar = (b, p, q, w, h, paint) => bar0(b, at(p), at(q), w * k, h * k, paint);
  const root = -2.3, tip = root - GREAT, half = 0.26;
  /** 금: 칼몸의 가운데를 구불구불 타고 오르고, 군데군데 곁가지가 바깥으로 뻗는다. 0은 금이 아닌 곳, 1은 그 곁의 달아오른 자리, 2는 금의 한가운데. */
  const crack = (y: number, z: number): number => {
    const s = (root - z) / k, mid = Math.sin(s * 1.15) * 0.22 * k, d = Math.abs(y - G - mid);
    if (s < 0.4 || s > GREAT - 2.6) return 0;
    if (d < PX * 0.55) return 2;
    // 곁가지: 세 칸마다 하나, 번갈아 위아래로
    const n = Math.floor(s / 3), f = s - n * 3, side = n % 2 ? 1 : -1, off = (y - G - mid) * side;
    if (f > 0.5 && f < 1.9 && off > 0 && Math.abs(off - (f - 0.5) * 0.62 * k) < PX * 0.55) return 2;
    return d < PX * 1.6 ? 1 : 0;
  };
  /** 칼몸의 넓은 면: 날은 희게 서고 그 안쪽에 깎인 면의 그늘이 한 줄, 가운데로 호박색 금. */
  const flat: Paint = (t) => {
    if (Math.abs(t.nx) < 0.5) return C.stone[Math.abs(t.ny) > 0.5 ? 5 : 4];
    const far = Math.max(Math.abs(t.box.to[1] - G), Math.abs(t.box.from[1] - G)), d = Math.abs(t.y - G), c = crack(t.y, t.z);
    if (c === 2) return C.amber[4];
    if (c === 1) return C.amber[2];
    if (far - d < PX * 1.5) return C.stone[5];
    if (far - d < PX * 2.6) return C.stone[3];
    // 대리석의 옅은 결
    const vein = hash(Math.floor((t.z + t.y * 0.7) / (PX * 2.2)), Math.floor(t.y / (PX * 5)), 3);
    return C.stone[vein > 0.88 ? 3 : vein < 0.3 ? 5 : 4];
  };
  // 칼몸: 짧은 토막을 폭을 바꿔 가며 이어 물결치는 날을 만든다. 끝으로 갈수록 좁아진다
  const STEP = 0.75, WAVE = [1.22, 1.6, 1.95, 1.6];
  for (let i = 0, z = root; z > tip + 3.4; i++, z -= STEP) {
    const taper = Math.min(1, (z - tip) / 7 + 0.42), w = WAVE[i % 4] * taper;
    add(bone, [X - half, G - w, z - STEP], [X + half, G + w, z], flat);
  }
  // 끝: 잎처럼 모였다가 뾰족해진다
  for (const [w, a, b] of [[1.15, 3.4, 2.5], [0.92, 2.5, 1.6], [0.62, 1.6, 0.8], [0.3, 0.8, 0.25]] as const) add(bone, [X - half, G - w, tip + b], [X + half, G + w, tip + a], flat);
  add(bone, [X - half * 0.7, G - 0.12, tip], [X + half * 0.7, G + 0.12, tip + 0.25], () => C.stone[5]);
  // 날밑: 가운데의 마름모(호박색 보석)와 양옆으로 뻗은 각진 팔, 팔 끝의 마름모
  const gold: Paint = (t) => {
    const p = on(t);
    let v = 0.52 + 0.22 * t.ny - 0.1 * t.nz + (p.n === 0 ? 0.14 * (t.fy - 0.5) : 0);
    if (p.top < PX * 1.01 || p.side < PX * 1.01) v += 0.2;
    if (p.low < PX * 1.01) v -= 0.22;
    return pick(C.gold, v);
  };
  const gem: Paint = (t) => (Math.abs(t.nx) < 0.5 ? C.amber[1] : t.fy + t.fz > 1.3 ? C.amber[4] : t.fy + t.fz > 0.9 ? C.amber[3] : C.amber[2]);
  add(bone, [X - 0.6, G - 1.05, root - 0.2], [X + 0.6, G + 1.05, root + 1.9], gold, [45, 0, 0], [X, G, root + 0.85]);
  add(bone, [X - 0.68, G - 0.5, root + 0.35], [X + 0.68, G + 0.5, root + 1.35], gem, [45, 0, 0], [X, G, root + 0.85]);
  for (const s of [1, -1]) {
    bar(bone, [X, G + s * 0.9, root + 0.95], [X, G + s * 3.3, root + 0.7], 0.8, 1.0, gold);
    bar(bone, [X, G + s * 3.1, root + 0.72], [X, G + s * 4.5, root + 1.0], 0.62, 0.78, gold);
    add(bone, [X - 0.42, G + s * 4.95 - 0.6, root + 0.4], [X + 0.42, G + s * 4.95 + 0.6, root + 1.6], gold, [45, 0, 0], [X, G + s * 4.95, root + 1.0]);
    // 칼몸의 뿌리를 무는 작은 턱
    add(bone, [X - 0.45, G + s * 1.05 - 0.4, root - 0.75], [X + 0.45, G + s * 1.05 + 0.4, root + 0.1], gold);
  }
  // 손잡이: 검은 바탕에 옅은 띠를 비스듬히 감았다
  const grip: Paint = (t) => {
    const a = (t.z / k + (t.y - G) / k * 0.9 * (Math.abs(t.nx) > 0.5 ? Math.sign(t.nx) : 0) + 40) % 1.5;
    if (a < 0.34) return pick(C.wrap, 0.5 + 0.3 * t.ny);
    return pick(C.grip, 0.45 + 0.2 * t.ny + 0.1 * Math.abs(t.nx));
  };
  add(bone, [X - 0.42, G - 0.5, root + 1.5], [X + 0.42, G + 0.5, root + 1.5 + GRIP], grip);
  // 자루 끝: 금테와 마름모
  const end = root + 1.5 + GRIP;
  add(bone, [X - 0.55, G - 0.65, end - 0.1], [X + 0.55, G + 0.65, end + 0.5], gold);
  add(bone, [X - 0.5, G - 0.62, end + 0.45], [X + 0.5, G + 0.62, end + 1.7], gold, [45, 0, 0], [X, G, end + 1.05]);
}

/** 검만 따로 뽑은 모델. 날끝이 위를 보도록 세운다. */
const { boxes, add, bar } = sculpt();
placeFlamberge(add, bar, "blade", 0, 0, 0.8, 1 / 6);
const bones: BoneDef[] = [{ name: "root", pivot: [0, 0, 0] }, { name: "blade", parent: "root", pivot: [0, 0, 0] as V3, rot: [90, 0, 0] }];
export const flamberge: ModelDef = { name: "flamberge", bones, boxes, anims: [], density: 6 };
