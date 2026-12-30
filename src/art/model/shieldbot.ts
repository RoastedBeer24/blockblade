// 방패 기계 (임시): 훈련 기계의 무거운 꼴. 느리고 단단하다. 몸 앞에 큰 방패를 세우고, 오른팔에 짧고 굵은 곤봉을 든다.
// 몸통과 어깨가 훈련 기계보다 두껍고, 판의 색이 청동빛이라 멀리서도 갈린다. 눈과 방패의 핵은 같은 주황으로 빛난다.
// 방패는 몸에 달린 뼈(shield) 하나다: 자세마다 그 뼈를 돌려 앞을 막거나 옆으로 젖힌다. 왼팔은 방패의 뒤를 받치는 시늉만 한다.
// 동작의 길이와 닿는 순간은 src/sim/rules.ts의 SORTS.shield에서 읽는다.

import { FOE, SORTS } from "../../sim/rules";
import { act, type Beat, type Pose } from "./arts";
import { mat, on, type Paint, pick, R, ramp, sculpt, steel } from "./kit";
import type { AnimDef, BoneDef, ModelDef } from "./types";

const { boxes, add, pair } = sculpt();
const C = {
  plate: ramp("#231c14", "#43382a", "#6e5d42", "#9c8760", "#c9b78c", "#f2e8c8"),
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
// 두꺼운 가슴 판과 허리의 덧판
add("body", [-4.6, 15.4, -3.2], [4.6, 19.9, -2.4], plate(0.08));
add("body", [-4.4, 12.2, -3.0], [4.4, 13.4, 3.0], dark(0.04));
// ---- 방패: 몸 앞의 왼쪽을 가리는 큰 판. 가장자리에 경고 띠, 가운데에 빛나는 핵
add("shield", [-6.4, 6.6, -6.2], [1.4, 21.6, -5.2], plate(-0.05));
add("shield", [-6.6, 6.4, -6.3], [1.6, 7.6, -5.1], hazard);
add("shield", [-6.6, 20.6, -6.3], [1.6, 21.8, -5.1], hazard);
add("shield", [-6.7, 7.6, -6.25], [-5.9, 20.6, -5.15], dark(0.08));
add("shield", [0.9, 7.6, -6.25], [1.7, 20.6, -5.15], dark(0.08));
add("shield", [-3.7, 12.6, -6.6], [-1.3, 15.6, -6.2], dark(0.1));
add("shield", [-3.2, 13.1, -6.8], [-1.8, 15.1, -6.5], glow);
add("shield", [-3.0, 10.0, -5.2], [-2.0, 18.0, -4.4], dark(0));
// ---- 머리: 투구와 좁은 눈창, 더듬이
add("head", [-1.2, 20.2, -1.2], [1.2, 21.2, 1.2], dark(0));
add("head", [-2.7, 21.0, -2.6], [2.7, 26.2, 2.6], plate(0.04));
add("head", [-2.9, 25.2, -2.8], [2.9, 26.6, 2.8], dark(0.1));
add("head", [-2.2, 22.6, -2.85], [2.2, 23.9, -2.55], dark(-0.1));
add("head", [-1.9, 22.9, -2.95], [1.9, 23.6, -2.8], glow);
add("head", [1.7, 26.6, 0.6], [2.1, 29.6, 1.0], dark(0.1));
add("head", [1.55, 29.4, 0.45], [2.25, 30.1, 1.15], glow);
// ---- 팔: 어깨의 경고 띠, 굵은 아래팔
pair("armR", [3.9, 16.2, -2.8], [7.4, 21.0, 2.8], plate(0.06));
pair("armR", [4.1, 17.0, -2.4], [6.8, 17.9, 2.4], hazard);
pair("armR", [4.5, 12.6, -1.2], [6.1, 16.8, 1.2], dark(0.06));
pair("foreR", [4.1, 7.2, -1.5], [6.5, 12.8, 1.5], plate(0.02));
pair("foreR", [4.0, 9.6, -1.6], [6.6, 10.4, 1.6], dark(0.1));
pair("foreR", [4.5, 6.2, -1.1], [6.1, 7.4, 1.1], dark(0));
// ---- 곤봉: 짧은 자루와 굵은 머리. 머리의 둘레에 주황 빛의 띠
add("blade", [4.8, 6.2, -5.0], [5.8, 7.2, 1.6], dark(0.12));
add("blade", [4.2, 5.6, -11.4], [6.4, 7.8, -5.0], plate(-0.1));
add("blade", [4.0, 5.4, -10.6], [6.6, 8.0, -9.6], glow);
add("blade", [4.0, 5.4, -7.0], [6.6, 8.0, -6.0], glow);
add("blade", [4.5, 5.9, -12.0], [6.1, 7.5, -11.4], dark(0.1));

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
  { name: "shield", parent: "body", pivot: [-2.5, 14, 0] },
];

