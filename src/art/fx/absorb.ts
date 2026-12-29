// 속성흔을 흡수하는 순간: 알갱이들이 몸으로 빨려 들고, 고리가 위로 훑어 오르며 번쩍인다.
// tone은 속성의 색.

import { hex, mix, Rng, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Element absorb",
  desc: "Motes of an element streak into the body, and two rings sweep up it and fade.",
  size: [80, 96],
  origin: [40, 76],
  duration: 0.6,
  loop: false,
  fps: 30,
  options: { seed: 1, hot: "#ffffff", mid: "#8cecff", deep: "#2b6a9c" },
};

export function draw(p: Painter, t: number, o: { seed: number; hot: string; mid: string; deep: string }): void {
  const k = t / meta.duration, R = new Rng(o.seed * 11 + 2), HOT = hex(o.hot), MID = hex(o.mid), DEEP = hex(o.deep);
  // 빨려 드는 알갱이
  for (let i = 0; i < 14; i++) {
    const a = R.range(0, Math.PI * 2), far = R.range(22, 38), late = R.range(0, 0.25), q = (k - late) / 0.4;
    if (q < 0 || q > 1) continue;
    const e = q * q, r = far * (1 - e), x = Math.cos(a) * r, y = -26 + Math.sin(a) * r * 0.8;
    p.line(x, y, Math.cos(a) * (r + 5), -26 + Math.sin(a) * (r + 5) * 0.8, (u: number) => mix(HOT, DEEP, u), (u: number) => 1 - u);
    p.px(x, y, WHITE);
  }
  // 훑어 오르는 고리 둘
  for (const d of [0, 0.18]) {
    const q = (k - 0.2 - d) / 0.5;
    if (q < 0 || q > 1) continue;
    const y = -4 - q * 46, rx = 15 - q * 4;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, front = Math.sin(a) > 0;
      p.dot(Math.cos(a) * rx, y + Math.sin(a) * 4, front ? mix(HOT, MID, q) : DEEP, (front ? 1 : 0.5) * (1 - q));
    }
    p.glow(0, y, 16, MID, 0.4 * (1 - q));
  }
  if (k < 0.3) p.glow(0, -26, 26, MID, 0.7 * (1 - k / 0.3));
}
