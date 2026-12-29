// 본부 지구의 소품: 나무, 가로등, 벤치, 안내 단말기, 경계의 표지.
// 모두 뼈 하나(root)에 딸려 있다. 화면이 같은 모델을 여러 자리에 한꺼번에 놓기 때문이다 (src/render/district.ts).

import { hash, mat, type Paint, pick, R, ramp, sculpt, steel } from "./kit";
import type { BoneDef, ModelDef } from "./types";

const bones: BoneDef[] = [{ name: "root", pivot: [0, 0, 0] }];
const C = {
  bark: ramp("#3a2a22", "#54402e", "#6e563c", "#8a6e4c"),
  leaf: ramp("#1f4a34", "#2c6a40", "#3f8a4a", "#5aa85a", "#86c86a", "#b4e08a"),
  plate: ramp("#262a38", "#454c5e", "#6c7688", "#98a3b4", "#c6d0dc", "#f2f7fb"),
  glow: ramp("#1d86ad", "#3fc4e2", "#9cecf8", "#e9fdff"),
  warm: ramp("#a8702a", "#e0a84a", "#ffd98a", "#fff6d8"),
  wood: ramp("#5a3e2a", "#7a5a3c", "#9a7850", "#b99a6a"),
  red: ramp("#4a0e1a", "#6e1523", "#96202c", "#c0383c"),
  gold: ramp("#8a6a2a", "#d4ab52", "#edc866", "#fff0b0"),
};
const plate = (lift = 0) => steel({ ramp: C.plate, lift });

// ---- 나무: 굵은 줄기 위에 잎의 덩어리가 층층이 얹힌다. 덩어리마다 위는 밝고 밑은 짙으며, 잎의 얼룩이 박혀 있다
/** 잎: 네 픽셀짜리 얼룩으로 밝기를 흩고, 덩어리의 밑과 그늘진 쪽은 짙게 한다. */
const leaves = (lift = 0): Paint => (t) => {
  const n = hash(Math.floor(t.x / 2) + Math.floor(t.z / 2) * 7, Math.floor(t.y / 2), 3), m = hash(Math.floor(t.x / 5), Math.floor(t.y / 4) + Math.floor(t.z / 5) * 3, 9);
  return pick(C.leaf, 0.42 + lift + 0.24 * t.ny + 0.2 * (t.fy - 0.5) + (n - 0.5) * 0.3 + (m - 0.5) * 0.24 - 0.05 * t.nz);
};
const bark: Paint = (t) => pick(C.bark, 0.5 + 0.12 * t.nx - 0.08 * t.nz + (hash(Math.floor(t.x) + Math.floor(t.z) * 3, Math.floor(t.y / 5), 1) - 0.5) * 0.4);
export const tree: ModelDef = (() => {
  const { boxes, add } = sculpt();
  add("root", [-4.5, 0, -4.5], [4.5, 3, 4.5], bark);
  add("root", [-3.4, 3, -3.4], [3.4, 58, 3.4], bark);
  // 굵은 가지
  add("root", [-2, 40, -2], [2, 64, 2], bark, [0, 0, 34], [0, 40, 0]);
  add("root", [-2, 44, -2], [2, 66, 2], bark, [30, 0, -26], [0, 44, 0]);
  // 잎의 덩어리: 아래의 넓은 것부터 위의 작은 것까지, 조금씩 비켜 얹는다
  add("root", [-34, 52, -30], [30, 78, 32], leaves(-0.06));
  add("root", [-40, 60, -14], [-22, 74, 20], leaves(-0.02));
  add("root", [24, 58, -22], [40, 72, 14], leaves(-0.04));
  add("root", [-18, 56, -40], [16, 70, -26], leaves(-0.05));
  add("root", [-14, 58, 28], [22, 72, 40], leaves(-0.03));
  add("root", [-26, 78, -24], [26, 98, 24], leaves(0.02));
  add("root", [-30, 82, -8], [-20, 92, 14], leaves(0.04));
  add("root", [18, 80, -16], [32, 92, 8], leaves(0.03));
  add("root", [-16, 98, -16], [18, 114, 16], leaves(0.08));
  add("root", [-8, 114, -8], [8, 124, 8], leaves(0.12));
  return { name: "tree", bones, boxes, anims: [], density: 1 };
})();

// ---- 가로등: 가는 쇠 기둥의 끝이 앞으로 꺾이고, 그 밑에 등이 달린다. 기둥에는 기구의 하늘색 줄이 있다
export const lamp: ModelDef = (() => {
  const { boxes, add } = sculpt();
  add("root", [-4, 0, -4], [4, 2.5, 4], plate(-0.12));
  add("root", [-2.6, 2.5, -2.6], [2.6, 7, 2.6], plate(0));
  add("root", [-1.4, 7, -1.4], [1.4, 118, 1.4], plate(-0.04));
  add("root", [-1.7, 30, -1.7], [1.7, 32, 1.7], () => C.glow[2]);
  // 꺾인 팔과 등갓
  add("root", [-1.4, 115, -16], [1.4, 118, 1.4], plate(-0.02));
  add("root", [-4.5, 112.5, -24], [4.5, 116, -8], plate(0.06));
  // 등의 밑면: 불이 켜지는 자리다 (밤에는 화면이 그 위에 빛을 얹는다)
  add("root", [-3.5, 111.5, -23], [3.5, 112.5, -9], () => C.warm[3]);
  return { name: "lamp", bones, boxes, anims: [], density: 1 };
})();

