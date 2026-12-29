// 화면에 쓰는 작은 그림들 (스킬, 속성, 해와 달, 마우스). pixelfx의 그리기 도구로 그린다.
// 스킬의 그림은 24×24, 작은 표시는 12×12 픽셀이다. 화면에서는 정수 배로만 키운다 (픽셀이 고르게 보인다).
// 어떤 바탕 위에서도 읽히도록 모양마다 어두운 테두리를 두른다.

import { composite, createFrame, hex, mix, painterFor, WHITE, type Painter } from "pixelfx";

const INK = hex("#0a0e18"), STEEL = hex("#c8d2e0"), STEEL_D = hex("#6c7890"), GOLD = hex("#f2cf7a"), GOLD_D = hex("#a8782c"), ETHER = hex("#7fe7f7"), ETHER_D = hex("#2b7ea8"), HOT = hex("#fff2c0"), FIRE = hex("#ff8a3a"), FIRE_D = hex("#b83a14"), VIOLET = hex("#b79cff"), VIOLET_D = hex("#5a3aa8"), WOOD = hex("#6a4a36");
type Pt = [number, number];
/** 어두운 테두리를 두른 다각형. */
const shape = (p: Painter, pts: Pt[], fill: number | ((x: number, y: number) => number)): void => {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.poly(pts.map(([x, y]) => [x + dx, y + dy]), INK);
  p.poly(pts, fill as number);
};
/** 테두리를 두른 굵은 선 (칼날, 자루). */
const bar = (p: Painter, x0: number, y0: number, x1: number, y1: number, w: number, c: number | ((u: number) => number)): void => {
  p.beam(x0, y0, x1, y1, w + 2, INK);
  p.beam(x0, y0, x1, y1, w, c as number);
};
/** 검 한 자루: 자루 끝(x0, y0)에서 칼끝(x1, y1)까지. blade는 칼날의 색 (자루 쪽에서 끝으로 가며 0..1). */
const sword = (p: Painter, x0: number, y0: number, x1: number, y1: number, blade: (u: number) => number, w = 3): void => {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, g = 0.3, gx = x0 + dx * g, gy = y0 + dy * g;
  bar(p, gx, gy, x1, y1, w, blade);
  bar(p, x0, y0, gx, gy, 2, WOOD);
  bar(p, gx - uy * 3.4, gy + ux * 3.4, gx + uy * 3.4, gy - ux * 3.4, 2, GOLD);
  p.dot(x0, y0, GOLD_D);
};

