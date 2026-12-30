// 검이 손에 나타나는 순간: 둘레의 결정 조각들이 한 점으로 빨려 들고, 네 갈래의 빛이 번쩍인 뒤 가는 고리가 퍼진다.

import { hex, mix, Rng, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Blade summon",
  desc: "Crystal shards streak in to one point, a four-point star flashes white, and a thin ring opens and thins out.",
  size: [112, 112],
  origin: [56, 56],
  duration: 0.5,
  loop: false,
  fps: 30,
  options: { seed: 1, mid: "#8cecff", edge: "#4a86e8", deep: "#2b3a8c" },
};

export function draw(p: Painter, t: number, o: { seed: number; mid: string; edge: string; deep: string }): void {
  // 빛깔은 검의 주인을 따른다 (프리마는 하늘빛, 르네는 호박빛)
  const R = new Rng(o.seed * 17 + 3), CYAN = hex(o.mid), BLUE = hex(o.edge), DEEP = hex(o.deep);
  // 조각들: 처음에는 천천히, 닿을수록 빠르게 모인다. 지나온 길에 꼬리가 남는다
  for (let i = 0; i < 12; i++) {
    const a = R.range(0, Math.PI * 2), far = R.range(26, 50), late = R.range(0, 0.05), size = R.range(1.2, 2.6), k = (t - late) / 0.15;
    if (k < 0 || k > 1) continue;
    const e = k * k, r = far * (1 - e), tail = far * (1 - Math.max(0, k - 0.3) ** 2), cx = Math.cos(a), cy = Math.sin(a);
    p.line(cx * tail, cy * tail, cx * r, cy * r, (u) => mix(DEEP, CYAN, u), (u) => u * 0.9);
    // 마름모꼴 조각
    p.poly([[cx * (r - size * 1.6), cy * (r - size * 1.6)], [cx * r - cy * size * 0.7, cy * r + cx * size * 0.7], [cx * (r + size * 1.6), cy * (r + size * 1.6)], [cx * r + cy * size * 0.7, cy * r - cx * size * 0.7]], k > 0.6 ? WHITE : CYAN);
    p.light(cx * r, cy * r, CYAN, 0.5);
  }
  // 번쩍임: 세로가 긴 네 갈래의 별
  const f = (t - 0.11) / 0.16;
  if (f >= 0 && f < 1) {
    const L = (f < 0.25 ? f / 0.25 : 1 - (f - 0.25) / 0.75) * 34, c = f < 0.4 ? WHITE : mix(WHITE, CYAN, (f - 0.4) / 0.6);
    for (const [dx, dy, len] of [[0, -1, L], [0, 1, L * 0.8], [1, 0, L * 0.55], [-1, 0, L * 0.55]] as const) p.line(0, 0, dx * len, dy * len, (u) => (u > 0.6 ? mix(c, BLUE, (u - 0.6) / 0.4) : c), (u) => 1 - u * u * 0.7);
    if (L > 6) p.poly([[0, -3], [3, 0], [0, 3], [-3, 0]], WHITE);
    p.glow(0, 0, 10 + L * 0.9, CYAN, 0.9 * (1 - f));
  }
  // 퍼지는 고리와 떠오르는 빛 알갱이
  const g = (t - 0.16) / 0.34;
  if (g >= 0 && g < 1) {
    const r = 6 + 30 * (1 - (1 - g) ** 2);
    p.ring(0, 0, r, 1, mix(CYAN, BLUE, g), 1 - g);
    for (let i = 0; i < 7; i++) {
      const a = R.range(0, Math.PI * 2), d = R.range(4, 20), rise = R.range(8, 26), ph = R.range(0, 1);
      if ((g * 3 + ph) % 1 < 0.6) p.dot(Math.cos(a) * d, Math.sin(a) * d * 0.7 - rise * g, g < 0.5 ? WHITE : CYAN, 1 - g);
    }
  }
}
