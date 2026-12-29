// alles(앞선 게임)의 src/art/fx/dust-puff.ts를 그대로 가져왔다.
// 발밑의 흙먼지: 뛰어오를 때, 내려설 때, 구를 때 좌우로 작게 일었다가 가라앉는다.

import { hex, mix, Rng, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Dust puff",
  desc: "A small puff of dust kicked up at the feet: a few soft balls roll out to both sides along the floor, swell, and thin out.",
  size: [64, 28],
  origin: [32, 22],
  duration: 0.5,
  loop: false,
  fps: 30,
  options: { seed: 1, power: 1 },
};

interface Opts {
  seed: number;
  /** 1이면 가벼운 발걸음, 2면 높은 데서 떨어진 착지. */
  power: number;
}

const LIGHT = hex("#cdbb93"), DARK = hex("#7d6b52");

export function draw(p: Painter, t: number, o: Opts): void {
  const R = new Rng(o.seed * 31 + 7), k = t / meta.duration, n = Math.round(6 * o.power);
  for (let i = 0; i < n; i++) {
    const dir = i % 2 ? 1 : -1, v = R.range(26, 54) * (0.7 + 0.3 * o.power), size = R.range(1.6, 2.8) * (0.8 + 0.2 * o.power), rise = R.range(4, 12), tone = R.next();
    // 처음에 빠르게 퍼지고 곧 느려진다
    const ease = 1 - (1 - k) ** 2.4, x = dir * (2 + v * 0.42 * ease), y = -1 - rise * ease * 0.6 - size * 0.5;
    const r = size * (0.7 + 0.6 * ease) * (k > 0.6 ? 1 - (k - 0.6) * 1.6 : 1);
    if (r < 0.6) continue;
    const a = k < 0.5 ? 0.85 : k < 0.75 ? 0.6 : 0.34;
    p.disc(x, y, r, mix(DARK, LIGHT, 0.35 + tone * 0.5), a);
    if (r > 1.6) p.disc(x - r * 0.3, y - r * 0.3, r * 0.45, LIGHT, a * 0.8);
  }
}