type Draw = (p: Painter, o: { hot?: string; mid?: string; deep?: string }) => void;
/** 24×24의 그림들. 가운데가 (0, 0)이고 아래가 +y다. */
const BIG: Record<string, Draw> = {
  // 스킬1 디솔루티오: 달궈진 검과 떨어지는 쇳물
  skill1(p) {
    sword(p, -9, 9, 9, -9, (u) => mix(FIRE, HOT, u ** 0.6));
    for (const [x, y, c] of [[3, 3, FIRE], [6, 1, FIRE], [4, 6, FIRE_D], [8, 4, FIRE_D], [1, 7, FIRE_D]] as [number, number, number][]) (p.dot(x, y + 1, INK), p.dot(x, y, c));
    p.glow(3, -3, 9, FIRE, 0.55);
  },
  // 스킬2 트란스무타티오: 내쏘는 초승달의 파동과, 타 들어가는 세 속성
  skill2(p) {
    const moon = (x: number, y: number) => Math.hypot(x + 3, y) < 10.5 && Math.hypot(x + 8, y) > 9.2;
    p.shade(-12, -12, 12, 12, (x, y, out) => {
      const near = moon(x - 1, y) || moon(x + 1, y) || moon(x, y - 1) || moon(x, y + 1);
      if (!moon(x, y) && !near) return;
      out.c = moon(x, y) ? mix(ETHER, WHITE, Math.max(0, 1 - Math.abs(y) / 9) ** 1.5) : INK;
      out.a = 1;
    });
    for (const [x, y, c] of [[-9, -6, FIRE], [-10, 0, hex("#4a8cf2")], [-9, 6, GOLD]] as [number, number, number][]) (p.rect(x - 1, y - 1, 4, 4, INK), p.rect(x, y, 2, 2, c));
    p.glow(5, 0, 8, ETHER, 0.5);
  },
  // 무기 스킬: 곧게 세운 검 (아직 비어 있는 자리)
  weapon(p) {
    sword(p, 0, 10, 0, -10, (u) => mix(STEEL_D, STEEL, u));
  },
  // 무기 스킬 솔베 에트 코아굴라: 자루 쪽은 그대로인 검이 칼끝부터 조각으로 풀려 날아간다
  armskill(p) {
    sword(p, -10, 10, -1, 1, (u) => mix(STEEL, WHITE, u));
    for (const [x, y, s2, c] of [[3, -3, 2.6, WHITE], [7, -6, 2.2, ETHER], [5, -9, 1.6, ETHER], [10, -4, 1.6, WHITE], [10, -10, 2, ETHER]] as [number, number, number, number][]) shape(p, [[x - s2, y + s2 * 0.4], [x - s2 * 0.3, y - s2], [x + s2, y - s2 * 0.4], [x + s2 * 0.3, y + s2]], c);
    p.glow(6, -6, 9, ETHER, 0.55);
  },
  // 대시: 앞으로 쏠린 두 겹의 꺾쇠와 뒤로 흐르는 줄
  dash(p) {
    for (const [x, c] of [[-6, ETHER_D], [2, ETHER]] as [number, number][]) shape(p, [[x - 3, -8], [x + 2, -8], [x + 8, 0], [x + 2, 8], [x - 3, 8], [x + 3, 0]], c);
    for (const y of [-5, 0, 5]) (p.rect(-11, y - 1, 4, 3, INK), p.rect(-10, y, 2, 1, WHITE));
    p.glow(4, 0, 8, ETHER, 0.4);
  },
  // 버스트 프로이엑티오: 바닥에서 솟는 빛의 기둥
  burst(p, o) {
    const mid = o.mid ? hex(o.mid) : VIOLET, deep = o.deep ? hex(o.deep) : VIOLET_D;
    p.ellipse(0, 9, 10, 3, INK);
    p.ellipse(0, 9, 9, 2, deep);
    shape(p, [[-4, 9], [-2, -11], [2, -11], [4, 9]], (x) => (Math.abs(x) < 1.5 ? WHITE : mid));
    for (const [x, y] of [[-8, -3], [8, -6], [-7, 3], [7, 1]]) (p.dot(x, y + 1, INK), p.dot(x, y, WHITE), p.dot(x, y - 1, mid));
    p.glow(0, 0, 11, mid, 0.6);
  },
  // 패시브1 알케미아: 떠 있는 속성흔 (마름모의 결정)
  passive1(p) {
    shape(p, [[0, -10], [7, 0], [0, 10], [-7, 0]], (x, y) => (x + y < -2 ? WHITE : x < 0 ? ETHER : ETHER_D));
    for (const [x, y] of [[-10, -7], [10, 6], [9, -8]]) (p.rect(x - 1, y - 1, 3, 3, INK), p.dot(x, y, ETHER));
    p.glow(0, 0, 10, ETHER, 0.5);
  },
  // 대시 스킬 수블리마티오: 낮게 찔러 들어가는 검과 바람의 줄
  rush(p) {
    sword(p, -10, 4, 10, -3, (u) => mix(STEEL, WHITE, u));
    for (const [x, y, w] of [[-10, -6, 9], [-7, -2, 6], [-9, 9, 10]]) (p.rect(x - 1, y - 1, w + 2, 3, INK), p.rect(x, y, w, 1, ETHER));
  },
  // 반격 스킬 픽사티오: 맞부딪친 자리에서 튀는 네 갈래의 빛
  counter(p) {
    shape(p, [[0, -11], [2, -2], [11, 0], [2, 2], [0, 11], [-2, 2], [-11, 0], [-2, -2]], (x, y) => (Math.abs(x) + Math.abs(y) < 4 ? WHITE : GOLD));
    for (const [x, y] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) (p.rect(x - 1, y - 1, 3, 3, INK), p.dot(x, y, HOT));
    p.glow(0, 0, 10, GOLD, 0.6);
  },
  // 치명 스킬 카푸트 모르투움: 금 간 고리를 내리꽂는 검
  fatal(p) {
    p.ring(0, 3, 10, 4, INK);
    p.ring(0, 3, 9, 2, VIOLET);
    p.rect(-1, 10, 2, 3, INK);
    sword(p, 0, -11, 0, 8, (u) => mix(STEEL, WHITE, u));
    p.glow(0, 5, 9, VIOLET, 0.55);
  },
  // 연계 스킬 코니웅크티오: 맞물린 두 고리
  chain(p) {
    for (const [x, c] of [[-4, GOLD], [4, ETHER]] as [number, number][]) (p.ring(x, 0, 8, 4, INK), p.ring(x, 0, 7, 2, c));
    p.ring(-4, 0, 7, 2, (x: number) => (x > -1 ? GOLD : GOLD));
  },
  // 패시브2 마그눔 오푸스: 속성이 깃든 검 (칼날을 감싼 불과 물과 바람)
  passive2(p) {
    sword(p, -8, 9, 8, -9, (u) => mix(ETHER, WHITE, u));
    for (const [x, y, c] of [[-2, -7, FIRE], [7, 1, hex("#4a8cf2")], [-7, -1, hex("#9ce8b0")], [3, 7, GOLD]] as [number, number, number][]) (p.rect(x - 1, y - 1, 4, 4, INK), p.rect(x, y, 2, 2, c));
    p.glow(2, -2, 10, ETHER, 0.45);
  },
};

