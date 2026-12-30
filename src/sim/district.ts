// 위그드라실 본부 지구의 배치. 규칙(부딪힘, 문)과 화면(src/render/district.ts)과 지도가 같은 값을 쓴다.
// 작은 캠퍼스다. 걸어서 금방 닿는 거리에 모든 것이 모여 있다 (끝에서 끝까지 달려서 십몇 초).
// 찻길은 둘뿐이다: 지구를 동서로 가로지르는 길과, 거기서 남쪽의 관문으로 내려가는 길. 이 둘이 지구를 세 터(lot)로 가른다:
// 본부의 건물들이 녹지를 둘러싼 북쪽의 큰 터, 남서쪽의 숙소 터, 남동쪽의 민간 상점 터.
// 터는 찻길보다 한 뼘 높고, 찻길에 닿은 가장자리에는 인도가 깔린다. 찻길은 터 사이에 남은 자리다 (겹쳐 깔지 않는다).
// 장벽은 없다. 터의 바깥 가장자리가 경계이고, 그 너머는 길 하나를 건너 바로 도시다.
// 북쪽이 -Z, 동쪽이 +X. 한 칸은 1미터쯤으로 잡는다: 주인공의 키가 1.75칸, 한 층이 3.2칸, 문의 높이가 2.3칸이다.

import type { Block } from "./arena";

/** 지구의 반쪽 크기 (경계까지). */
export const HX = 44, HZ = 39;
export const DW = HX * 2, DD = HZ * 2;
/** 주인공이 다닐 수 있는 안쪽. 경계선의 바로 안이다. */
export const DISTRICT_BOUNDS = { x0: -HX + 0.5, x1: HX - 0.5, z0: -HZ + 0.5, z1: HZ - 0.5 };
/** 한 층의 높이, 터가 찻길보다 높은 만큼 (턱), 인도의 너비 (칸). */
export const FLOOR = 3.2, CURB = 0.12, WALK = 2.6;
/** 동서로 가로지르는 찻길(z의 범위)과, 관문으로 내려가는 찻길(x의 범위). */
export const STREET = { z0: 3, z1: 11 }, AVENUE = { x0: -4, x1: 4 };

