// 리피르 (주인공, 남). 설정화: docs/character/sheets/lifir*.webp
// 마인크래프트식 몸: 머리 8×8×8, 몸통 8×12×4, 팔과 다리 4×12×4. 키 32단위. 옷은 텍스처로 그린다 (1단위 8픽셀).
// 장비(어깨 갑옷, 팔 철갑, 가죽띠, 허리띠, 장화, 망토, 검)는 몸 위에 따로 끼우는 부품이다.
// 모델은 -Z(앞)를 보고 오른손이 +X다. 팔꿈치와 무릎이 굽는다. 검은 싸울 때만 손에 나타난다 (blade 뼈를 켜고 끈다).

import { drawFace, facePaint, type FaceLook, iris, placeFaces } from "./face";
import { cel, facing, hash, hex, on, type Paint, pick, PX, ramp, sculpt } from "./kit";
import { placeSword } from "./prima";
import type { AnimDef, BoneDef, Key, ModelDef, RGBA, Texel, V3 } from "./types";

const { boxes, add, pair, bar } = sculpt();
const C = {
  skin: ramp("#8c5546", "#c4866c", "#e8b08e", "#f6cdab", "#ffe4c9"),
  hair: ramp("#06070a", "#0e1016", "#191c26", "#272c3a", "#3d4558", "#5b6680"),
  silver: ramp("#4f5567", "#7c8396", "#adb4c2", "#d9dde6", "#f6f8fb"),
  jacket: ramp("#0b0d0c", "#141816", "#1d2420", "#29322d", "#38433d"),
  shirt: ramp("#09090b", "#101013", "#17171c", "#212127"),
  pants: ramp("#0d0e11", "#16171c", "#202228", "#2c2f37", "#3a3e48"),
  cape: ramp("#08080b", "#101016", "#191920", "#23232d", "#30303d"),
  lining: ramp("#2a0711", "#4a0e1a", "#6e1523", "#931e2b", "#b62d37"),
  gold: ramp("#4a3214", "#7a5622", "#ad8336", "#d4ab52", "#f3d98c"),
  steel: ramp("#1c1f28", "#313541", "#4d5361", "#727a88", "#9ea6b2", "#cdd3da", "#f4f6f8"),
  leather: ramp("#1a100d", "#2b1b15", "#412a20", "#5a3c2e", "#76523f"),
  boot: ramp("#0c0a0b", "#151112", "#1f1819", "#2b2223", "#3a2e2f"),
  core: ramp("#0f5f88", "#1f9cc8", "#4fd3ec", "#aef2fb", "#ffffff"),
};
const one = (x: number) => x < PX * 1.01, two = (x: number) => x < PX * 2.01, line = (a: number, b: number) => Math.abs(a - b) < PX / 2 + 0.001;
const skin = (lift = 0): Paint => (t) => pick(C.skin, 0.72 + 0.08 * t.ny - 0.03 * t.nz + lift);

