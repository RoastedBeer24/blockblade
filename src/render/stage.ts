// 위그드라실 본부의 훈련장. 바닥과 벽의 무늬는 코드로 칠한다 (한 칸에 32픽셀).
// 실내 28×22칸, 벽 높이 4.6칸. 뒷벽에 기구의 깃발, 벽을 따라 하늘색 표시등, 구석에 훈련용 물건.

import * as THREE from "three";
import { CRATES, D, EMITTERS, EXIT, RACK, TERMINAL, W } from "../sim/arena";
import { ELEMENTS } from "./elements";

const PPU = 32;
export const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** 칸 단위의 크기로 그림을 칠해 텍스처로 만든다. */
export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = Math.round(w * PPU);
  c.height = Math.round(h * PPU);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}
export const mix = (a: string, b: string, k: number) => {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`;
};
/** 픽셀이 뭉개지지 않는 원의 테두리. */
export function ring(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, w: number, color: string): void {
  g.fillStyle = color;
  for (let y = Math.floor(cy - r - w); y <= cy + r + w; y++) for (let x = Math.floor(cx - r - w); x <= cx + r + w; x++) if (Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - r) < w / 2) g.fillRect(x, y, 1, 1);
}

const H = 4.6, GLOW = "#6fe3f5";
/** 기구의 문장: 고리 안의 가지 셋과 뿌리. (cx, cy)가 가운데, r이 고리의 반지름 (픽셀). */
export function emblem(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  const k = r / 15, px = (x: number, y: number, w: number, h: number) => g.fillRect(Math.round(cx + x * k), Math.round(cy + y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  ring(g, cx, cy, r, Math.max(2, 2 * k), color);
  g.fillStyle = color;
  px(-1, -9, 2, 20);
  for (let i = 0; i < 8; i++) (px(-2 - i, -2 - i, 2, 2), px(i, -2 - i, 2, 2));
  for (let i = 0; i < 5; i++) (px(-2 - i, 3 - i, 2, 1), px(i, 3 - i, 2, 1), px(-2 - i, 8 + i, 2, 1), px(i, 8 + i, 2, 1));
}
/** 글자가 적힌 판 (간판, 문패). 칸 단위의 크기와 글, 글의 색과 바탕의 색. 글자는 픽셀이 살아 있게 작게 그려 키운다. */
export function label(w: number, h: number, text: string, ink: string, bg: string | null, px = 20): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = Math.round(w * px);
  c.height = Math.round(h * px);
  const g = c.getContext("2d")!;
  if (bg) ((g.fillStyle = bg), g.fillRect(0, 0, c.width, c.height));
  g.fillStyle = ink;
  g.font = `700 ${Math.round(c.height * 0.62)}px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height * 0.54, c.width * 0.92);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

function floorTexture(): THREE.Texture {
  return paint(W, D, (g, w, h) => {
    // 두 칸짜리 돌판: 판마다 밝기가 조금씩 다르고, 이음매는 짙고 왼쪽 위 모서리는 밝다
    const T = PPU * 2;
    for (let j = 0; j * T < h; j++)
      for (let i = 0; i * T < w; i++) {
        const k = hash(i, j), x = i * T, y = j * T - PPU / 2;
        g.fillStyle = mix("#59636f", "#6d7885", k);
        g.fillRect(x, y, T, T);
        g.fillStyle = mix("#59636f", "#8a96a3", 0.5 + k * 0.3);
        g.fillRect(x + 1, y + 1, T - 2, 1), g.fillRect(x + 1, y + 1, 1, T - 2);
        g.fillStyle = "#3d4653";
        g.fillRect(x, y + T - 1, T, 1), g.fillRect(x + T - 1, y, 1, T);
        // 드문드문 긁힌 자국
        if (k > 0.72) (g.fillStyle = "#4b5562"), g.fillRect(x + 8 + Math.floor(k * 30), y + 12 + Math.floor(hash(i, j, 3) * 30), 7, 1);
      }
    // 대련의 원: 가운데의 큰 고리와 안쪽의 가는 고리, 네 방향의 눈금
    const cx = w / 2, cy = h / 2;
    ring(g, cx, cy, 4.6 * PPU, 3, "#c9d3de");
    ring(g, cx, cy, 4.2 * PPU, 1, "#9aa8b6");
    ring(g, cx, cy, 1.2 * PPU, 2, GLOW);
    g.fillStyle = "#c9d3de";
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillRect(cx + dx * 4.9 * PPU - (dx ? 6 : 1), cy + dy * 4.9 * PPU - (dy ? 6 : 1), dx ? 12 : 3, dy ? 12 : 3);
    // 벽을 따라 둘러친 경계선
    g.fillStyle = "#e0b24a";
    const m = PPU * 0.75;
    g.fillRect(m, m, w - 2 * m, 2), g.fillRect(m, h - m - 2, w - 2 * m, 2), g.fillRect(m, m, 2, h - 2 * m), g.fillRect(w - m - 2, m, 2, h - 2 * m);
  });
}

