// 위그드라실 본부 지구의 바깥 모습. 배치는 src/sim/district.ts에서 읽는다.
// 땅과 길과 건물은 코드로 칠하고(한 칸에 32픽셀), 소품은 Blockbench 모델을 자리마다 한꺼번에 놓는다.
// 밤이 되면 창과 가로등과 간판에 불이 들어온다 (night가 0에서 1로 간다).

import * as THREE from "three";
import { BENCHES, BUILDINGS, CROSSINGS, DD, doorSpot, DW, FLOOR, GATE, GREEN, LAMPS, PATHS, PLAZA, POSTS, ROADS, SIGNS, TERRACE, TREES, type Building, type Spot, type Style } from "../sim/district";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Model } from "./models";
import { emblem, hash, label, mix, paint } from "./stage";

const PPU = 32, GLOW = "#6fe3f5", WARM = "#ffd98a";
type G = CanvasRenderingContext2D;
const tile = (t: THREE.Texture): THREE.Texture => ((t.wrapS = t.wrapT = THREE.RepeatWrapping), t);

/** 풀밭: 짙고 옅은 풀이 얼룩지고, 드문드문 밝은 잎이 선다. 네 칸마다 되풀이된다. */
const grass = (): THREE.Texture =>
  tile(paint(4, 4, (g, w, h) => {
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) ((g.fillStyle = mix("#47743f", "#56864a", hash(x >> 3, y >> 3) * 0.55 + hash(x, y, 2) * 0.45)), g.fillRect(x, y, 2, 2));
    for (let i = 0; i < 90; i++) ((g.fillStyle = i % 3 ? "#6fa257" : "#2f5632"), g.fillRect(Math.floor(hash(i, 1) * w), Math.floor(hash(i, 2) * h), 1, 2));
  }));
/** 찻길: 짙은 포장에 가운데의 끊긴 줄과 가장자리의 줄, 양옆의 밝은 턱. 가로(길이)로 여덟 칸마다 되풀이된다. wide는 길의 너비. */
const road = (wide: number): THREE.Texture =>
  tile(paint(8, wide, (g, w, h) => {
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) ((g.fillStyle = mix("#3c424e", "#4a515e", hash(x, y, 5))), g.fillRect(x, y, 2, 2));
    g.fillStyle = "#9aa3b0";
    g.fillRect(0, 0, w, 7), g.fillRect(0, h - 7, w, 7);
    g.fillStyle = "#c4ccd6";
    g.fillRect(0, 6, w, 2), g.fillRect(0, h - 8, w, 2);
    g.fillStyle = "#6d7582";
    for (let x = 0; x < w; x += 32) (g.fillRect(x, 0, 1, 6), g.fillRect(x, h - 6, 1, 6));
    g.fillStyle = "#d8dde6";
    g.fillRect(0, 14, w, 2), g.fillRect(0, h - 16, w, 2);
    g.fillStyle = "#e8d48a";
    g.fillRect(16, h / 2 - 2, 96, 3);
  }));
/** 길이 만나는 자리의 맨 포장. */
const tar = (): THREE.Texture =>
  tile(paint(4, 4, (g, w, h) => {
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) ((g.fillStyle = mix("#3c424e", "#4a515e", hash(x, y, 5))), g.fillRect(x, y, 2, 2));
  }));
/** 걷는 길: 밝은 돌판. 두 칸마다 되풀이된다. */
const pavers = (): THREE.Texture =>
  tile(paint(2, 2, (g, w) => {
    const T = PPU;
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        const x = i * T, y = j * T, k = hash(i, j, 4);
        g.fillStyle = mix("#a8a294", "#c2bcac", k);
        g.fillRect(x, y, T, T);
        g.fillStyle = "#d4cebe";
        g.fillRect(x + 1, y + 1, T - 2, 1), g.fillRect(x + 1, y + 1, 1, T - 2);
        g.fillStyle = "#8a8478";
        g.fillRect(x, y + T - 1, T, 1), g.fillRect(x + T - 1, y, 1, T);
      }
    void w;
  }));
