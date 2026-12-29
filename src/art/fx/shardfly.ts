// 풀려 나간 칼날의 조각들이 한 방향으로 곧게 날아간다 (무기 스킬의 1단과, 되돌아오는 2단).
// 판이 조각의 무리를 따라 움직이고, 여기서는 그 무리와 뒤로 끌리는 빛줄기만 그린다.
// tilt는 화면에서 날아가는 방향(라디안, 오른쪽이 0이고 아래가 양수)이다. 원점은 무리의 맨 앞이다.

import { hex, mix, Rng, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Shard flight",
  desc: "A tight volley of blade shards flies straight along one direction, each dragging a thin streak of light.",
  size: [200, 200],
  origin: [100, 100],
  duration: 0.5,
  loop: true,
  fps: 30,
  options: { seed: 1, tilt: 0, hot: "#ffffff", mid: "#8cecff", deep: "#2b6a9c" },
};

export function draw(p: Painter, t: number, o: { seed: number; tilt: number; hot: string; mid: string; deep: string }): void {
  const R = new Rng(o.seed * 7 + 3), ax = Math.cos(o.tilt), ay = Math.sin(o.tilt), HOT = hex(o.hot) || WHITE, MID = hex(o.mid), DEEP = hex(o.deep);
  // 조각 일곱: 맨 앞의 큰 것 하나와, 뒤로 조금씩 처지고 옆으로 벌어진 작은 것들. 저마다 살짝 떨린다
  for (let i = 0; i < 7; i++) {
    const back = i === 0 ? 0 : R.range(5, 34), side = i === 0 ? 0 : R.range(-9, 9), size = i === 0 ? 3.4 : R.range(1.6, 2.8), wob = Math.sin(t * 40 + i * 1.7) * 0.8, tail = R.range(14, 30) + back * 0.3;
    const x = -ax * back - ay * (side + wob), y = -ay * back + ax * (side + wob);
    // 뒤로 끌리는 빛줄기
    p.beam(x - ax * tail, y - ay * tail, x, y, i === 0 ? 2.2 : 1.2, (u) => mix(DEEP, MID, u), (u) => u * 0.9);
    // 조각: 날아가는 쪽으로 길쭉한 마름모
    const ux = ax * size * 2.2, uy = ay * size * 2.2, vx = -ay * size * 0.8, vy = ax * size * 0.8;
    p.poly([[x - ux * 0.6, y - uy * 0.6], [x + vx, y + vy], [x + ux, y + uy], [x - vx, y - vy]], i === 0 ? HOT : mix(MID, HOT, 0.4));
    p.line(x - ux * 0.6, y - uy * 0.6, x + ux, y + uy, HOT);
    p.light(x, y, MID, i === 0 ? 0.9 : 0.5);
  }
  p.glow(0, 0, 14, MID, 0.7);
}
