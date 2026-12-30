// 르네의 전용 무기인 대검 플랑베르주. 설정화: docs/character/sheets/flamberge.webp
// 플랑베르주는 불꽃처럼 굽이치는 날의 양손검이다 (사용자: "플랑베르주가 플랑베르주 같지 않음", "설정화가 정답이 아니야").
// 그래서 모양은 실제 플랑베르주를 따른다: 칼몸 전체가 뱀처럼 좌우로 굽이치고(두 날이 나란히 휜다), 날밑 위에 날이 서지 않은 곧은 뿌리(리카소)와
// 거기서 앞으로 뻗은 갈고리 둘이 있고, 날밑이 넓고 손잡이가 길다. 재질과 색은 설정화의 것이다: 흰 돌의 칼몸, 가운데를 타고 오르는 호박색 금, 금색 날밑.
// 칼은 -Z(앞)를 본다. 날의 폭은 Y, 두께는 X다. 오른손이 쥐는 자리의 가운데가 [X, G, 0]이고, 왼손은 그 아래(+Z)를 쥔다.

import { on, type Paint, pick, ramp, sculpt } from "./kit";
import type { BoneDef, ModelDef, V3 } from "./types";

const C = {
  stone: ramp("#63677a", "#9499a8", "#c2c6d0", "#e0e3e9", "#f3f4f7", "#ffffff"),
  amber: ramp("#9c400a", "#e07c14", "#ffb62e", "#ffe28a", "#fff6d2"),
  gold: ramp("#4a2e14", "#8a5e22", "#c0903a", "#e8c062", "#fff0a8"),
  grip: ramp("#120f14", "#1e1a22", "#2c2732", "#3e3846"),
  wrap: ramp("#8a8274", "#b8b0a0", "#ddd6c6"),
};
/** 날밑에서 칼끝까지의 길이, 그 가운데 곧은 뿌리의 길이, 손잡이의 길이 (두 손으로 쥔다). */
export const GREAT = 24, RICASSO = 3.2, GRIP = 6;
/** 굽이: 한 굽이의 길이와 좌우로 휘는 폭, 칼몸의 반폭. */
const WAVE = 4.2, SWAY = 0.78, HALF = 1.3;

type Add = ReturnType<typeof sculpt>["add"];
type Bar = ReturnType<typeof sculpt>["bar"];

