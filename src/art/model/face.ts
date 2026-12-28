// 얼굴: 마인크래프트식 정육면체 머리(8단위)의 앞면 그림. 가로세로 64칸 (1단위 8픽셀).
// 표정마다 얼굴 앞에 붙는 얇은 판을 한 장씩 만들고, 게임이 하나만 켠다. 텍스처를 다시 칠하지 않는다.
// 눈은 '뜬 자리'의 그림과 눈동자 그림을 따로 두고 겹친다. 그래서 눈꺼풀만 바꿔 표정을 만든다.
// 눈동자에는 동심원 고리가 있다 (호문쿨루스의 표식).

import { hex, mix, type Paint, PX } from "./kit";
import type { RGBA, V3 } from "./types";

export const FACE = 64;

/** 눈동자의 색: 테두리, 밝은 고리, 짙은 고리, 안쪽의 밝은 고리, 동공. */
export type Iris = [RGBA, RGBA, RGBA, RGBA, RGBA];
export const iris = (...c: string[]): Iris => c.map(hex) as Iris;

// 화면 왼쪽 눈. 왼쪽이 눈꼬리다. 오른쪽 눈은 뒤집어 쓴다.
// K 속눈썹, k 아랫눈꺼풀의 옅은 선, e 눈가의 붉은 기, o 뜬 자리, s 눈꺼풀 그늘이 진 뜬 자리, c 쌍꺼풀 선
const EYES = {
  /** 남: 가늘고 곧은 눈매. */
  keen: [
    "...cccccccccc....",
    "..KKKKKKKKKKKK...",
    ".KKKKKKKKKKKKKKK.",
    "KKsssssssssssssKK",
    "K.ooooooooooooosK",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "...ooooooooooo...",
    "...ekkoooooookk..",
    "......kkkkkk.....",
  ],
  /** 남: 웃을 때. 아랫눈꺼풀이 올라온다. */
  keenSoft: [
    "...cccccccccc....",
    "..KKKKKKKKKKKK...",
    ".KKKKKKKKKKKKKKK.",
    "KKsssssssssssssKK",
    "K.ooooooooooooosK",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "...ooooooooooo...",
    "..ekkkoooooookkk.",
    ".....kkkkkkkk....",
    ".................",
  ],
  /** 남: 노려볼 때. 윗눈꺼풀의 안쪽이 내려온다. */
  keenGlare: [
    ".................",
    "..KKKKK..........",
    ".KKKKKKKKKK......",
    "KKsssKKKKKKKKK...",
    "K.oossssKKKKKKKK.",
    "..oooooosssssKKKK",
    "..ooooooooooossK.",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "..ooooooooooooo..",
    "...ooooooooooo...",
    "...ekkoooooookk..",
    "......kkkkkk.....",
  ],
  shut: [
    ".................",
    ".................",
    ".................",
    ".................",
    ".................",
    ".................",
    ".................",
    ".................",
    "K................",
    "KKK...........KK.",
    ".KKKKKKKKKKKKKK..",
    "....KKKKKKKKK....",
    "......kkkkkk.....",
  ],
} satisfies Record<string, string[]>;
export type EyeName = keyof typeof EYES;

// 눈동자: D 테두리, G 밝은 고리, r 짙은 고리, g 안쪽의 밝은 고리, P 동공
const IRIS8 = ["..DDDD..", ".DGGGGD.", "DGGrrGGD", "DGrPPrGD", "DGrPPrGD", "DGGrrGGD", ".DGGGGD.", "..DDDD.."];
const IRIS10 = ["...DDDD...", ".DDGGGGDD.", ".DGGrrGGD.", "DGGrggrGGD", "DGrgPPgrGD", "DGrgPPgrGD", "DGGrggrGGD", ".DGGrrGGD.", ".DDGGGGDD.", "...DDDD..."];

// 입: m 입술 선, n 옅은 선, u 아랫입술 아래의 그늘
const MOUTHS = {
  flat: ["nmmmmmmn", "........", "..uuuu.."],
  smile: ["m........m", "nmmmmmmmmn", "..........", "...uuuu..."],
  firm: [".mmmmmm.", "n......n", "........", "..uuuu.."],
} satisfies Record<string, string[]>;

export interface Mood {
  eye: EyeName;
  /** 눈썹: 올라간 높이(픽셀), 안쪽 끝이 바깥 끝보다 낮은 픽셀 수. */
  brow: [number, number];
  mouth: keyof typeof MOUTHS;
  /** 볼의 홍조 (0..1). */
  blush?: number;
}
export type Dot = (x: number, y: number, c: RGBA) => void;
export interface FaceLook {
  skin: RGBA; shade: RGBA; lash: RGBA; brow: RGBA;
  /** 화면 왼쪽(인물의 오른눈)과 오른쪽(왼눈)의 눈동자. */
  irisL: Iris; irisR: Iris;
  irisSize: 8 | 10;
  /** 화면 왼쪽 눈의 왼쪽 위 (픽셀)와, 눈 그림 안에서 눈동자의 왼쪽 위. */
  eyeAt: [number, number];
  irisAt: [number, number];
  /** 살갗 위에 먼저 그릴 것: 앞머리, 옆머리, 깃. 눈과 입은 그 뒤에 그린다. */
  dress?: (set: Dot) => void;
  moods: Record<string, Mood>;
}