/** 문장의 광장: 둥근 고리와 기구의 문장을 새긴 돌바닥. */
const plaza = (): THREE.Texture =>
  paint(PLAZA.half * 2, PLAZA.half * 2, (g, w, h) => {
    const T = PPU * 1.5;
    for (let j = 0; j * T < h; j++) for (let i = 0; i * T < w; i++) ((g.fillStyle = mix("#8f97a4", "#a9b1be", hash(i, j, 7))), g.fillRect(i * T, j * T, T, T), (g.fillStyle = "#737b88"), g.fillRect(i * T, j * T + T - 1, T, 1), g.fillRect(i * T + T - 1, j * T, 1, T));
    g.fillStyle = "#5c6470";
    g.fillRect(0, 0, w, 4), g.fillRect(0, h - 4, w, 4), g.fillRect(0, 0, 4, h), g.fillRect(w - 4, 0, 4, h);
    const cx = w / 2, cy = h / 2;
    g.fillStyle = "#6e1523";
    g.beginPath(), g.arc(cx, cy, 6.6 * PPU, 0, 7), g.fill();
    g.fillStyle = "#4a0e1a";
    g.beginPath(), g.arc(cx, cy, 6.0 * PPU, 0, 7), g.fill();
    emblem(g, cx, cy, 4.2 * PPU, "#edc866");
    for (let a = 0; a < 16; a++) ((g.fillStyle = "#d4ab52"), g.fillRect(Math.round(cx + Math.cos((a * Math.PI) / 8) * 7.6 * PPU) - 3, Math.round(cy + Math.sin((a * Math.PI) / 8) * 7.6 * PPU) - 3, 6, 6));
  });