/** 벽: 아래는 짙은 굽도리, 위는 세로 골이 진 판. 가운데 높이에 표시등의 홈이 지난다. */
function wallTexture(len: number): THREE.Texture {
  return paint(len, H, (g, w, h) => {
    g.fillStyle = "#39414f";
    g.fillRect(0, 0, w, h);
    const P = PPU * 2;
    for (let i = 0; i * P < w; i++) {
      g.fillStyle = mix("#39414f", "#465061", hash(i, 9));
      g.fillRect(i * P + 1, 4, P - 2, h - PPU * 1.3 - 4);
      g.fillStyle = "#54607280";
      g.fillRect(i * P + 2, 5, 1, h - PPU * 1.3 - 6);
      g.fillStyle = "#262c38";
      g.fillRect(i * P, 0, 1, h);
    }
    g.fillStyle = "#262c38";
    g.fillRect(0, h - PPU * 1.3, w, PPU * 1.3);
    g.fillStyle = "#4b5669";
    g.fillRect(0, h - PPU * 1.3, w, 2);
    g.fillStyle = "#1d222c";
    g.fillRect(0, h - PPU * 2.55, w, 5);
    g.fillStyle = "#2e3542";
    g.fillRect(0, 0, w, 4);
  });
}

/** 기구의 깃발: 짙은 붉은 천에 금빛 테와 세계수의 문장 (고리 안의 가지 셋과 뿌리). */
function bannerTexture(): THREE.Texture {
  return paint(1.5, 3, (g, w, h) => {
    g.fillStyle = "#6e1523";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#4a0e1a";
    for (let x = 6; x < w; x += 11) g.fillRect(x, 0, 2, h);
    g.fillStyle = "#d4ab52";
    g.fillRect(0, 0, w, 3), g.fillRect(2, 0, 1, h), g.fillRect(w - 3, 0, 1, h);
    const cx = w / 2, cy = h * 0.42;
    ring(g, cx, cy, 15, 2, "#edc866");
    g.fillStyle = "#edc866";
    g.fillRect(cx - 1, cy - 9, 2, 20);
    for (let i = 0; i < 8; i++) (g.fillRect(cx - 2 - i, cy - 2 - i, 2, 2), g.fillRect(cx + i, cy - 2 - i, 2, 2));
    for (let i = 0; i < 5; i++) (g.fillRect(cx - 2 - i, cy + 3 - i, 2, 1), g.fillRect(cx + i, cy + 3 - i, 2, 1), g.fillRect(cx - 2 - i, cy + 8 + i, 2, 1), g.fillRect(cx + i, cy + 8 + i, 2, 1));
    // 아랫단은 제비꼬리로 갈라진다
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 14; i++) g.fillRect(cx - i, h - 14 + i, i * 2, 1);
  });
}