// ---- 머리카락의 칠
/** 결: 두 픽셀 폭의 가닥마다 밝기가 조금씩 다르고, 이마 위로 윤기가 톱니처럼 걸린다. */
const strand = (t: Texel) => Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) / (PX * 2) + 64);
const tone = (s: number, y: number, lift = 0): RGBA => {
  const h = hash(s, 7), ring = y - 30.5 - Math.abs((s % 6) - 3) * PX;
  return pick(C.hair, 0.4 + lift + (h > 0.8 ? 0.16 : h < 0.15 ? -0.14 : 0) + (ring > 0 && ring < 0.45 ? 0.32 : 0));
};
/** 은빛으로 세는 끝. k는 색이 바뀌는 높이에서 내려온 길이. */
const ash = (s: number, k: number): RGBA => pick(C.silver, Math.min(0.72, 0.08 + k * 0.4) + (hash(s, 11) > 0.7 ? 0.1 : 0));
const lock = (lift = 0): Paint => (t) => (Math.abs(t.ny) > 0.5 ? pick(C.hair, 0.52 + lift + (hash(strand(t), 7) > 0.75 ? 0.14 : 0)) : tone(strand(t), t.y, lift - (one(on(t).low) ? 0.12 : 0)));
/** 아래로 갈수록 은빛으로 세는 가닥. at은 색이 바뀌는 높이. */
const fade = (at: number, lift = 0): Paint => (t) => {
  const s = strand(t), k = at + (hash(s, 3) - 0.5) * 1.1 - t.y;
  return k > 0 && Math.abs(t.ny) < 0.5 ? ash(s, k) : lock(lift)(t);
};
const white: Paint = (t) => pick(C.silver, 0.8 + 0.1 * t.ny + (t.x < STREAK[0] + PX * 1.01 && Math.abs(t.nz) > 0.5 ? -0.3 : t.x < STREAK[0] + PX * 3.01 && t.x > STREAK[0] + PX * 2 ? -0.14 : 0) + (t.y > 30.5 && t.y < 30.9 ? 0.2 : 0));
/** 앞머리의 흰 가닥이 지나는 자리 (X). */
const STREAK: [number, number] = [-0.75, 0];
/** 앞머리의 가닥: X의 범위와 끝의 높이. 눈 위는 짧고, 눈 사이와 바깥은 길다. */
const BANGS: [number, number, number][] = [[3.0, 4.0, 27.75], [1.75, 3.0, 29.5], [0.75, 1.75, 29.25], [0, 0.75, 29.625], [STREAK[0], STREAK[1], 27.75], [-1.75, -0.75, 29.5], [-3.0, -1.75, 29.375], [-4.0, -3.0, 27.75]];

// ---- 머리: 정육면체 하나. 얼굴, 옆과 뒤의 머리카락, 턱 아래의 세운 깃을 그림으로 그린다
const look: FaceLook = {
  skin: C.skin[3], shade: C.skin[2], lash: hex("#15121a"), brow: hex("#1b1c26"),
  irisL: iris("#8a4310", "#f6c33a", "#cf7f1c", "#ffdf70", "#3b1c08"),
  irisR: iris("#6e1016", "#ee3a30", "#a81a22", "#ff6a58", "#2c0508"),
  irisSize: 10, eyeAt: [9, 27], irisAt: [4, 2],
  dress: (set) => {
    const W = 64;
    // 턱: 아래 모서리를 목의 그늘과 세운 깃으로 채워 턱선을 좁힌다. 깃의 안쪽은 붉고 윗모서리는 금테다
    for (let y = 50; y < W; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.abs(x - 31.5) - (31.5 - Math.max(0, y - 51) * 1.75);
        if (d <= 0) continue;
        const top = 51 + (31.5 - Math.abs(x - 31.5)) / 1.75;
        set(x, y, d < 2.5 ? C.skin[1] : y - top < 4 && d > 4 ? C.gold[y - top < 2.5 ? 3 : 1] : Math.abs(x - 31.5) > 28 ? C.jacket[2] : pick(C.lining, 0.5 + (y - 56) * 0.03));
      }
    for (let x = 14; x < 50; x++) if (Math.abs(x - 31.5) < 31.5 - 12 * 1.75) set(x, 63, C.skin[2]);
    // 앞머리와 그 그늘. 3D 가닥이 이 위를 덮는다
    for (let x = 0; x < W; x++) {
      const mx = 4 - (x + 0.5) * PX, b = BANGS.find(([a, z]) => mx >= a && mx < z)!, low = Math.round((32 - b[2]) / PX) - 1, s = Math.floor(mx / (PX * 2) + 64);
      for (let y = 0; y < low + 3; y++) set(x, y, y >= low ? C.skin[2] : mx >= STREAK[0] && mx < STREAK[1] ? C.silver[4] : tone(s, 32 - y * PX));
    }
    // 옆머리: 얼굴의 양 끝으로 내려와 은빛으로 끝난다
    for (const x of [0, 1, 2, W - 3, W - 2, W - 1]) for (let y = 0; y < 40; y++) set(x, y, y > 33 ? ash(x, (y - 33) / 6) : tone(x, 32 - y * PX));
    for (const x of [3, W - 4]) for (let y = 30; y < 41; y++) set(x, y, C.skin[2]);
  },
  moods: {
    neutral: { eye: "keen", brow: [0, 2], mouth: "flat" },
    smile: { eye: "keenSoft", brow: [1, 0], mouth: "smile", blush: 0.4 },
    angry: { eye: "keenGlare", brow: [-2, 5], mouth: "firm" },
    blink: { eye: "shut", brow: [-1, 1], mouth: "flat" },
  },
};
const collarBand = (t: Texel): RGBA | null => (t.y < 25 ? (t.y > 24.75 ? C.gold[3] : t.y > 24.625 ? C.gold[1] : C.jacket[2]) : null);
const headSkin: Paint = (t) => {
  const s = strand(t);
  if (t.ny > 0.5) return lock()(t);
  if (t.ny < -0.5) return C.skin[1];
  const nape = 25.75 + (hash(s, 3) - 0.5) * 1.1;
  if (t.nz > 0.5) return collarBand(t) ?? (t.y < nape ? ash(s, nape - t.y) : tone(s, t.y));
  // 옆얼굴: 귀 뒤는 머리카락, 앞은 뺨. 귀 앞으로 구레나룻이 내려온다
  if (t.z > 0.75 || t.y > 29.5) return collarBand(t) ?? (t.y < nape ? ash(s, nape - t.y) : tone(s, t.y));
  if (t.z < -2.25 && t.z > -3.5 && t.y > 26.75) return t.y < 27.75 ? ash(s, 27.75 - t.y) : tone(s, t.y);
  if (t.z > -0.75 && t.z < 0.375 && t.y > 27 && t.y < 28.5) return line(t.z, -0.1875) && t.y > 27.375 && t.y < 28.25 ? C.skin[1] : C.skin[2];
  if (t.z > -2.5) return collarBand(t) ?? (t.y < 25.375 ? C.skin[1] : C.skin[3]);
  return t.y < 24.5 ? C.skin[1] : C.skin[3];
};
add("head", [-4, 24, -4], [4, 32, 4], facePaint(drawFace(look.moods.neutral, look), 24, headSkin));
const faces = placeFaces(add, 24, look);