/** 건물의 겉: 벽의 색과 창의 모양. bay는 한 칸(창 하나)의 너비, win은 그 안에서 창이 차지하는 자리 (왼쪽, 밑, 너비, 높이. 칸). */
interface Look { wall: string; dark: string; trim: string; glass: string; lit: string; floors: number; bay: number; win: [number, number, number, number]; seam?: number; base?: string }
const LOOKS: Record<Style, Look> = {
  command: { wall: "#7c88a6", dark: "#525e7c", trim: "#d4ab52", glass: "#7fb4d8", lit: "#ffe7a8", floors: 5, bay: 4, win: [0.5, 0.6, 3.0, 2.4], base: "#2e3548" },
  training: { wall: "#a8705a", dark: "#7a5040", trim: "#c8b08a", glass: "#8aa8b8", lit: "#ffdca0", floors: 3, bay: 4, win: [1.0, 1.9, 2.0, 1.0], seam: 16, base: "#3a2c28" },
  workshop: { wall: "#96937e", dark: "#6a6858", trim: "#e0a84a", glass: "#8a9aa4", lit: "#ffd080", floors: 2, bay: 4, win: [0.7, 2.0, 2.6, 0.9], seam: 6, base: "#34332c" },
  research: { wall: "#6c98a4", dark: "#4a6e7a", trim: "#9cecf8", glass: "#86c8d8", lit: "#d8f8ff", floors: 4, bay: 4, win: [0.25, 0.45, 3.5, 2.7], base: "#28383e" },
  medical: { wall: "#c8ccd0", dark: "#9aa0a8", trim: "#4ab8a0", glass: "#8ab8cc", lit: "#fff0c8", floors: 3, bay: 4, win: [0.8, 0.9, 2.4, 1.8], base: "#70767e" },
  dorm: { wall: "#a898b0", dark: "#7a6c84", trim: "#c8c0d0", glass: "#8aa4c0", lit: "#ffd890", floors: 3, bay: 4, win: [1.0, 0.9, 2.0, 1.7], base: "#3c3444" },
  shop: { wall: "#e0d4c0", dark: "#b8aa94", trim: "#ffffff", glass: "#9cc0d0", lit: "#ffe0a0", floors: 2, bay: 5.25, win: [0.9, 1.0, 3.4, 1.6], base: "#6a6052" },
};
/** 벽의 무늬와, 밤에 불이 켜진 창만 남긴 무늬. 가로로 네 칸(창 넷)이고 세로는 그 건물의 층수만큼이다. */
function facade(style: Style): { map: THREE.Texture; glow: THREE.Texture } {
  const L = LOOKS[style], W = L.bay * 4, H = L.floors * FLOOR;
  const draw = (lit: boolean) => (g: G, w: number, h: number) => {
    const P = PPU, fy = (f: number) => h - (f + 1) * FLOOR * P;
    g.fillStyle = lit ? "#000000" : L.wall;
    g.fillRect(0, 0, w, h);
    if (!lit) {
      // 벽의 결: 세로 이음매나 골, 층마다의 띠
      const seam = (L.seam ?? L.bay * P) | 0;
      for (let x = 0; x < w; x += seam) ((g.fillStyle = L.dark), g.fillRect(x, 0, 1, h), (g.fillStyle = mix(L.wall, "#ffffff", 0.12)), g.fillRect(x + 1, 0, 1, h));
      for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) if (hash(x, y, 11) > 0.86) ((g.fillStyle = mix(L.wall, L.dark, 0.35)), g.fillRect(x, y, 4, 2));
      for (let f = 0; f < L.floors; f++) ((g.fillStyle = L.dark), g.fillRect(0, fy(f) + FLOOR * P - 3, w, 3), (g.fillStyle = mix(L.wall, "#ffffff", 0.18)), g.fillRect(0, fy(f) + FLOOR * P - 5, w, 2));
      // 맨 위의 띠
      g.fillStyle = L.trim;
      g.fillRect(0, 6, w, 3);
      g.fillStyle = L.base ?? L.dark;
      g.fillRect(0, h - 14, w, 14);
    }
    for (let f = 0; f < L.floors; f++)
      for (let b = 0; b < 4; b++) {
        // 상점의 1층은 넓은 진열창이다
        const front = style === "shop" && f === 0, [wx, wy, ww, wh] = front ? [0.5, 0.5, L.bay - 1, 2.3] : L.win;
        const x = Math.round((b * L.bay + wx) * P), y = Math.round(fy(f) + (FLOOR - wy - wh) * P), cw = Math.round(ww * P), ch = Math.round(wh * P), on = front || hash(b + f * 7, style.length * 13 + f, 21) > 0.42;
        if (lit) {
          if (!on) continue;
          g.fillStyle = L.lit;
          g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
          // 안쪽의 그늘: 아래는 가구에 가려 어둡고, 진열창에는 선반과 물건의 윤곽이 선다
          g.fillStyle = "#00000070";
          g.fillRect(x + 2, y + ch * 0.62, cw - 4, ch * 0.38 - 2);
          if (front) {
            g.fillStyle = "#00000058";
            g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            g.fillStyle = "#00000080";
            for (let q = 0; q < 6; q++) g.fillRect(x + 6 + Math.round((cw - 12) * (q / 6)), y + ch - 8 - Math.round(hash(q, b + style.length, 31) * ch * 0.45), Math.round(cw / 9), ch);
            g.fillRect(x + 2, y + Math.round(ch * 0.36), cw - 4, 2);
          }
          continue;
        }
        g.fillStyle = L.dark;
        g.fillRect(x - 2, y - 2, cw + 4, ch + 5);
        // 유리: 위가 밝고 아래가 짙다. 비스듬한 빛줄기가 한 줄 지난다
        for (let r = 0; r < ch; r += 2) ((g.fillStyle = mix(L.glass, "#1c2c44", 0.15 + (r / ch) * 0.55)), g.fillRect(x, y + r, cw, 2));
        g.fillStyle = "#ffffff50";
        for (let r = 0; r < ch; r++) g.fillRect(x + Math.round(cw * 0.25 + (ch - r) * 0.45), y + r, 3, 1);
        // 창살
        g.fillStyle = L.dark;
        const bars = Math.max(1, Math.round(ww / 1.2));
        for (let q = 1; q < bars; q++) g.fillRect(x + Math.round((cw * q) / bars) - 1, y, 2, ch);
        if (wh > 1.4) g.fillRect(x, y + Math.round(ch * 0.42), cw, 2);
        g.fillStyle = L.trim;
        g.fillRect(x - 3, y + ch + 2, cw + 6, 3);
        if (style === "dorm") ((g.fillStyle = "#2c2634"), g.fillRect(x - 6, y + ch + 5, cw + 12, 2), g.fillRect(x - 6, y + ch - 12, 2, 18), g.fillRect(x + cw + 4, y + ch - 12, 2, 18));
      }
  };
  return { map: tile(paint(W, H, draw(false))), glow: tile(paint(W, H, draw(true))) };
}

