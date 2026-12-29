// 속성흔: 속성 피해가 난 자리에 떠 있는 흔적. 마름모꼴 결정이 천천히 오르내리고, 둘레를 알갱이들이 돈다. 되풀이된다.
// tone은 속성의 색 (밝은 데서 어두운 데로 셋).

import { hex, mix, WHITE, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Element trace",
  desc: "A small floating crystal of an element: it bobs, glints, and motes circle it on a tilted ring.",
  size: [48, 56],
  origin: [24, 34],
  duration: 1.6,
  loop: true,
  fps: 30,
  options: { hot: "#ffffff", mid: "#8cecff", deep: "#2b6a9c" },
};

export function draw(p: Painter, t: number, o: { hot: string; mid: string; deep: string }): void {
  const k = t / meta.duration, HOT = hex(o.hot), MID = hex(o.mid), DEEP = hex(o.deep), bob = Math.sin(k * Math.PI * 2) * 2, y = -6 + bob;
  // 바닥에 드리운 빛
  p.glow(0, 12, 12, MID, 0.25);
  // 뒤쪽을 도는 알갱이
  const mote = (back: boolean) => {
    for (let i = 0; i < 5; i++) {
      const a = k * Math.PI * 2 + (i * Math.PI * 2) / 5, behind = Math.sin(a) < 0;
      if (behind !== back) continue;
      p.dot(Math.cos(a) * 13, y + Math.sin(a) * 4.5 + 2, behind ? DEEP : HOT, behind ? 0.7 : 1);
      if (!behind) p.light(Math.cos(a) * 13, y + Math.sin(a) * 4.5 + 2, MID, 0.4);
    }
  };
  mote(true);
  // 결정: 세로로 긴 마름모. 왼쪽 면이 밝고 오른쪽 면이 짙다
  p.poly([[0, y - 10], [6, y], [0, y + 10], [-6, y]], (u: number) => mix(MID, DEEP, 0.3 + 0.3 * u));
  p.poly([[0, y - 10], [0, y + 10], [-6, y]], MID);
  p.poly([[0, y - 10], [0, y], [-6, y]], mix(MID, HOT, 0.55));
  p.line(0, y - 10, 0, y + 10, HOT, 0.9);
  p.line(-6, y, 0, y - 10, WHITE, 0.9);
  // 반짝임이 면을 훑는다
  const g = (k * 2) % 1;
  if (g < 0.3) (p.px(-3 + g * 8, y - 4 + g * 6, WHITE), p.px(-2 + g * 8, y - 5 + g * 6, WHITE));
  p.glow(0, y, 13, MID, 0.5 + 0.15 * Math.sin(k * Math.PI * 4));
  mote(false);
}
