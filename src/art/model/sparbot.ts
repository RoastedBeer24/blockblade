// 훈련 기계 (임시): 위그드라실 훈련장의 대련용 자동 기계. 받아치기와 회피를 익히는 상대다. 정식 적이 정해지면 바뀐다.
// 외바퀴 받침 위에 쇠 몸통, 좁은 눈창이 난 머리, 오른팔에 무딘 훈련용 검. 어깨와 받침에 노랑·검정 경고 띠가 있고, 눈과 칼날은 주황으로 빛난다
// (주인공의 하늘색과 갈린다). 동작의 길이와 닿는 순간은 src/sim/rules.ts의 FOE에서 읽는다.

import { FOE } from "../../sim/rules";
import { act, type Beat, type Pose } from "./arts";
import { mat, on, type Paint, pick, R, ramp, sculpt, steel } from "./kit";
import type { AnimDef, BoneDef, ModelDef } from "./types";

const { boxes, add, pair } = sculpt();
const C = {
  plate: ramp("#1c2030", "#343b50", "#565f78", "#8590a8", "#b8c2d2", "#eef3f8"),
  dark: ramp("#0f1119", "#1b1f2c", "#2a3040", "#3c4458"),
  warn: ramp("#7a4a08", "#c8860e", "#f2b81c", "#ffe27a"),
  glow: ramp("#b83c10", "#f2701f", "#ffae35", "#fff2c0"),
};
const plate = (lift = 0) => steel({ ramp: C.plate, lift }), dark = (lift = 0) => mat(C.dark, { edge: 0.2, lift }), glow: Paint = () => C.glow[2];
/** 노랑과 검정의 빗금 띠. */
const hazard: Paint = (t) => {
  const p = on(t);
  return Math.floor((p.u + p.v) / 1.4) % 2 === 0 ? pick(C.warn, 0.7 + 0.1 * t.ny) : C.dark[1];
};

// ---- 받침: 외바퀴와 치마
add("base", [-1.6, 0, -1.6], [1.6, 3.2, 1.6], dark(-0.1));
add("base", [-0.9, 0.5, -1.9], [0.9, 2.7, 1.9], plate(-0.2));
add("base", [-3.2, 3.0, -3.2], [3.2, 4.4, 3.2], plate(-0.05));
add("base", [-3.3, 3.3, -3.3], [3.3, 3.9, 3.3], hazard);
add("base", [-2.3, 4.4, -2.3], [2.3, 6.2, 2.3], plate(0.02));
add("base", [-1.1, 6.2, -1.1], [1.1, 11.4, 1.1], dark(0.05));
add("base", [-1.5, 8.2, -1.5], [1.5, 9.0, 1.5], plate(0.1));
// ---- 몸통
add("body", [-2.6, 10.8, -2.0], [2.6, 12.6, 2.0], dark(0.02));
add("body", [-4.0, 12.4, -2.7], [4.0, 19.6, 2.7], plate(0));
add("body", [-4.1, 12.9, -2.8], [4.1, 13.7, 2.8], hazard);
add("body", [-3.0, 19.6, -2.0], [3.0, 20.4, 2.0], dark(0.06));
// 가슴의 판과 빛나는 핵, 등의 동력 상자
add("body", [-2.6, 14.6, -3.1], [2.6, 18.8, -2.7], plate(0.1));
add("body", [-0.9, 15.9, -3.3], [0.9, 17.7, -3.05], glow);
add("body", [-2.2, 13.6, 2.7], [2.2, 18.6, 3.9], dark(0.08));
pair("body", [1.0, 14.2, 3.9], [1.7, 18.0, 4.1], glow);
// ---- 머리: 투구와 좁은 눈창, 더듬이
add("head", [-1.2, 20.2, -1.2], [1.2, 21.2, 1.2], dark(0));
add("head", [-2.7, 21.0, -2.6], [2.7, 26.2, 2.6], plate(0.04));
add("head", [-2.9, 25.2, -2.8], [2.9, 26.6, 2.8], dark(0.1));
add("head", [-2.2, 22.6, -2.85], [2.2, 23.9, -2.55], dark(-0.1));
add("head", [-1.9, 22.9, -2.95], [1.9, 23.6, -2.8], glow);
add("head", [1.7, 26.6, 0.6], [2.1, 29.6, 1.0], dark(0.1));
add("head", [1.55, 29.4, 0.45], [2.25, 30.1, 1.15], glow);
// ---- 팔: 어깨의 경고 띠, 굵은 아래팔
pair("armR", [4.0, 16.6, -2.3], [6.7, 20.2, 2.3], plate(0.06));
pair("armR", [4.1, 17.0, -2.4], [6.8, 17.9, 2.4], hazard);
pair("armR", [4.5, 12.6, -1.2], [6.1, 16.8, 1.2], dark(0.06));
pair("foreR", [4.1, 7.2, -1.5], [6.5, 12.8, 1.5], plate(0.02));
pair("foreR", [4.0, 9.6, -1.6], [6.6, 10.4, 1.6], dark(0.1));
pair("foreR", [4.5, 6.2, -1.1], [6.1, 7.4, 1.1], dark(0));
// ---- 훈련용 검: 손잡이, 네모난 코등이, 무딘 날과 가장자리의 주황 빛
add("blade", [4.9, 6.3, -0.6], [5.7, 7.1, 1.6], dark(0.12));
add("blade", [4.3, 5.9, -1.4], [6.3, 7.5, -0.6], plate(0.08));
add("blade", [4.75, 6.0, -17.5], [5.85, 7.4, -1.4], plate(-0.12));
add("blade", [5.1, 7.4, -17.0], [5.5, 7.62, -1.6], glow);
add("blade", [5.1, 5.78, -17.0], [5.5, 6.0, -1.6], glow);
add("blade", [4.9, 6.2, -18.3], [5.7, 7.2, -17.5], dark(0.1));

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 6, 0] },
  { name: "base", parent: "tumble", pivot: [0, 3, 0] },
  { name: "body", parent: "tumble", pivot: [0, 11.4, 0] },
  { name: "head", parent: "body", pivot: [0, 20.4, 0] },
  { name: "armR", parent: "body", pivot: [5.3, 18.6, 0] },
  { name: "armL", parent: "body", pivot: [-5.3, 18.6, 0] },
  { name: "foreR", parent: "armR", pivot: [5.3, 12.8, 0] },
  { name: "foreL", parent: "armL", pivot: [-5.3, 12.8, 0] },
  { name: "blade", parent: "foreR", pivot: [5.3, 6.8, 0] },
];

