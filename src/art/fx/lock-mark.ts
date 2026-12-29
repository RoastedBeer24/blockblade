// 고정한 표적의 표시: 네 귀퉁이의 꺾쇠가 천천히 조였다 풀리고, 가운데에 작은 마름모가 뜬다. 되풀이된다.

import { hex, mix, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Lock mark",
  desc: "A target lock: four corner brackets breathe in and out around a small diamond, with a slow turning tick ring.",
  size: [64, 64],
  origin: [32, 32],
  duration: 1.2,
  loop: true,
  fps: 30,
  options: {},
};
const GOLD = hex("#ffd36a"), HOT = hex("#fff6d0"), DIM = hex("#1a1420");

export function draw(p: Painter, t: number): void {
  const k = t / meta.duration, breathe = 0.5 - 0.5 * Math.cos(k * Math.PI * 2), r = 16 + breathe * 3, arm = 8;
  // 꺾쇠 넷: 두 줄 굵기에 어두운 테두리를 둘러 어떤 바탕에서도 보인다
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = sx * r, y = sy * r;
    for (const o of [-1, 2]) (p.line(x + sx * o, y + sy * o, x + sx * o - sx * (arm + 1), y + sy * o, DIM), p.line(x + sx * o, y + sy * o, x + sx * o, y + sy * o - sy * (arm + 1), DIM));
    for (const o of [0, 1]) (p.line(x + sx * o, y + sy * o, x + sx * o - sx * arm, y + sy * o, (u) => mix(HOT, GOLD, u)), p.line(x + sx * o, y + sy * o, x + sx * o, y + sy * o - sy * arm, (u) => mix(HOT, GOLD, u)));
    p.light(x, y, GOLD, 0.6);
  }
  // 가운데의 마름모
  p.poly([[0, -3], [3, 0], [0, 3], [-3, 0]], GOLD);
  p.px(0, 0, WHITE);
  p.px(-1, -1, HOT);
  p.glow(0, 0, 7, GOLD, 0.35 + breathe * 0.25);
  // 둘레를 도는 눈금
  for (let i = 0; i < 4; i++) {
    const a = k * Math.PI * 0.5 + (i * Math.PI) / 2 + Math.PI / 4;
    p.dot(Math.cos(a) * 9, Math.sin(a) * 9, HOT, 0.9);
  }
}
