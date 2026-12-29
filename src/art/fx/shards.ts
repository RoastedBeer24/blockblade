// 검이 흩어지는 순간: 칼날이 놓인 선이 하얗게 빛났다가 결정 조각으로 부서져, 흩어지며 떠올라 사라진다.
// angle은 화면에서 칼날이 놓인 각도(라디안, 오른쪽이 0이고 아래가 양수), len은 칼날의 길이(픽셀)다. 원점은 칼날의 가운데다.

import { hex, mix, Rng, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Blade scatter",
  desc: "The line of a blade flashes white, breaks into crystal shards that drift apart, rise and wink out.",
  size: [160, 160],
  origin: [80, 92],
  duration: 0.9,
  loop: false,
  fps: 30,
  options: { seed: 1, tilt: -1.2, len: 40 },
};
const CYAN = hex("#8cecff"), BLUE = hex("#4a86e8"), DEEP = hex("#2b3a8c");

export function draw(p: Painter, t: number, o: { seed: number; tilt: number; len: number }): void {
  const R = new Rng(o.seed * 13 + 5), ax = Math.cos(o.tilt), ay = Math.sin(o.tilt), H = o.len / 2;
  // 칼날의 선이 끝에서부터 타들어 간다 (칼끝은 +쪽)
  const burn = t / 0.24;
  if (burn < 1) {
    const top = H - burn * o.len;
    p.beam(-ax * H, -ay * H, ax * top, ay * top, 1.4, (u) => (u > 0.8 ? WHITE : mix(CYAN, WHITE, u)), 1);
    p.glow(ax * top, ay * top, 12, CYAN, 0.9);
    p.poly([[ax * top - 3, ay * top], [ax * top, ay * top - 4], [ax * top + 3, ay * top], [ax * top, ay * top + 4]], WHITE);
  }
  // 조각들: 선이 지나간 자리에서 차례로 떨어져 나와, 옆으로 밀리다가 천천히 떠오른다
  const n = Math.round(o.len / 2.4);
  for (let i = 0; i < n; i++) {
    const along = H - ((i + R.next()) / n) * o.len, born = ((H - along) / o.len) * 0.24, side = R.sign() * R.range(4, 20), rise = R.range(10, 40), size = R.range(1, 2.8), life = R.range(0.35, 0.62), spin = R.range(-3, 3), drift = R.range(-8, 8);
    const k = (t - born) / life;
    if (k < 0 || k >= 1) continue;
    const e = 1 - (1 - k) ** 2.2, x = ax * along - ay * side * e + drift * e, y = ay * along + ax * side * e - rise * e * e - 3 * e;
    const s = size * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3), a = spin * k + i, c = k < 0.25 ? WHITE : mix(CYAN, BLUE, (k - 0.25) / 0.75);
    if (s < 0.7) {
      p.dot(x, y, c, 0.9);
      continue;
    }
    const ux = Math.cos(a) * s * 1.7, uy = Math.sin(a) * s * 1.7, vx = -Math.sin(a) * s * 0.8, vy = Math.cos(a) * s * 0.8;
    p.poly([[x - ux, y - uy], [x + vx, y + vy], [x + ux, y + uy], [x - vx, y - vy]], c);
    p.px(x + vx * 0.4, y + vy * 0.4, k < 0.5 ? WHITE : CYAN);
    p.line(x - vx, y - vy, x + ux, y + uy, DEEP, 0.5);
    p.light(x, y, CYAN, 0.55 * (1 - k));
    // 가끔 반짝인다
    if (((k * 4 + i * 0.37) % 1) < 0.18 && s > 1.4) (p.px(x - 2, y, WHITE), p.px(x + 2, y, WHITE), p.px(x, y - 2, WHITE), p.px(x, y + 2, WHITE));
  }
}