/** 모델 하나를 여러 자리에 한꺼번에 놓는다. 몸과 외곽선을 한 번씩만 그린다. */
function scatter(model: Model, spots: Spot[], shadow = true): THREE.Group {
  const out = new THREE.Group(), body = model.bodies[0], hull = model.hulls[0];
  model.scene.updateMatrixWorld(true);
  const base = body.matrixWorld.clone(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [src, order] of [[body, 1], [hull, 2]] as const) {
    const inst = new THREE.InstancedMesh(src.geometry, src.material, spots.length);
    spots.forEach((s, i) => inst.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, 0, s.z), q.setFromAxisAngle(up, s.yaw), new THREE.Vector3(s.s, s.s, s.s)).multiply(base)));
    inst.renderOrder = order;
    inst.castShadow = shadow && order === 1;
    inst.frustumCulled = false;
    out.add(inst);
  }
  return out;
}

export interface District {
  group: THREE.Group;
  /** 밤인 정도(0..1)에 맞춰 창과 가로등의 불을 켠다. (x, z)는 주인공의 자리다: 가장 가까운 가로등이 주인공을 비춘다. */
  light(night: number, x: number, z: number): void;
}
export function buildDistrict(models: { tree: Model; lamp: Model; bench: Model; sign: Model; post: Model }): District {
  const group = new THREE.Group(), lit = (map: THREE.Texture | null, color = "#ffffff") => new THREE.MeshLambertMaterial({ map, color });
  const flat = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number, lift = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    // 겹쳐 깔린 바닥은 위에 놓인 것이 이긴다 (깜빡이지 않게)
    if (lift) ((mat.polygonOffset = true), (mat.polygonOffsetFactor = -lift), (mat.polygonOffsetUnits = -lift * 4));
    group.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, shadow = true): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  /** 판의 무늬가 칸마다 되풀이되게 한다 (u칸, v칸에 한 번). */
  const span = (m: THREE.Mesh, u: number, v: number): THREE.Mesh => {
    const uv = m.geometry.attributes.uv as THREE.BufferAttribute, p = (m.geometry as THREE.PlaneGeometry).parameters;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * p.width) / u, (uv.getY(i) * p.height) / v);
    return m;
  };

  // ---- 땅: 지구 밖의 도시 바닥, 지구의 풀밭, 길
  flat(900, 900, lit(null, "#565c66"), 0, -0.03, 0);
  span(flat(DW, DD, lit(grass()), 0, 0, 0, 1), 4, 4);
  const paver = pavers(), tarTex = tar();
  for (const p of PATHS) span(flat(p.hw * 2, p.hd * 2, lit(paver), p.x, 0.004, p.z, 2), 2, 2);
  const roads = new Map<number, THREE.Texture>();
  for (const r of ROADS) {
    const wide = (r.along === "x" ? r.hd : r.hw) * 2, len = (r.along === "x" ? r.hw : r.hd) * 2;
    if (!roads.has(wide)) roads.set(wide, road(wide));
    // 지구의 밖으로 나가는 길은 도시 쪽으로 더 뻗는다 (끝은 안개에 묻힌다)
    const out = r.along === "x" ? (r.hw >= DW / 2 ? 150 : 0) : r.z + r.hd >= DD / 2 ? 150 : 0, m = span(flat(len + out * (r.along === "x" ? 2 : 1), wide, lit(roads.get(wide)!), r.x, 0.008, r.z + (r.along === "z" ? out / 2 : 0), 3), 8, wide);
    if (r.along === "z") m.rotation.z = Math.PI / 2;
  }
  for (const c of CROSSINGS) span(flat(c.hw * 2, c.hd * 2, lit(tarTex), c.x, 0.012, c.z, 4), 4, 4);
  // 경계의 선: 지구의 둘레를 도는 가는 하늘색 줄. 장벽은 없다
  const line = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.85 });
  for (const s of [1, -1]) (flat(DW, 0.16, line, 0, 0.02, (s * DD) / 2, 5), flat(0.16, DD, line, (s * DW) / 2, 0.02, 0, 5));

  // ---- 문장의 광장과 지휘동 앞의 단
  const stone = lit(null, "#8f97a4"), stoneDark = lit(null, "#737b88");
  box(PLAZA.half * 2, PLAZA.rise, PLAZA.half * 2, [stoneDark, stoneDark, lit(plaza()), stoneDark, stoneDark, stoneDark], PLAZA.x, PLAZA.rise / 2, PLAZA.z, false);
  box(TERRACE.hw * 2, TERRACE.rise, TERRACE.hd * 2, stone, TERRACE.x, TERRACE.rise / 2, TERRACE.z, false);
  for (let k = 0; k < TERRACE.steps - 1; k++) {
    const top = ((k + 1) * TERRACE.rise) / TERRACE.steps;
    box(TERRACE.hw * 2, top, TERRACE.tread, k % 2 ? stone : stoneDark, TERRACE.x, top / 2, TERRACE.z + TERRACE.hd + (TERRACE.steps - 1.5 - k) * TERRACE.tread, false);
  }

  // ---- 건물
  const looks = new Map<Style, ReturnType<typeof facade>>(), glows: THREE.MeshLambertMaterial[] = [], signs: THREE.MeshBasicMaterial[] = [];
  const dark = lit(null, "#2a2f3a"), roof = lit(null, "#4a505c"), unit = lit(null, "#7a828e");
  const build = (b: Building): void => {
    if (!looks.has(b.style)) looks.set(b.style, facade(b.style));
    const L = LOOKS[b.style], tex = looks.get(b.style)!, H = b.floors * FLOOR, tint = b.tint ? new THREE.Color("#ffffff").lerp(new THREE.Color(b.tint), 0.3) : new THREE.Color("#ffffff");
    const wall = new THREE.MeshLambertMaterial({ map: tex.map, color: tint, emissive: new THREE.Color(L.lit), emissiveMap: tex.glow, emissiveIntensity: 0 });
    glows.push(wall);
    const body = box(b.hw * 2, H, b.hd * 2, [wall, wall, roof, roof, wall, wall], b.x, H / 2, b.z);
    // 벽마다 창이 제 간격으로 놓이게 한다: 가로는 네 칸에 한 번, 세로는 그 건물의 층수만큼
    const uv = body.geometry.attributes.uv as THREE.BufferAttribute, v = b.floors / L.floors;
    for (let f = 0; f < 6; f++) {
      if (f === 2 || f === 3) continue;
      const u = ((f < 2 ? b.hd : b.hw) * 2) / (L.bay * 4);
      for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    }
    // 처마와 밑단, 지붕 위의 설비
    box(b.hw * 2 + 0.5, 0.45, b.hd * 2 + 0.5, dark, b.x, H + 0.2, b.z);
    box(b.hw * 2 + 0.24, 0.5, b.hd * 2 + 0.24, lit(null, L.base ?? L.dark), b.x, 0.25, b.z, false);
    const n = Math.max(1, Math.round((b.hw * b.hd) / 60));
    for (let k = 0; k < n; k++) {
      const s = 1 + hash(b.x + k, b.z, 3) * 1.6;
      box(s * 1.6, s * 0.8, s, unit, b.x + (hash(b.x, k, 5) - 0.5) * b.hw * 1.3, H + 0.4 + s * 0.4, b.z + (hash(b.z, k, 6) - 0.5) * b.hd * 1.2);
    }
    // 문: 문틀, 유리문, 그 위의 문패. 들어갈 수 있는 훈련동의 문틀은 하늘색으로 빛난다
    const d = doorSpot(b), side = b.door === "e" || b.door === "w", out = b.door === "e" || b.door === "s" ? 1 : -1, open = b.id === "training", shopfront = b.style === "shop";
    const at = (along: number, y: number, depth: number): [number, number, number] => (side ? [d.x + out * depth, y, d.z + along] : [d.x + along, y, d.z + out * depth]);
    const slab = (w: number, h: number, t: number, mat: THREE.Material, along: number, y: number, depth: number, shadow = false) => box(side ? t : w, h, side ? w : t, mat, ...at(along, y, depth), shadow);
    const wide = shopfront ? 1.5 : open ? 3 : 2.4, tall = shopfront ? 2.4 : 3;
    slab(wide + 0.5, tall + 0.3, 0.3, dark, 0, (tall + 0.3) / 2, 0.05);
    const glass = new THREE.MeshLambertMaterial({ color: "#3a5068", emissive: new THREE.Color(L.lit), emissiveIntensity: 0 });
    glows.push(glass);
    slab(wide, tall, 0.1, glass, 0, tall / 2, 0.18);
    slab(0.07, tall, 0.12, dark, 0, tall / 2, 0.2);
    if (open) {
      const frame = new THREE.MeshBasicMaterial({ color: GLOW });
      for (const s of [1, -1]) slab(0.1, tall + 0.1, 0.08, frame, s * (wide / 2 + 0.1), (tall + 0.1) / 2, 0.24);
      slab(wide + 0.3, 0.1, 0.08, frame, 0, tall + 0.12, 0.24);
    }
    // 차양 (상점)과 문패
    if (shopfront) slab(b.hw * 2 - 0.6, 0.16, 1.3, lit(null, b.tint), 0, 2.85, 0.7, true).rotation[side ? "z" : "x"] = (side ? -out : out) * 0.18;
    const pw = shopfront ? Math.min(b.hw * 2 - 1.4, 5) : Math.max(3.4, b.name.length * 0.9 + 1.2), ph = shopfront ? 0.9 : 0.8;
    const ink = shopfront ? "#ffffff" : open ? GLOW : "#e8ecf2", face = new THREE.MeshBasicMaterial({ map: label(pw, ph, b.name, ink, shopfront ? b.tint! : "#141a26", 40) });
    signs.push(face);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), face);
    plate.position.set(...at(0, shopfront ? 3.75 : tall + 0.95, 0.22));
    plate.rotation.y = side ? (out * Math.PI) / 2 : out > 0 ? 0 : Math.PI;
    group.add(plate);
    slab(pw + 0.2, ph + 0.2, 0.08, dark, 0, shopfront ? 3.75 : tall + 0.95, 0.14);
  };
  BUILDINGS.forEach(build);
  // 지휘동의 벽에는 기구의 깃발이 걸린다
  const flag = new THREE.MeshLambertMaterial({ map: paint(2.4, 5, (g, w, h) => {
    g.fillStyle = "#6e1523";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#d4ab52";
    g.fillRect(0, 0, w, 4), g.fillRect(3, 0, 2, h), g.fillRect(w - 5, 0, 2, h);
    emblem(g, w / 2, h * 0.42, 26, "#edc866");
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 22; i++) g.fillRect(w / 2 - i, h - 22 + i, i * 2, 1);
  }), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  for (const x of [-18, -9, 9, 18]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5), flag);
    m.position.set(x, 11.5, BUILDINGS[0].z + BUILDINGS[0].hd + 0.12);
    group.add(m);
  }

  // ---- 관문: 큰길을 가로지른 문틀. 길은 그 밑으로 지난다
  const post = lit(null, "#39414f"), band = new THREE.MeshBasicMaterial({ color: GLOW });
  for (const s of [1, -1]) {
    box(GATE.post * 2, GATE.height, 2.4, post, GATE.x + s * (GATE.span + GATE.post), GATE.height / 2, GATE.z);
    box(GATE.post * 2 + 0.1, 0.12, 2.5, band, GATE.x + s * (GATE.span + GATE.post), 2.4, GATE.z, false);
  }
  box((GATE.span + GATE.post * 2) * 2 + 0.6, 1.5, 2.8, post, GATE.x, GATE.height + 0.75, GATE.z);
  const gateName = new THREE.MeshBasicMaterial({ map: label(11, 1.1, "위그드라실 본부", "#edc866", "#141a26", 40) });
  signs.push(gateName);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.1), gateName);
    m.position.set(GATE.x, GATE.height + 0.75, GATE.z + s * 1.42);
    m.rotation.y = s > 0 ? 0 : Math.PI;
    group.add(m);
  }

  // ---- 지구 밖의 도시: 멀리 선 건물들. 안개 너머로 윤곽과 창의 불만 보인다
  const far = facade("command"), city = new THREE.MeshLambertMaterial({ map: far.map, color: "#8a94a8", emissive: new THREE.Color("#ffe0a0"), emissiveMap: far.glow, emissiveIntensity: 0 });
  glows.push(city);
  const blocks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 320; i++) {
    const a = hash(i, 1, 2) * Math.PI * 2, r = 18 + hash(i, 3, 4) ** 1.5 * 190, x = Math.cos(a) * (DW / 2 + r), z = Math.sin(a) * (DD / 2 + r);
    // 지구의 안과, 밖으로 나가는 길 위에는 세우지 않는다
    if ((Math.abs(x) < DW / 2 + 16 && Math.abs(z) < DD / 2 + 16) || (Math.abs(z - 11.5) < 14 && Math.abs(x) > DW / 2) || (Math.abs(x) < 14 && z > DD / 2)) continue;
    const w = 10 + hash(i, 5, 6) * 18, d = 10 + hash(i, 7, 8) * 18, h = 14 + hash(i, 9, 1) ** 2 * 62 + r * 0.12;
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let f = 0; f < 6; f++) for (let k = f * 4; k < f * 4 + 4; k++) (f === 2 || f === 3 ? uv.setXY(k, 0.01, 0.995) : uv.setXY(k, (uv.getX(k) * (f < 2 ? d : w)) / 16, (uv.getY(k) * h) / (5 * FLOOR)));
    blocks.push(geo.translate(x, h / 2, z));
  }
  // 멀리 있는 것들이라 한 덩어리로 합쳐 한 번에 그린다
  const town = new THREE.Mesh(mergeGeometries(blocks), city);
  town.receiveShadow = false;
  group.add(town);

  // ---- 소품
  group.add(scatter(models.tree, TREES), scatter(models.lamp, LAMPS), scatter(models.bench, BENCHES), scatter(models.sign, SIGNS), scatter(models.post, POSTS));
  // 가로등의 불: 등갓 밑의 빛과, 바닥에 떨어진 빛의 웅덩이
  const bulb = new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0 }), pool = new THREE.MeshBasicMaterial({ map: paint(4, 4, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, "#ffe0a0"), grad.addColorStop(0.35, "#a8843c"), grad.addColorStop(1, "#000000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  }), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.12, 0.5), bulb, LAMPS.length), pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), pool, LAMPS.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  LAMPS.forEach((l, i) => {
    const hx = l.x - Math.sin(l.yaw) * 0.5 * l.s, hz = l.z - Math.cos(l.yaw) * 0.5 * l.s;
    bulbs.setMatrixAt(i, m4.compose(new THREE.Vector3(hx, 3.47 * l.s, hz), q.setFromAxisAngle(up, l.yaw), new THREE.Vector3(1, 1, 1)));
    pools.setMatrixAt(i, m4.compose(new THREE.Vector3(hx, 0.05, hz), q.identity(), new THREE.Vector3(l.s, 1, l.s)));
  });
  bulbs.frustumCulled = pools.frustumCulled = false;
  pools.renderOrder = 3;
  group.add(bulbs, pools);
  void GREEN;
  // 가로등의 빛을 모두 진짜 빛으로 켜면 무겁다. 주인공에게 가장 가까운 등 하나만 진짜 빛으로 비춘다
  const near = new THREE.PointLight(WARM, 0, 11, 1.6);
  group.add(near);

  return {
    group,
    light(night: number, x: number, z: number): void {
      let best = LAMPS[0], d = Infinity;
      for (const l of LAMPS) {
        const q = (l.x - x) ** 2 + (l.z - z) ** 2;
        if (q < d) ((d = q), (best = l));
      }
      near.position.set(best.x - Math.sin(best.yaw) * 0.5 * best.s, 3.2 * best.s, best.z - Math.cos(best.yaw) * 0.5 * best.s);
      near.intensity = night * 26;
      // 창은 해가 기울 때 하나둘 켜진 듯 서서히 밝아진다
      for (const g of glows) g.emissiveIntensity = night ** 1.3 * 0.8;
      bulb.opacity = Math.min(1, night * 1.6);
      pool.opacity = night * 0.55;
    },
  };
}
