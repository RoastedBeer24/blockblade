// 균열의 표식: 르네의 칼에 맞은 몸에 남는 금. 쌓인 만큼(n, 1~5) 금이 늘고 길어지며, 틈에서 흙빛이 숨 쉬듯 샌다.
// 가득 차면(full) 금 전체가 밝게 떨린다: 지금 흐트러뜨리면 가장 크게 터진다는 신호다. 원점은 몸의 가운데다.

import { hex, mix, Rng, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Crack mark",
  desc: "Jagged cracks sit on a body and breathe with an amber glow; more stacks draw more and longer cracks, and a full set shivers brightly.",
  size: [56, 64],
  origin: [28, 32],
  duration: 1.2,
  loop: true,
  fps: 15,
  options: { hot: "#fff0d0", mid: "#d0a060", deep: "#6a4420", n: 1, full: 0, seed: 1 },
};

const INK = hex("#120c08");

/** 선을 따라 번지는 빛 (pixelfx의 형에 드러나 있지 않아, 점의 빛을 이어서 낸다). */
function glowLine(p: Painter, x0: number, y0: number, x1: number, y1: number, r: number, c: number, k: number): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1.5, r)));
  for (let i = 0; i <= n; i++) p.glow(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, c, k);
}

export function draw(p: Painter, t: number, o: { hot: string; mid: string; deep: string; n: number; full: number; seed: number }): void {
  const HOT = hex(o.hot) || WHITE, MID = hex(o.mid), DEEP = hex(o.deep), R = new Rng(7 * 29 + 5), n = Math.max(1, Math.min(5, Math.round(o.n)));
  const beat = 0.5 + 0.5 * Math.sin((t / meta.duration) * Math.PI * 2), shiver = o.full ? Math.round(Math.sin(t * 40)) * 0.6 : 0;
  // 금은 늘 같은 자리에 난다: 몸을 비스듬히 가로지르는 꺾인 금 하나가 쌓일 때마다 위아래로 길어지고, 곁가지가 돋는다
  const jag = (from: [number, number], a: number, len: number, steps: number): [number, number][] => {
    const pts: [number, number][] = [from];
    let [x, y] = from;
    for (let i = 0; i < steps; i++) {
      const b = a + (i % 2 ? 1 : -1) * R.range(0.45, 0.95), d = (len / steps) * R.range(0.8, 1.25);
      x += Math.cos(b) * d;
      y += Math.sin(b) * d;
      pts.push([x + shiver, y]);
    }
    return pts;
  };
  // 차례: 가운데의 짧은 금, 위로, 아래로, 왼쪽 곁가지, 오른쪽 곁가지
  const DOWN = 1.15, UP = DOWN + Math.PI, parts: [number, number][][] = [jag([-4, -6], DOWN, 15, 3)];
  parts.push(jag(parts[0][0], UP, 16, 3), jag(parts[0][3], DOWN, 16, 3), jag(parts[0][1], 2.7, 14, 3), jag(parts[0][2], -0.25, 14, 3));
  for (let i = 0; i < n; i++) {
    const pts = parts[i];
    // 틈의 그늘을 한쪽(오른쪽 아래)에만 깔아, 패인 금처럼 보이게 한다
    p.polyline(pts.map(([x, y]) => [x + 1, y + 1] as [number, number]), INK, 0.9);
    p.polyline(pts.map(([x, y]) => [x + 1, y] as [number, number]), DEEP, 0.9);
    p.polyline(pts, o.full ? mix(HOT, WHITE, beat * 0.6) : i === n - 1 ? mix(MID, HOT, 0.4 + beat * 0.6) : mix(DEEP, MID, 0.55 + beat * 0.45));
    const end = pts[pts.length - 1];
    glowLine(p, pts[0][0], pts[0][1], end[0], end[1], 2.2, MID, (o.full ? 0.42 : 0.14) + beat * 0.16);
  }
  // 가운데의 깨진 자리
  p.glow(-1, -1, 4 + n * 0.6 + beat * 2, MID, 0.25 + beat * 0.2 + (o.full ? 0.25 : 0));
}