export interface Rect { x0: number; x1: number; z0: number; z1: number }
const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0, x1, z0, z1 });
const within = (r: Rect, x: number, z: number, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;

export type Side = "n" | "s" | "e" | "w";
/** 터: 찻길과 경계로 둘러싸인 땅. walk는 인도가 깔리는 가장자리 (찻길에 닿은 쪽). */
export interface Lot extends Rect { id: string; kind: "campus" | "dorm" | "shop" | "belt"; walk: Side[] }
export const LOTS: Lot[] = [
  { id: "campus", kind: "campus", ...rect(-HX, HX, -HZ, STREET.z0), walk: ["s"] },
  { id: "dorms", kind: "dorm", ...rect(-HX, AVENUE.x0, STREET.z1, HZ), walk: ["n", "e"] },
  { id: "shops", kind: "shop", ...rect(AVENUE.x1, HX, STREET.z1, HZ), walk: ["n", "w"] },
];
/** 찻길의 가운뎃줄이 그어지는 구간. 길이 만나는 자리에서는 끊는다. 앞의 셋이 지구 안이다. */
export interface Lane { x0: number; z0: number; x1: number; z1: number }
const MID = (STREET.z0 + STREET.z1) / 2;
export const LANES: Lane[] = [
  { x0: -HX, z0: MID, x1: AVENUE.x0, z1: MID },
  { x0: AVENUE.x1, z0: MID, x1: HX, z1: MID },
  { x0: 0, z0: STREET.z1, x1: 0, z1: HZ },
  // 지구의 밖으로 나가는 길 셋 (서쪽, 동쪽, 남쪽의 관문)
  { x0: -260, z0: MID, x1: -HX, z1: MID },
  { x0: HX, z0: MID, x1: 260, z1: MID },
  { x0: 0, z0: HZ, x1: 0, z1: 230 },
];
/** 건널목: 가운데의 자리와, 줄무늬가 x축을 따라 늘어서는가 (남북으로 뻗은 길을 건넌다). 두 길이 만나는 자리의 세 갈래에 있다. */
export const CROSSWALKS: { x: number; z: number; alongX: boolean }[] = [
  { x: AVENUE.x0 - 1.8, z: MID, alongX: false }, { x: AVENUE.x1 + 1.8, z: MID, alongX: false }, { x: 0, z: STREET.z1 + 1.8, alongX: true },
];

/** 포장한 바닥의 종류: 인도, 걷는 길(따뜻한 벽돌), 광장의 큰 돌, 훈련 마당의 바닥. */
export type Paving = "walk" | "path" | "plaza" | "court";
export interface Paved extends Rect { kind: Paving }
const band = (r: Lot, side: Side): Paved => ({ kind: "walk", ...(side === "n" ? rect(r.x0, r.x1, r.z0, r.z0 + WALK) : side === "s" ? rect(r.x0, r.x1, r.z1 - WALK, r.z1) : side === "w" ? rect(r.x0, r.x0 + WALK, r.z0, r.z1) : rect(r.x1 - WALK, r.x1, r.z0, r.z1)) });
const path = (x0: number, x1: number, z0: number, z1: number): Paved => ({ kind: "path", ...rect(x0, x1, z0, z1) });
/** 문장의 광장, 지휘동 앞의 단, 야외 훈련 마당, 의무동 옆의 쉼터. */
export const PLAZA = { x: 0, z: -11, half: 5, rise: 0.2 };
export const TERRACE = { x: 0, z: -25.4, hw: 6, hd: 1.1, rise: 0.45, steps: 3, tread: 0.5 };
export const YARD: Rect = rect(-38.5, -24.5, -4.5, -0.3);
export const REST: Rect = rect(24.5, 38.5, -4.5, -0.3);
/** 길의 너비의 절반, 녹지의 둘레 길이 놓인 x, 건물 앞을 가로지르는 길의 z, 인도의 안쪽 가장자리. */
const PW = 1.2, RING = 20.2, FRONT = { z0: -23.3, z1: -20.9 }, SOUTH = STREET.z0 - WALK, COURT = -24.25;
export const PAVED: Paved[] = [
  ...LOTS.flatMap((l) => l.walk.map((s) => band(l, s))),
  // 북쪽의 큰 터: 건물 앞을 가로지르는 길 (양 끝은 정비동과 연구동의 앞마당에 닿는다), 녹지의 둘레와 열십자, 문에서 나오는 길
  path(-37, 37, FRONT.z0, FRONT.z1),
  { kind: "walk", ...rect(-37, -24, -26, FRONT.z0) },
  { kind: "walk", ...rect(24, 37, -26, FRONT.z0) },
  path(-RING - PW, -RING + PW, FRONT.z1, SOUTH),
  path(RING - PW, RING + PW, FRONT.z1, SOUTH),
  path(-PW, PW, FRONT.z1, SOUTH),
  path(-RING + PW, RING - PW, PLAZA.z - PW, PLAZA.z + PW),
  path(-23.5, -RING - PW, PLAZA.z - PW, PLAZA.z + PW),
  path(RING + PW, 23.5, PLAZA.z - PW, PLAZA.z + PW),
  { kind: "plaza", ...rect(PLAZA.x - PLAZA.half, PLAZA.x + PLAZA.half, PLAZA.z - PLAZA.half, PLAZA.z + PLAZA.half) },
  { kind: "court", ...YARD },
  { kind: "plaza", ...REST },
  // 훈련 마당과 쉼터는 녹지 둘레의 길로 이어진다
  path(YARD.x1, -RING - PW, -3.6, -1.2),
  path(RING + PW, REST.x0, -3.6, -1.2),
  // 숙소 터: 두 동 사이의 안뜰을 지나는 길, 문 앞의 길, 안뜰 끝의 작은 마당
  path(COURT - PW, COURT + PW, STREET.z1 + WALK, 34.4),
  path(-30, COURT - PW, 23.8, 26.2),
  path(COURT + PW, -18.5, 23.8, 26.2),
  { kind: "plaza", ...rect(COURT - 3.5, COURT + 3.5, 34.4, 37.4) },
  // 상점 터: 두 줄 사이의 걷는 거리. 북쪽 줄의 뒤는 인도에 바로 닿는다
  { kind: "plaza", ...rect(AVENUE.x1 + WALK, 42, 20.8, 27.8) },
];
/** 꽃밭: 건물 앞길의 녹지 쪽 가장자리. */
export const BEDS: Rect[] = [rect(-18, -2.6, -20.7, -20), rect(2.6, 18, -20.7, -20)];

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
const SHOP_X = [11.4, 24.3, 37.2];
const SHOPS = ["식당", "카페", "잡화점", "서점", "편의점", "꽃집"], TINTS = ["#b8503a", "#3a6eb8", "#b88a36", "#3f8a5e", "#7a52b4", "#b8527c"];
export const BUILDINGS: Building[] = [
  { id: "command", name: "지휘동", style: "command", parts: [{ x: 0, z: -31, hw: 10, hd: 4.5, floors: 5 }, { x: -14.5, z: -30.5, hw: 4.5, hd: 3.5, floors: 3 }, { x: 14.5, z: -30.5, hw: 4.5, hd: 3.5, floors: 3 }], door: { x: 0, z: -26.5, side: "s" } },
  { id: "training", name: "훈련동", style: "training", parts: [{ x: -31, z: -11, hw: 7.5, hd: 6.5, floors: 3 }], door: { x: -23.5, z: -11, side: "e" } },
  { id: "workshop", name: "정비동", style: "workshop", parts: [{ x: -30.5, z: -30.5, hw: 7, hd: 4.5, floors: 2 }], door: { x: -30.5, z: -26, side: "s" } },
  { id: "research", name: "연구동", style: "research", parts: [{ x: 30.5, z: -30.5, hw: 7, hd: 4.5, floors: 3 }], door: { x: 30.5, z: -26, side: "s" } },
  { id: "medical", name: "의무동", style: "medical", parts: [{ x: 31, z: -11, hw: 7.5, hd: 6.5, floors: 3 }], door: { x: 23.5, z: -11, side: "w" } },
  // 숙소 두 동이 안뜰을 사이에 두고 마주 본다
  { id: "dorm0", name: "숙소 가동", style: "dorm", parts: [{ x: -35.5, z: 25, hw: 5.5, hd: 9, floors: 4 }], door: { x: -30, z: 25, side: "e" } },
  { id: "dorm1", name: "숙소 나동", style: "dorm", parts: [{ x: -13, z: 25, hw: 5.5, hd: 9, floors: 4 }], door: { x: -18.5, z: 25, side: "w" } },
  // 가게 여섯 곳이 걷는 거리를 사이에 두고 세 곳씩 마주 본다
  ...SHOP_X.flatMap((x, k) => [0, 1].map((row) => ({ id: `shop${row * 3 + k}`, name: SHOPS[row * 3 + k], style: "shop" as const, parts: [{ x, z: row ? 31.4 : 17.2, hw: 4.8, hd: 3.6, floors: 1 + ((k + row) % 2) }], door: { x, z: row ? 27.8 : 20.8, side: (row ? "n" : "s") as Side }, tint: TINTS[row * 3 + k] }))),
];
/** 문에서 밖으로 d만큼 나온 자리와, 문에서 밖을 보는 방향. */
export function doorSpot(b: Building, d = 0): { x: number; z: number; yaw: number } {
  const { x, z, side } = b.door;
  if (side === "e") return { x: x + d, z, yaw: -Math.PI / 2 };
  if (side === "w") return { x: x - d, z, yaw: Math.PI / 2 };
  if (side === "s") return { x, z: z + d, yaw: Math.PI };
  return { x, z: z - d, yaw: 0 };
}
/** 관문: 남쪽으로 나가는 길 위에 선 문틀. 기둥은 길 양옆의 인도에 선다. */
export const GATE = { x: 0, z: 37, span: 5.2, post: 0.9, height: 6 };
/** 관문 곁의 초소. */
export const BOOTH = { x: 9.4, z: GATE.z - 0.2, half: 1.3, height: 2.6 };
/** 문 위의 차양: 너비, 깊이, 높이, 받치는 기둥의 자리 (문의 가운데에서 옆으로). 지휘동은 기둥 넷이 받친 큰 현관이다. */
export const PORTICO = { w: 9, d: 2.6, h: 3.5, cols: [-4, -1.4, 1.4, 4], col: 0.5 };
export const CANOPY = { w: 4.2, d: 1.5, h: 2.95, cols: [-1.9, 1.9], col: 0.16 };
/** 가게의 차양: 벽에서 나온 깊이와 높이. 너비는 가게의 너비에서 0.7칸을 뺀 만큼이다. */
export const AWNING = { d: 1.7, h: 2.72 };
/** 길이 경계를 지나는 자리 (서쪽, 동쪽, 남쪽). 바닥에 경계의 줄이 그어진다. */
export const EXITS: Rect[] = [rect(-HX - 0.2, -HX + 0.2, STREET.z0, STREET.z1), rect(HX - 0.2, HX + 0.2, STREET.z0, STREET.z1), rect(AVENUE.x0, AVENUE.x1, HZ - 0.2, HZ + 0.2)];

// ---- 소품의 자리. 줄과 쓰임에 맞춰 놓는다. 서로 겹치지 않게, 그리고 건물과 포장한 바닥을 가려 가며 놓는다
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
const E = -Math.PI / 2, W = Math.PI / 2, S = Math.PI, N = 0;

/** 가로등: 인도의 찻길 쪽 가장자리에 열서너 칸마다 서서 찻길을 비춘다. 길 건너편과는 엇갈린다. 걷는 길에는 낮은 등이 길의 바로 바깥에 선다. */
export const LAMPS: Spot[] = [];
const lamp = (x: number, z: number, yaw: number, s = 1) => void (take(x, z, 0.6) && LAMPS.push({ x, z, yaw, s }));
for (const l of LANES.slice(0, 3)) {
  const alongX = l.z0 === l.z1, len = alongX ? l.x1 - l.x0 : l.z1 - l.z0, n = Math.max(1, Math.round(len / 14));
  for (let k = 0; k < n; k++)
    for (const side of [1, -1]) {
      // 인도의 턱에서 0.6칸 들어온 자리. 등의 팔이 찻길 쪽을 본다 (모델의 앞은 -Z다)
      const t = (k + (side > 0 ? 0.25 : 0.75)) / n, a = (alongX ? l.x0 : l.z0) + len * t, off = side * 4.6;
      if (alongX) lamp(a, l.z0 + off, side > 0 ? N : S);
      else lamp(l.x0 + off, a, side > 0 ? W : E);
    }
}
/** 걷는 길의 낮은 등: 길의 바로 바깥 풀밭(가장자리에서 0.35칸)에, 길을 보고 선다. */
const PATH_LAMP = 0.72, OFF = PW + 0.35;
// 녹지를 가로지르는 길 (북쪽 가장자리), 가운데 길 (동쪽 가장자리), 건물 앞을 가로지르는 길 (건물 쪽 가장자리, 건물과 건물 사이), 둘레의 길 (바깥쪽 가장자리)
for (const x of [-10.5, 10.5]) lamp(x, PLAZA.z - OFF, S, PATH_LAMP);
for (const z of [-18.5, -3.2]) lamp(OFF, z, W, PATH_LAMP);
for (const x of [-21.2, -8.5, 8.5, 21.2]) lamp(x, FRONT.z0 - 0.35, S, PATH_LAMP);
for (const z of [-17.2, -6.2]) (lamp(-RING - OFF, z, E, PATH_LAMP), lamp(RING + OFF, z, W, PATH_LAMP));
// 숙소의 안뜰: 길의 서쪽 가장자리
for (const z of [17.2, 32.6]) lamp(COURT - OFF, z, E, PATH_LAMP);
// 상점의 거리: 가게와 가게 사이의 자리에, 양쪽을 번갈아
const GAPS = [17.85, 30.75];
GAPS.forEach((x, k) => lamp(x, k % 2 ? 27.1 : 21.5, k % 2 ? N : S, PATH_LAMP));

/** 안내 단말기: 길이 갈리는 자리의 모퉁이에 선다 (훈련동 앞, 광장의 남쪽, 관문, 상점 거리의 들머리). */
export const SIGNS: Spot[] = [
  { x: -RING - PW - 0.5, z: PLAZA.z - PW - 0.5, yaw: E, s: 1 },
  { x: PW + 0.5, z: PLAZA.z + PLAZA.half + 1.2, yaw: S, s: 1 },
  { x: 5.5, z: 33.4, yaw: W, s: 1 },
  { x: 7.4, z: 21.4, yaw: W, s: 1 },
].filter((s) => take(s.x, s.z, 0.5));
/** 화분: 돌 상자에 심은 떨기나무. 문의 양옆에 짝지어 놓고, 상점의 거리에서는 가게 사이에 놓는다. */
export const PLANTERS: Spot[] = [];
const planter = (x: number, z: number) => void (take(x, z, 0.8) && PLANTERS.push({ x, z, yaw: 0, s: 1 }));
/** 벤치: 길가에 등을 풀밭 쪽으로 두고 길을 보고 앉게 놓는다. yaw는 앉은 사람이 보는 쪽이다. */
export const BENCHES: Spot[] = [];
const bench = (x: number, z: number, yaw: number) => void (take(x, z, 0.9) && BENCHES.push({ x, z, yaw, s: 1 }));
for (const b of BUILDINGS) {
  // 문의 양옆에 화분 한 쌍 (가게는 차양이, 지휘동은 계단과 돌난간이 있으므로 놓지 않는다)
  if (b.style === "shop" || b.id === "command") continue;
  const d = doorSpot(b, 0.85), sideways = b.door.side === "e" || b.door.side === "w";
  // 차양을 받친 기둥의 바깥에 놓는다 (기둥과 겹치지 않게)
  for (const s of [-1, 1]) planter(d.x + (sideways ? 0 : s * 2.9), d.z + (sideways ? s * 2.9 : 0));
}
// 광장으로 드는 길: 북쪽 가장자리의 풀밭에서 길을 보고 앉는다
for (const x of [-14, -7, 7, 14]) bench(x, PLAZA.z - PW - 0.45, S);
// 가운데 길: 등의 건너편 가장자리에
bench(-PW - 0.45, -3.2, E);
// 숙소의 안뜰: 등의 건너편 가장자리에, 그리고 안뜰 끝의 마당에 둘
for (const z of [17.2, 32.6]) bench(COURT + PW + 0.45, z, W);
for (const s of [-1, 1]) bench(COURT + s * 1.9, 36.9, N);
// 상점의 거리: 가게 사이의 자리마다 가운데에 벤치 하나(등을 보고 앉는다)와, 등의 건너편에 화분
GAPS.forEach((x, k) => (bench(x, 24.3, k % 2 ? N : S), planter(x, k % 2 ? 21.6 : 27)));
// 쉼터: 의무동 옆의 포장한 자리에 벤치 둘과 그 사이의 화분
for (const x of [28.4, 34.6]) bench(x, REST.z0 + 0.8, S);
for (const x of [25.4, 31.5, 37.6]) planter(x, REST.z0 + 0.8);

/** 생울타리: 건물의 문이 난 벽(앞면) 밑동에만 심는다. 문의 양옆으로 벽의 끝까지 끊김 없이 잇는다. */
export const HEDGES: Spot[] = [];
for (const b of BUILDINGS) {
  // 가게는 진열창이, 정비동은 셔터가 앞면을 채우므로 심지 않는다
  if (b.style === "shop" || b.style === "workshop") continue;
  const side = b.door.side, alongX = side === "n" || side === "s", out = side === "n" || side === "w" ? -1 : 1, clearDoor = b.id === "command" ? TERRACE.hw + 0.8 : 3.8;
  for (const p of b.parts) {
    // 그 덩어리의 앞면을 따라, 문에서 먼 쪽 끝부터 두 칸씩
    const c = alongX ? p.x : p.z, h = alongX ? p.hw : p.hd, d = alongX ? b.door.x : b.door.z;
    for (const dir of [-1, 1]) {
      const from = c + dir * (h - 0.3), has = Math.abs((alongX ? b.door.z : b.door.x) - ((alongX ? p.z : p.x) + out * (alongX ? p.hd : p.hw))) < 0.01 && Math.abs(d - c) <= h, to = has ? d + dir * clearDoor : c, n = Math.floor(Math.abs(from - to) / 2);
      for (let k = 0; k < n; k++) {
        const a = from - dir * (1 + k * 2), x = alongX ? a : p.x + out * (p.hw + 0.7), z = alongX ? p.z + out * (p.hd + 0.7) : a;
        if (onPaved(x, z, 0.9) || !take(x, z, 0.45)) break;
        HEDGES.push({ x, z, yaw: alongX ? 0 : Math.PI / 2, s: 1 });
      }
    }
  }
}

/** 나무: 줄을 맞춰 심는다. 녹지의 네 가장자리를 따라, 터의 바깥 가장자리를 따라, 숙소의 안뜰에.
 *  잎의 덩어리는 줄기에서 CROWN×크기만큼 퍼진다. 건물의 벽에서 그만큼은 떨어져야 잎이 벽에 박히지 않는다. */
export const TREES: Spot[] = [];
export const CROWN = 1.5;
const tree = (x: number, z: number, s = 1.6) => {
  if (inBuilding(x, z, CROWN * s * 1.06 + 0.1) || onPaved(x, z, 1.2) || !take(x, z, 1.3 * s)) return;
  TREES.push({ x, z, yaw: rnd(x, z) * Math.PI * 2, s: s * (0.96 + rnd(z, x) * 0.1) });
};
// 녹지: 북쪽과 남쪽 가장자리에 한 줄씩, 둘레의 길 안쪽에 둘씩 (가운데의 잔디밭은 비워 둔다)
for (const x of [-15, -10, -5, 5, 10, 15]) (tree(x, FRONT.z1 + 2.3), tree(x, SOUTH - 2.1));
for (const z of [-14.6, -7.4]) (tree(-RING + PW + 2.2, z), tree(RING - PW - 2.2, z));
// 터의 동쪽과 서쪽 가장자리: 경계의 안쪽에 한 줄
for (const z of [-34, -27, -20, -13, -6]) (tree(-HX + 2.2, z, 1.6), tree(HX - 2.2, z, 1.6));
// 숙소 터의 남쪽 가장자리: 안뜰 끝의 마당을 사이에 두고 양쪽에 (안뜰은 좁아서 나무를 심지 않는다. 잎이 길을 덮는다)
for (const x of [-38.5, -31, -17.5, -10]) tree(x, 37, 1.4);
// 상점 터의 남쪽 가장자리
for (const x of [15, 21.5, 28, 34.5, 41]) tree(x, 37.4, 1.3);

/** 경계의 표지: 터의 바깥 가장자리를 따라 여덟 칸마다. */
export const POSTS: Spot[] = [];
for (let x = -HX + 4; x <= HX - 4; x += 8) for (const z of [-HZ + 0.6, HZ - 0.6]) if (onLot(x, z)) POSTS.push({ x, z, yaw: z < 0 ? 0 : Math.PI, s: 1 });
for (let z = -HZ + 7; z <= HZ - 7; z += 8) for (const x of [-HX + 0.6, HX - 0.6]) if (onLot(x, z)) POSTS.push({ x, z, yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, s: 1 });
/** 훈련 마당의 허수아비 (세워 두기만 한다). */
export const YARD_DUMMIES: Spot[] = [-35, -31.5, -28].map((x) => ({ x, z: YARD.z0 + 1.1, yaw: Math.PI, s: 1.15 }));

/** 문: 다가가서 쓰면 다른 곳으로 넘어간다. to가 없으면 아직 들어갈 수 없는 문이다. */
/** act가 있으면 넘어가는 문이 아니라 쓰는 물건이다 (훈련 과제의 단말). */
export interface Door { id: string; name: string; x: number; z: number; r: number; to: "hall" | "district" | null; note?: string; act?: "trial" }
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
  // 지휘동 계단 양옆의 돌난간, 현관의 기둥, 다른 건물의 차양을 받친 기둥, 관문의 초소
  ...[-1, 1].map((s) => ({ x: TERRACE.x + s * (TERRACE.hw + 0.25), z: TERRACE.z + 0.6, hw: 0.25, hd: TERRACE.hd + 0.6, top: CURB + 1.1, base: 0 })),
  ...PORTICO.cols.map((a) => ({ x: BUILDINGS[0].door.x + a, z: BUILDINGS[0].door.z + PORTICO.d - 0.3, hw: PORTICO.col / 2, hd: PORTICO.col / 2, top: 4, base: 0 })),
  ...BUILDINGS.filter((b) => b.style === "dorm" || b.style === "medical").flatMap((b) => CANOPY.cols.map((a) => {
    const d = doorSpot(b, CANOPY.d - 0.15), sideways = b.door.side === "e" || b.door.side === "w";
    return { x: d.x + (sideways ? 0 : a), z: d.z + (sideways ? a : 0), hw: CANOPY.col / 2, hd: CANOPY.col / 2, top: CANOPY.h, base: 0 };
  })),
  { x: BOOTH.x, z: BOOTH.z, hw: BOOTH.half, hd: BOOTH.half, top: BOOTH.height + CURB, base: 0 },
  // 훈련 마당의 울타리: 북쪽은 건물이 막고, 남쪽과 서쪽에 선다. 동쪽은 트여 있다
  { x: (YARD.x0 + YARD.x1) / 2, z: YARD.z1 - 0.1, hw: (YARD.x1 - YARD.x0) / 2, hd: 0.1, top: 1.2, base: 0 },
  { x: YARD.x0 + 0.1, z: (YARD.z0 + YARD.z1) / 2, hw: 0.1, hd: (YARD.z1 - YARD.z0) / 2, top: 1.2, base: 0 },
];

