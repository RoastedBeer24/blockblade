// 위그드라실 본부 지구의 배치. 규칙(부딪힘, 문)과 화면(src/render/district.ts)과 지도가 같은 값을 쓴다.
// 작은 도시에 가까운 캠퍼스다. 찻길이 지구를 몇 개의 터(lot)로 가른다: 가운데 녹지와 본부의 건물들이 있는 북쪽의 큰 터,
// 남서쪽의 숙소 터, 남동쪽의 민간 상점 터, 그리고 둘레를 두른 좁은 풀밭 띠.
// 터는 찻길보다 한 뼘 높고, 찻길에 닿은 가장자리에는 인도가 깔린다. 찻길은 터 사이에 남은 자리다 (겹쳐 깔지 않는다).
// 장벽은 없다. 둘레의 풀밭 띠 바깥 가장자리가 경계이고, 그 너머는 길 하나를 건너 바로 도시다.
// 북쪽이 -Z, 동쪽이 +X. 한 칸은 1미터쯤으로 잡는다: 주인공의 키가 1.75칸, 한 층이 3.2칸, 문의 높이가 2.3칸이다.

import type { Block } from "./arena";

/** 지구의 반쪽 크기 (경계까지). */
export const HX = 92, HZ = 72;
export const DW = HX * 2, DD = HZ * 2;
/** 주인공이 다닐 수 있는 안쪽. 경계선의 바로 안이다. */
export const DISTRICT_BOUNDS = { x0: -HX + 0.5, x1: HX - 0.5, z0: -HZ + 0.5, z1: HZ - 0.5 };
/** 한 층의 높이, 터가 찻길보다 높은 만큼 (턱), 인도의 너비 (칸). */
export const FLOOR = 3.2, CURB = 0.12, WALK = 2.6;

