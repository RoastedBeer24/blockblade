// 바닥을 뚫고 솟는 바위: 모난 바위 기둥 몇 개가 비스듬히 치솟아 잠깐 서 있다가, 금이 가며 조각으로 부서져 내린다.
// 르네의 버스트, 연계, 균열 폭발에 쓴다. big이면 더 굵고 높으며 기둥이 더 많다. 빛은 바위의 틈에서만 샌다 (빛기둥이 아니라 돌이다).

import { hex, mix, Rng, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Rock spike",
  desc: "Angular rock spikes punch up through the floor at a slant, stand for a beat, then crack and crumble into falling chunks and dust.",
  size: [150, 200],
  origin: [75, 184],
  duration: 0.8,
  loop: false,
  fps: 30,
  options: { hot: "#fff0d0", mid: "#d0a060", deep: "#6a4420", big: 0, seed: 1 },
};

const INK = hex("#120c08"), DUST = hex("#cdbb93"), DUSK = hex("#7d6b52");

/** 선을 따라 번지는 빛 (pixelfx의 형에 드러나 있지 않아, 점의 빛을 이어서 낸다). */
function glowLine(p: Painter, x0: number, y0: number, x1: number, y1: number, r: number, c: number, k: number): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1.5, r)));
  for (let i = 0; i <= n; i++) p.glow(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, c, k);
}

