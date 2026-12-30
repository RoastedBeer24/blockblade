// 사격 기계의 탄: 작고 단단한 빛의 알. 흰 심을 속성의 색이 감싸고, 둘레에서 불티가 튀며 겉이 일렁인다.
// 날아가는 방향은 세계에 남는 궤적(src/render/shots.ts)이 보여 주므로, 여기서는 어느 쪽에서 봐도 같은 알만 그린다.

import { hex, mix, rand, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Bolt",
  desc: "A small hard ball of light: a white core wrapped in the element's colour, flickering at the rim and shedding sparks.",
  size: [40, 40],
  origin: [20, 20],
  duration: 0.4,
  loop: true,
  fps: 30,
  options: { hot: "#fff2c0", mid: "#ffae35", deep: "#b83c10", seed: 1 },
};

export function draw(p: Painter, t: number, o: { hot: string; mid: string; deep: string; seed: number }): void {
  const HOT = hex(o.hot) || WHITE, MID = hex(o.mid), DEEP = hex(o.deep), f = Math.floor(t * 30), beat = 0.5 + 0.5 * Math.sin(t * 47);
  p.glow(0, 0, 13 + beat * 2, MID, 0.75);
  // 겉: 모난 여덟 모. 틱마다 조금씩 찌그러진다
  const pts: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + f * 0.4, r = 4.6 + rand(i, f, o.seed) * 1.8;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  p.poly(pts.map(([x, y]) => [x * 1.25, y * 1.25] as [number, number]), DEEP);
  p.poly(pts, mix(MID, HOT, 0.25 + beat * 0.2));
  p.disc(0, 0, 2.6, HOT, 1);
  p.disc(0, 0, 1.3, WHITE, 1);
  // 불티: 겉에서 떨어져 나와 짧게 흩어진다
  for (let i = 0; i < 6; i++) {
    const born = rand(i, 3, o.seed) * meta.duration, u = ((t - born + meta.duration) % meta.duration) / meta.duration, a = rand(i, 7, o.seed) * Math.PI * 2, d = 5 + u * 9;
    if (u < 0.7) p.dot(Math.cos(a) * d, Math.sin(a) * d, u < 0.3 ? HOT : MID, 1 - u);
  }
}
