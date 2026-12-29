// 곧 휘두른다는 신호: 눈창에서 네 갈래의 빛이 번쩍이고 고리가 조여든다. 받아칠 때를 알린다.
// heavy면 붉고 크다 (준비가 길고 아픈 공격).

import { hex, mix, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Attack cue",
  desc: "A warning glint: a four-point star flashes and a ring closes in on it, then both wink out.",
  size: [72, 72],
  origin: [36, 36],
  duration: 0.42,
  loop: false,
  fps: 30,
  options: { heavy: 0 },
};
const AMBER = hex("#ffae35"), GOLD = hex("#ffe27a"), RED = hex("#ff4a3a"), ROSE = hex("#ffb0a0");

export function draw(p: Painter, t: number, o: { heavy: number }): void {
  const k = t / meta.duration, hot = o.heavy ? ROSE : GOLD, base = o.heavy ? RED : AMBER, size = o.heavy ? 1.25 : 1;
  // 별: 처음에 크게 번쩍이고 줄어든다
  const L = (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8) * 22 * size;
  for (const [dx, dy, s] of [[0, -1, 1], [0, 1, 1], [1, 0, 0.7], [-1, 0, 0.7]] as const) p.line(0, 0, dx * L * s, dy * L * s, (u) => (u < 0.45 ? WHITE : mix(hot, base, (u - 0.45) / 0.55)), (u) => 1 - u * 0.6);
  for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p.line(0, 0, dx * L * 0.3, dy * L * 0.3, hot, 0.9);
  if (L > 4) p.poly([[0, -3], [3, 0], [0, 3], [-3, 0]], WHITE);
  p.glow(0, 0, 8 + L, base, 0.9 * (1 - k));
  // 조여드는 고리
  if (k < 0.75) {
    const r = (30 - 22 * (k / 0.75) ** 0.7) * size;
    p.ring(0, 0, r, 1.6, mix(hot, base, k), 0.4 + 0.6 * (k / 0.75));
  }
}