export function draw(p: Painter, t: number, o: { hot: string; mid: string; deep: string; big: number; seed: number }): void {
  const k = Math.min(1, t / meta.duration), HOT = hex(o.hot) || WHITE, MID = hex(o.mid), DEEP = hex(o.deep), big = o.big ? 1.35 : 1, R = new Rng(o.seed * 17 + 3);
  // 바위의 낯빛: 빛을 받는 면, 가운데, 그늘진 면
  const LIT = mix(MID, HOT, 0.45), FACE = mix(MID, DEEP, 0.35), DARK = mix(DEEP, INK, 0.35);
  const n = o.big ? 5 : 3, crumble = Math.max(0, (k - 0.5) / 0.5);
  // 바닥이 갈라진 자리: 어두운 금과 틈에서 새는 빛
  const crackA = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  p.ellipse(0, 1, 30 * big * Math.min(1, k / 0.1), 6 * big, INK, 0.5 * crackA);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + R.range(-0.3, 0.3), len = R.range(14, 34) * big * Math.min(1, k / 0.12), x = Math.cos(a) * len, y = Math.sin(a) * len * 0.26, mx = x * 0.5 + R.range(-3, 3), my = y * 0.5 + R.range(-1, 1);
    p.polyline([[0, 1], [mx, my + 1], [x, y + 1]], INK, crackA);
    if (k < 0.35) glowLine(p, 0, 1, mx, my + 1, 3, MID, 0.5 * (1 - k / 0.35));
  }
  // 기둥들: 가운데가 가장 크고, 옆의 것은 바깥으로 기운다. 가운데부터 차례로 솟는다
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
  for (const i of order) {
    const side = i - (n - 1) / 2, far = Math.abs(side) / ((n - 1) / 2 || 1), delay = far * 0.07, rise = Math.min(1, Math.max(0, (k - delay) / 0.11)), up = 1 - (1 - rise) ** 3;
    if (up <= 0) continue;
    const H0 = (118 - far * 62 + R.range(-8, 8)) * big, W0 = (15 - far * 5 + R.range(-1, 2)) * big, lean = side * (7 + R.range(0, 4)) * big, bx = side * 15 * big + R.range(-2, 2);
    // 부서질 때: 위에서부터 깎여 내려간다
    const cut = crumble > 0 ? Math.max(0, 1 - crumble * (1.15 + far * 0.3)) : 1, H = H0 * up * cut, W = W0 * (0.75 + 0.25 * cut);
    if (H < 3) continue;
    // 솟는 순간에 조금 넘쳤다가 자리를 잡는다
    const over = rise < 1 ? 1 : 1 + 0.05 * Math.max(0, 1 - (k - delay - 0.11) / 0.08), h = H * over;
    const tipX = bx + lean * (h / H0), tipY = -h, shX = bx + lean * 0.55 * (h / H0), shY = -h * 0.62, kink = W * 0.2;
    // 모난 윤곽: 밑동, 어깨, 꼭대기. 왼쪽 면은 빛을 받고 오른쪽 면은 그늘이다
    const L: [number, number][] = [[bx - W, 0], [shX - W * 0.72 - kink, shY], [tipX - (cut < 1 ? W * 0.5 : 0), tipY]], Rt: [number, number][] = [[tipX + (cut < 1 ? W * 0.4 : 0), tipY + (cut < 1 ? 3 : 0)], [shX + W * 0.66, shY + 4], [bx + W, 0]];
    const ridgeTop: [number, number] = [tipX, tipY], ridgeMid: [number, number] = [shX - W * 0.12, shY + 2], ridgeBot: [number, number] = [bx - W * 0.2, 0];
    p.poly([...L, ...Rt], INK);
    p.poly([[L[0][0] + 1, 0], [L[1][0] + 1, L[1][1]], [L[2][0] + 0.5, L[2][1] + 1.5], ridgeTop, ridgeMid, ridgeBot], LIT);
    p.poly([ridgeTop, [Rt[0][0] - 0.5, Rt[0][1] + 1.5], [Rt[1][0] - 1, Rt[1][1]], [Rt[2][0] - 1, 0], ridgeBot, ridgeMid], FACE);
    // 그늘진 면의 아래쪽은 더 어둡다
    p.poly([[Rt[1][0] - 1, Rt[1][1]], [Rt[2][0] - 1, 0], ridgeBot, [ridgeMid[0] + W * 0.5, shY + (0 - shY) * 0.45]], DARK, 0.75);
    // 깎인 면의 결: 가로로 난 금 몇 줄
    for (let j = 1; j <= 3; j++) {
      const v = j / 4 + R.range(-0.05, 0.05), y = -h * v, cx = bx + lean * v * (h / H0), w = W * (1 - v * 0.42);
      p.line(cx - w * 0.75, y + R.range(-1, 1), cx - w * 0.2, y + 2, FACE);
      p.line(cx + w * 0.1, y + 1, cx + w * 0.7, y + R.range(-1, 2), DARK);
    }
    // 빛을 받는 모서리와 꼭대기의 흰 점
    p.line(L[1][0] + 1.5, L[1][1], L[2][0] + 1, L[2][1] + 2, HOT, 0.9);
    if (cut === 1) p.px(tipX, tipY + 1.5, WHITE);
    // 솟는 순간: 밑동에서 틈의 빛이 번쩍인다
    if (rise < 1 || k - delay < 0.2) p.glow(bx, -2, W * 2.2, MID, 0.6 * Math.max(0, 1 - (k - delay) / 0.2));
    // 부서지는 동안: 몸에 밝은 금이 가고, 깎인 자리에서 조각이 떨어진다
    if (crumble > 0 && cut > 0.05) {
      p.polyline([[tipX, tipY + 2], [shX + R.range(-3, 3), shY * 0.9], [bx + R.range(-4, 4), shY * 0.45], [bx + R.range(-3, 3), -2]], HOT, 0.8 * (1 - crumble));
      glowLine(p, tipX, tipY + 2, bx, -2, 3, MID, 0.35 * (1 - crumble));
    }
    for (let c = 0; c < 6; c++) {
      const born = 0.5 + (c / 6) * 0.22 + far * 0.03, u = (k - born) / (1 - born), v0 = 1 - c / 7;
      const vx = R.range(-34, 34), s = R.range(1.6, 3.6) * big, spin = R.range(-5, 5);
      if (u <= 0 || u >= 1) continue;
      const x = bx + lean * v0 + vx * u, y = Math.min(-1, -H0 * v0 * 0.9 + 150 * u * u - 14 * u), a = spin * u + c;
      const ux = Math.cos(a) * s, uy = Math.sin(a) * s, wx = -Math.sin(a) * s * 0.7, wy = Math.cos(a) * s * 0.7;
      p.poly([[x - ux, y - uy], [x + wx, y + wy], [x + ux, y + uy], [x - wx, y - wy]], INK, 1 - u * 0.3);
      p.poly([[x - ux * 0.7, y - uy * 0.7], [x + wx * 0.6, y + wy * 0.6], [x + ux * 0.7, y + uy * 0.7], [x - wx * 0.6, y - wy * 0.6]], c % 2 ? LIT : FACE, 1 - u * 0.3);
    }
  }
  // 솟는 순간에 튀는 돌 부스러기
  for (let i = 0; i < 12 * big; i++) {
    const dir = R.range(-1, 1), v = R.range(40, 100), s = R.range(0.8, 2), u = k / 0.45;
    if (u >= 1) continue;
    const x = dir * v * u * 0.55, y = -v * u * 0.9 + 130 * u * u;
    if (y > 0) continue;
    if (s > 1.4) p.rect(x - 1, y - 1, 2, 2, i % 3 ? FACE : LIT, 1 - u * 0.5);
    else p.dot(x, y, i % 2 ? LIT : HOT, 1 - u * 0.4);
  }
  // 밑동의 흙먼지: 솟을 때와 부서질 때 인다
  for (let i = 0; i < 9; i++) {
    const dir = i % 2 ? 1 : -1, v = R.range(18, 46) * big, size = R.range(2.2, 4.2) * big, tone = R.next();
    for (const [start, len] of [[0, 0.4], [0.52, 0.48]]) {
      const u = (k - start) / len;
      if (u <= 0 || u >= 1) continue;
      const e = 1 - (1 - u) ** 2.4, r = size * (0.6 + 0.7 * e) * (u > 0.6 ? 1 - (u - 0.6) * 2 : 1);
      if (r > 0.7) p.disc(dir * (4 + v * e), -1 - r * 0.6 - e * 5, r, mix(DUSK, DUST, 0.3 + tone * 0.5), u < 0.5 ? 0.8 : 0.5);
    }
  }
}