// ---- 머리카락 (머리 위에 한 겹 씌운다): 짧고 삐친 검은 머리. 앞머리의 흰 가닥 하나, 옆과 목덜미의 끝은 은빛
const crown: Paint = (t) => (t.x >= STREAK[0] && t.x < STREAK[1] && t.z < -2.25 ? white(t) : lock()(t));
add("head", [-4.5, 31.5, -4.5], [4.5, 32.5, 4.5], crown);
add("head", [-3.75, 32.5, -3.875], [3.75, 32.875, 3.75], crown);
add("head", [-4.5, 26, 4], [4.5, 31.5, 4.5], lock());
add("head", [-3.5, 25, 4], [3.5, 26, 4.375], fade(25.9));
pair("head", [4, 28.5, -4.5], [4.5, 31.5, 4.5], lock());
pair("head", [4, 25.75, 1], [4.5, 28.5, 4.5], fade(26.5));
pair("head", [4, 26.75, -3.5], [4.375, 28.5, -2.25], fade(27.75));
// 앞머리: 이마를 덮는 띠와 들쭉날쭉한 가닥
add("head", [-4.5, 30, -4.5], [4.5, 31.5, -4.0625], crown);
for (const [a, b, low] of BANGS) {
  const paint = a === STREAK[0] ? white : lock(0.02), z = a === STREAK[0] ? -4.5625 : -4.5;
  // 짧은 가닥은 뾰족한 끝만 둔다
  if (low + 0.5 < 30) add("head", [a, low + 0.5, z], [b, 30, -4.0625], paint);
  add("head", [a + 0.25, low, z + 0.0625], [b - 0.25, Math.min(30, low + 0.5), -4.0625], paint);
}
// 삐친 가닥들과 정수리의 한 올
add("head", [1.5, 32.5, 0.25], [3.25, 33.375, 1.75], lock(0.06));
add("head", [-3.25, 32.5, 1.25], [-1.75, 33.125, 2.75], lock(0.06));
add("head", [-0.5, 32.875, 2.5], [1.0, 33.25, 3.75], lock(0.06));
add("head", [4.5, 29.5, 0.5], [5.125, 30.625, 2.0], lock(0.04));
add("head", [-5.125, 28.875, 1.5], [-4.5, 29.875, 3.0], lock(0.04));
add("ahoge", [-0.1875, 32.875, -1.5], [0.1875, 34.25, -1.125], lock(0.08));
add("ahoge", [-1.3125, 34.0, -1.5], [-0.1875, 34.375, -1.125], lock(0.1));
add("ahoge", [-1.6875, 33.625, -1.5], [-1.3125, 34.125, -1.125], lock(0.12));

