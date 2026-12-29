// alles(앞선 게임)의 src/art/model/faces.ts를 가져와 눈동자의 고리를 더했다.
// 표정: 얼굴 앞에 붙는 얇은 판을 표정마다 한 벌씩 만들어 두고, 게임이 그때그때 하나만 켠다 (src/render/hero-model.ts).
// 얼굴은 1단위에 4픽셀, 가로 40칸 세로 39칸이다. 눈, 입, 볼을 따로 그려 겹치므로 표정을 더하려면 MOODS에 한 줄만 적으면 된다.

import { hex, type Paint } from "./kit";
import type { RGBA, V3 } from "./types";

/** 눈꺼풀이 내려온 정도(바깥, 안쪽)나 정해 둔 모양. */
type Eye = [number, number] | "smile" | "blink" | "squeeze" | "wide";
export interface Mood {
  /** 화면 왼쪽 눈과 오른쪽 눈. 하나만 적으면 둘 다. */
  eyes: Eye | { left: Eye; right: Eye };
  /** 눈썹: 높이와, 안쪽이 내려온 각도(도). */
  brow: [number, number];
  mouth: keyof typeof MOUTHS;
  blush?: boolean;
  tear?: boolean;
  sweat?: boolean;
}
export const MOODS = {
  calm: { eyes: [0, 0], brow: [0, -4], mouth: "soft" },
  blink: { eyes: "blink", brow: [-0.1, -4], mouth: "soft" },
  smile: { eyes: "smile", brow: [0.3, -8], mouth: "smile", blush: true },
  laugh: { eyes: "smile", brow: [0.5, -10], mouth: "laugh", blush: true },
  wink: { eyes: { left: [0, 0], right: "smile" }, brow: [0.3, -6], mouth: "cat", blush: true },
  shy: { eyes: [2, 2], brow: [0, -14], mouth: "shy", blush: true },
  fight: { eyes: [0, 3], brow: [-0.5, 16], mouth: "firm" },
  shout: { eyes: [0, 3], brow: [-0.4, 20], mouth: "shout" },
  hurt: { eyes: { left: [3, 4], right: "squeeze" }, brow: [-0.3, -12], mouth: "hurt", sweat: true },
  surprise: { eyes: "wide", brow: [0.8, -6], mouth: "oh" },
  sad: { eyes: [3, 0], brow: [0, -20], mouth: "frown", tear: true },
} satisfies Record<string, Mood>;
export type MoodName = keyof typeof MOODS;

