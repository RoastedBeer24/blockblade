// 위그드라실 본부 지구의 배치. 규칙(부딪힘, 문)과 화면(src/render/district.ts)이 같은 값을 쓴다.
// 작은 도시에 가까운 캠퍼스다: 가운데의 녹지를 낮은 건물들이 둘러싸고, 남쪽에 숙소와 민간의 상점 거리가 있다.
// 장벽은 없다. 경계에는 표지와 바닥의 선만 있고, 요원은 허가 없이 그 선을 넘지 못한다.
// 북쪽이 -Z, 동쪽이 +X다. 배치의 초안은 docs/area/hq-plan.png (그 그림의 (100, 80)이 여기의 원점이다).

import type { Block } from "./arena";

/** 지구의 가로와 세로 (칸). */
export const DW = 180, DD = 140;
/** 주인공이 다닐 수 있는 안쪽. 경계선의 바로 안이다. */
export const DISTRICT_BOUNDS = { x0: -DW / 2 + 0.6, x1: DW / 2 - 0.6, z0: -DD / 2 + 0.6, z1: DD / 2 - 0.6 };
/** 한 층의 높이 (칸). */
export const FLOOR = 3.5;

export type Side = "n" | "s" | "e" | "w";
/** 건물의 겉모습. 화면이 이 이름으로 벽의 무늬를 고른다. */
export type Style = "command" | "training" | "workshop" | "research" | "medical" | "dorm" | "shop";
export interface Building {
  id: string;
  name: string;
  style: Style;
  x: number;
  z: number;
  hw: number;
  hd: number;
  floors: number;
  /** 문이 난 면과, 그 면의 가운데에서 옆으로 비킨 거리. */
  door: Side;
  off?: number;
  /** 민간의 가게면 간판의 색이 저마다 다르다. */
  tint?: string;
}
const dorm = (k: number, row: 0 | 1): Building => ({ id: `dorm${row * 3 + k}`, name: `숙소 ${"가나다라마바"[row * 3 + k]}동`, style: "dorm", x: -62 + 20 * k, z: row ? 41 : 25, hw: 8, hd: 5, floors: 3, door: row ? "n" : "s" });
const SHOPS = ["식당", "카페", "잡화점", "서점", "편의점", "꽃집", "빵집", "수리점", "약국", "옷가게"], TINTS = ["#c8553d", "#3d7ac8", "#c89a3d", "#4a9a6a", "#8a5ac8", "#c85a8a", "#c8703d", "#5a8a9a", "#4aa89a", "#b05ac0"];
const shop = (k: number, row: 0 | 1): Building => ({ id: `shop${row * 5 + k}`, name: SHOPS[row * 5 + k], style: "shop", x: 15.25 + 12.5 * k, z: row ? 45.5 : 22.5, hw: 5.25, hd: 4.5, floors: 1 + ((k + row) % 2), door: row ? "n" : "s", tint: TINTS[row * 5 + k] });
export const BUILDINGS: Building[] = [
  { id: "command", name: "지휘동", style: "command", x: 0, z: -48, hw: 28, hd: 8, floors: 5, door: "s" },
  { id: "training", name: "훈련동", style: "training", x: -56, z: -15, hw: 14, hd: 15, floors: 3, door: "e" },
  { id: "workshop", name: "정비동", style: "workshop", x: -56, z: -45, hw: 14, hd: 9, floors: 2, door: "e" },
  { id: "research", name: "연구동", style: "research", x: 57, z: -45, hw: 15, hd: 9, floors: 4, door: "w" },
  { id: "medical", name: "의무동", style: "medical", x: 56, z: -16, hw: 14, hd: 12, floors: 3, door: "w" },
  ...[0, 1, 2].flatMap((k) => [dorm(k, 0), dorm(k, 1)]),
  ...[0, 1, 2, 3, 4].flatMap((k) => [shop(k, 0), shop(k, 1)]),
];
/** 문의 바로 앞 (건물의 벽에서 d만큼 나온 자리)과, 문에서 밖을 보는 방향. */
export function doorSpot(b: Building, d = 0): { x: number; z: number; yaw: number } {
  const o = b.off ?? 0;
  if (b.door === "e") return { x: b.x + b.hw + d, z: b.z + o, yaw: -Math.PI / 2 };
  if (b.door === "w") return { x: b.x - b.hw - d, z: b.z + o, yaw: Math.PI / 2 };
  if (b.door === "s") return { x: b.x + o, z: b.z + b.hd + d, yaw: Math.PI };
  return { x: b.x + o, z: b.z - b.hd - d, yaw: 0 };
}

