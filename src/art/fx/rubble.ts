// 균열이 터진다: 몸에 쌓였던 금이 한꺼번에 벌어지며 돌 조각이 사방으로 튀고, 포물선을 그리며 떨어진다.
// n은 터진 균열의 수다 (많을수록 조각이 많고 멀리 튄다). 원점은 맞은 몸의 가운데다.

import { hex, mix, Rng, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Rubble burst",
  desc: "Cracks split open at once: a jagged star flashes, stone chunks fly out in every direction and fall in arcs, leaving dust.",
  size: [190, 170],
  origin: [95, 96],
  duration: 0.75,
  loop: false,
  fps: 30,
  options: { hot: "#fff0d0", mid: "#d0a060", deep: "#6a4420", n: 3, seed: 1 },
};

const INK = hex("#120c08"), DUST = hex("#cdbb93"), DUSK = hex("#7d6b52");

/** 선을 따라 번지는 빛 (pixelfx의 형에 드러나 있지 않아, 점의 빛을 이어서 낸다). */
function glowLine(p: Painter, x0: number, y0: number, x1: number, y1: number, r: number, c: number, k: number): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1.5, r)));
  for (let i = 0; i <= n; i++) p.glow(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, c, k);
}

export function draw(p: Painter, t: number, o: { hot: string; mid: string; deep: string; n: number; seed: number }): void {
  const k = Math.min(1, t / meta.duration), HOT = hex(o.hot) || WHITE, MID = hex(o.mid), DEEP = hex(o.deep), R = new Rng(o.seed * 23 + 11), power = 0.75 + Math.min(5, o.n) * 0.11;
  const LIT = mix(MID, HOT, 0.45), FACE = mix(MID, DEEP, 0.35);
  // 벌어지는 금: 가운데에서 뻗는 꺾인 선들이 하얗게 빛났다가 어두운 자국으로 남아 사라진다
  const arms = 5 + Math.min(5, o.n), open = Math.min(1, k / 0.1), dim = Math.max(0, 1 - k / 0.42);
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + R.range(-0.25, 0.25), len = R.range(20, 40) * power * open, bend = R.range(-0.5, 0.5);
    const x1 = Math.cos(a) * len * 0.5, y1 = Math.sin(a) * len * 0.5, x2 = Math.cos(a + bend) * len, y2 = Math.sin(a + bend) * len;
    if (dim > 0) {
      if (dim > 0.35) p.polyline([[0, 0], [x1, y1], [x2, y2]], k < 0.14 ? WHITE : mix(HOT, MID, (k - 0.14) / 0.28));
      glowLine(p, 0, 0, x2, y2, 4, MID, 0.55 * dim);
    }
  }
  if (k < 0.16) (p.glow(0, 0, 34 * power, HOT, 1 - k / 0.16), p.disc(0, 0, 7 * (1 - k / 0.16), WHITE, 1));
  // 돌 조각: 모난 덩어리가 돌면서 튀어 나가, 무게에 끌려 떨어진다
  const chunks = Math.round(10 + Math.min(5, o.n) * 3.6);
  for (let i = 0; i < chunks; i++) {
    const a = R.range(0, Math.PI * 2), v = R.range(46, 120) * power, s = R.range(2, 6.2), spin = R.range(-7, 7), life = R.range(0.6, 1), u = k / life;
    if (u >= 1) continue;
    const e = 1 - (1 - u) ** 1.7, x = Math.cos(a) * v * e * 0.7, y = Math.sin(a) * v * e * 0.5 - 10 * e + 62 * u * u, rot = spin * u + i, fade = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
    const ux = Math.cos(rot) * s, uy = Math.sin(rot) * s, wx = -Math.sin(rot) * s * 0.72, wy = Math.cos(rot) * s * 0.72;
    if (s < 2.6) {
      p.rect(x - 1, y - 1, 2, 2, INK, fade);
      p.dot(x, y, i % 2 ? LIT : FACE, fade);
      continue;
    }
    p.poly([[x - ux, y - uy], [x + wx, y + wy], [x + ux * 0.8, y + uy * 0.8], [x - wx * 0.8, y - wy * 0.8]], INK, fade);
    p.poly([[x - ux * 0.72, y - uy * 0.72], [x + wx * 0.66, y + wy * 0.66], [x + ux * 0.5, y + uy * 0.5]], LIT, fade);
    p.poly([[x + ux * 0.5, y + uy * 0.5], [x - wx * 0.52, y - wy * 0.52], [x - ux * 0.72, y - uy * 0.72]], FACE, fade);
    // 갓 떨어져 나온 조각은 깨진 면이 아직 뜨겁게 빛난다
    if (u < 0.3) p.light(x, y, MID, 0.8 * (1 - u / 0.3));
  }
  // 흙먼지: 터진 자리에 뭉게뭉게 일었다가 가라앉는다
  for (let i = 0; i < 10; i++) {
    const a = R.range(0, Math.PI * 2), d = R.range(6, 30) * power, size = R.range(2.6, 5), tone = R.next(), u = (k - 0.06) / 0.94;
    if (u <= 0) continue;
    const e = 1 - (1 - u) ** 2.2, r = size * (0.5 + 0.8 * e) * (u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1);
    if (r > 0.7) p.disc(Math.cos(a) * d * e, Math.sin(a) * d * e * 0.6 - e * 6, r, mix(DUSK, DUST, 0.3 + tone * 0.5), u < 0.4 ? 0.7 : 0.42);
  }
}