// 화면 왼쪽 눈. 왼쪽이 눈꼬리다. 오른쪽 눈은 뒤집어 쓰고, 빛은 둘 다 같은 쪽에 찍는다
const EYE = [
  "....KKKKKK..",
  "..KKKKKKKKK.",
  "KKKKDDDDDDKK",
  ".KKDDDDDDDDK",
  "..WDDDDDDDDW",
  "..WDDDPPDDDW",
  "..WDDPPPPDDW",
  "..WGGPPPPGGW",
  "..WGGGPPGGGW",
  "...GGGGGGGG.",
  "...gghhhhgg.",
  "....eeeeee..",
];
// 날카로운 눈: 눈꼬리가 치켜 올라가고 동공이 세로로 가늘다
const SHARP = [
  "KK..........",
  ".KKKKKKKKK..",
  "..KKKKKKKKKK",
  "..KKDDDDDDDK",
  "..WDDDPPDDDW",
  "..WDDDPPDDDW",
  "..WGGGPPGGGW",
  "..WGGGPPGGGW",
  "...gggPPggg.",
  "....ghhhhg..",
  "....eeeeee..",
  "............",
];
const WIDE = [
  "....KKKKKK..",
  "..KKWWWWWKK.",
  "KKKWWWWWWWWK",
  "..KWWDDDDWWK",
  "..WWDDDDDDWW",
  "..WWDDPPDDWW",
  "..WWGGPPGGWW",
  "..WWGGGGGGWW",
  "..WWWggggWWW",
  "...WWWWWWWW.",
  "....eeeeee..",
  "............",
];
// 주인공이 고르는 다른 눈매. 처진 눈, 나른한 눈, 또렷하고 가는 눈, 동공이 둥근 치켜 올라간 눈
const DROOP = [
  ".......KKKK.",
  "....KKKKKKKK",
  "..KKKKDDDDKK",
  ".KKDDDDDDDDK",
  "KKWDDDDDDDDW",
  "KKWDDDPPDDDW",
  ".KWDDPPPPDDW",
  "..WGGPPPPGGW",
  "..WGGGPPGGGW",
  "...GGGGGGGG.",
  "...gghhhhgg.",
  "....eeeeee..",
];
const SLEEPY = [
  "............",
  "............",
  "............",
  "KK.KKKKKKK..",
  ".KKKKKKKKKKK",
  "..kDDDDDDDDk",
  "..WDDPPPPDDW",
  "..WGGPPPPGGW",
  "..WGGGPPGGGW",
  "...GGGGGGGG.",
  "...gghhhhgg.",
  "....eeeeee..",
];
const KEEN = [
  "............",
  "............",
  "..KKKKKKKK..",
  "KKKKKKKKKKKK",
  "..WDDDDDDDWK",
  "..WDDPPPDDWW",
  "..WGDPPPDGWW",
  "..WGGPPPGGWW",
  "...GGGGGGGW.",
  "....ghhhgg..",
  "....kkkkkk..",
  "............",
];
const FOX = [
  "KK..........",
  ".KKKKKKKKK..",
  "..KKKKKKKKKK",
  "..KKDDDDDDDK",
  "..WDDDDDDDDW",
  "..WDDDPPDDDW",
  "..WDDPPPPDDW",
  "..WGGPPPPGGW",
  "...GGGPPGGG.",
  "....ghhhhg..",
  "....eeeeee..",
  "............",
];
/** 눈매마다의 그림과 큰 빛이 찍히는 자리. */
const SHAPES = {
  round: [EYE, [[1, 4], [2, 4], [3, 4], [1, 5], [2, 5], [3, 5], [1, 6], [2, 6]]],
  sharp: [FOX, [[1, 4], [2, 4], [1, 5], [2, 5], [1, 6]]],
  droop: [DROOP, [[1, 4], [2, 4], [3, 4], [1, 5], [2, 5], [3, 5], [1, 6], [2, 6]]],
  sleepy: [SLEEPY, [[1, 6], [2, 6], [1, 7], [2, 7]]],
  keen: [KEEN, [[1, 5], [2, 5], [1, 6]]],
  /** 수리나의 눈: 치켜 올라가고 동공이 처음부터 세로다. */
  drake: [SHARP, [[1, 4], [2, 4], [1, 5], [2, 5], [1, 6]]],
} satisfies Record<string, [string[], number[][]]>;
export type EyeShape = keyof typeof SHAPES;
const SHUT = {
  smile: ["............", "............", "............", "............", "...KKKKKK...", ".KKKKKKKKKK.", "KKK......KKK", "KK........KK"],
  blink: ["............", "............", "............", "............", "............", "............", "KK........KK", "KKKK....KKKK", "..KKKKKKKK..", "....kkkk...."],
  // 질끈 감은 눈: 눈꼬리 쪽이 내려간 굵은 선과 그 위의 주름
  squeeze: ["............", "............", "............", "............", ".......kkk..", "....KKKKKKKK", "..KKKKKKKK..", "KKKKK.......", "KK..k.......", "...k........"],
};
// 입: m은 입술 선, n은 살빛에 가까운 옅은 선(끝을 부드럽게 푼다), L은 입 안, l은 혀, t는 이, f는 송곳니 자리
const MOUTHS = {
  soft: ["n......n", ".mmmmmm."],
  smile: ["n........n", ".mm....mm.", "...mmmm..."],
  cat: ["n..mm..n", ".mm..mm."],
  shy: ["n....n", ".mmmm."],
  firm: [".mmmmmm.", "n......n"],
  laugh: ["n..........n", ".mmmmmmmmmm.", ".mfttttttfm.", "..mLLLLLLm..", "..mLllllLm..", "...mmmmmm..."],
  shout: ["..mmmmmm..", ".mttttttm.", ".mfLLLLfm.", ".mLLLLLLm.", "..mllllm..", "...mmmm..."],
  hurt: ["..mmmm..", ".mttttm.", "mLLLLLLm", ".mmmmmm."],
  oh: [".mm.", "mLLm", "mLLm", "mLLm", ".mm."],
  frown: ["..mmmm..", "nm....mn"],
};