// ---- 동작. 뼈의 약속은 주인공과 같다 (arts.ts의 머리말)
const A = (name: string, len: number, loop: AnimDef["loop"], beats: Beat[]) => act(name, len, loop, beats, 12, { plant: false });
/** 싸울 채비: 몸을 조금 숙이고 검을 앞·아래로 든다. */
const READY: Pose = { tumble: [-6, 0, 0], body: [-4, 10, 0], head: [6, -8, 0], armR: [10, -16, 16], foreR: [40, 0, 0], blade: [-40, 0, 0], armL: [56, -18, -6], foreL: [70, 0, 0], shield: [0, -8, 0] };
const SLEEP: Pose = { tumble: [0, 0, 0], body: [-8, 0, 0], head: [26, 0, 0], armR: [0, 0, 6], foreR: [6, 0, 0], blade: [-84, 0, 0], armL: [40, -18, -6], foreL: [60, 0, 0], shield: [8, 0, 0] };
const [a0, a1] = SORTS.shield.attacks;
const anims: AnimDef[] = [
  A("idle", 60, "loop", [{ at: 0, pose: SLEEP }, { at: 30, pose: { ...SLEEP, body: [-10, 0, 0], head: [29, 0, 0] }, ease: "io" }, { at: 60, pose: SLEEP, ease: "io" }]),
  // 다가올 때: 바퀴로 구르며 몸이 좌우로 조금 기운다
  A("move", 24, "loop", [
    { at: 0, pose: { ...READY, tumble: [-10, 0, 4] } },
    { at: 12, pose: { ...READY, tumble: [-10, 0, -4], armR: [20, -12, 14], armL: [24, 0, -14] }, ease: "io" },
    { at: 24, pose: { ...READY, tumble: [-10, 0, 4] }, ease: "io" },
  ]),
  // 방패로 밀치기: 방패를 몸에 바짝 당기며 웅크렸다가(신호가 뜨는 때), 온몸으로 앞으로 밀어 친다
  A("attack1", a0.len, "hold", [
    { at: 0, pose: READY },
    { at: a0.cue, pose: { tumble: [10, 0, 0], body: [8, 18, 0], head: [-4, -16, 0], armR: [-10, -10, 20], foreR: [50, 0, 0], blade: [-30, 0, 0], armL: [40, -24, -6], foreL: [96, 0, 0], shield: [10, -6, 0] } },
    { at: a0.wind - 3, pose: { tumble: [14, 0, 0], body: [10, 22, 0], head: [-6, -20, 0], armR: [-16, -10, 22], foreR: [56, 0, 0], blade: [-26, 0, 0], armL: [36, -24, -6], foreL: [104, 0, 0], shield: [14, -6, 0] } },
    { at: a0.wind, pose: { tumble: [-22, 0, 0], body: [-18, -6, 0], head: [20, 6, 0], armR: [30, -10, 20], foreR: [30, 0, 0], blade: [-50, 0, 0], armL: [84, -10, -4], foreL: [30, 0, 0], shield: [-20, 6, 0] }, ease: "in" },
    { at: a0.wind + 3, pose: { tumble: [-24, 0, 0], body: [-20, -8, 0], head: [22, 8, 0], armR: [34, -10, 20], foreR: [28, 0, 0], blade: [-52, 0, 0], armL: [88, -10, -4], foreL: [26, 0, 0], shield: [-24, 8, 0] }, ease: "lin" },
    { at: a0.wind + 12, pose: { tumble: [-14, 0, 0], body: [-10, 2, 0], head: [12, -2, 0], armR: [20, -14, 18], foreR: [36, 0, 0], blade: [-44, 0, 0], armL: [66, -16, -6], foreL: [56, 0, 0], shield: [-8, 0, 0] }, ease: "io" },
    { at: a0.len, pose: READY, ease: "io" },
  ]),
  // 내려치기: 방패를 왼쪽으로 젖혀 몸을 열고, 곤봉을 머리 위로 치켜들어 오래 버티다가 온몸으로 내리친다
  A("attack2", a1.len, "hold", [
    { at: 0, pose: READY },
    { at: a1.cue, pose: { tumble: [12, 0, 0], body: [16, -8, 0], head: [-14, 8, 0], armR: [176, 6, 0], foreR: [30, 0, 0], blade: [-56, 0, 0], armL: [50, 30, -20], foreL: [60, 0, 0], shield: [0, 62, 0] } },
    { at: a1.wind - 3, pose: { tumble: [16, 0, 0], body: [22, -10, 0], head: [-18, 10, 0], armR: [184, 6, 0], foreR: [40, 0, 0], blade: [-48, 0, 0], armL: [50, 34, -20], foreL: [60, 0, 0], shield: [0, 70, 0] } },
    { at: a1.wind, pose: { tumble: [-16, 0, 0], body: [-34, 4, 0], head: [24, -4, 0], armR: [54, 8, 0], foreR: [4, 0, 0], blade: [-64, 0, 0], armL: [40, 20, -16], foreL: [50, 0, 0], shield: [-10, 50, 0] }, ease: "in" },
    { at: a1.wind + 2, pose: { tumble: [-18, 0, 0], body: [-40, 4, 0], head: [28, -4, 0], armR: [46, 8, 0], foreR: [4, 0, 0], blade: [-62, 0, 0], armL: [38, 20, -16], shield: [-12, 48, 0] } },
    { at: a1.wind + 16, pose: { tumble: [-14, 0, 0], body: [-34, 4, 0], head: [24, -4, 0], armR: [50, 8, 0], foreR: [6, 0, 0], blade: [-64, 0, 0], armL: [40, 16, -14], shield: [-8, 40, 0] }, ease: "io" },
    { at: a1.len, pose: READY, ease: "io" },
  ]),
  // 맞고 휘청: 뒤로 젖혀졌다가 돌아온다
  A("hurt", FOE.hurt, "hold", [
    { at: 0, pose: READY },
    { at: 3, pose: { tumble: [18, 0, 6], body: [16, 14, 0], head: [-22, -10, 0], armR: [40, -30, 40], foreR: [30, 0, 0], blade: [-40, 0, 0], armL: [30, 0, -44], foreL: [30, 0, 0], shield: [16, 30, 8] } },
    { at: FOE.hurt, pose: READY, ease: "io" },
  ]),
  // 받아치기에 당해 멈춤: 검이 튕겨 올라간 채 몸이 기울어 흔들린다
  A("stun", 36, "loop", [
    { at: 0, pose: { tumble: [12, 0, 10], body: [10, 20, 0], head: [22, 0, 16], armR: [150, -50, 30], foreR: [20, 0, 0], blade: [-30, 0, 0], armL: [10, 0, -30], foreL: [10, 0, 0], shield: [20, 46, 10] } },
    { at: 18, pose: { tumble: [10, 0, -8], body: [12, 14, 0], head: [26, 0, -14], armR: [140, -44, 34], foreR: [26, 0, 0], blade: [-36, 0, 0], armL: [6, 0, -24], foreL: [14, 0, 0], shield: [24, 40, 6] }, ease: "io" },
    { at: 36, pose: { tumble: [12, 0, 10], body: [10, 20, 0], head: [22, 0, 16], armR: [150, -50, 30], foreR: [20, 0, 0], blade: [-30, 0, 0], armL: [10, 0, -30], foreL: [10, 0, 0], shield: [20, 46, 10] }, ease: "io" },
  ]),
  // 흐트러짐: 강인도가 다해 무너져 앉는다. 고개와 두 팔이 늘어지고, 몸이 힘없이 흔들린다
  A("broken", 44, "loop", [
    { at: 0, pose: { tumble: [-20, 0, 8], body: [-34, 10, 6], head: [40, 0, 18], armR: [30, 0, 22], foreR: [10, 0, 0], blade: [-88, 0, 0], armL: [34, 0, -22], foreL: [10, 0, 0], shield: [30, 20, 12] } },
    { at: 22, pose: { tumble: [-22, 0, -6], body: [-38, 4, -4], head: [44, 0, -14], armR: [36, 0, 18], foreR: [14, 0, 0], blade: [-86, 0, 0], armL: [28, 0, -26], foreL: [14, 0, 0], shield: [34, 16, 8] }, ease: "io" },
    { at: 44, pose: { tumble: [-20, 0, 8], body: [-34, 10, 6], head: [40, 0, 18], armR: [30, 0, 22], foreR: [10, 0, 0], blade: [-88, 0, 0], armL: [34, 0, -22], foreL: [10, 0, 0], shield: [30, 20, 12] }, ease: "io" },
  ]),
  // 쓰러짐: 뒤로 넘어가 눕는다
  A("down", 22, "hold", [
    { at: 0, pose: READY },
    { at: 6, pose: { tumble: [34, 0, 8], body: [20, 10, 0], head: [-26, 0, 0], armR: [60, -30, 50], foreR: [30, 0, 0], blade: [-50, 0, 0], armL: [50, 0, -50], foreL: [30, 0, 0], shield: [20, 40, 10] }, ease: "in" },
    { at: 14, pose: { tumble: [88, 0, 4], body: [4, 6, 0], head: [-10, 20, 0], armR: [10, 0, 70], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [10, 0, -66], foreL: [10, 0, 0], shield: [6, 60, 0] }, ease: "in" },
    { at: 17, pose: { tumble: [84, 0, 4], body: [2, 6, 0], head: [-6, 20, 0], armR: [6, 0, 74], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [6, 0, -70], foreL: [10, 0, 0], shield: [6, 60, 0] } },
    { at: 22, pose: { tumble: [88, 0, 4], body: [4, 6, 0], head: [-10, 20, 0], armR: [10, 0, 70], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [10, 0, -66], foreL: [10, 0, 0], shield: [6, 60, 0] } },
  ]),
  // 다시 켜짐: 몸을 일으켜 잠든 자세로 선다
  A("rise", FOE.rise, "hold", [
    { at: 0, pose: { tumble: [88, 0, 4], body: [4, 6, 0], head: [-10, 20, 0], armR: [10, 0, 70], foreR: [10, 0, 0], blade: [-86, 0, 0], armL: [10, 0, -66], foreL: [10, 0, 0], shield: [6, 60, 0] } },
    { at: FOE.rise - 8, pose: { tumble: [-8, 0, 0], body: [-14, 0, 0], head: [30, 0, 0], armR: [10, 0, 12], foreR: [20, 0, 0], blade: [-84, 0, 0], armL: [10, 0, -12], foreL: [20, 0, 0] }, ease: "io" },
    { at: FOE.rise, pose: SLEEP, ease: "io" },
  ]),
];
// 누운 몸이 바닥에 놓이도록 몸을 낮춘다 (tumble의 축이 받침 위에 있어서 그대로 돌리면 뜬다)
const lie = (a: AnimDef, keys: [number, number][]): AnimDef => ({ ...a, tracks: { ...a.tracks, tumble: { ...a.tracks.tumble, pos: keys.map(([t, y]) => [t / 30, 0, y, 0]) } } });
anims[7] = lie(anims[7], [[0, 0], [6, -1], [14, -3.4], [22, -3.4]]);
anims[8] = lie(anims[8], [[0, -3.4], [FOE.rise - 8, 0], [FOE.rise, 0]]);

export const shieldbot: ModelDef = { name: "shieldbot", bones, boxes, anims, density: 3 };