/** 네모난 땅 한 조각. */
export interface Patch { x: number; z: number; hw: number; hd: number }
/** 찻길: 둘레를 도는 길, 가운데를 가로지르는 길, 관문으로 내려가는 길. along은 길이 뻗은 축이다. */
export const ROADS: (Patch & { along: "x" | "z" })[] = [
  { x: 0, z: -58.5, hw: 82, hd: 3.5, along: "x" },
  { x: 0, z: 58.5, hw: 82, hd: 3.5, along: "x" },
  // 가운데를 가로지르는 길은 지구의 밖(도시)까지 이어진다
  { x: 0, z: 11.5, hw: 90, hd: 3.5, along: "x" },
  { x: -78.5, z: 0, hw: 3.5, hd: 62, along: "z" },
  { x: 78.5, z: 0, hw: 3.5, hd: 62, along: "z" },
  { x: 0, z: 43, hw: 4, hd: 27, along: "z" },
];
/** 길이 만나는 자리. 줄을 긋지 않은 맨 바닥으로 덮는다. */
export const CROSSINGS: Patch[] = [
  ...[-78.5, 78.5].flatMap((x) => [-58.5, 11.5, 58.5].map((z) => ({ x, z, hw: 3.5, hd: 3.5 }))),
  { x: 0, z: 11.5, hw: 4, hd: 3.5 },
  { x: 0, z: 58.5, hw: 4, hd: 3.5 },
];
/** 가운데의 녹지와, 그 한가운데 한 단 높인 문장의 광장. */
export const GREEN: Patch = { x: 0, z: -16, hw: 30, hd: 20 };
export const PLAZA = { x: 0, z: -16, half: 9, rise: 0.2 };
/** 지휘동 앞의 단: 세 단을 디뎌 오른다. */
export const TERRACE = { x: 0, z: -37.5, hw: 12, hd: 2.5, rise: 0.6, steps: 3, tread: 0.7 };
/** 걷는 길 (포장한 바닥): 건물의 문과 녹지와 찻길을 잇는다. 상점의 거리와 야외 훈련 마당도 여기 든다. */
export const PATHS: Patch[] = [
  // 녹지를 가로지르는 열십자와 둘레
  { x: 0, z: -16, hw: 30, hd: 1.5 },
  { x: 0, z: -16, hw: 1.5, hd: 20 },
  { x: 0, z: -37, hw: 34, hd: 1.2 },
  { x: 0, z: 5, hw: 34, hd: 1.2 },
  { x: -32.4, z: -16, hw: 1.6, hd: 22 },
  { x: 32.4, z: -16, hw: 1.6, hd: 22 },
  // 문에서 나오는 길
  { x: -38, z: -15, hw: 4, hd: 1.6 },
  { x: -38, z: -45, hw: 4, hd: 1.4 },
  { x: -34, z: -41, hw: 1.4, hd: 4 },
  { x: 38, z: -45, hw: 4, hd: 1.4 },
  { x: 34, z: -41, hw: 1.4, hd: 4 },
  { x: 38, z: -16, hw: 4, hd: 1.6 },
  // 야외 훈련 마당
  { x: -56, z: 4, hw: 14, hd: 3 },
  // 숙소 사이의 골목과 큰길로 나가는 길
  { x: -42, z: 33, hw: 30, hd: 2 },
  { x: -42, z: 17.5, hw: 1.4, hd: 2.5 },
  // 상점과 식당의 거리
  { x: 40, z: 34, hw: 34, hd: 6.4 },
  { x: 40, z: 17.5, hw: 1.6, hd: 2.5 },
];
/** 관문: 큰길 위에 선 문틀과 초소. 길은 그 밑으로 지난다. */
export const GATE = { x: 0, z: 66, span: 6, post: 1, height: 6.5 };