export interface FaceColors {
  skin: RGBA; shade: RGBA; lash: RGBA; brow: RGBA;
  /** 볼의 주근깨나 비늘처럼 살갗에 찍힌 점. */
  marks?: (number | RGBA)[][];
  /** 눈매. 없으면 둥근 눈. */
  eyes?: EyeShape;
  /** 세로로 가는 동공. */
  slit?: boolean;
  /** 눈동자에 동심원 고리를 그린다 (호문쿨루스의 표식). */
  rings?: boolean;
  /** 무뚝뚝한 얼굴: 평소에는 입을 곧게 다물고 볼이 붉지 않다. */
  stern?: boolean;
  /** 무뚝뚝해도 볼은 붉다. */
  rosy?: boolean;
  /** 화면 오른쪽 눈의 색을 다르게. */
  iris2?: [RGBA, RGBA, RGBA, RGBA];
  /** 눈썹의 생김새 (게임이 직접 그리는 얼굴만). */
  browAs?: "thin" | "thick" | "short";
  /** 웃거나 외칠 때 보이는 송곳니. */
  fang?: boolean;
  /** 눈동자: 위(짙음), 가운데, 아래(밝음), 맨 아래의 빛. */
  iris: [RGBA, RGBA, RGBA, RGBA];
}
/** 얼굴 그림의 크기 (픽셀). */
export const FACE = 40;
const W = FACE, H = FACE;

