// 칼이 지나간 자리에 남는 띠의 무늬. 움직이지 않는 한 장이고, 띠(src/render/trail.ts)가 칼의 궤적을 따라 펴서 쓴다.
// 가로는 시간이다: 왼쪽 끝이 지금 칼이 있는 자리고 오른쪽으로 갈수록 오래된 자리다. 세로는 칼날이다: 아래가 칼끝이다.
// 칼끝 쪽 가장자리는 희게 빛나고, 뒤로 갈수록 띠가 칼끝 쪽으로 가늘어지며 푸르게 식다가 낱알로 흩어진다.

import { hex, mix, rand, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Slash trail",
  desc: "The texture of a sword trail: a white-hot leading edge and tip rim that taper to the tip side and cool to deep blue, breaking into specks at the tail.",
  size: [96, 24],
  origin: [0, 0],
  duration: 1,
  loop: true,
  fps: 1,
  options: { hot: "#ffffff", mid: "#8cecff", cool: "#4a86e8", deep: "#2b3a8c" },
};

export function draw(p: Painter, _t: number, o: { hot: string; mid: string; cool: string; deep: string }): void {
  const [W, H] = meta.size, HOT = hex(o.hot) || WHITE, MID = hex(o.mid), COOL = hex(o.cool), DEEP = hex(o.deep);
  p.shade(0, 0, W, H, (x, y, out) => {
    const u = x / W, v = y / H;
    // 띠의 안쪽 가장자리: 뒤로 갈수록 칼끝 쪽으로 올라붙는다
    const inner = 1 - (1 - u) ** 1.6 * 0.96, w = (v - inner) / (1 - inner + 1e-6);
    if (w < 0) return;
    // 꼬리는 낱알로 흩어진다
    const hole = rand(Math.floor(x / 2), Math.floor(y / 2), 7);
    if (u > 0.55 && hole < (u - 0.55) / 0.45) return;
    const rim = v > 1 - 2.2 / H, lead = u < 0.06;
    let c = u < 0.3 ? mix(MID, COOL, u / 0.3) : mix(COOL, DEEP, (u - 0.3) / 0.7);
    // 칼끝 쪽으로 갈수록 밝다
    c = mix(c, MID, Math.max(0, w - 0.5) * 0.9 * (1 - u));
    if (rim) c = u < 0.45 ? HOT : mix(HOT, MID, (u - 0.45) / 0.55);
    if (lead) c = HOT;
    out.c = c;
    out.a = rim || lead ? 1 : Math.min(1, 0.25 + w * 0.6) * (1 - u * 0.6);
    out.l = MID;
    out.k = (rim ? 0.8 : 0.3 * w) * (1 - u);
  });
}