/** 12×12의 작은 표시. 글자마다 색이 정해져 있다. */
const PALETTE: Record<string, string> = { k: "#0a0e18", w: "#ffffff", s: "#c8d2e0", d: "#6c7890", g: "#f2cf7a", G: "#a8782c", e: "#7fe7f7", E: "#2b7ea8", f: "#ff8a3a", F: "#b83a14", y: "#fff2c0", b: "#4a8cf2", B: "#1c3a8c", a: "#9ce8b0", A: "#2c7a5a", r: "#d8b060", R: "#7a5a2a", v: "#b79cff", V: "#5a3aa8", m: "#e8ecf2", M: "#9aa4b4", o: "#ffd36a" };
const SMALL: Record<string, string[]> = {
  fire: ["............", ".....kk.....", "....kfk.....", "....kffk.k..", "...kfyfkkfk.", "..kfyyffkfk.", "..kfywyfffk.", ".kFfywwyfFk.", ".kFfywwyfFk.", ".kFFfyyfFFk.", "..kFFFFFFk..", "...kkkkkk..."],
  water: ["............", ".....kk.....", "....kbbk....", "....kbbk....", "...kbwbbk...", "...kbwbbk...", "..kbwbbbBk..", "..kbwbbbBk..", "..kbbbbBBk..", "..kBbbBBBk..", "...kBBBBk...", "....kkkk...."],
  air: ["............", "...kkkkk....", "..kaaaaak...", ".kak...kak..", ".kk.kkk.kak.", "...kaaak.kak", ".kkkkkakkkak", "kaaaaaaaaak.", ".kkkkkkkkk..", "...kaaaak...", "....kkkkak..", ".......kk..."],
  earth: ["............", ".....kk.....", "....krrk....", "...krwrrk...", "..krwrrrRk..", ".krwrrrrRRk.", ".kRrrrrRRRk.", "..kRrrRRRk..", "...kRrRRk...", "....kRRk....", ".....kk.....", "............"],
  ether: [".....kk.....", "....kwwk....", "....kwek....", "...kkwekk...", ".kkeewweekk.", "kwwwwwwwweEk", "kEeewwweeEEk", ".kkEewweEkk.", "...kkweEk...", "....keEk....", "....kEEk....", ".....kk....."],
  sun: ["............", ".....oo.....", ".o...oo...o.", "..o......o..", "....oooo....", "...oyyyyo...", "oo.oywwyo.oo", "oo.oywwyo.oo", "...oyyyyo...", "....oooo....", "..o......o..", ".o...oo...o."],
  moon: ["............", "....mmmm....", "...mmmM.....", "..mmmM......", "..mmM.......", ".mmmM.......", ".mmmM.......", ".mmmmM....M.", "..mmmmMMMmM.", "..mmmmmmmmM.", "...mmmmmmM..", "....MMMM...."],
  lock: ["............", "....kkkk....", "...kmmmmk...", "..kmk..kmk..", "..kmk..kmk..", ".kkkkkkkkkk.", ".kggggggggk.", ".kggggkgggk.", ".kgggkkgggk.", ".kggggggGGk.", ".kGGGGGGGGk.", ".kkkkkkkkkk."],
  mouseL: ["..kkkkkkkk..", ".kwwwkmmmmk.", "kwwwwkmmmmmk", "kwwwwkmmmmmk", "kwwwwkmmmmmk", "kkkkkkkkkkkk", "kmmmmmmmmmmk", "kmmmmmmmmmmk", "kmmmmmmmmmMk", "kMmmmmmmmMMk", ".kMMMMMMMMk.", "..kkkkkkkk.."],
  mouseR: ["..kkkkkkkk..", ".kmmmmkwwwk.", "kmmmmmkwwwwk", "kmmmmmkwwwwk", "kmmmmmkwwwwk", "kkkkkkkkkkkk", "kmmmmmmmmmmk", "kmmmmmmmmmmk", "kmmmmmmmmmMk", "kMmmmmmmmMMk", ".kMMMMMMMMk.", "..kkkkkkkk.."],
};