/** 표정 하나를 칸마다의 색으로 그린다. */
function draw(m: Mood, c: FaceColors): RGBA[] {
  const px: RGBA[] = Array.from({ length: W * H }, (_, i) => (i < W * 12 ? c.shade : c.skin));
  const set = (x: number, y: number, q: RGBA) => void (x >= 0 && x < W && y >= 0 && y < H && (px[y * W + x] = q));
  const glint = (x: number, y: number, q: RGBA) => px[y * W + x] !== c.lash && set(x, y, q);
  const [shape, shine] = SHAPES[c.eyes ?? "round"];
  let iris = c.iris;
  const ink = (): Record<string, RGBA> => ({
    K: c.lash, k: c.shade, D: iris[0], G: iris[1], g: iris[2], h: iris[3], R: [0, 1, 2].map((k) => (iris[0][k] * 3 + iris[1][k]) / 4).concat(255) as RGBA, P: hex("#0b1f2a"), W: hex("#f4f5ff"), e: hex("#eba893"),
    m: hex("#a8505a"), n: hex("#dc9488"), f: c.fang ? hex("#fffaf6") : hex("#93354a"), l: hex("#ee8580"), t: hex("#fff4ee"), L: hex("#93354a"),
  });
  let INK = ink();
  const stamp = (art: string[], x: number, y: number, flip = false) =>
    art.forEach((row, j) => [...row].forEach((ch, i) => ch !== "." && set(x + (flip ? row.length - 1 - i : i), y + j, INK[ch])));
  // 볼: 옅은 홍조. 부끄럽거나 웃으면 짙어진다
  const mix = (q: string, k: number): RGBA => { const t = hex(q); return [0, 1, 2].map((i) => c.skin[i] + (t[i] - c.skin[i]) * k).concat(255) as RGBA; };
  const pale = c.skin[0] > 235 && c.skin[1] > 205, pink = pale ? (m.blush ? hex("#ffa292") : hex("#ffc4b0")) : mix("#ff7a6a", m.blush ? 0.42 : 0.18);
  if (!c.stern || c.rosy || m.blush) for (const x of [4, 29]) for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) if (!((i === 0 || i === 6) && j !== 1)) set(x + i, 26 + j, pink);
  if (m.blush) for (const x of [6, 8, 31, 33]) set(x, 27, pale ? hex("#f07c78") : mix("#f0605c", 0.62)), set(x + 1, 26, pale ? hex("#f07c78") : mix("#f0605c", 0.62));
  for (const [x, y, q] of c.marks ?? []) set(x as number, y as number, q as RGBA);
  set(19, 28, c.shade);
  set(20, 28, c.shade);
  const pair = typeof m.eyes === "object" && !Array.isArray(m.eyes) ? m.eyes : { left: m.eyes as Eye, right: m.eyes as Eye };
  for (const [eye, x, flip] of [[pair.left, 4, false], [pair.right, 24, true]] as const) {
    const y = 14;
    iris = flip && c.iris2 ? c.iris2 : c.iris;
    INK = ink();
    if (typeof eye === "string" && eye !== "wide") {
      stamp(SHUT[eye], x, y + 1, flip);
      continue;
    }
    const art = (eye === "wide" ? WIDE : shape).map((r) => [...r]);
    if (c.slit) art.forEach((r, j) => r.forEach((ch, i) => { if (j > 3 && j < 9 && "DGP".includes(ch)) r[i] = i === 6 || i === 7 ? "P" : ch === "P" ? (j < 7 ? "D" : "G") : ch; }));
    if (Array.isArray(eye))
      // 눈꺼풀: 칸마다 내려온 만큼 위를 지우고 그 자리에 속눈썹을 다시 긋는다
      for (let i = 0; i < 12; i++) {
        const drop = Math.round(eye[0] + ((eye[1] - eye[0]) * i) / 11), top = art.findIndex((r) => r[i] !== "."), thick = shape.filter((r) => r[i] === "K").length;
        if (!drop || top < 0) continue;
        for (let j = 0; j < 12; j++) if (j < top + drop) art[j][i] = ".";
        for (let j = 0; j < thick; j++) if (top + drop + j < 11) art[top + drop + j][i] = "K";
      }
    if (c.rings) {
      // 고리: 눈동자의 본래 명암은 두고, 동공 둘레에 밝은 고리와 짙은 고리를 한 줄씩 얹는다
      const cells = art.flatMap((r, j) => r.flatMap((ch, i) => ("DGghP".includes(ch) ? [[i, j]] : [])));
      const pupil = cells.filter(([i, j]) => art[j][i] === "P"), cx = pupil.reduce((a, q) => a + q[0], 0) / pupil.length, cy = pupil.reduce((a, q) => a + q[1], 0) / pupil.length;
      for (const [i, j] of cells) {
        const d = Math.hypot(i - cx, j - cy);
        art[j][i] = d < 1.2 ? "P" : d < 2.1 ? "h" : d < 3.0 ? "R" : art[j][i] === "P" ? "G" : art[j][i];
      }
    }
    stamp(art.map((r) => r.join("")), x, y, flip);
    // 빛: 왼쪽 위에 크게, 오른쪽 아래에 작게
    const ix = flip ? x + 1 : x + 3, white = hex("#ffffff"), low = Array.isArray(eye) ? Math.round((eye[0] + eye[1]) / 2) : 0;
    // 고리가 있는 눈은 빛을 작게 찍어 고리를 가리지 않는다
    for (const [i, j] of eye === "wide" ? [[2, 4], [3, 4], [2, 5]] : c.rings ? shine.slice(0, 2) : shine) glint(ix + i, y + j + Math.min(2, low), white);
    if (eye !== "wide" && !c.rings) glint(ix + 6, y + 8, white), glint(ix + 5, y + 9, iris[3]);
  }
  const mouth = c.stern && m.mouth === "soft" ? [".mmmmmm."] : MOUTHS[m.mouth];
  stamp(mouth, 20 - mouth[0].length / 2, 31);
  if (m.tear) for (const [x, y, q] of [[7, 26, "#bfe8ff"], [7, 27, "#8fd0ff"], [7, 28, "#8fd0ff"], [8, 28, "#ffffff"], [7, 29, "#6ab4f0"], [32, 26, "#bfe8ff"], [32, 27, "#8fd0ff"]] as const) set(x, y, hex(q));
  if (m.sweat) for (const [x, y, q] of [[35, 13, "#bfe8ff"], [35, 14, "#8fd0ff"], [34, 15, "#8fd0ff"], [35, 15, "#ffffff"], [36, 15, "#6ab4f0"], [35, 16, "#6ab4f0"]] as const) set(x, y, hex(q));
  return px;
}