export interface Rect { x0: number; x1: number; z0: number; z1: number }
const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0, x1, z0, z1 });
const within = (r: Rect, x: number, z: number, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;

export type Side = "n" | "s" | "e" | "w";
/** 터: 찻길로 둘러싸인 땅. belt는 둘레의 풀밭 띠다. walk는 인도가 깔리는 가장자리 (찻길에 닿은 쪽). */
export interface Lot extends Rect { id: string; kind: "campus" | "dorm" | "shop" | "belt"; walk: Side[] }
export const LOTS: Lot[] = [
  { id: "campus", kind: "campus", ...rect(-76, 76, -56, 6), walk: ["n", "s", "e", "w"] },
  { id: "dorms", kind: "dorm", ...rect(-76, -4, 14, 56), walk: ["n", "s", "e", "w"] },
  { id: "shops", kind: "shop", ...rect(4, 76, 14, 56), walk: ["n", "s", "e", "w"] },
  { id: "belt-n", kind: "belt", ...rect(-HX, HX, -HZ, -64), walk: ["s"] },
  { id: "belt-sw", kind: "belt", ...rect(-HX, -4, 64, HZ), walk: ["n", "e"] },
  { id: "belt-se", kind: "belt", ...rect(4, HX, 64, HZ), walk: ["n", "w"] },
  { id: "belt-wn", kind: "belt", ...rect(-HX, -84, -64, 6), walk: ["e", "s"] },
  { id: "belt-ws", kind: "belt", ...rect(-HX, -84, 14, 64), walk: ["e", "n"] },
  { id: "belt-en", kind: "belt", ...rect(84, HX, -64, 6), walk: ["w", "s"] },
  { id: "belt-es", kind: "belt", ...rect(84, HX, 14, 64), walk: ["w", "n"] },
];
/** 찻길의 가운뎃줄이 그어지는 구간. 길이 만나는 자리에서는 끊는다. */
export interface Lane { x0: number; z0: number; x1: number; z1: number }
export const LANES: Lane[] = [
  { x0: -76, z0: -60, x1: 76, z1: -60 },
  { x0: -76, z0: 60, x1: -4, z1: 60 },
  { x0: 4, z0: 60, x1: 76, z1: 60 },
  { x0: -80, z0: -56, x1: -80, z1: 6 },
  { x0: -80, z0: 14, x1: -80, z1: 56 },
  { x0: 80, z0: -56, x1: 80, z1: 6 },
  { x0: 80, z0: 14, x1: 80, z1: 56 },
  { x0: -76, z0: 10, x1: -4, z1: 10 },
  { x0: 4, z0: 10, x1: 76, z1: 10 },
  { x0: 0, z0: 14, x1: 0, z1: 56 },
  // 지구의 밖으로 나가는 길 셋 (서쪽, 동쪽, 남쪽의 관문)
  { x0: -260, z0: 10, x1: -84, z1: 10 },
  { x0: 84, z0: 10, x1: 260, z1: 10 },
  { x0: 0, z0: 64, x1: 0, z1: 230 },
];
/** 건널목: 가운데의 자리와, 줄무늬가 x축을 따라 늘어서는가 (남북으로 뻗은 길을 건넌다). */
export const CROSSWALKS: { x: number; z: number; alongX: boolean }[] = [
  ...[-80, 80].flatMap((x) => [{ x, z: 4.2, alongX: true }, { x, z: 15.8, alongX: true }, { x: x + (x < 0 ? 5.8 : -5.8), z: 10, alongX: false }]),
  { x: -5.8, z: 10, alongX: false }, { x: 5.8, z: 10, alongX: false }, { x: 0, z: 15.8, alongX: true },
  { x: 0, z: 54.2, alongX: true }, { x: -5.8, z: 60, alongX: false }, { x: 5.8, z: 60, alongX: false },
];

/** 포장한 바닥의 종류: 인도, 걷는 길(따뜻한 벽돌), 광장의 큰 돌, 훈련 마당의 바닥. */
export type Paving = "walk" | "path" | "plaza" | "court";
export interface Paved extends Rect { kind: Paving }
const band = (r: Lot, side: Side): Paved => ({ kind: "walk", ...(side === "n" ? rect(r.x0, r.x1, r.z0, r.z0 + WALK) : side === "s" ? rect(r.x0, r.x1, r.z1 - WALK, r.z1) : side === "w" ? rect(r.x0, r.x0 + WALK, r.z0, r.z1) : rect(r.x1 - WALK, r.x1, r.z0, r.z1)) });
/** 문장의 광장, 지휘동 앞의 단, 야외 훈련 마당, 의무동 옆의 쉼터. */
export const PLAZA = { x: 0, z: -16, half: 8, rise: 0.2 };
export const TERRACE = { x: 0, z: -38.3, hw: 9, hd: 1.7, rise: 0.6, steps: 3, tread: 0.6 };
export const YARD: Rect = rect(-70, -44, -4.4, 2.6);
export const REST: Rect = rect(44, 70, -4.4, 2.6);
export const PAVED: Paved[] = [
  ...LOTS.flatMap((l) => l.walk.map((s) => band(l, s))),
  // 북쪽의 큰 터: 건물 앞을 가로지르는 길, 녹지의 둘레와 열십자, 문에서 나오는 길
  { kind: "path", ...rect(-70, 70, -35.4, -32.4) },
  { kind: "path", ...rect(-39.5, -36.5, -35.4, 3.4) },
  { kind: "path", ...rect(36.5, 39.5, -35.4, 3.4) },
  { kind: "path", ...rect(-1.5, 1.5, -32.4, 3.4) },
  { kind: "path", ...rect(-36.5, 36.5, -17.5, -14.5) },
  { kind: "path", ...rect(-44, -39.5, -19.5, -16.5) },
  { kind: "path", ...rect(39.5, 44, -19.5, -16.5) },
  { kind: "path", ...rect(-59.5, -56.5, -38, -35.4) },
  { kind: "path", ...rect(56.5, 59.5, -38, -35.4) },
  { kind: "path", ...rect(-9, 9, -36.6, -35.4) },
  { kind: "plaza", ...rect(PLAZA.x - PLAZA.half, PLAZA.x + PLAZA.half, PLAZA.z - PLAZA.half, PLAZA.z + PLAZA.half) },
  { kind: "court", ...YARD },
  { kind: "plaza", ...REST },
  // 숙소 터: 두 줄 사이의 안뜰을 지나는 길과 문 앞의 길
  { kind: "path", ...rect(-73.4, -6.6, 33.5, 36.5) },
  ...[-61, -40, -19].flatMap((x) => [{ kind: "path" as const, ...rect(x - 1.3, x + 1.3, 29, 33.5) }, { kind: "path" as const, ...rect(x - 1.3, x + 1.3, 36.5, 41) }]),
  // 상점 터: 두 줄 사이의 걷는 거리
  { kind: "plaza", ...rect(6.6, 73.4, 30, 40) },
];

/** 건물의 겉모습. 화면이 이 이름으로 벽의 무늬를 고른다. */
export type Style = "command" | "training" | "workshop" | "research" | "medical" | "dorm" | "shop";
/** 건물의 덩어리 하나. 여러 덩어리가 붙어 한 건물이 된다 (지휘동의 가운데 채와 양 날개). */
export interface Part { x: number; z: number; hw: number; hd: number; floors: number }
export interface Building {
  id: string;
  name: string;
  style: Style;
  parts: Part[];
  /** 문: 문이 난 벽 위의 자리와, 그 벽이 보는 쪽. 문은 그 벽의 한가운데에 낸다. */
  door: { x: number; z: number; side: Side };
  /** 민간의 가게는 차양과 간판의 색이 저마다 다르다. */
  tint?: string;
}
const DORM_X = [-61, -40, -19], SHOP_X = [13, 26.3, 39.6, 52.9, 66.2];
const SHOPS = ["식당", "카페", "잡화점", "서점", "편의점", "꽃집", "빵집", "수리점", "약국", "옷가게"], TINTS = ["#b8503a", "#3a6eb8", "#b88a36", "#3f8a5e", "#7a52b4", "#b8527c", "#b86a3a", "#4f7c8c", "#3f988a", "#9c52ac"];
export const BUILDINGS: Building[] = [
  { id: "command", name: "지휘동", style: "command", parts: [{ x: 0, z: -46, hw: 20, hd: 6, floors: 6 }, { x: -31, z: -45.5, hw: 11, hd: 5, floors: 4 }, { x: 31, z: -45.5, hw: 11, hd: 5, floors: 4 }], door: { x: 0, z: -40, side: "s" } },
  { id: "training", name: "훈련동", style: "training", parts: [{ x: -57, z: -18, hw: 13, hd: 12, floors: 3 }], door: { x: -44, z: -18, side: "e" } },
  { id: "workshop", name: "정비동", style: "workshop", parts: [{ x: -58, z: -45, hw: 12, hd: 7, floors: 2 }], door: { x: -58, z: -38, side: "s" } },
  { id: "research", name: "연구동", style: "research", parts: [{ x: 58, z: -45, hw: 12, hd: 7, floors: 4 }], door: { x: 58, z: -38, side: "s" } },
  { id: "medical", name: "의무동", style: "medical", parts: [{ x: 57, z: -18, hw: 13, hd: 12, floors: 3 }], door: { x: 44, z: -18, side: "w" } },
  ...DORM_X.flatMap((x, k) => [0, 1].map((row) => ({ id: `dorm${row * 3 + k}`, name: `숙소 ${"가나다라마바"[row * 3 + k]}동`, style: "dorm" as const, parts: [{ x, z: row ? 46 : 24, hw: 9, hd: 5, floors: 4 }], door: { x, z: row ? 41 : 29, side: (row ? "n" : "s") as Side } }))),
  ...SHOP_X.flatMap((x, k) => [0, 1].map((row) => ({ id: `shop${row * 5 + k}`, name: SHOPS[row * 5 + k], style: "shop" as const, parts: [{ x, z: row ? 45.5 : 24.5, hw: 5.8, hd: 5.5, floors: 1 + ((k + row) % 2) }], door: { x, z: row ? 40 : 30, side: (row ? "n" : "s") as Side }, tint: TINTS[row * 5 + k] }))),
];
/** 문에서 밖으로 d만큼 나온 자리와, 문에서 밖을 보는 방향. */
export function doorSpot(b: Building, d = 0): { x: number; z: number; yaw: number } {
  const { x, z, side } = b.door;
  if (side === "e") return { x: x + d, z, yaw: -Math.PI / 2 };
  if (side === "w") return { x: x - d, z, yaw: Math.PI / 2 };
  if (side === "s") return { x, z: z + d, yaw: Math.PI };
  return { x, z: z - d, yaw: 0 };
}
/** 관문: 남쪽으로 나가는 길 위에 선 문틀. 기둥은 길 양옆의 풀밭 띠에 선다. */
export const GATE = { x: 0, z: 67, span: 5.2, post: 0.9, height: 6 };
/** 길이 경계를 지나는 자리 (서쪽, 동쪽, 남쪽). 바닥에 경계의 줄이 그어진다. */
export const EXITS: Rect[] = [rect(-HX - 0.2, -HX + 0.2, 6, 14), rect(HX - 0.2, HX + 0.2, 6, 14), rect(-4, 4, HZ - 0.2, HZ + 0.2)];

// ---- 소품의 자리. 서로 겹치지 않게, 그리고 건물과 포장한 바닥을 가려 가며 놓는다
/** s는 크기의 배율, yaw는 돌아간 각도 (모델의 앞이 보는 쪽). */
export interface Spot { x: number; z: number; yaw: number; s: number }
const rnd = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const PARTS = BUILDINGS.flatMap((b) => b.parts.map((p) => rect(p.x - p.hw, p.x + p.hw, p.z - p.hd, p.z + p.hd)));
const onLot = (x: number, z: number) => LOTS.some((l) => within(l, x, z, -0.3));
const onPaved = (x: number, z: number, m: number) => PAVED.some((p) => within(p, x, z, m));
const inBuilding = (x: number, z: number, m: number) => PARTS.some((p) => within(p, x, z, m));
const used: { x: number; z: number; r: number }[] = [];
/** 그 자리에 반지름 r의 것을 놓을 수 있으면 자리를 잡아 두고 참을 돌려준다. 터의 밖이나 이미 놓인 것의 곁에는 놓지 않는다. */
const take = (x: number, z: number, r: number): boolean => {
  if (!onLot(x, z) || inBuilding(x, z, r * 0.5) || used.some((u) => Math.hypot(u.x - x, u.z - z) < u.r + r)) return false;
  used.push({ x, z, r });
  return true;
};

/** 가로등: 인도의 찻길 쪽 가장자리에 열여섯 칸마다 서서 찻길을 비춘다. 길 건너편과는 엇갈린다. 걷는 길에는 낮은 등이 선다. */
export const LAMPS: Spot[] = [];
const lamp = (x: number, z: number, yaw: number, s = 1) => void (take(x, z, 0.6) && LAMPS.push({ x, z, yaw, s }));
for (const l of LANES.slice(0, 10)) {
  const alongX = l.z0 === l.z1, len = alongX ? l.x1 - l.x0 : l.z1 - l.z0, n = Math.max(1, Math.round(len / 16));
  for (let k = 0; k < n; k++)
    for (const side of [1, -1]) {
      // 인도의 턱에서 0.6칸 들어온 자리. 등의 팔이 찻길 쪽을 본다 (모델의 앞은 -Z다)
      const t = (k + (side > 0 ? 0.25 : 0.75)) / n, a = (alongX ? l.x0 : l.z0) + len * t, off = side * 4.6;
      if (alongX) lamp(a, l.z0 + off, side > 0 ? 0 : Math.PI);
      else lamp(l.x0 + off, a, side > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
}
for (const x of [-30, -18, -6, 6, 18, 30]) lamp(x, x % 12 ? -13.9 : -18.1, x % 12 ? Math.PI : 0, 0.72);
for (const z of [-29, -5]) for (const x of [-36, 36]) lamp(x + (x < 0 ? 0.1 : -0.1), z, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0.72);
for (const x of [-52, -28, 28, 52]) lamp(x, -31.8, 0, 0.72);
for (const x of [-66, -50, -30, -10]) lamp(x, x % 20 ? 33 : 37, x % 20 ? 0 : Math.PI, 0.72);
// 상점의 거리: 가게와 가게 사이의 자리에 (문 앞을 가리지 않는다)
for (const x of [19.65, 32.95, 46.25, 59.55]) for (const z of [31.2, 38.8]) lamp(x, z, z < 35 ? Math.PI : 0, 0.72);

/** 안내 단말기: 훈련동의 문 곁, 광장, 관문, 상점 거리의 들머리. */
export const SIGNS: Spot[] = [
  { x: -40.4, z: -20.8, yaw: -Math.PI / 2, s: 1 },
  { x: 2.4, z: -6.4, yaw: Math.PI, s: 1 },
  { x: 5.6, z: 62.2, yaw: Math.PI, s: 1 },
  { x: 8, z: 31, yaw: Math.PI / 2, s: 1 },
].filter((s) => take(s.x, s.z, 0.5));
/** 화분: 돌 상자에 심은 떨기나무. 상점 거리의 가운데와 문 곁, 광장의 모서리에 놓는다. */
export const PLANTERS: Spot[] = [];
const planter = (x: number, z: number) => void (take(x, z, 0.8) && PLANTERS.push({ x, z, yaw: Math.floor(rnd(x, z) * 4) * (Math.PI / 2), s: 1 }));
/** 벤치: 길가에 길을 보고 앉게 놓는다. yaw는 앉은 사람이 보는 쪽이다. */
export const BENCHES: Spot[] = [];
const bench = (x: number, z: number, yaw: number) => void (take(x, z, 0.9) && BENCHES.push({ x, z, yaw, s: 1 }));
// 광장의 네 모서리와 둘레
for (const sx of [-1, 1]) for (const sz of [-1, 1]) planter(PLAZA.x + sx * (PLAZA.half + 1.1), PLAZA.z + sz * (PLAZA.half + 1.1));
for (const x of [-24, -12, 12, 24]) (bench(x, -13.7, 0), bench(x, -18.3, Math.PI));
for (const z of [-27, -7]) (bench(-2.3, z, Math.PI / 2), bench(2.3, z, -Math.PI / 2));
// 상점의 거리: 가운데에 화분과 벤치가 번갈아 놓인다
for (let k = 0; k < 8; k++) k % 2 ? planter(11 + k * 8, 35) : (bench(11 + k * 8, 34.1, 0), bench(11 + k * 8, 35.9, Math.PI));
for (const b of BUILDINGS) {
  // 문의 양옆에 화분
  const d = doorSpot(b, 0.9), sideways = b.door.side === "e" || b.door.side === "w";
  if (b.style !== "dorm") for (const s of [-1, 1]) planter(d.x + (sideways ? 0 : s * 2.4), d.z + (sideways ? s * 2.4 : 0));
}
// 숙소의 안뜰과 쉼터
for (const x of [-71, -50.5, -29.5, -9]) (bench(x, 32.7, Math.PI), bench(x, 37.3, 0));
for (const x of [48, 57, 66]) (bench(x, -3.4, Math.PI), planter(x + 4.5, 1.6));

/** 생울타리: 건물의 밑동을 따라 두 칸씩 이어 심는다. 문의 앞과 포장한 바닥은 비운다. */
export const HEDGES: Spot[] = [];
for (const b of BUILDINGS) {
  if (b.style === "shop") continue;
  for (const p of b.parts)
    for (const side of ["n", "s", "e", "w"] as Side[]) {
      const alongX = side === "n" || side === "s", len = (alongX ? p.hw : p.hd) * 2, n = Math.floor((len - 1) / 2), out = side === "n" || side === "w" ? -1 : 1;
      for (let k = 0; k < n; k++) {
        const a = -n + 1 + k * 2, x = alongX ? p.x + a : p.x + out * (p.hw + 0.75), z = alongX ? p.z + out * (p.hd + 0.75) : p.z + a;
        // 다른 덩어리의 속이나 길 위, 문 앞에는 심지 않는다
        if (inBuilding(x, z, 0.3) || onPaved(x, z, 0.7) || Math.hypot(x - b.door.x, z - b.door.z) < 3.2 || !take(x, z, 0.5)) continue;
        HEDGES.push({ x, z, yaw: alongX ? 0 : Math.PI / 2, s: 1 });
      }
    }
}

/** 나무: 인도 안쪽의 풀밭에 줄지어 서고, 녹지의 가장자리와 둘레의 띠에 흩어진다. */
export const TREES: Spot[] = [];
const tree = (x: number, z: number, s = 1.7) => {
  if (inBuilding(x, z, 2.2) || onPaved(x, z, 1.3) || !take(x, z, 2.4)) return;
  TREES.push({ x, z, yaw: rnd(x, z) * Math.PI * 2, s: s * (0.9 + rnd(z, x) * 0.25) });
};
// 가로수: 터마다 인도 바로 안쪽에 열두 칸마다
for (const l of LOTS.slice(0, 3)) {
  for (let x = l.x0 + 9; x <= l.x1 - 9; x += 12) (tree(x, l.z0 + WALK + 1.8), tree(x + 6, l.z1 - WALK - 1.8));
  for (let z = l.z0 + 9; z <= l.z1 - 9; z += 12) (tree(l.x0 + WALK + 1.8, z), tree(l.x1 - WALK - 1.8, z + 6));
}
// 둘레의 띠: 인도를 뺀 풀밭의 가운데에 아홉 칸 남짓마다
for (const l of LOTS.slice(3)) {
  const alongX = l.x1 - l.x0 > l.z1 - l.z0, len = alongX ? l.x1 - l.x0 : l.z1 - l.z0;
  const mid = alongX ? (l.z0 + l.z1) / 2 + (l.walk.includes("s") ? -1.3 : l.walk.includes("n") ? 1.3 : 0) : (l.x0 + l.x1) / 2 + (l.walk.includes("e") ? -1.3 : 1.3);
  for (let a = 5; a < len - 4; a += 9.5) {
    const j = (rnd(a, l.x0 + l.z0) - 0.5) * 2.4;
    alongX ? tree(l.x0 + a + j, mid, 1.8) : tree(mid, l.z0 + a + j, 1.8);
  }
}
// 녹지: 잔디밭의 가장자리에 무리 지어
for (const [x, z] of [[-31, -29], [-24, -27], [-32, -22], [31, -29], [24, -27], [32, -22], [-31, -3], [-24, -1], [-32, -9], [31, -3], [24, -1], [32, -9], [-12, -26], [12, -26], [-12, -6], [12, -6], [-20, -8], [20, -24]]) tree(x, z, 1.9);
// 건물 사이와 안뜰
for (const [x, z] of [[-41, -45], [41, -45], [-72, -34], [72, -34], [-50, -1], [50, -29], [-72, 35], [-50.5, 31.3], [-29.5, 38.7], [-9, 31.3], [-71, 16.5], [-50, 53.6], [-30, 16.5], [-9, 53.6], [10, 16.6], [38, 16.6], [70, 16.6], [24, 53.4], [56, 53.4]]) tree(x, z, 1.6);

/** 경계의 표지: 둘레의 띠 바깥 가장자리를 따라 여덟 칸마다. */
export const POSTS: Spot[] = [];
for (let x = -HX + 4; x <= HX - 4; x += 8) for (const z of [-HZ + 0.6, HZ - 0.6]) if (onLot(x, z)) POSTS.push({ x, z, yaw: z < 0 ? 0 : Math.PI, s: 1 });
for (let z = -HZ + 8; z <= HZ - 8; z += 8) for (const x of [-HX + 0.6, HX - 0.6]) if (onLot(x, z)) POSTS.push({ x, z, yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, s: 1 });
/** 훈련 마당의 허수아비 (세워 두기만 한다). */
export const YARD_DUMMIES: Spot[] = [-64, -58, -52].map((x) => ({ x, z: -2.4, yaw: Math.PI, s: 1.15 }));

/** 문: 다가가서 쓰면 다른 곳으로 넘어간다. to가 없으면 아직 들어갈 수 없는 문이다. */
export interface Door { id: string; name: string; x: number; z: number; r: number; to: "hall" | "district" | null; note?: string }
export const DISTRICT_DOORS: Door[] = [
  ...BUILDINGS.map((b) => ({ id: b.id, name: b.name, ...doorSpot(b, 1.1), r: 1.6, to: b.id === "training" ? ("hall" as const) : null, note: b.style === "dorm" ? "배정받은 방이 없다" : b.style === "shop" ? "아직 문을 열지 않았다" : "출입 허가가 없다" })),
  { id: "gate", name: "관문", x: GATE.x, z: GATE.z - 2.6, r: 3.4, to: null, note: "허가 없이 지구를 벗어날 수 없다" },
];
/** 훈련장에서 나오면 서는 자리: 훈련동의 문에서 여섯 칸 나온 길 위. 등 뒤의 카메라가 벽에 눌리지 않을 만큼 떨어진다. */
export const ARRIVE = doorSpot(BUILDINGS[1], 6);

/** 지나갈 수 없는 덩어리와 디디는 면: 터(턱의 높이), 건물, 관문의 기둥, 광장과 계단, 소품. */
export const DISTRICT_BLOCKS: Block[] = [
  ...LOTS.map((l) => ({ x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2, hw: (l.x1 - l.x0) / 2, hd: (l.z1 - l.z0) / 2, top: CURB, base: -1 })),
  ...BUILDINGS.flatMap((b) => b.parts.map((p) => ({ x: p.x, z: p.z, hw: p.hw, hd: p.hd, top: p.floors * FLOOR + 2, base: 0 }))),
  ...[-1, 1].map((s) => ({ x: GATE.x + s * (GATE.span + GATE.post), z: GATE.z, hw: GATE.post, hd: 1.1, top: GATE.height, base: 0 })),
  { x: PLAZA.x, z: PLAZA.z, hw: PLAZA.half, hd: PLAZA.half, top: CURB + PLAZA.rise, base: 0 },
  // 지휘동 앞의 단과 그 앞의 디딤돌 (아래 단부터)
  { x: TERRACE.x, z: TERRACE.z, hw: TERRACE.hw, hd: TERRACE.hd, top: CURB + TERRACE.rise, base: 0 },
  ...Array.from({ length: TERRACE.steps - 1 }, (_, k) => ({ x: TERRACE.x, z: TERRACE.z + TERRACE.hd + (TERRACE.steps - 1.5 - k) * TERRACE.tread, hw: TERRACE.hw, hd: TERRACE.tread / 2, top: CURB + ((k + 1) * TERRACE.rise) / TERRACE.steps, base: 0 })),
  ...TREES.map((t) => ({ x: t.x, z: t.z, hw: 0.2 * t.s, hd: 0.2 * t.s, top: 5, base: 0 })),
  ...LAMPS.map((l) => ({ x: l.x, z: l.z, hw: 0.13, hd: 0.13, top: 4, base: 0 })),
  ...BENCHES.map((b) => {
    const side = Math.abs(Math.sin(b.yaw)) > 0.5;
    return { x: b.x, z: b.z, hw: side ? 0.3 : 0.76, hd: side ? 0.76 : 0.3, top: CURB + 0.5, base: 0 };
  }),
  ...SIGNS.map((s) => ({ x: s.x, z: s.z, hw: 0.24, hd: 0.24, top: 1.7, base: 0 })),
  ...PLANTERS.map((p) => ({ x: p.x, z: p.z, hw: 0.55, hd: 0.55, top: 1.4, base: 0 })),
  ...HEDGES.map((h) => {
    const side = Math.abs(Math.sin(h.yaw)) > 0.5;
    return { x: h.x, z: h.z, hw: side ? 0.32 : 1, hd: side ? 1 : 0.32, top: 0.95, base: 0 };
  }),
  ...YARD_DUMMIES.map((d) => ({ x: d.x, z: d.z, hw: 0.26, hd: 0.26, top: 1.9, base: 0 })),
  // 훈련 마당의 울타리: 북쪽은 건물이 막고, 남쪽과 서쪽에 선다. 동쪽은 트여 있다
  { x: (YARD.x0 + YARD.x1) / 2, z: YARD.z1 - 0.1, hw: (YARD.x1 - YARD.x0) / 2, hd: 0.1, top: 1.2, base: 0 },
  { x: YARD.x0 + 0.1, z: (YARD.z0 + YARD.z1) / 2, hw: 0.1, hd: (YARD.z1 - YARD.z0) / 2, top: 1.2, base: 0 },
];

/** 지금 선 곳의 이름. 가까운 시설이나 길의 이름이다. */
export function placeAt(x: number, z: number): string {
  if (Math.abs(x - PLAZA.x) < PLAZA.half + 1 && Math.abs(z - PLAZA.z) < PLAZA.half + 1) return "문장의 광장";
  if (within(YARD, x, z, 0.5)) return "야외 훈련 마당";
  if (within(rect(-36.5, 36.5, -32.4, 3.4), x, z)) return "중앙 녹지";
  if (within(rect(6.6, 73.4, 28, 42), x, z)) return "상점과 식당의 거리";
  if (within(LOTS[2], x, z)) return "상점 구획";
  if (within(LOTS[1], x, z)) return "숙소 구획";
  if (z > 60 && Math.abs(x) < 12) return "관문";
  let best = "", d = 12;
  for (const b of BUILDINGS.slice(0, 5))
    for (const p of b.parts) {
      const q = Math.hypot(Math.max(0, Math.abs(x - p.x) - p.hw), Math.max(0, Math.abs(z - p.z) - p.hd));
      if (q < d) (d = q), (best = `${b.name} 앞`);
    }
  return best || (LOTS.some((l) => within(l, x, z)) ? "본부 지구" : "큰길");
}