// ---- 몸통: 짧은 재킷, 검은 셔츠, 바지의 윗단. 금테의 깃이 V로 벌어져 가슴의 핵이 드러난다
const HEM = 17.25, V_LOW = 21.0, V_SLOPE = 0.6;
const body: Paint = (t) => {
  const p = on(t), ax = Math.abs(t.x), side = p.n !== 1;
  if (t.ny > 0.5) return C.jacket[3];
  if (t.ny < -0.5) return C.pants[1];
  if (t.y < 13.25) return pick(C.pants, 0.5 + facing(t));
  if (t.y < HEM) return pick(C.shirt, 0.5 + facing(t) + (line(t.y, 14.8125) || line(t.y, 16.0625) ? -0.2 : 0) - (t.y > HEM - 0.375 ? 0.3 : 0));
  if (side && t.y < HEM + 0.5) return t.y < HEM + PX ? C.gold[1] : t.y > HEM + 0.375 ? C.gold[2] : C.gold[3];
  if (side && t.y < HEM + 0.625) return C.jacket[0];
  const base = cel(C.jacket, { grad: 0.06 });
  if (t.nz < -0.5) {
    const v = (t.y - V_LOW) * V_SLOPE;
    if (t.y > V_LOW && ax < v) {
      // 가슴의 살과 핵
      const d = ax / 0.4375 + Math.abs(t.y - 22.75) / 0.75;
      if (d < 1) return d < 0.45 ? (t.x > 0 && t.y > 22.75 ? C.core[4] : C.core[3]) : t.y > 22.75 ? (t.x > 0 ? C.core[3] : C.core[2]) : t.x > 0 ? C.core[2] : C.core[1];
      if (d < 1.32) return C.core[0];
      if (v - ax < PX * 2 || t.y > 23.625) return C.skin[2];
      if (ax > 0.75 && line(t.y, 23.25 + ax * 0.12)) return C.skin[2];
      return C.skin[3];
    }
    if (t.y > V_LOW - 1.0 && ax < v + 1.0 && t.y > V_LOW - 1.0 + ax * 0.55) {
      // 깃: 바깥 모서리에 금테, 위쪽에 단추
      if (ax > v + 1.0 - PX * 1.5 || t.y < V_LOW - 1.0 + ax * 0.55 + PX * 1.5) return C.gold[3];
      if (Math.hypot(ax - (v + 0.5), t.y - 23.25) < 0.2) return C.gold[t.y > 23.25 ? 4 : 2];
      return C.jacket[3];
    }
    for (const by of [18.5, 19.625]) {
      const dx = ax - 1.25, dy = t.y - by;
      if (Math.hypot(dx, dy) < 0.24) return C.gold[dy > 0.04 ? 4 : dy < -0.1 ? 2 : 3];
      if (Math.hypot(dx, dy + 0.125) < 0.32) return C.jacket[0];
    }
    if (line(ax, 2.5625) && t.y < 22.5) return C.gold[2];
    if (t.y <= V_LOW - 1.0 && line(t.x, -0.3125)) return C.jacket[0];
    return ax > 3.5 ? C.jacket[1] : base(t);
  }
  if (t.nz > 0.5) return line(t.x, 0) || line(t.y, 22.3125) ? C.jacket[0] : ax > 3.5 ? C.jacket[1] : base(t);
  return base(t);
};
add("body", [-4, 12, -2], [4, 24, 2], body);

