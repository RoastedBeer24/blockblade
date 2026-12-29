// 바닥에서 솟구치는 빛의 기둥: 바닥에 고리가 퍼지고, 흰 심이 위로 치솟았다가 가늘어지며 조각으로 흩어진다.
// 프로이엑티오가 앞으로 줄지어 터질 때 쓴다. big이면 마지막의 큰 폭발이다 (더 굵고 높다).

import { hex, mix, rand, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Eruption",
  desc: "A pillar of light bursts from the floor: a ring spreads on the ground, a white core shoots up, thins and breaks into rising shards.",
  size: [120, 220],
  origin: [60, 204],
  duration: 0.6,
  loop: false,
  fps: 30,
  options: { hot: "#ffffff", mid: "#8cecff", deep: "#2b6a9c", big: 0, seed: 1 },
};

export function draw(p: Painter, t: number, o: { hot: string; mid: string; deep: string; big: number; seed: number }): void {
  const k = Math.min(1, t / meta.duration), HOT = hex(o.hot) || WHITE, MID = hex(o.mid), DEEP = hex(o.deep), big = o.big ? 1.5 : 1;
  // 솟는 높이와 굵기: 빠르게 치솟고 천천히 가늘어진다
  const rise = 1 - (1 - Math.min(1, k / 0.22)) ** 3, H = 170 * rise * Math.min(1, big * 0.9), fade = Math.max(0, 1 - Math.max(0, k - 0.25) / 0.75), W = (4 + 13 * big * fade ** 1.4) * (k < 0.08 ? k / 0.08 : 1);
  // 바닥의 고리
  const R = (16 + 34 * k ** 0.6) * big;
  p.ellipse(0, 0, R, R * 0.3, mix(MID, DEEP, k), 0.5 * fade);
  p.glow(0, -4, R * 0.9, MID, 0.7 * fade);
  // 기둥: 바깥은 속성의 색, 안은 희다. 위로 갈수록 가늘다
  if (W > 0.6) {
    p.shade(-W - 2, -H, W + 2, 0, (x, y, out) => {
      const v = -y / (H + 1e-6), w = W * (1 - v * 0.55), d = Math.abs(x) / (w + 1e-6);
      if (d > 1) return;
      // 가장자리는 들쭉날쭉하다
      if (d > 0.7 && rand(Math.floor(y / 3), Math.floor(k * 20), o.seed) < (d - 0.7) / 0.3) return;
      out.c = d < 0.38 ? HOT : mix(MID, DEEP, (d - 0.38) / 0.62);
      out.a = fade * (1 - v * 0.3);
      out.l = MID;
      out.k = (1 - d) * fade * 0.9;
    });
    for (let y = 0; y <= H; y += 14) p.glow(0, -y, W * 2.4 * (1 - (y / (H + 1)) * 0.5), MID, 0.35 * fade);
  }
  // 위로 흩어지는 조각
  for (let i = 0; i < 14 * big; i++) {
    const a = rand(i, 3, o.seed), b = rand(i, 5, o.seed), start = b * 0.35;
    if (k < start) continue;
    const u = (k - start) / (1 - start), x = (a - 0.5) * 70 * big * (0.3 + u), y = -20 - 190 * u ** 0.7 * (0.5 + rand(i, 9, o.seed) * 0.5), s = 2.2 * (1 - u);
    if (s > 0.5) p.poly([[x, y - s * 2], [x + s, y], [x, y + s * 2], [x - s, y]], u < 0.4 ? HOT : MID, 1 - u);
  }
  // 터지는 순간의 번쩍임
  if (k < 0.18) p.glow(0, -10, 46 * big, HOT, 1 - k / 0.18);
}