/** 소품의 자리. s는 크기의 배율, yaw는 돌아간 각도. */
export interface Spot { x: number; z: number; yaw: number; s: number }
const rnd = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const inside = (p: Patch, x: number, z: number, m = 0) => Math.abs(x - p.x) < p.hw + m && Math.abs(z - p.z) < p.hd + m;
const clear = (x: number, z: number, m: number) => !BUILDINGS.some((b) => inside(b, x, z, m + 1)) && !ROADS.some((r) => inside(r, x, z, m)) && !PATHS.some((p) => inside(p, x, z, m)) && !inside({ x: PLAZA.x, z: PLAZA.z, hw: PLAZA.half, hd: PLAZA.half }, x, z, m) && !inside(TERRACE, x, z, m + 2.5);
/** 나무: 녹지의 가장자리와 건물 사이의 풀밭에 흩어 심는다. 길과 건물은 비킨다. */
export const TREES: Spot[] = (() => {
  const out: Spot[] = [];
  // 찻길을 따라 선 가로수: 둘레길의 안쪽과 가운데 길의 양옆
  const row = (x: number, z: number) => clear(x, z, 1.2) && out.push({ x, z, yaw: rnd(x, z) * 6.28, s: 1.7 + rnd(z, x) * 0.4 });
  for (let x = -66; x <= 66; x += 12) (row(x, -53), row(x + 6, 53), row(x, 17), row(x + 6, 6.2));
  for (let z = -48; z <= 48; z += 12) (row(-73, z), row(73, z + 6));
  for (let gx = -86; gx <= 86; gx += 6.5)
    for (let gz = -66; gz <= 66; gz += 6.5) {
      const k = out.length + gx * 3 + gz * 7, x = gx + (rnd(gx, gz) - 0.5) * 4.4, z = gz + (rnd(gz, gx + 9) - 0.5) * 4.4;
      // 녹지의 한가운데는 비워 탁 트이게 둔다. 그 밖에서는 절반쯤만 심는다
      if (Math.abs(x - GREEN.x) < GREEN.hw - 5 && Math.abs(z - GREEN.z) < GREEN.hd - 5) continue;
      if (rnd(gx + 3, gz - 5) < 0.4 || !clear(x, z, 1.8) || Math.abs(x) > DW / 2 - 3 || Math.abs(z) > DD / 2 - 3 || out.some((t) => Math.hypot(t.x - x, t.z - z) < 4.5)) continue;
      out.push({ x, z, yaw: rnd(k, 1) * Math.PI * 2, s: 1.45 + rnd(k, 2) * 0.6 });
    }
  return out;
})();
/** 가로등: 찻길의 가장자리를 따라, 그리고 녹지의 길과 상점의 거리에. */
export const LAMPS: Spot[] = [
  ...[-58.5, 11.5, 58.5].flatMap((z, i) => Array.from({ length: 11 }, (_, k) => ({ x: -70 + k * 14, z: z + (k % 2 ? 4.2 : -4.2), yaw: k % 2 ? 0 : Math.PI, s: 1 + i * 0 }))),
  ...[-78.5, 78.5].flatMap((x) => Array.from({ length: 7 }, (_, k) => ({ x: x + (x < 0 ? 4.2 : -4.2), z: -42 + k * 14, yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, s: 1 }))),
  ...[-24, -12, 12, 24].flatMap((x) => [{ x, z: -18.2, yaw: Math.PI, s: 0.8 }]),
  ...[-30, -6, 6, 30].map((z) => ({ x: 2.2, z: -16 + z * 0.6, yaw: Math.PI / 2, s: 0.8 })),
  ...Array.from({ length: 6 }, (_, k) => ({ x: 12 + k * 11.2, z: k % 2 ? 39.6 : 28.4, yaw: k % 2 ? 0 : Math.PI, s: 0.8 })),
  ...Array.from({ length: 5 }, (_, k) => ({ x: -68 + k * 13, z: k % 2 ? 34.6 : 31.4, yaw: k % 2 ? 0 : Math.PI, s: 0.8 })),
  ...[20, 34, 48].flatMap((z) => [{ x: -4.8, z, yaw: -Math.PI / 2, s: 1 }, { x: 4.8, z: z + 7, yaw: Math.PI / 2, s: 1 }]),
].filter((l) => !BUILDINGS.some((b) => inside(b, l.x, l.z, 0.8)));
/** 벤치: 녹지의 길가와 상점의 거리. yaw는 앉은 사람이 보는 쪽이다. */
export const BENCHES: Spot[] = [
  ...[-20, -8, 8, 20].flatMap((x) => [{ x, z: -13.6, yaw: 0, s: 1 }, { x, z: -18.4, yaw: Math.PI, s: 1 }]),
  ...[-28, -22, -10, -4].map((z) => ({ x: -2.6, z, yaw: Math.PI / 2, s: 1 })),
  ...[18, 40, 62].flatMap((x) => [{ x, z: 30.4, yaw: Math.PI, s: 1 }, { x: x + 6, z: 37.6, yaw: 0, s: 1 }]),
  ...[-64, -50].map((x) => ({ x, z: 7.6, yaw: 0, s: 1 })),
];
/** 경계의 표지: 지구의 둘레를 따라 여덟 칸마다. 찻길이 지나는 자리는 비운다. */
export const POSTS: Spot[] = (() => {
  // 길이 지구의 밖으로 나가는 세 곳: 동쪽과 서쪽의 큰길, 남쪽의 관문
  const out: Spot[] = [], X = DW / 2, Z = DD / 2, open = (x: number, z: number) => (Math.abs(x) > X - 1 && Math.abs(z - 11.5) < 5.5) || (z > Z - 1 && Math.abs(x) < 9);
  for (let x = -X; x <= X; x += 9) for (const z of [-Z, Z]) if (!open(x, z)) out.push({ x, z, yaw: z < 0 ? 0 : Math.PI, s: 1 });
  for (let z = -Z + 10; z <= Z - 10; z += 10) for (const x of [-X, X]) if (!open(x, z)) out.push({ x, z, yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, s: 1 });
  return out;
})();
/** 안내 단말기: 들어갈 수 있는 문의 곁과 광장, 관문에 선다. */
export const SIGNS: Spot[] = [
  { x: -40.6, z: -12.6, yaw: -Math.PI / 2, s: 1 },
  { x: 2.6, z: -5.6, yaw: Math.PI, s: 1 },
  { x: 5.4, z: 62.4, yaw: 0, s: 1 },
  { x: 7.6, z: 30.2, yaw: Math.PI, s: 1 },
];