/** 나무 상자: 테두리의 널과 비스듬한 버팀대. */
function crateTexture(): THREE.Texture {
  return paint(1, 1, (g, w) => {
    g.fillStyle = "#8a6a46";
    g.fillRect(0, 0, w, w);
    g.fillStyle = "#6e5236";
    for (let y = 7; y < w; y += 8) g.fillRect(0, y, w, 1);
    g.fillStyle = "#a88456";
    g.fillRect(0, 0, w, 4), g.fillRect(0, w - 4, w, 4), g.fillRect(0, 0, 4, w), g.fillRect(w - 4, 0, 4, w);
    for (let i = 4; i < w - 4; i++) g.fillRect(i, i, 3, 1);
    g.fillStyle = "#4c3826";
    g.fillRect(0, 0, w, 1), g.fillRect(0, w - 1, w, 1), g.fillRect(0, 0, 1, w), g.fillRect(w - 1, 0, 1, w), g.fillRect(4, 4, w - 8, 1), g.fillRect(4, 4, 1, w - 8);
  });
}

export function buildStage(): THREE.Group {
  const stage = new THREE.Group();
  const lit = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map });
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    stage.add(m);
    return m;
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lit(floorTexture()));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  stage.add(floor);
  // 벽 넷. 안쪽을 보는 면에만 무늬를 입힌다
  const long = lit(wallTexture(W)), short = lit(wallTexture(D));
  for (const s of [1, -1]) {
    const a = new THREE.Mesh(new THREE.PlaneGeometry(W, H), long), b = new THREE.Mesh(new THREE.PlaneGeometry(D, H), short);
    a.position.set(0, H / 2, (s * D) / 2);
    a.rotation.y = s > 0 ? Math.PI : 0;
    b.position.set((s * W) / 2, H / 2, 0);
    b.rotation.y = (-s * Math.PI) / 2;
    a.receiveShadow = b.receiveShadow = true;
    stage.add(a, b);
  }
  // 표시등: 벽의 홈을 따라 흐르는 하늘색 빛
  const glow = new THREE.MeshBasicMaterial({ color: GLOW });
  for (const s of [1, -1]) (box(W - 0.2, 0.07, 0.04, glow, 0, 2.47, s * (D / 2 - 0.03), false), box(0.04, 0.07, D - 0.2, glow, s * (W / 2 - 0.03), 2.47, 0, false));
  // 기둥: 구석과 긴 벽의 사이사이
  const pillar = new THREE.MeshLambertMaterial({ color: "#2b3240" }), cap = new THREE.MeshLambertMaterial({ color: "#566277" });
  for (const x of [-W / 2 + 0.3, -W / 6, W / 6, W / 2 - 0.3]) for (const z of [-D / 2 + 0.3, D / 2 - 0.3]) (box(0.6, H, 0.6, pillar, x, H / 2, z), box(0.74, 0.22, 0.74, cap, x, 0.11, z), box(0.74, 0.22, 0.74, cap, x, H - 0.11, z));
  // 뒷벽의 깃발 둘
  const flag = new THREE.MeshLambertMaterial({ map: bannerTexture(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  for (const x of [-W / 3.2, W / 3.2]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3), flag);
    b.position.set(x, 2.75, -D / 2 + 0.08);
    stage.add(b);
    box(1.8, 0.1, 0.1, cap, x, 4.28, -D / 2 + 0.1);
  }
  // 나가는 문: 남쪽 벽의 가운데. 문틀이 하늘색으로 빛나고 위에 가는 곳이 적혀 있다
  const dz = D / 2 - 0.06, frame = new THREE.MeshLambertMaterial({ color: "#20252f" });
  box(3.0, 3.3, 0.12, frame, EXIT.x, 1.65, dz, false);
  box(2.4, 2.9, 0.06, new THREE.MeshLambertMaterial({ color: "#3a4658" }), EXIT.x, 1.45, dz - 0.07, false);
  box(0.05, 2.9, 0.07, frame, EXIT.x, 1.45, dz - 0.09, false);
  for (const s of [1, -1]) box(0.08, 3.0, 0.05, glow, EXIT.x + s * 1.3, 1.5, dz - 0.09, false);
  box(2.68, 0.08, 0.05, glow, EXIT.x, 3.0, dz - 0.09, false);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshBasicMaterial({ map: label(2.6, 0.5, "본부 지구", GLOW, "#141a26", 40) }));
  plate.position.set(EXIT.x, 3.62, dz - 0.08);
  plate.rotation.y = Math.PI;
  stage.add(plate);
  // 구석의 상자들과 목검 걸이
  const crate = lit(crateTexture());
  for (const c of CRATES) box(c.size, c.size, c.size, crate, c.x, c.y, c.z).rotation.y = c.turn;
  const wood = new THREE.MeshLambertMaterial({ color: "#7a5c3c" }), pale = new THREE.MeshLambertMaterial({ color: "#b99a6a" });
  const RX = RACK.x, RZ = RACK.z;
  box(2.6, 0.12, 0.3, wood, RX, 1.25, RZ), box(2.6, 0.12, 0.3, wood, RX, 0.35, RZ);
  for (const x of [-1.1, 1.1]) box(0.14, 1.5, 0.3, wood, RX + x, 0.75, RZ);
  for (const x of [-0.7, -0.2, 0.3, 0.8]) box(0.09, 1.5, 0.05, pale, RX + x, 0.95, RZ + 0.15).rotation.z = 0.06;
  // 속성 발생기 (훈련용): 쇠 기둥 위에 속성의 색으로 빛나는 결정
  for (const e of EMITTERS) {
    const tone = new THREE.MeshBasicMaterial({ color: ELEMENTS[e.el].mid });
    box(0.6, 0.16, 0.6, cap, e.x, 0.08, e.z);
    box(0.36, 0.9, 0.36, pillar, e.x, 0.61, e.z);
    box(0.5, 0.1, 0.5, cap, e.x, 1.08, e.z);
    box(0.4, 0.05, 0.4, tone, e.x, 1.15, e.z, false);
    const gem = box(0.2, 0.2, 0.2, tone, e.x, 1.36, e.z, false);
    gem.rotation.set(Math.PI / 4, 0, Math.PI / 4);
  }
  // 훈련 과제의 단말: 쇠 기둥 위에 비스듬히 누운 조작판. 화면이 금빛으로 빛나고, 앞쪽 바닥에 설 자리가 그려져 있다
  const term = new THREE.Group(), screen = new THREE.MeshBasicMaterial({ color: "#f2cf7a" }), lamp = new THREE.MeshBasicMaterial({ color: "#7fe7f7" });
  term.position.set(TERMINAL.x, 0, TERMINAL.z);
  // (규칙의 yaw 0은 -z를 본다. 화면이 그쪽을 보게 돌린다)
  term.rotation.y = TERMINAL.yaw;
  const part = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, tilt = 0, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.x = tilt;
    m.castShadow = shadow;
    m.receiveShadow = true;
    term.add(m);
  };
  part(0.9, 0.14, 0.7, cap, 0, 0.07, 0);
  part(0.5, 0.86, 0.36, pillar, 0, 0.57, 0.06);
  part(0.2, 0.5, 0.1, cap, 0, 0.5, -0.14);
  part(0.96, 0.1, 0.62, cap, 0, 1.06, -0.08, -0.5);
  part(0.8, 0.03, 0.46, pillar, 0, 1.115, -0.1, -0.5, false);
  part(0.7, 0.02, 0.36, screen, 0, 1.135, -0.105, -0.5, false);
  for (const x of [-0.4, 0.4]) part(0.06, 0.34, 0.06, cap, x, 1.36, 0.2);
  part(0.86, 0.06, 0.06, lamp, 0, 1.54, 0.2, 0, false);
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 4), new THREE.MeshBasicMaterial({ color: "#f2cf7a", transparent: true, opacity: 0.55 }));
  pad.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  pad.position.set(0, 0.02, -0.9);
  term.add(pad);
  stage.add(term);
  return stage;
}

/** 훈련장의 빛: 푸른 하늘빛과 높은 창에서 비스듬히 드는 따뜻한 빛. 그림자를 드리운다. */
export function addLights(scene: THREE.Scene): THREE.Light[] {
  const hemi = new THREE.HemisphereLight("#b4c0ee", "#4a4258", 1.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffe9cf", 2.6);
  sun.position.set(-7, 13, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const c = sun.shadow.camera;
  c.left = -17;
  c.right = 17;
  c.top = 14;
  c.bottom = -14;
  c.near = 1;
  c.far = 46;
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  return [hemi, sun];
}