// ---- 팔: 오른팔은 소매 위에 철갑을 끼우고, 왼팔은 금줄 두 줄의 소맷부리와 맨손이다
const sleeve: Paint = (t) => {
  const p = on(t);
  if (p.n !== 1 && (line(t.y, 18.8125) || line(t.y, 19.5625)) && p.side > 0.5) return C.jacket[1];
  return cel(C.jacket, { grad: 0.05 })(t);
};
add("armR", [4, 18, -2], [8, 24, 2], sleeve);
add("armL", [-8, 18, -2], [-4, 24, 2], sleeve);
add("foreR", [4, 12, -2], [8, 18, 2], (t) => pick(C.shirt, 0.6 + facing(t)));
add("foreL", [-8, 12, -2], [-4, 18, 2], (t) => {
  const p = on(t);
  if (t.ny < -0.5) return C.skin[2];
  if (t.y < 13.75) return p.n !== 1 && t.nz < -0.5 && line(t.x, -5.0625) && t.y > 12.5 ? C.skin[2] : pick(C.skin, 0.72 - (t.y > 13.5 ? 0.25 : 0) - 0.03 * t.nz);
  if (p.n !== 1 && t.y < 15.25) return t.y < 14 ? C.jacket[1] : t.y < 14.25 || (t.y > 14.5 && t.y < 14.875) ? C.gold[t.y > 14.5 ? 3 : 2] : C.jacket[2];
  return sleeve(t);
});

// ---- 다리: 검은 바지. 장화는 따로 신긴다
const pants: Paint = (t) => {
  const p = on(t);
  if (t.nz < -0.5 && line(Math.abs(t.x), 2)) return C.pants[3];
  if (p.n !== 1 && (line(t.y, 6.4375) || line(t.y, 5.6875)) && p.side > 0.75) return C.pants[1];
  return pick(C.pants, 0.5 + facing(t) + (p.n !== 1 && one(p.side) ? -0.12 : 0));
};
pair("legR", [0, 6, -2], [4, 12, 2], pants);
pair("shinR", [0, 0, -2], [4, 6, 2], (t) => (t.y < 4.5 ? pick(C.boot, 0.4 + facing(t)) : pants(t)));

// ======== 장비 ========
/** 쇠판: 윗모서리는 밝고 아랫모서리는 짙은 선이다. sheen이면 빛줄기가 하나 흐른다. */
const plate = (o: { lift?: number; rivet?: boolean; dark?: boolean; sheen?: boolean } = {}): Paint => (t) => {
  const p = on(t);
  let v = (o.dark ? 0.26 : 0.46) + facing(t) * 1.3 + (o.lift ?? 0);
  if (p.n !== 1) {
    v += 0.16 * (p.v / p.h - 0.5);
    if (o.rivet && Math.hypot(p.u - p.w / 2, p.top - 0.625) < 0.2) return C.steel[p.top < 0.625 ? 6 : 1];
    if (one(p.top)) v += 0.26;
    else if (one(p.low)) v -= 0.32;
    else if (one(p.side)) v -= 0.1;
    else if (o.sheen) {
      const d = p.u - (p.w * 0.2 + p.v * 0.5);
      if (d > 0 && d < 0.375) v += 0.2;
    }
  } else if (one(Math.min(p.side, p.top, p.low))) v += 0.12;
  return pick(C.steel, v);
};
/** 가죽띠: 위아래 가장자리에 밝은 선과 박음질 자리. */
const strap = (o: { lift?: number } = {}): Paint => (t) => {
  const p = on(t), e = Math.min(p.top, p.low);
  if (p.n !== 1 && one(e)) return C.leather[4];
  if (p.n !== 1 && two(e)) return C.leather[1];
  return pick(C.leather, 0.5 + facing(t) + (o.lift ?? 0));
};
/** 네모난 쇠 죔쇠. */
const clasp: Paint = (t) => {
  const p = on(t), e = Math.min(p.side, p.top, p.low);
  return p.n !== 1 && !two(e) ? C.leather[1] : C.steel[one(e) || p.n === 1 ? 5 : 3];
};