/** 머리 위를 덮은 것: 가게의 차양, 문 위의 차양, 지휘동의 현관. 주인공은 그 밑을 지나다니고, 카메라는 그 위로 넘어가지 않는다 (넘어가면 덮개가 주인공을 가린다). */
export const COVERS: Block[] = BUILDINGS.map((b) => {
  const shop = b.style === "shop", grand = b.id === "command", w = shop ? b.parts[0].hw * 2 - 0.7 : grand ? PORTICO.w : CANOPY.w, d = shop ? AWNING.d : grand ? PORTICO.d : CANOPY.d, h = (shop ? AWNING.h - 0.25 : grand ? PORTICO.h + TERRACE.rise : CANOPY.h) + CURB;
  const c = doorSpot(b, d / 2), sideways = b.door.side === "e" || b.door.side === "w";
  return { x: c.x, z: c.z, hw: (sideways ? d : w) / 2, hd: (sideways ? w : d) / 2, base: h, top: h + (shop ? 0.6 : 0.4) };
});

/** 지금 선 곳의 이름. 가까운 시설이나 길의 이름이다. */
export function placeAt(x: number, z: number): string {
  if (Math.abs(x - PLAZA.x) < PLAZA.half + 1 && Math.abs(z - PLAZA.z) < PLAZA.half + 1) return "문장의 광장";
  if (within(YARD, x, z, 0.5)) return "야외 훈련 마당";
  if (within(rect(-RING + PW, RING - PW, FRONT.z1, SOUTH), x, z)) return "중앙 녹지";
  if (within(rect(AVENUE.x1 + WALK, 42, 19.8, 28.8), x, z)) return "상점과 식당의 거리";
  if (z > 31 && Math.abs(x) < 8) return "관문";
  if (within(LOTS[2], x, z)) return "상점 구획";
  if (within(LOTS[1], x, z)) return "숙소 구획";
  let best = "", d = 8;
  for (const b of BUILDINGS.slice(0, 5))
    for (const p of b.parts) {
      const q = Math.hypot(Math.max(0, Math.abs(x - p.x) - p.hw), Math.max(0, Math.abs(z - p.z) - p.hd));
      if (q < d) (d = q), (best = `${b.name} 앞`);
    }
  return best || (LOTS.some((l) => within(l, x, z)) ? "본부 지구" : "큰길");
}