export function drawFace(m: Mood, c: FaceLook): RGBA[] {
  const W = FACE, px: RGBA[] = Array.from({ length: W * W }, () => c.skin);
  const set: Dot = (x, y, q) => void (x >= 0 && x < W && y >= 0 && y < W && (px[y * W + x] = q));
  const soft = mix(c.skin, c.shade, 0.55), rosy = mix(c.skin, hex("#e0705c"), 0.5), white = hex("#f7f5f4"), dim = hex("#c4bfd0");
  if (m.blush) for (const x0 of [8, W - 18]) for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) if (!((i === 0 || i === 9) && j !== 1)) set(x0 + i, 43 + j, mix(c.skin, hex("#f08a78"), 0.5 * m.blush));
  c.dress?.(set);
  // 코
  set(W / 2 - 1, 46, soft), set(W / 2, 46, c.shade), set(W / 2, 45, soft);
  // 눈
  const art = EYES[m.eye], sprite = c.irisSize === 8 ? IRIS8 : IRIS10, [ex, ey] = c.eyeAt, [ix, iy] = c.irisAt;
  for (const flip of [false, true]) {
    const I = flip ? c.irisR : c.irisL, ink: Record<string, RGBA> = { D: I[0], G: I[1], r: I[2], g: I[3], P: I[4] };
    const X = (i: number) => (flip ? W - 1 - (ex + i) : ex + i);
    art.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === ".") return;
        if (ch === "K") return set(X(i), ey + j, c.lash);
        if (ch === "k") return set(X(i), ey + j, mix(c.shade, c.lash, 0.45));
        if (ch === "e") return set(X(i), ey + j, rosy);
        if (ch === "c") return set(X(i), ey + j, mix(c.shade, c.lash, 0.2));
        // 뜬 자리: 눈동자가 걸치면 눈동자, 아니면 흰자. 눈꺼풀 그늘 아래는 한 단 어둡다
        const si = flip ? sprite.length - 1 - (i - ix) : i - ix, q = sprite[j - iy]?.[si];
        let col = q && q !== "." ? ink[q] : white;
        if (ch === "s") col = q && q !== "." ? mix(col, c.lash, 0.42) : dim;
        set(X(i), ey + j, col);
      }),
    );
    if (m.eye !== "shut") {
      // 빛: 화면 왼쪽 위에 크게, 오른쪽 아래에 작게. 속눈썹은 덮지 않는다
      const gx = (flip ? W - 1 - (ex + ix + sprite.length - 1) : ex + ix) + 1, gy = ey + iy + 2;
      const glint = (x: number, y: number, q: RGBA) => { const at = art[y - ey]?.[flip ? W - 1 - x - ex : x - ex]; if (at === "o" || at === "s") set(x, y, q); };
      for (const [i, j] of c.irisSize === 8 ? [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0]] : [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2]]) glint(gx + i, gy + j, hex("#ffffff"));
      glint(gx + sprite.length - 3, gy + sprite.length - 4, mix(I[1], hex("#ffffff"), 0.7));
    }
  }
  // 눈썹: 안쪽이 굵고 바깥이 가늘다
  const [up, tilt] = m.brow;
  for (const s of [-1, 1])
    for (let d = 0; d < 15; d++) {
      const x = Math.round((W - 1) / 2 + s * (6 + d)), y = Math.round(ey - 2 - up + tilt * (1 - d / 14) + (d > 12 ? 1 : 0));
      set(x, y, c.brow);
      if (d < 10) set(x, y + 1, c.brow);
    }
  // 입
  const mouth = MOUTHS[m.mouth], mx = W / 2 - mouth[0].length / 2, my = 53, lip = hex("#8f4a44");
  mouth.forEach((row, j) => [...row].forEach((ch, i) => ch !== "." && set(mx + i, my + j, ch === "m" ? lip : ch === "n" ? mix(c.skin, lip, 0.45) : soft)));
  return px;
}

/** 얼굴 그림을 머리 앞면(-Z)에 입히는 칠. low는 머리의 아랫면 높이, rest는 다른 면의 칠. */
export const facePaint = (px: RGBA[], low: number, rest: Paint): Paint => (t) =>
  t.nz < -0.5 ? px[Math.min(FACE - 1, Math.floor((low + 8 - t.y) / PX)) * FACE + Math.min(FACE - 1, Math.floor((4 - t.x) / PX))] : rest(t);

/** 표정마다 판 한 장을 놓는다. 뼈의 이름은 face_표정이다. */
export function placeFaces(add: (bone: string, from: V3, to: V3, paint: Paint) => void, low: number, c: FaceLook): string[] {
  return Object.entries(c.moods).map(([name, m]) => {
    const bone = `face_${name}`;
    add(bone, [-4, low, -4.0625], [4, low + 8, -3.99], facePaint(drawFace(m, c), low, () => c.skin));
    return bone;
  });
}