// 오른쪽 어깨 갑옷: 큰 덮개와 팔을 따라 내려오는 두 겹
add("armR", [3.625, 22.5, -2.5], [8.75, 24.75, 2.5], plate({ rivet: true, sheen: true }));
add("armR", [3.625, 24.75, -1.75], [5.5, 25.25, 1.75], plate({ lift: 0.06 }));
add("armR", [3.875, 21.125, -2.3125], [8.5, 22.625, 2.3125], plate({ lift: -0.04 }));
add("armR", [3.875, 19.875, -2.1875], [8.3125, 21.25, 2.1875], plate({ lift: -0.08 }));
add("armR", [3.875, 18.5, -2.125], [8.125, 19.125, 2.125], strap());
add("armR", [5.5, 18.4375, -2.25], [6.375, 19.1875, -2.125], clasp);
// 오른팔 철갑: 팔꿈치 덮개, 가죽끈 두 줄을 두른 팔뚝 갑옷, 쇠장갑
add("foreR", [3.75, 16.5, -2.25], [8.25, 18.25, 2.375], plate({ rivet: true }));
add("foreR", [5.0, 16.75, 2.375], [7.0, 18.0, 2.75], plate({ lift: 0.06 }));
add("foreR", [3.8125, 13.625, -2.1875], [8.1875, 16.625, 2.1875], (t) => {
  const p = on(t);
  if (p.n !== 1 && (Math.abs(t.y - 14.5) < 0.19 || Math.abs(t.y - 15.75) < 0.19)) return line(t.y, 14.5) || line(t.y, 15.75) ? C.leather[3] : C.leather[1];
  return plate({ lift: -0.04, sheen: true })(t);
});
add("foreR", [3.875, 12, -2.125], [8.125, 13.75, 2.125], (t) => {
  const p = on(t);
  if (p.n !== 1 && t.y < 13 && Math.floor((p.u + 0.03) / 1.0625) !== Math.floor((p.u + 0.03 - PX) / 1.0625)) return C.steel[0];
  return plate({ dark: t.y < 13 })(t);
});
// 왼쪽 어깨 갑옷: 망토를 무는 덮개와 한 겹
add("armL", [-8.625, 22.625, -2.4375], [-3.625, 24.625, 2.4375], plate({ rivet: true, sheen: true }));
add("armL", [-5.5, 24.625, -1.625], [-3.625, 25.125, 1.625], plate({ lift: 0.06 }));
add("armL", [-8.375, 21.375, -2.25], [-3.875, 22.75, 2.25], plate({ lift: -0.06 }));

// 가죽띠: 왼쪽 어깨에서 오른쪽 옆구리로 비스듬히 하나, 오른쪽 어깨에서 곧게 내려오는 것 하나. 등에서 다시 만난다
const band: Paint = (t) => {
  const h = t.box.to[1] - t.box.from[1], y = t.fy * h, e = Math.min(y, h - y);
  return one(e) ? C.leather[4] : two(e) ? C.leather[1] : C.leather[3];
};
const A: V3 = [-3.5, 23.75, -2.125], B: V3 = [4.0, 18.5, -2.125], onAB = (k: number, z: number): V3 => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, z];
bar("body", A, B, 0.25, 0.875, band);
bar("body", [B[0], B[1], 2.125], [A[0], A[1], 2.125], 0.25, 0.875, band);
add("body", [3.9375, B[1] - 0.4375, -2.25], [4.1875, B[1] + 0.4375, 2.25], strap());
bar("body", onAB(0.31, -2.1875), onAB(0.41, -2.1875), 0.3125, 1.125, (t) => (Math.min(t.fy, 1 - t.fy, t.fz, 1 - t.fz) < 0.2 ? C.steel[t.fy > 0.5 ? 5 : 3] : Math.abs(t.fy - 0.5) < 0.1 ? C.steel[4] : C.leather[1]));
const vx = 2.75, vy = A[1] + ((vx - A[0]) / (B[0] - A[0])) * (B[1] - A[1]);
add("body", [vx - 0.375, vy - 0.875, -2.1875], [vx + 0.375, 24, -2.0625], strap());
add("body", [vx - 0.375, vy - 0.375, 2.0625], [vx + 0.375, 24, 2.1875], strap());
add("body", [vx - 0.5, 22.5, -2.3125], [vx + 0.5, 23.25, -2.1875], clasp);
// 허리띠와 죔쇠
add("body", [-4.125, 12.25, -2.125], [4.125, 13.375, 2.125], strap());
add("body", [-0.75, 12.125, -2.3125], [0.75, 13.5, -2.125], clasp);
for (const x of [-2.625, 2.25]) add("body", [x, 12.125, -2.25], [x + 0.375, 13.5, -2.125], strap({ lift: 0.1 }));
// 왼쪽 허벅지의 띠와 주머니
add("legL", [-4.125, 8.0, -2.125], [0, 8.75, 2.125], strap());
add("legL", [-2.875, 7.875, -2.25], [-2.125, 8.875, -2.125], clasp);
add("legL", [-4.875, 6.75, -1.0], [-4.125, 9.25, 1.0], (t) => {
  const p = on(t);
  if (p.n !== 1 && t.y > 8.5) return line(t.y, 8.5625) ? C.leather[0] : C.leather[3];
  if (t.nx < -0.5 && Math.abs(t.z) < 0.19 && Math.abs(t.y - 8.1875) < 0.19) return C.steel[4];
  return pick(C.leather, 0.42 + facing(t));
});