/** 살갗에 찍는 점과 흉터, 문양. tint는 문양의 색이다. */
export function markDots(id: string, skin: RGBA[], tint: RGBA[]): [number, number, RGBA][] {
  const at = (c: RGBA, ...p: [number, number][]): [number, number, RGBA][] => p.map(([x, y]) => [x, y, c]);
  const line = (c: RGBA, x0: number, x1: number, y: number) => at(c, ...Array.from({ length: x1 - x0 + 1 }, (_, i): [number, number] => [x0 + i, y]));
  const both = (q: [number, number, RGBA][]): [number, number, RGBA][] => q.flatMap(([x, y, c]) => [[x, y, c], [39 - x, y, c]]);
  const seam: RGBA = [skin[1][0], skin[1][1], skin[1][2], 255], pit: RGBA = [(skin[2][0] + skin[1][0]) / 2, (skin[2][1] + skin[1][1]) / 2, (skin[2][2] + skin[1][2]) / 2, 255];
  if (id === "freckles") return both(at(pit, [6, 28], [8, 26], [10, 28], [12, 26])).concat(at(pit, [18, 26], [21, 27]));
  if (id === "mole") return at(skin[0], [33, 27], [34, 27]);
  if (id === "scar") return [...at(seam, [31, 24], [31, 25], [30, 26], [30, 27], [29, 28], [29, 29], [28, 30], [28, 31]), ...at(pit, [32, 26], [29, 26], [31, 29], [27, 29])];
  if (id === "slash") return at(seam, [30, 8], [30, 9], [30, 10], [29, 11], [29, 12], [29, 13], [28, 26], [28, 27], [27, 28], [27, 29], [27, 30], [31, 9], [28, 29]);
  if (id === "paint") return both([...line(tint[2], 5, 11, 27), ...line(tint[3], 6, 10, 29)]);
  if (id === "tears") return both([...at(tint[2], [9, 26], [9, 27], [9, 28], [9, 29], [9, 30], [9, 31]), ...at(tint[1], [10, 26], [10, 27], [10, 28], [10, 29])]);
  return [];
}

/** 게임이 고른 색과 눈매로 바로 그리는 얼굴: 표정마다 얼굴(턱의 바깥은 빈칸)과 눈썹 그림 한 장씩. */
export function paintedFaces(c: FaceColors): { name: MoodName; face: RGBA[]; brows: RGBA[] }[] {
  const none: RGBA = [0, 0, 0, 0];
  return (Object.entries(MOODS) as [MoodName, Mood][]).map(([name, m]) => {
    const brows: RGBA[] = Array.from({ length: W * H }, () => none), [up, tilt] = m.brow, as = c.browAs ?? "thin", half = as === "short" ? 2.5 : 4.5;
    for (const s of [-1, 1])
      for (let d = -half; d <= half; d++) {
        // d는 바깥에서 안쪽으로. 안쪽이 굵고 눈꼬리 쪽은 가늘어진다
        const x = Math.floor(20 + s * (10.2 - d)), y = Math.round(11.4 - up * 4 + Math.tan((tilt * Math.PI) / 180) * d), thick = as === "thin" ? (d > -1 ? 2 : 1) : as === "thick" ? (d > -2.5 ? 3 : 2) : 3;
        for (let j = 0; j < thick; j++) if (y + j >= 0 && y + j < H) brows[(y + j) * W + x] = c.brow;
      }
    const face = draw(m, c).map((q, i): RGBA => {
      const y = Math.floor(i / W), x = Math.abs((i % W) - 19.5) / 4;
      return x < (y < 28 ? 5 : y < 32 ? 4.75 : y < 36 ? 4 : y < 39 ? 2.75 : 0) ? [q[0], q[1], q[2], 255] : none;
    });
    return { name, face, brows };
  });
}

/** 표정마다 판 한 벌을 놓는다. N은 목의 높이, z는 얼굴 앞면의 자리. 뼈의 이름은 face_표정이다. */
export function placeFaces(add: (bone: string, from: V3, to: V3, paint: Paint, rot?: V3) => void, N: number, z: number, c: FaceColors): string[] {
  return Object.entries(MOODS).map(([name, m]) => {
    const px = draw(m, c), bone = `face_${name}`;
    const paint: Paint = (t) => (t.nz > -0.5 ? c.skin : px[Math.floor((N + 10 - t.y) * 4) * W + Math.floor((5 - t.x) * 4)] ?? c.skin);
    // 턱으로 갈수록 좁아지는 네 단
    for (const [w, lo, hi] of [[5, 3, 10], [4.75, 2, 3], [4, 1, 2], [2.75, 0.25, 1]]) add(bone, [-w, N + lo, z - 0.12], [w, N + hi, z + 0.02], paint);
    // 눈썹은 앞머리 위로 비쳐 보이게 따로 띄운다
    const [up, tilt] = (m as Mood).brow;
    for (const s of [1, -1]) add(bone, [s * 2.55 - 1.15, N + 6.95 + up, z - 1.02], [s * 2.55 + 1.15, N + 7.28 + up, z - 0.92], () => c.brow, [0, 0, s * tilt]);
    return bone;
  });
}