// ---- 벤치: 쇠 다리 위에 널을 깐 앉는 자리와 등받이
export const bench: ModelDef = (() => {
  const { boxes, add } = sculpt();
  const plank: Paint = (t) => pick(C.wood, 0.55 + 0.16 * t.ny + (hash(Math.floor(t.x / 6), Math.floor(t.z) + Math.floor(t.y), 2) - 0.5) * 0.3 + (Math.floor(t.z + 40) % 4 === 0 && t.ny > 0.5 ? -0.3 : 0));
  for (const x of [-19, 19]) {
    add("root", [x - 1.5, 0, -7], [x + 1.5, 12, -5], plate(-0.06));
    add("root", [x - 1.5, 0, 5], [x + 1.5, 24, 7], plate(-0.06));
    add("root", [x - 1.5, 11, -7], [x + 1.5, 13, 7], plate(0));
  }
  add("root", [-24, 13, -8], [24, 15, 6], plank);
  add("root", [-24, 18, 5.5], [24, 22, 7.5], plank);
  add("root", [-24, 23.5, 5.5], [24, 27.5, 7.5], plank);
  return { name: "bench", bones, boxes, anims: [], density: 2 };
})();

// ---- 안내 단말기: 비스듬한 화면이 달린 쇠 기둥. 화면은 하늘색으로 빛나고 기구의 문장이 떠 있다
export const sign: ModelDef = (() => {
  const { boxes, add } = sculpt();
  add("root", [-6, 0, -5], [6, 2, 5], plate(-0.12));
  add("root", [-4, 2, -2.5], [4, 34, 2.5], plate(-0.02));
  add("root", [-4.3, 8, -2.8], [4.3, 9.5, 2.8], () => C.glow[2]);
  // 화면: 짙은 바탕에 하늘색 고리와 가지 셋 (문장), 그 밑에 글줄
  const screen: Paint = (t) => {
    if (t.nz > -0.5) return plate(0.04)(t);
    const dx = t.x, dy = t.y - 43, d = Math.hypot(dx, dy);
    if (Math.abs(d - 4.6) < 0.7) return C.glow[2];
    if (Math.abs(dx) < 0.6 && dy > -3.4 && dy < 3.2) return C.glow[3];
    if (dy > 0 && dy < 3 && Math.abs(Math.abs(dx) - dy) < 0.6) return C.glow[3];
    if (t.y < 37 && t.y > 31 && Math.floor(t.y) % 2 === 0 && Math.abs(dx) < 5 - (Math.floor(t.y) % 3)) return C.glow[1];
    return [16, 28, 44, 255];
  };
  add("root", [-7, 29, -3.6], [7, 50, -1.4], screen, [-14, 0, 0], [0, 30, -2]);
  add("root", [-7.6, 28.4, -1.6], [7.6, 50.6, 0.4], plate(0.08), [-14, 0, 0], [0, 30, -2]);
  return { name: "sign", bones, boxes, anims: [], density: 2 };
})();

// ---- 경계의 표지: 허리 높이의 쇠 말뚝. 머리에 붉은 띠와 기구의 금빛 문장이 있고, 몸에 하늘색 줄이 돈다
export const post: ModelDef = (() => {
  const { boxes, add } = sculpt();
  add("root", [-4, 0, -4], [4, 2, 4], plate(-0.12));
  add("root", [-2.4, 2, -2.4], [2.4, 30, 2.4], plate(-0.03));
  add("root", [-2.7, 12, -2.7], [2.7, 13.5, 2.7], () => C.glow[2]);
  add("root", [-3.2, 24, -3.2], [3.2, 31, 3.2], (t) => {
    if (Math.abs(t.ny) > 0.5) return pick(C.red, 0.6);
    const u = Math.abs(t.nz) > 0.5 ? t.x : t.z, d = Math.hypot(u, t.y - 27.5);
    return Math.abs(d - 2.1) < 0.5 || (Math.abs(u) < 0.45 && Math.abs(t.y - 27.5) < 1.6) ? C.gold[2] : pick(C.red, 0.45 + 0.2 * t.fy);
  });
  add("root", [-1, 31, -1], [1, 33, 1], () => C.glow[3]);
  return { name: "post", bones, boxes, anims: [], density: 2 };
})();
// ---- 생울타리: 네모나게 깎은 떨기나무 한 토막 (두 칸). 이어 심으면 건물의 밑동을 두르는 울타리가 된다
export const hedge: ModelDef = (() => {
  const { boxes, add } = sculpt();
  add("root", [-32, 0, -9], [32, 26, 9], leaves(-0.1));
  add("root", [-30, 24, -7.5], [30, 29, 7.5], leaves(0.02));
  return { name: "hedge", bones, boxes, anims: [], density: 1 };
})();

// ---- 화분: 돌 상자에 둥글게 다듬은 떨기나무
export const planter: ModelDef = (() => {
  const { boxes, add } = sculpt();
  const stone: Paint = (t) => pick(C.plate, 0.52 + 0.14 * t.ny + 0.08 * (t.fy - 0.5) + (hash(Math.floor(t.x / 3) + Math.floor(t.z / 3), Math.floor(t.y / 3), 4) - 0.5) * 0.12);
  add("root", [-16, 0, -16], [16, 14, 16], stone);
  add("root", [-17, 12, -17], [17, 15, 17], stone);
  add("root", [-14, 14.5, -14], [14, 16, 14], () => [58, 44, 34, 255]);
  add("root", [-12, 16, -12], [12, 34, 12], leaves(-0.04));
  add("root", [-9, 32, -9], [9, 42, 9], leaves(0.06));
  return { name: "planter", bones, boxes, anims: [], density: 1 };
})();
void mat;
void R;