/** k는 크기의 배율. PX는 텍스처 한 픽셀의 크기(단위). */
export function placeFlamberge(add0: Add, bar0: Bar, bone: string, X: number, G: number, k = 1, PX = 1 / 6): void {
  const at = (p: V3): V3 => [X + (p[0] - X) * k, G + (p[1] - G) * k, p[2] * k];
  const add: Add = (b, from, to, paint, rot, pivot) => add0(b, at(from), at(to), paint, rot, pivot && at(pivot));
  const bar: Bar = (b, p, q, w, h, paint) => bar0(b, at(p), at(q), w * k, h * k, paint);
  const root = -2.3, thick = 0.26;
  /** 날밑에서 s만큼 나간 자리에서 칼몸의 가운데가 옆으로 비낀 양과 반폭. 뿌리는 곧고, 끝으로 갈수록 굽이가 잦아들며 좁아진다. */
  const sway = (s: number): number => (s <= RICASSO ? 0 : SWAY * Math.min(1, (s - RICASSO) / 1.4) * Math.min(1, (GREAT - s) / 5 + 0.1) * Math.sin(((s - RICASSO) / WAVE) * 2 * Math.PI));
  const width = (s: number): number => (s <= RICASSO ? 0.8 : HALF * Math.min(1, (GREAT - s) / 4.2 + 0.08));
  /** 칼몸의 넓은 면: 두 날은 희게 서고 그 안쪽에 깎인 면의 그늘이 한 줄. 가운데로 호박색 금이 굽이를 따라 오른다. */
  const flat = (vein: boolean): Paint => (t) => {
    if (Math.abs(t.nx) < 0.5) return C.stone[Math.abs(t.ny) > 0.5 ? 5 : 4];
    const mid = (t.box.from[1] + t.box.to[1]) / 2, far = (t.box.to[1] - t.box.from[1]) / 2, d = Math.abs(t.y - mid);
    // 금은 한 줄만 긋는다. 곁의 빛까지 칠하면 토막마다 끊겨 줄무늬가 된다
    if (vein && d < PX * k * 0.8) return C.amber[3];
    if (far - d < PX * k * 1.5) return C.stone[5];
    if (far - d < PX * k * 2.6) return C.stone[2];
    return C.stone[4];
  };
  // 칼몸: 얇은 토막을 가운데를 옮겨 가며 이어 굽이치는 날을 만든다
  const STEP = 0.5;
  for (let s = RICASSO; s < GREAT - 0.4; s += STEP) {
    const c = sway(s + STEP / 2), w = width(s + STEP / 2), z = root - s;
    add(bone, [X - thick, G + c - w, z - STEP], [X + thick, G + c + w, z], flat(s > RICASSO + 0.4 && s < GREAT - 3.4));
  }
  add(bone, [X - thick * 0.7, G - 0.1, root - GREAT], [X + thick * 0.7, G + 0.1, root - GREAT + 0.4], () => C.stone[5]);
  // 뿌리 (리카소): 날이 서지 않은 곧은 토막. 위아래에 금테를 두른다
  add(bone, [X - thick - 0.04, G - 0.8, root - RICASSO], [X + thick + 0.04, G + 0.8, root], (t) => {
    const s = (root - t.z) / k;
    if (s > RICASSO - 0.45 || s < 0.4) return pick(C.gold, 0.55 + 0.2 * t.ny + (Math.abs(t.nx) > 0.5 ? 0.1 : 0));
    return Math.abs(t.nx) > 0.5 && Math.abs(t.y - G) < PX * k * 0.6 ? C.amber[3] : pick(C.stone, 0.42 + 0.16 * t.ny);
  });
  const gold: Paint = (t) => {
    const p = on(t);
    let v = 0.52 + 0.22 * t.ny - 0.1 * t.nz + (p.n === 0 ? 0.14 * (t.fy - 0.5) : 0);
    if (p.top < PX * 1.01 || p.side < PX * 1.01) v += 0.2;
    if (p.low < PX * 1.01) v -= 0.22;
    return pick(C.gold, v);
  };
  // 갈고리 둘: 뿌리의 끝에서 칼끝 쪽 바깥으로 뻗는다 (상대의 칼을 받아 거는 자리다)
  for (const s of [1, -1]) {
    bar(bone, [X, G + s * 0.6, root - RICASSO + 0.9], [X, G + s * 2.0, root - RICASSO + 0.1], 0.6, 0.8, gold);
    bar(bone, [X, G + s * 1.85, root - RICASSO + 0.15], [X, G + s * 2.45, root - RICASSO - 0.75], 0.5, 0.55, gold);
  }
  // 날밑: 가운데의 마름모(호박색 보석)와 양옆으로 넓게 뻗은 팔. 팔의 끝은 칼끝 쪽으로 꺾여 마름모로 맺힌다
  const gem: Paint = (t) => (Math.abs(t.nx) < 0.5 ? C.amber[1] : t.fy + t.fz > 1.3 ? C.amber[4] : t.fy + t.fz > 0.9 ? C.amber[3] : C.amber[2]);
  add(bone, [X - 0.6, G - 1.05, root - 0.2], [X + 0.6, G + 1.05, root + 1.9], gold, [45, 0, 0], [X, G, root + 0.85]);
  add(bone, [X - 0.68, G - 0.5, root + 0.35], [X + 0.68, G + 0.5, root + 1.35], gem, [45, 0, 0], [X, G, root + 0.85]);
  for (const s of [1, -1]) {
    bar(bone, [X, G + s * 0.9, root + 0.9], [X, G + s * 4.0, root + 0.9], 0.8, 1.0, gold);
    bar(bone, [X, G + s * 3.8, root + 0.95], [X, G + s * 5.2, root + 0.2], 0.62, 0.8, gold);
    add(bone, [X - 0.42, G + s * 5.5 - 0.6, root - 0.6], [X + 0.42, G + s * 5.5 + 0.6, root + 0.6], gold, [45, 0, 0], [X, G + s * 5.5, root]);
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
