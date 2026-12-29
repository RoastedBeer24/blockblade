// 프리마의 전용 무기인 롱소드 마테리아. 설정화: docs/character/sheets/materia.webp
// 은백색 양날에 칼몸 가운데가 뚫려 있고(끌어온 속성이 이 틈을 채운다), 날밑은 칼끝 쪽으로 젖혀진 날개꼴이다.
// 칼은 -Z(앞)를 본다. 날의 폭은 Y, 두께는 X다. 쥐는 자리의 가운데가 [X, G, 0]이다.

import { on, type Paint, pick, ramp, sculpt } from "./kit";
import type { BoneDef, ModelDef, V3 } from "./types";

const C = {
  blade: ramp("#566172", "#8893a4", "#b4bfcc", "#d6dee7", "#eef3f7", "#ffffff"),
  guard: ramp("#3c4352", "#636c7c", "#8f98a6", "#bcc4ce", "#e2e7ec", "#ffffff"),
  grip: ramp("#17191f", "#24272f", "#33373f", "#474c56"),
  glow: ramp("#1d86ad", "#3fc4e2", "#9cecf8", "#e9fdff"),
};
/** 날밑에서 칼끝까지의 길이. */
export const BLADE = 22;

type Add = ReturnType<typeof sculpt>["add"];
type Bar = ReturnType<typeof sculpt>["bar"];

/** k는 크기의 배율. 자리와 굵기가 모두 [X, G, 0]을 가운데로 줄어든다. PX는 텍스처 한 픽셀의 크기(단위). */
export function placeSword(add0: Add, bar0: Bar, bone: string, X: number, G: number, k = 1, PX = 1 / 8): void {
  const at = (p: V3): V3 => [X + (p[0] - X) * k, G + (p[1] - G) * k, p[2] * k];
  const add: Add = (b, from, to, paint, rot, pivot) => add0(b, at(from), at(to), paint, rot, pivot && at(pivot));
  const bar: Bar = (b, p, q, w, h, paint) => bar0(b, at(p), at(q), w * k, h * k, paint);
  const tip = -2.5 - BLADE;
  /** 칼몸의 넓은 면: 바깥 날은 희게 서고, 틈 쪽 모서리는 한 줄 짙다. 비스듬한 윤이 드문드문 흐른다. */
  const flatOf = (slot: boolean): Paint => (t) => {
    if (Math.abs(t.nx) < 0.5) return C.blade[Math.abs(t.ny) > 0.5 ? 5 : 4];
    const ends = [Math.abs(t.box.to[1] - G), Math.abs(t.box.from[1] - G)], far = Math.max(...ends), near = Math.min(...ends), d = Math.abs(t.y - G);
    if (far - d < PX * 2) return C.blade[5];
    if (slot && d - near < PX) return C.blade[1];
    if (slot && d - near < PX * 2) return C.blade[2];
    const sheen = (((t.z + d * 1.6) / k % 5) + 5) % 5;
    return C.blade[sheen < 0.5 ? 5 : sheen < 0.9 ? 4 : 3];
  };
  const solid = flatOf(false), rail = flatOf(true), half = 0.1875;
  // 두 줄기의 날과 그 사이의 틈
  for (const s of [1, -1]) add(bone, [X - half, G + (s > 0 ? 0.375 : -1.25), tip + 3.5], [X + half, G + (s > 0 ? 1.25 : -0.375), -4.75], rail);
  // 뿌리: 날밑 위에서 한 번 벌어졌다가 좁아진다
  add(bone, [X - half, G - 1.25, -4.75], [X + half, G + 1.25, -4], solid);
  add(bone, [X - half - PX / 2, G - 1.5, -4], [X + half + PX / 2, G + 1.5, -3.25], solid);
  add(bone, [X - half - PX / 2, G - 1.75, -3.25], [X + half + PX / 2, G + 1.75, -2.5], solid);
  // 끝: 틈이 닫히고 잎처럼 살짝 벌어졌다가 뾰족해진다
  add(bone, [X - half, G - 1.25, tip + 2.75], [X + half, G + 1.25, tip + 3.5], solid);
  add(bone, [X - half, G - 1.375, tip + 1.75], [X + half, G + 1.375, tip + 2.75], solid);
  add(bone, [X - half, G - 1.0, tip + 1], [X + half, G + 1.0, tip + 1.75], solid);
  add(bone, [X - half, G - 0.625, tip + 0.375], [X + half, G + 0.625, tip + 1], solid);
  add(bone, [X - half, G - 0.25, tip], [X + half, G + 0.25, tip + 0.375], () => C.blade[5]);
  // 날밑: 가운데의 마름모와 칼끝 쪽으로 젖혀진 두 날개
  const silver: Paint = (t) => {
    const p = on(t);
    let v = 0.56 + 0.2 * t.ny - 0.12 * t.nz + (p.n === 0 ? 0.1 * (t.fy - 0.5) : 0);
    if (p.top < PX * 1.01 || p.side < PX * 1.01) v += 0.16;
    if (p.low < PX * 1.01) v -= 0.2;
    return pick(C.guard, v);
  };
  add(bone, [X - 0.5, G - 0.75, -3.0], [X + 0.5, G + 0.75, -1.5], silver, [45, 0, 0], [X, G, -2.25]);
  for (const s of [1, -1]) {
    bar(bone, [X, G + s * 0.5, -2.0], [X, G + s * 2.5, -2.75], 0.75, 1.0, silver);
    bar(bone, [X, G + s * 2.25, -2.625], [X, G + s * 3.75, -3.375], 0.5, 0.75, silver);
    bar(bone, [X, G + s * 3.5, -3.25], [X, G + s * 4.375, -3.5], 0.375, 0.4375, silver);
  }
  // 손잡이: 짙은 잿빛에 하늘색 선. 날밑 쪽에서 두 갈래로 갈라진다
  const grip: Paint = (t) => {
    const d = Math.abs(t.y - G), z = t.z / k;
    if (Math.abs(t.nx) > 0.5) {
      if (z > -0.5 && z < 2.0 && d < PX / 2 + 0.001) return C.glow[1];
      if (z <= -0.5 && z > -1.375 && Math.abs(d - (-0.5 - z) * 0.5 * k) < PX / 2 + 0.001) return C.glow[1];
      if (z > 2.0 && z < 2.25 && d < PX * 1.5) return C.glow[2];
    }
    return pick(C.grip, 0.45 + 0.2 * t.ny + 0.1 * Math.abs(t.nx) + (Math.floor(t.z / (PX * 3)) % 2 ? 0 : -0.08));
  };
  add(bone, [X - 0.375, G - 0.4375, -1.625], [X + 0.375, G + 0.4375, 2.375], grip);
  // 자루 끝
  add(bone, [X - 0.5, G - 0.625, 2.375], [X + 0.5, G + 0.625, 3.25], silver);
  add(bone, [X - 0.375, G - 0.4375, 3.25], [X + 0.375, G + 0.4375, 3.625], (t) => pick(C.guard, 0.3 + 0.2 * t.ny));
}

/** 검만 따로 뽑은 모델. 날끝이 위를 보도록 세운다. */
const { boxes, add, bar } = sculpt();
placeSword(add, bar, "blade", 0, 0, 0.72, 1 / 6);
const bones: BoneDef[] = [{ name: "root", pivot: [0, 0, 0] }, { name: "blade", parent: "root", pivot: [0, 0, 0] as V3, rot: [90, 0, 0] }];
export const materia: ModelDef = { name: "materia", bones, boxes, anims: [], density: 6 };