const cache = new Map<string, HTMLCanvasElement>();
/** 그림 하나를 제 크기(24 또는 12픽셀)의 캔버스로 돌려준다. 같은 그림은 한 번만 그린다. */
function native(name: string, o: { hot?: string; mid?: string; deep?: string } = {}): HTMLCanvasElement {
  const key = `${name}|${o.mid ?? ""}`, had = cache.get(key);
  if (had) return had;
  const small = SMALL[name], S = small ? 12 : 24, frame = createFrame(S, S), p = painterFor(frame);
  // 큰 그림은 한가운데를 (0, 0)으로 놓고 그린다
  if (small) p.sprite(small, PALETTE, 0, 0);
  else (p.place(12, 12), BIG[name]?.(p, o));
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d")!, img = g.createImageData(S, S);
  composite(frame, img.data, null, 1);
  g.putImageData(img, 0, 0);
  cache.set(key, cv);
  return cv;
}
/** 그림을 캔버스에 정수 배로 키워 그린다. px는 화면에서의 한 변의 크기 (CSS 픽셀)이고, 그 안에 들어가는 가장 큰 정수 배로 그려 가운데에 놓는다. */
export function paintIcon(cv: HTMLCanvasElement, name: string, px: number, o: { hot?: string; mid?: string; deep?: string } = {}): void {
  const src = native(name, o), k = Math.max(1, Math.floor(px / src.width)), dpr = Math.max(1, Math.round(devicePixelRatio || 1));
  cv.width = cv.height = src.width * k * dpr;
  cv.style.width = cv.style.height = `${src.width * k}px`;
  const g = cv.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  g.drawImage(src, 0, 0, cv.width, cv.height);
  cv.dataset.icon = `${name}|${o.mid ?? ""}|${px}`;
}
/** 그림이 든 캔버스 하나를 만든다. */
export function icon(name: string, px: number, o: { hot?: string; mid?: string; deep?: string } = {}): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.className = "ico";
  paintIcon(cv, name, px, o);
  return cv;
}
export const ICONS = [...Object.keys(BIG), ...Object.keys(SMALL)];
