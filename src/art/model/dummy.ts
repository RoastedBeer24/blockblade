// 훈련장의 허수아비: 쇠 받침 위의 나무 기둥에 누빈 천 몸통과 자루 머리를 얹었다. 맞으면 sway 뼈가 기운다.
// 받침에는 위그드라실 장비의 하늘색 표시등이 있다.

import { leather, mat, on, type Paint, pick, R, ramp, sculpt, silk, steel } from "./kit";
import type { BoneDef, ModelDef } from "./types";

const { boxes, add, pair } = sculpt();
const C = {
  cloth: ramp("#6a5a48", "#917e62", "#b8a482", "#d8c8a4", "#efe4c6"),
  red: ramp("#5a1420", "#8a1e2a", "#b83034", "#de5644"),
  plate: ramp("#262a38", "#454c5e", "#6c7688", "#98a3b4", "#c6d0dc", "#f2f7fb"),
  glow: ramp("#1d86ad", "#3fc4e2", "#9cecf8", "#e9fdff"),
};
const wood = mat(R.leather, { grain: 0.2, lift: 0.1 }), plate = (lift = 0) => steel({ ramp: C.plate, lift });
/** 누빈 천: 마름모로 박은 줄. 앞과 뒤에는 과녁이 그려져 있다. */
const padded: Paint = (t) => {
  const p = on(t), d = Math.hypot(t.x, t.y - 16.5);
  if (Math.abs(t.nz) > 0.5 && d < 2.6) return d < 0.7 ? C.red[3] : d < 1.3 ? C.cloth[4] : d < 2 ? C.red[2] : C.cloth[4];
  const q = Math.abs(((p.u + p.v) % 2) - 1) < 0.2 || Math.abs(((p.u - p.v + 40) % 2) - 1) < 0.2;
  return pick(C.cloth, 0.56 + 0.14 * t.ny - 0.05 * t.nz + (q ? -0.2 : 0) + 0.12 * (p.v / p.h - 0.5));
};
add("root", [-3.6, 0, -3.6], [3.6, 0.9, 3.6], plate(-0.1));
add("root", [-2.6, 0.9, -2.6], [2.6, 1.6, 2.6], plate(0.04));
for (const s of [1, -1]) add("root", [-1.2, 0.25, s * 3.6 - 0.1], [1.2, 0.65, s * 3.6 + 0.1], () => C.glow[2]);
pair("root", [3.55, 0.25, -1.2], [3.7, 0.65, 1.2], () => C.glow[2]);
add("sway", [-0.8, 1.6, -0.8], [0.8, 13, 0.8], wood);
add("sway", [-1.2, 1.6, -1.2], [1.2, 2.6, 1.2], plate(0.08));
add("sway", [-3.3, 11.6, -2.1], [3.3, 21.4, 2.1], padded);
add("sway", [-3.5, 11.2, -2.3], [3.5, 12.2, 2.3], leather({ lift: 0.04 }));
add("sway", [-3.45, 20.6, -2.25], [3.45, 21.5, 2.25], leather({ lift: 0.08 }));
// 어깨의 가로대와 끝의 쇠 고리
add("sway", [-6.2, 18.6, -0.75], [6.2, 20.0, 0.75], wood);
pair("sway", [5.7, 18.4, -0.95], [6.5, 20.2, 0.95], plate(0.06));
// 자루 머리: 목을 묶은 끈과 꿰맨 자국
add("sway", [-1.0, 21.4, -1.0], [1.0, 22.4, 1.0], wood);
add("sway", [-2.5, 22.2, -2.3], [2.5, 27.2, 2.3], (t) => {
  if (t.nz < -0.5 && Math.abs(t.y - 24.9) < 0.2 && Math.abs(t.x) < 1.6 && Math.floor(t.x * 3) % 2 === 0) return C.cloth[0];
  return silk(C.cloth, { fold: 0.1, lift: -0.02 })(t);
});
add("sway", [-2.6, 22.0, -2.4], [2.6, 22.8, 2.4], leather({ lift: 0.1 }));
add("sway", [-1.6, 27.2, -1.4], [1.6, 27.9, 1.4], silk(C.cloth, { lift: -0.08 }));

const bones: BoneDef[] = [{ name: "root", pivot: [0, 0, 0] }, { name: "sway", parent: "root", pivot: [0, 1.6, 0] }];
export const dummy: ModelDef = { name: "dummy", bones, boxes, anims: [], density: 3 };
