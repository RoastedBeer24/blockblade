// 박혀 있는 칼날의 조각: 한 점에 서로 다른 각도로 꽂힌 조각 넷이 맥박처럼 빛난다. 되풀이된다.
// 무기 스킬의 1단이 맞은 자리(상대의 몸이나 바닥)에 남아, 2단으로 되모을 수 있음을 알린다.

import { hex, mix, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Embedded shards",
  desc: "Four blade shards stuck into one point at different angles, pulsing with light and throwing small glints.",
  size: [72, 72],
  origin: [36, 46],
  duration: 1.0,
  loop: true,
  fps: 30,
  options: { hot: "#ffffff", mid: "#8cecff", deep: "#2b6a9c" },
};
const INK = hex("#0a0e18");

export function draw(p: Painter, t: number, o: { hot: string; mid: string; deep: string }): void {
  const k = (t % meta.duration) / meta.duration, beat = 0.5 - 0.5 * Math.cos(k * Math.PI * 2), HOT = hex(o.hot) || WHITE, MID = hex(o.mid), DEEP = hex(o.deep);
  p.glow(0, -6, 16 + beat * 5, MID, 0.35 + beat * 0.35);
  // 조각 넷: (기울기, 길이, 굵기). 꽂힌 점에서 위로 뻗는다
  for (const [a, len, w] of [[-1.95, 22, 3], [-1.25, 26, 3.4], [-2.6, 15, 2.4], [-0.7, 17, 2.6]] as [number, number, number][]) {
    const ex = Math.cos(a) * len, ey = Math.sin(a) * len, nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = ex * 0.55, my = ey * 0.55;
    const pts = [[0, 0], [mx + nx, my + ny], [ex, ey], [mx - nx, my - ny]];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.poly(pts.map(([x, y]) => [x + dx, y + dy]), INK);
    p.poly(pts, (x: number, y: number) => ((x - mx) * nx + (y - my) * ny > 0 ? mix(MID, HOT, 0.5 + beat * 0.5) : mix(DEEP, MID, 0.6)));
    p.line(0, 0, ex, ey, HOT, 0.9);
    p.light(ex, ey, MID, 0.4 + beat * 0.5);
  }
  // 꽂힌 자리의 번쩍임과, 박자에 맞춰 튀는 작은 빛
  p.glow(0, 0, 6, HOT, 0.5 + beat * 0.4);
  for (let i = 0; i < 4; i++) {
    const u = (k + i * 0.25) % 1, a = -Math.PI / 2 + (i - 1.5) * 0.7, r = 8 + u * 20;
    p.dot(Math.cos(a) * r, Math.sin(a) * r - 4, u < 0.5 ? HOT : MID, 1 - u);
  }
}