// ---- 동작. 뼈의 약속은 주인공과 같다 (arts.ts의 머리말)
const A = (name: string, len: number, loop: AnimDef["loop"], beats: Beat[]) => act(name, len, loop, beats, 12, { plant: false });
/** 싸울 채비: 몸을 조금 숙이고 검을 앞·아래로 든다. */
const READY: Pose = { tumble: [-6, 0, 0], body: [-4, -14, 0], head: [6, 12, 0], armR: [16, -12, 14], foreR: [36, 0, 0], blade: [-40, 0, 0], armL: [20, 0, -14], foreL: [44, 0, 0] };
const SLEEP: Pose = { tumble: [0, 0, 0], body: [-8, 0, 0], head: [26, 0, 0], armR: [0, 0, 6], foreR: [6, 0, 0], blade: [-84, 0, 0], armL: [0, 0, -6], foreL: [6, 0, 0] };
const [a0, a1] = FOE.attacks;
const anims: AnimDef[] = [
  A("idle", 60, "loop", [{ at: 0, pose: SLEEP }, { at: 30, pose: { ...SLEEP, body: [-10, 0, 0], head: [29, 0, 0] }, ease: "io" }, { at: 60, pose: SLEEP, ease: "io" }]),
  // 다가올 때: 바퀴로 구르며 몸이 좌우로 조금 기운다
  A("move", 24, "loop", [
    { at: 0, pose: { ...READY, tumble: [-10, 0, 4] } },
    { at: 12, pose: { ...READY, tumble: [-10, 0, -4], armR: [20, -12, 14], armL: [24, 0, -14] }, ease: "io" },
    { at: 24, pose: { ...READY, tumble: [-10, 0, 4] }, ease: "io" },
  ]),
  // 가로로 휘두르기: 오른쪽 뒤로 크게 당겼다가(신호가 뜨는 때) 잠깐 버티고, 왼쪽으로 휩쓴다
  A("attack1", a0.len, "hold", [
    { at: 0, pose: READY },
    { at: a0.cue, pose: { tumble: [4, -16, 0], body: [4, -52, 0], head: [-2, 60, 0], armR: [92, -78, 0], foreR: [30, 0, 0], blade: [-70, 0, 0], armL: [40, 30, -10], foreL: [60, 0, 0] } },
    { at: a0.wind - 3, pose: { tumble: [6, -20, 0], body: [6, -60, 0], head: [-4, 70, 0], armR: [94, -86, 0], foreR: [36, 0, 0], blade: [-66, 0, 0], armL: [46, 34, -10] } },
    { at: a0.wind, pose: { tumble: [-10, 4, 0], body: [-10, 8, 0], head: [6, -8, 0], armR: [86, -2, 0], foreR: [2, 0, 0], blade: [-86, 0, 0], armL: [-10, 0, -34], foreL: [20, 0, 0] }, ease: "in" },
    { at: a0.wind + 2, pose: { tumble: [-8, 20, 0], body: [-8, 46, 0], head: [4, -50, 0], armR: [84, 74, 0], foreR: [8, 0, 0], blade: [-82, 0, 0], armL: [-24, 0, -44] }, ease: "lin" },
    { at: a0.wind + 12, pose: { tumble: [-6, 22, 0], body: [-8, 50, 0], head: [6, -52, 0], armR: [70, 80, 0], foreR: [14, 0, 0], blade: [-78, 0, 0], armL: [-20, 0, -40] }, ease: "io" },
    { at: a0.len, pose: READY, ease: "io" },
  ]),
  // 내려치기: 검을 머리 위로 높이 치켜들고 몸을 젖혀 오래 버티다가, 온몸으로 내리친다
  A("attack2", a1.len, "hold", [
    { at: 0, pose: READY },
    { at: a1.cue, pose: { tumble: [12, 0, 0], body: [16, -8, 0], head: [-14, 8, 0], armR: [176, 6, 0], foreR: [30, 0, 0], blade: [-56, 0, 0], armL: [150, -14, 0], foreL: [50, 0, 0] } },
    { at: a1.wind - 3, pose: { tumble: [16, 0, 0], body: [22, -10, 0], head: [-18, 10, 0], armR: [184, 6, 0], foreR: [40, 0, 0], blade: [-48, 0, 0], armL: [160, -14, 0], foreL: [56, 0, 0] } },
    { at: a1.wind, pose: { tumble: [-16, 0, 0], body: [-34, 4, 0], head: [24, -4, 0], armR: [54, 8, 0], foreR: [4, 0, 0], blade: [-64, 0, 0], armL: [40, -14, 0], foreL: [20, 0, 0] }, ease: "in" },
    { at: a1.wind + 2, pose: { tumble: [-18, 0, 0], body: [-40, 4, 0], head: [28, -4, 0], armR: [46, 8, 0], foreR: [4, 0, 0], blade: [-62, 0, 0], armL: [34, -14, 0] } },
    { at: a1.wind + 16, pose: { tumble: [-14, 0, 0], body: [-34, 4, 0], head: [24, -4, 0], armR: [50, 8, 0], foreR: [6, 0, 0], blade: [-64, 0, 0], armL: [36, -14, 0] }, ease: "io" },
    { at: a1.len, pose: READY, ease: "io" },
  ]),
  // 맞고 휘청: 뒤로 젖혀졌다가 돌아온다
  A("hurt", FOE.hurt, "hold", [
    { at: 0, pose: READY },
    { at: 3, pose: { tumble: [18, 0, 6], body: [16, 14, 0], head: [-22, -10, 0], armR: [40, -30, 40], foreR: [30, 0, 0], blade: [-40, 0, 0], armL: [30, 0, -44], foreL: [30, 0, 0] } },
    { at: FOE.hurt, pose: READY, ease: "io" },
  ]),
  // 받아치기에 당해 멈춤: 검이 튕겨 올라간 채 몸이 기울어 흔들린다
  A("stun", 36, "loop", [
    { at: 0, pose: { tumble: [12, 0, 10], body: [10, 20, 0], head: [22, 0, 16], armR: [150, -50, 30], foreR: [20, 0, 0], blade: [-30, 0, 0], armL: [10, 0, -30], foreL: [10, 0, 0] } },
    { at: 18, pose: { tumble: [10, 0, -8], body: [12, 14, 0], head: [26, 0, -14], armR: [140, -44, 34], foreR: [26, 0, 0], blade: [-36, 0, 0], armL: [6, 0, -24], foreL: [14, 0, 0] }, ease: "io" },
    { at: 36, pose: { tumble: [12, 0, 10], body: [10, 20, 0], head: [22, 0, 16], armR: [150, -50, 30], foreR: [20, 0, 0], blade: [-30, 0, 0], armL: [10, 0, -30], foreL: [10, 0, 0] }, ease: "io" },
  ]),
  // 흐트러짐: 강인도가 다해 무너져 앉는다. 고개와 두 팔이 늘어지고, 몸이 힘없이 흔들린다
  A("broken", 44, "loop", [
    { at: 0, pose: { tumble: [-20, 0, 8], body: [-34, 10, 6], head: [40, 0, 18], armR: [30, 0, 22], foreR: [10, 0, 0], blade: [-88, 0, 0], armL: [34, 0, -22], foreL: [10, 0, 0] } },
    { at: 22, pose: { tumble: [-22, 0, -6], body: [-38, 4, -4], head: [44, 0, -14], armR: [36, 0, 18], foreR: [14, 0, 0], blade: [-86, 0, 0], armL: [28, 0, -26], foreL: [14, 0, 0] }, ease: "io" },
    { at: 44, pose: { tumble: [-20, 0, 8], body: [-34, 10, 6], head: [40, 0, 18], armR: [30, 0, 22], foreR: [10, 0, 0], blade: [-88, 0, 0], armL: [34, 0, -22], foreL: [10, 0, 0] }, ease: "io" },
  ]),
  // 쓰러짐: 뒤로 넘어가 눕는다
  A("down", 22, "hold", [
    { at: 0, pose: READY },
    { at: 6, pose: { tumble: [34, 0, 8], body: [20, 10, 0], head: [-26, 0, 0], armR: [60, -30, 50], foreR: [30, 0, 0], blade: [-50, 0, 0], armL: [50, 0, -50], foreL: [30, 0, 0] }, ease: "in" },
    { at: 14, pose: { tumble: [88, 0, 4], body: [4, 6, 0], head: [-10, 20, 0], armR: [10, 0, 70], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [10, 0, -66], foreL: [10, 0, 0] }, ease: "in" },
    { at: 17, pose: { tumble: [84, 0, 4], body: [2, 6, 0], head: [-6, 20, 0], armR: [6, 0, 74], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [6, 0, -70], foreL: [10, 0, 0] } },
    { at: 22, pose: { tumble: [88, 0, 4], body: [4, 6, 0], head: [-10, 20, 0], armR: [10, 0, 70], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [10, 0, -66], foreL: [10, 0, 0] } },
  ]),
  // 다시 켜짐: 몸을 일으켜 잠든 자세로 선다
  A("rise", FOE.rise, "hold", [
    { at: 0, pose: { tumble: [88, 0, 4], body: [4, 6, 0], head: [-10, 20, 0], armR: [10, 0, 70], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [10, 0, -66], foreL: [10, 0, 0] } },
    { at: FOE.rise - 8, pose: { tumble: [-8, 0, 0], body: [-14, 0, 0], head: [30, 0, 0], armR: [10, 0, 12], foreR: [20, 0, 0], blade: [-84, 0, 0], armL: [10, 0, -12], foreL: [20, 0, 0] }, ease: "io" },
    { at: FOE.rise, pose: SLEEP, ease: "io" },
  ]),
];
// 누운 몸이 바닥에 놓이도록 몸을 낮춘다 (tumble의 축이 받침 위에 있어서 그대로 돌리면 뜬다)
const lie = (a: AnimDef, keys: [number, number][]): AnimDef => ({ ...a, tracks: { ...a.tracks, tumble: { ...a.tracks.tumble, pos: keys.map(([t, y]) => [t / 30, 0, y, 0]) } } });
anims[7] = lie(anims[7], [[0, 0], [6, -1], [14, -3.4], [22, -3.4]]);
anims[8] = lie(anims[8], [[0, -3.4], [FOE.rise - 8, 0], [FOE.rise, 0]]);

export const sparbot: ModelDef = { name: "sparbot", bones, boxes, anims, density: 3 };