// 장화: 정강이를 감싸는 통과 앞코, 윗단과 발목의 끈
const boot = (o: { lift?: number } = {}): Paint => (t) => {
  const p = on(t);
  if (t.y < 0.375 && p.n !== 1) return C.boot[0];
  return pick(C.boot, 0.52 + facing(t) + (o.lift ?? 0) + (p.n !== 1 ? 0.1 * (p.v / p.h - 0.5) + (one(p.top) ? 0.18 : 0) : 0));
};
const bootBand: Paint = (t) => {
  const p = on(t), e = Math.min(p.top, p.low);
  if (p.n === 1) return C.boot[3];
  // 바깥쪽의 죔쇠
  if (t.nx * t.x > 0.5 && Math.abs(t.z + 0.25) < 0.5) return Math.abs(t.z + 0.25) > 0.25 || two(e) ? C.steel[4] : C.boot[0];
  return one(e) ? C.boot[4] : pick(C.boot, 0.64 + facing(t));
};
pair("shinR", [-0.1875, 0, -2.1875], [4.1875, 4.5, 2.1875], boot());
pair("shinR", [-0.1875, 0, -3.0], [4.1875, 1.75, -2.1875], boot({ lift: 0.08 }));
pair("shinR", [0, 1.75, -2.625], [4, 2.125, -2.1875], boot({ lift: 0.12 }));
pair("shinR", [-0.3125, 3.75, -2.3125], [4.3125, 4.875, 2.3125], bootBand);
pair("shinR", [-0.3125, 1.5, -2.3125], [4.3125, 2.25, 2.3125], bootBand);

// 망토: 왼쪽 어깨 갑옷 아래에서 등의 왼쪽 반을 덮으며 세 마디로 내려온다. 겉은 검고 금테, 안은 붉다
/** inner는 안쪽 가장자리(X), outer는 바깥 가장자리. hem이면 밑단에도 금테를 두른다. */
const cape = (o: { hem?: boolean; inner: number; outer: number }): Paint => (t) => {
  const p = on(t), fold = Math.sin(t.x * 1.9 + 0.4) > 0.55;
  if (t.nz < -0.5) return pick(C.lining, 0.6 + (fold ? -0.26 : 0) + 0.14 * (t.fy - 0.5));
  if (t.nz < 0.5) return t.ny < -0.5 && o.hem ? C.gold[2] : C.cape[1];
  const edge = Math.min(o.hem ? p.low : 9, o.inner - t.x, t.x - o.outer);
  if (edge > PX * 1.01 && edge < PX * 3.01) return C.gold[edge < PX * 2.01 ? 3 : 2];
  return pick(C.cape, 0.5 + (fold ? 0.2 : 0) + 0.1 * (t.fy - 0.5));
};
add("capeA", [-9.0, 16, 2.5], [-0.75, 23.5, 2.8125], cape({ inner: -0.75, outer: -9.0 }));
add("capeB", [-9.5, 9, 2.5625], [-0.5, 16, 2.875], cape({ inner: -0.5, outer: -9.5 }));
// 밑단은 바깥으로 갈수록 길어지는 계단이다
([[-2.5, -0.25, 6.5], [-5.0, -2.5, 5.5], [-7.5, -5.0, 4.5], [-10.0, -7.5, 3.5]] as const).forEach(([x0, x1, low]) => add("capeC", [x0, low, 2.625], [x1, 9, 2.9375], cape({ hem: true, inner: x1 > -0.3 ? -0.25 : 99, outer: x0 < -9.9 ? -10 : -99 })));