/** 문: 다가가서 쓰면 다른 곳으로 넘어간다. to가 없으면 아직 들어갈 수 없는 문이다. */
export interface Door { id: string; name: string; x: number; z: number; r: number; to: "hall" | "district" | null; note?: string }
export const DISTRICT_DOORS: Door[] = [
  ...BUILDINGS.map((b) => ({ id: b.id, name: b.name, ...doorSpot(b, 0.9), r: 1.7, to: b.id === "training" ? ("hall" as const) : null, note: b.style === "dorm" ? "배정받은 방이 없다" : b.style === "shop" ? "아직 문을 열지 않았다" : "출입 허가가 없다" })),
  { id: "gate", name: "관문", x: GATE.x, z: GATE.z - 2.4, r: 3.2, to: null, note: "허가 없이 지구를 벗어날 수 없다" },
];
/** 훈련동의 문 앞: 훈련장에서 나오면 여기 선다. */
export const ARRIVE = (() => {
  const s = doorSpot(BUILDINGS[1], 2.6);
  return { x: s.x, z: s.z, yaw: s.yaw };
})();

/** 지나갈 수 없는 덩어리: 건물, 관문의 기둥, 소품, 디디고 오르는 낮은 단. */
export const DISTRICT_BLOCKS: Block[] = [
  ...BUILDINGS.map((b) => ({ x: b.x, z: b.z, hw: b.hw, hd: b.hd, top: b.floors * FLOOR + 1, base: 0 })),
  ...[-1, 1].map((s) => ({ x: GATE.x + s * (GATE.span + GATE.post), z: GATE.z, hw: GATE.post, hd: 1.2, top: GATE.height, base: 0 })),
  { x: PLAZA.x, z: PLAZA.z, hw: PLAZA.half, hd: PLAZA.half, top: PLAZA.rise, base: 0 },
  // 지휘동 앞의 단과 그 앞의 디딤돌 (아래 단부터)
  { x: TERRACE.x, z: TERRACE.z, hw: TERRACE.hw, hd: TERRACE.hd, top: TERRACE.rise, base: 0 },
  ...Array.from({ length: TERRACE.steps - 1 }, (_, k) => ({ x: TERRACE.x, z: TERRACE.z + TERRACE.hd + (TERRACE.steps - 1.5 - k) * TERRACE.tread, hw: TERRACE.hw, hd: TERRACE.tread / 2, top: ((k + 1) * TERRACE.rise) / TERRACE.steps, base: 0 })),
  ...TREES.map((t) => ({ x: t.x, z: t.z, hw: 0.22 * t.s, hd: 0.22 * t.s, top: 4, base: 0 })),
  ...LAMPS.map((l) => ({ x: l.x, z: l.z, hw: 0.14, hd: 0.14, top: 4, base: 0 })),
  ...BENCHES.map((b) => {
    const side = Math.abs(Math.sin(b.yaw)) > 0.5;
    return { x: b.x, z: b.z, hw: side ? 0.3 : 0.75, hd: side ? 0.75 : 0.3, top: 0.5, base: 0 };
  }),
  ...SIGNS.map((s) => ({ x: s.x, z: s.z, hw: 0.25, hd: 0.25, top: 1.6, base: 0 })),
];

/** 지금 선 곳의 이름. 가까운 시설이나 길의 이름이다. */
export function placeAt(x: number, z: number): string {
  if (Math.abs(x - PLAZA.x) < PLAZA.half + 1 && Math.abs(z - PLAZA.z) < PLAZA.half + 1) return "문장의 광장";
  if (inside(GREEN, x, z)) return "중앙 녹지";
  if (inside({ x: 40, z: 34, hw: 34, hd: 13 }, x, z)) return "상점과 식당의 거리";
  if (inside({ x: -42, z: 33, hw: 32, hd: 14 }, x, z)) return "숙소 구획";
  if (z > 60 && Math.abs(x) < 14) return "관문";
  let best = "", d = 14;
  for (const b of BUILDINGS.slice(0, 5)) {
    const q = Math.hypot(Math.max(0, Math.abs(x - b.x) - b.hw), Math.max(0, Math.abs(z - b.z) - b.hd));
    if (q < d) (d = q), (best = `${b.name} 앞`);
  }
  return best || (ROADS.some((r) => inside(r, x, z, 1)) ? "큰길" : "본부 지구");
}