// 검
const X = 6, G = 12.875;
placeSword(add, bar, "blade", X, G, 0.7);

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "hips", parent: "root", pivot: [0, 12, 0] },
  { name: "body", parent: "hips", pivot: [0, 12, 0] },
  { name: "head", parent: "body", pivot: [0, 24, 0] },
  ...faces.map((name): BoneDef => ({ name, parent: "head", pivot: [0, 24, 0] })),
  { name: "ahoge", parent: "head", pivot: [0, 32.875, -1.3] },
  { name: "armR", parent: "body", pivot: [5, 22, 0] },
  { name: "armL", parent: "body", pivot: [-5, 22, 0] },
  { name: "foreR", parent: "armR", pivot: [6, 18, 0] },
  { name: "foreL", parent: "armL", pivot: [-6, 18, 0] },
  { name: "blade", parent: "foreR", pivot: [X, G, 0] },
  { name: "capeA", parent: "body", pivot: [-5, 23.5, 2.5] },
  { name: "capeB", parent: "capeA", pivot: [-5, 16, 2.6] },
  { name: "capeC", parent: "capeB", pivot: [-5, 9, 2.7] },
  { name: "legR", parent: "hips", pivot: [2, 12, 0] },
  { name: "legL", parent: "hips", pivot: [-2, 12, 0] },
  { name: "shinR", parent: "legR", pivot: [2, 6, 0] },
  { name: "shinL", parent: "legL", pivot: [-2, 6, 0] },
];

// ---- 동작 (보여 주기 위한 두 자세. 기초 동작은 따로 만든다)
// 회전의 부호: x가 양수면 매달린 팔다리가 앞으로 나간다. z가 양수면 오른팔(+X)이 바깥으로 들린다.
const sway = (L: number, a: V3, b: V3): Key[] => [[0, ...a], [L / 2, ...b], [L, ...a]];
const idle: AnimDef = {
  name: "idle", length: 3.2, loop: "loop",
  tracks: {
    head: { rot: sway(3.2, [0, 0, 0], [1.2, 0, 0]) },
    armR: { rot: sway(3.2, [0, 0, 3], [0, 0, 4.5]) },
    armL: { rot: sway(3.2, [0, 0, -3], [0, 0, -4.5]) },
    capeA: { rot: sway(3.2, [-5, 0, 0], [-7, 0, 0]) },
    capeB: { rot: sway(3.2, [-2, 0, 0], [-4, 0, 0]) },
    capeC: { rot: sway(3.2, [-2, 0, 0], [-5, 0, 0]) },
    ahoge: { rot: sway(3.2, [0, 0, 0], [0, 0, 5]) },
  },
};
/** 검을 든 자세: 왼발을 조금 빼고 칼끝을 비스듬히 내린다. */
const ready: AnimDef = {
  name: "ready", length: 3.2, loop: "loop",
  tracks: {
    hips: { rot: sway(3.2, [0, -14, 0], [0, -14, 0]) },
    body: { rot: sway(3.2, [2, 6, 0], [3, 6, 0]) },
    head: { rot: sway(3.2, [-2, 8, 0], [-2, 8, 0]) },
    armR: { rot: sway(3.2, [-12, 0, 10], [-12, 0, 11]) },
    foreR: { rot: sway(3.2, [26, 0, 0], [28, 0, 0]) },
    blade: { rot: sway(3.2, [-50, 0, 0], [-50, 0, 0]) },
    armL: { rot: sway(3.2, [6, 0, -6], [6, 0, -7]) },
    foreL: { rot: sway(3.2, [16, 0, 0], [18, 0, 0]) },
    legR: { rot: sway(3.2, [12, 0, 0], [12, 0, 0]) },
    shinR: { rot: sway(3.2, [-12, 0, 0], [-12, 0, 0]) },
    legL: { rot: sway(3.2, [-10, 0, 0], [-10, 0, 0]) },
    shinL: { rot: sway(3.2, [-4, 0, 0], [-4, 0, 0]) },
    capeA: { rot: sway(3.2, [-8, 0, 0], [-10, 0, 0]) },
    capeB: { rot: sway(3.2, [-3, 0, 0], [-5, 0, 0]) },
    capeC: { rot: sway(3.2, [-3, 0, 0], [-6, 0, 0]) },
  },
};

export const lifir: ModelDef = { name: "lifir", bones, boxes, anims: [idle, ready], density: 8 };
