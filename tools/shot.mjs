// 모델을 보는 화면(viewer.html)을 열어 records/shots/*.png로 찍는다. 그림이나 동작을 고치면 이걸 돌려 눈으로 확인한다.
//   npm run shot                전부
//   npm run shot -- face        이름에 face가 들어간 것만
//   SHOT_SCALE=2 npm run shot   사람에게 보일 그림 (두 배로 촘촘히)
// 이 환경의 브라우저는 그래픽 카드 없이 소프트웨어로 그리므로 속도는 재지 않는다. 생김새만 확인한다.

import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "vite";

// playwright는 프로젝트 밖(전역)에 깔려 있을 수 있어서 require로 찾는다
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = "records/shots", only = process.argv[2], scale = Number(process.env.SHOT_SCALE ?? 1);

const HEAD = { span: 0.56, at: 0.93 }, NO_SWORD = ["blade"], GRASS = "#4a7a3a";
const still = (t) => ({ anim: "idle", hide: NO_SWORD, ...t });
const SHOTS = [
  { name: "sparbot", size: [2000, 1000], model: "sparbot", cols: 4, ground: GRASS, bg: GRASS, tiles: [{ yaw: 0, anim: "move", time: 0 }, { yaw: -40, pitch: 14, anim: "move", time: 0 }, { yaw: -90, anim: "move", time: 0 }, { yaw: 150, pitch: 14, anim: "idle", time: 0 }, { yaw: -60, pitch: 10, anim: "attack1", time: 10 / 30 }, { yaw: -60, pitch: 10, anim: "attack1", time: 22 / 30 }, { yaw: -60, pitch: 10, anim: "attack2", time: 20 / 30 }, { yaw: -60, pitch: 10, anim: "attack2", time: 33 / 30 }, { yaw: -40, pitch: 14, anim: "hurt", time: 0.1 }, { yaw: -40, pitch: 14, anim: "stun", time: 0 }, { yaw: -60, pitch: 14, anim: "down", time: 0.7 }, { yaw: -40, pitch: 14, anim: "rise", time: 0.5 }].map((t) => ({ span: 2.2, at: 0.62, ...t })) },
  { name: "shieldbot", size: [2000, 1000], model: "shieldbot", cols: 4, ground: GRASS, bg: GRASS, tiles: [{ yaw: 0, anim: "move", time: 0 }, { yaw: -40, pitch: 14, anim: "move", time: 0 }, { yaw: -90, anim: "move", time: 0 }, { yaw: 150, pitch: 14, anim: "idle", time: 0 }, { yaw: -60, pitch: 10, anim: "attack1", time: 10 / 30 }, { yaw: -60, pitch: 10, anim: "attack1", time: 22 / 30 }, { yaw: -60, pitch: 10, anim: "attack2", time: 20 / 30 }, { yaw: -60, pitch: 10, anim: "attack2", time: 33 / 30 }, { yaw: -40, pitch: 14, anim: "hurt", time: 0.1 }, { yaw: -40, pitch: 14, anim: "stun", time: 0 }, { yaw: -60, pitch: 14, anim: "down", time: 0.7 }, { yaw: -40, pitch: 14, anim: "rise", time: 0.5 }].map((t) => ({ span: 2.2, at: 0.62, ...t })) },
  { name: "gunbot", size: [2000, 1000], model: "gunbot", cols: 4, ground: GRASS, bg: GRASS, tiles: [{ yaw: 0, anim: "move", time: 0 }, { yaw: -40, pitch: 14, anim: "move", time: 0 }, { yaw: -90, anim: "move", time: 0 }, { yaw: 150, pitch: 14, anim: "idle", time: 0 }, { yaw: -60, pitch: 10, anim: "attack1", time: 10 / 30 }, { yaw: -60, pitch: 10, anim: "attack1", time: 22 / 30 }, { yaw: -60, pitch: 10, anim: "attack2", time: 20 / 30 }, { yaw: -60, pitch: 10, anim: "attack2", time: 33 / 30 }, { yaw: -40, pitch: 14, anim: "hurt", time: 0.1 }, { yaw: -40, pitch: 14, anim: "stun", time: 0 }, { yaw: -60, pitch: 14, anim: "down", time: 0.7 }, { yaw: -40, pitch: 14, anim: "rise", time: 0.5 }].map((t) => ({ span: 2.2, at: 0.62, ...t })) },
  // 동작을 틱마다 이어서 본다: 위는 게임의 카메라처럼 뒤에서, 아래는 앞옆에서
  ...Object.entries({ parry: [0, 1, 2, 3, 5, 8, 12, 16], jumpArmed: [0, 1, 3, 6, 8.9], fallArmed: [0, 3, 6, 8.9], landArmed: [0, 1, 2, 3, 5, 6.9], dashArmed: [0, 2, 4, 5, 6, 7, 7.9], backstepArmed: [0, 2, 4, 5, 6, 7, 7.9], hurtArmed: [0, 1, 2, 4, 6, 8, 10, 12], downArmed: [0, 3, 5, 7, 9, 13, 17, 42, 47, 51, 55, 59, 62, 64, 67, 70], dismiss: [0, 2, 5, 8, 11, 13, 16], solve: [0, 3, 6, 8, 9, 10, 13, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 28, 31, 34], coagula: [0, 2, 4, 6, 7, 8, 9, 10, 11, 13, 17, 21, 26, 32], trans: [0, 3, 6, 9, 11, 12, 13, 14, 17, 27, 34, 40], burst: [0, 4, 8, 14, 20, 24, 26, 27, 28, 34, 40, 45, 48, 51, 68, 82], hurt: [0, 1, 2, 4, 6, 8, 10, 12], down: [0, 3, 5, 7, 9, 11, 13, 17, 44, 49, 53, 57, 61, 65, 70], deflect: [0, 1, 2, 4, 6, 9, 12, 14], walk: [0, 3, 6, 9, 12, 15, 18, 21], heavyCharge: [0, 6, 12, 18], walkArmed: [0, 3, 7, 10, 14, 17, 21, 24], runArmed: [0, 2, 4.5, 7, 9, 11, 13.5, 16], attack1: [0, 2, 3, 4, 5, 6, 8, 12], attack2: [0, 2, 3, 4, 5, 6, 8, 12], attack3: [0, 2, 4, 5, 6, 7.5, 9, 10, 11, 12, 15, 19], attack4: [0, 3, 5, 6, 7, 8, 11, 15, 19, 22], attack5: [0, 4, 6, 7, 9, 11, 13, 15, 16, 18, 28, 34], plunge: [0, 2, 4, 6, 7, 8, 9, 11, 16, 20], jump: [0, 1, 3, 6, 9], fall: [0, 3, 6, 9], land: [0, 2, 4, 7], dismiss: [0, 2, 4, 6, 7, 9, 12, 16], guard: [0, 12, 24, 36], run: [0, 2, 4, 6, 8, 10, 12, 14], dash: [0, 2, 4, 6, 7, 8], backstep: [0, 2, 4, 6, 7, 8], heavy: [0, 5, 9, 12, 14, 15, 16, 18, 30, 40], rush: [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 16, 20, 24], runArmed: [0, 2, 4, 6, 8, 10, 12, 14], counter: [0, 3, 5, 6, 7, 8, 10, 12, 13, 14, 15, 17, 19, 26, 34], fatal: [0, 5, 6, 8, 12, 14, 17, 20, 27, 30, 34, 38, 40, 41, 43, 60], walkArmed: [0, 3, 6, 9, 12, 15, 18, 21], skill: [0, 3, 7, 10, 12, 13, 14, 15, 18, 28] }).map(([anim, ticks0]) => {
    // SHOT_TICKS="0,3,6"으로 찍을 틱을 바꾼다 (같은 이름의 동작이 인물마다 길이가 다를 때)
    const ticks = process.env.SHOT_TICKS && process.argv[2] === `strip-${anim}` ? process.env.SHOT_TICKS.split(",").map(Number) : ticks0;
    const n = Math.min(ticks.length, 8), rows = Math.ceil(ticks.length / n);
    return { name: `strip-${anim}`, size: [n * 250, rows * 600], model: process.env.SHOT_MODEL ?? "lifir", cols: n, ground: GRASS, bg: GRASS, tiles: Array.from({ length: rows }, (_, r) => [[180, 22], [-90, 6]].flatMap(([yaw, pitch]) => Array.from({ length: n }, (_, k) => ticks[r * n + k]).map((t) => (t === undefined ? { hide: ["root"] } : { anim, time: t / 30 + 0.0005, yaw, pitch, span: 2.1, at: 0.72 })))).flat() };
  }),
  // 본부 지구의 소품
  ...[["tree", 4.6], ["lamp", 4.4], ["bench", 1.7], ["sign", 2.2], ["post", 1.5]].map(([model, span]) => ({ name: `prop-${model}`, size: [900, 450], model, cols: 2, ground: GRASS, bg: GRASS, tiles: [{ yaw: 30, pitch: 14, span, at: 0.5 }, { yaw: 160, pitch: 14, span, at: 0.5 }] })),
  { name: "lifir-sheet", size: [1800, 900], model: "lifir", cols: 3, tiles: [{ yaw: 0 }, { yaw: -90 }, { yaw: 180 }].map(still) },
  { name: "lifir-turn", size: [2000, 900], model: "lifir", cols: 4, tiles: [{ yaw: 35, pitch: 10 }, { yaw: -40, pitch: 10 }, { yaw: 145, pitch: 10 }, { yaw: -150, pitch: 10 }].map(still) },
  // alles의 화면과 같은 각도(33도 내려다보기)와 땅 위에서
  { name: "lifir-game", size: [1800, 800], model: "lifir", cols: 3, ground: GRASS, bg: GRASS, tiles: [{ yaw: 0, pitch: 33 }, { yaw: 30, pitch: 33, anim: "guard", time: 0.3, hide: [] }, { yaw: 160, pitch: 20, anim: "guard", time: 0.3, hide: [] }].map(still) },
  { name: "lifir-face", size: [2000, 500], model: "lifir", cols: 4, tiles: [{ ...HEAD, face: "calm" }, { ...HEAD, face: "smile" }, { ...HEAD, face: "fight" }, { ...HEAD, face: "hurt" }].map(still) },
  { name: "lifir-head", size: [2000, 500], model: "lifir", cols: 4, tiles: [{ ...HEAD, yaw: -90 }, { ...HEAD, yaw: 90 }, { ...HEAD, yaw: 180 }, { ...HEAD, yaw: 30, pitch: 25 }].map(still) },
  { name: "lifir-move", size: [2000, 1000], model: "lifir", cols: 4, ground: GRASS, bg: GRASS, tiles: [{ anim: "run", time: 0.12 }, { anim: "run", time: 0.37 }, { anim: "attack1", time: 0.12 }, { anim: "attack1", time: 0.22 }, { anim: "attack3", time: 0.2 }, { anim: "attack3", time: 0.36 }, { anim: "roll", time: 0.2 }, { anim: "parry", time: 0.2 }].map((t) => ({ yaw: 35, pitch: 25, span: 1.9, ...t })) },
  { name: "lifir-bust", size: [2000, 660], model: "lifir", cols: 3, tiles: [{ yaw: 0 }, { yaw: 40, pitch: 12 }, { yaw: -40, pitch: 12 }].map((t) => still({ span: 0.62, at: 0.74, ...t })) },
  { name: "lifir-rear", size: [2000, 660], model: "lifir", cols: 3, tiles: [{ yaw: 180 }, { yaw: 140, pitch: 12 }, { yaw: -140, pitch: 12 }].map((t) => still({ span: 0.9, at: 0.6, ...t })) },
  { name: "lifir-legs", size: [2000, 660], model: "lifir", cols: 3, tiles: [{ yaw: 0 }, { yaw: 45, pitch: 12 }, { yaw: -90 }].map((t) => still({ span: 0.62, at: 0.26, ...t })) },
  { name: "lif-game", size: [1800, 800], model: "lif", cols: 3, ground: GRASS, bg: GRASS, tiles: [{ yaw: 0, pitch: 33 }, { yaw: 30, pitch: 33, anim: "guard", time: 0.3, hide: [] }, { yaw: 160, pitch: 20, anim: "guard", time: 0.3, hide: [] }].map(still) },
  { name: "lif-turn", size: [2000, 900], model: "lif", cols: 4, tiles: [{ yaw: 35, pitch: 10 }, { yaw: -40, pitch: 10 }, { yaw: 145, pitch: 10 }, { yaw: -150, pitch: 10 }].map(still) },
  { name: "lif-bust", size: [2000, 660], model: "lif", cols: 3, tiles: [{ yaw: 0 }, { yaw: 40, pitch: 12 }, { yaw: -40, pitch: 12 }].map((t) => still({ span: 0.62, at: 0.7, ...t })) },
  { name: "lif-sheet", size: [1800, 900], model: "lif", cols: 3, tiles: [{ yaw: 0 }, { yaw: -90 }, { yaw: 180 }].map(still) },
  { name: "lif-face", size: [2000, 500], model: "lif", cols: 4, tiles: [{ face: "calm" }, { face: "smile" }, { face: "fight" }, { face: "hurt" }].map((t) => still({ span: 0.56, at: 0.89, ...t })) },
  { name: "rene-sheet", size: [1800, 900], model: "rene", cols: 3, tiles: [{ yaw: 0 }, { yaw: -90 }, { yaw: 180 }].map(still) },
  { name: "rene-turn", size: [2000, 900], model: "rene", cols: 4, tiles: [{ yaw: 35, pitch: 10 }, { yaw: -40, pitch: 10 }, { yaw: 145, pitch: 10 }, { yaw: -150, pitch: 10 }].map(still) },
  { name: "rene-bust", size: [2000, 660], model: "rene", cols: 3, tiles: [{ yaw: 0 }, { yaw: 40, pitch: 12 }, { yaw: -40, pitch: 12 }].map((t) => still({ span: 0.62, at: 0.7, ...t })) },
  { name: "rene-face", size: [2000, 500], model: "rene", cols: 4, tiles: [{ face: "calm" }, { face: "smile" }, { face: "fight" }, { face: "hurt" }].map((t) => still({ span: 0.56, at: 0.89, ...t })) },
  { name: "rene-game", size: [1800, 800], model: "rene", cols: 3, ground: GRASS, bg: GRASS, tiles: [{ yaw: 0, pitch: 33 }, { yaw: 30, pitch: 33, anim: "guard", time: 0.3, hide: [] }, { yaw: 160, pitch: 20, anim: "guard", time: 0.3, hide: [] }].map(still) },
  { name: "flamberge", size: [1500, 900], model: "flamberge", cols: 3, tiles: [{ yaw: 90, span: 1.0, at: 0.23 }, { yaw: 0, span: 1.0, at: 0.23 }, { yaw: 60, pitch: 10, span: 1.0, at: 0.23 }] },
  { name: "trio", size: [2100, 900], model: "lifir", cols: 3, tiles: [{ model: "lifir" }, { model: "lif" }, { model: "rene" }].map((t) => still({ yaw: 0, span: 1.3, at: 0.6, ...t })) },
  { name: "duo", size: [1800, 900], model: "lifir", cols: 2, ground: GRASS, bg: GRASS, tiles: [{ model: "lifir" }, { model: "lif" }].map((t) => still({ yaw: 22, pitch: 26, span: 1.5, at: 0.56, ...t })) },
  { name: "duo-front", size: [1800, 900], model: "lifir", cols: 2, tiles: [{ model: "lifir" }, { model: "lif" }].map((t) => still({ yaw: 0, span: 1.3, at: 0.6, ...t })) },
  { name: "materia", size: [1500, 800], model: "materia", cols: 3, tiles: [{ yaw: 90, span: 0.75, at: 0.25 }, { yaw: 0, span: 0.75, at: 0.25 }, { yaw: 60, pitch: 10, span: 0.75, at: 0.25 }] },
];

const server = await createServer({ server: { port: Number(process.env.SHOT_PORT ?? 4180), strictPort: false }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
mkdirSync(OUT, { recursive: true });
try {
  for (const s of SHOTS) {
    if (only && !s.name.includes(only)) continue;
    const page = await browser.newPage({ viewport: { width: s.size[0], height: s.size[1] }, deviceScaleFactor: scale });
    page.on("pageerror", (e) => console.log("페이지 오류:", String(e).slice(0, 300)));
    await page.goto(url + "viewer.html");
    await page.waitForFunction(() => window.__viewer);
    await page.evaluate((sheet) => window.__viewer.sheet(sheet), { model: s.model, cols: s.cols, tiles: s.tiles, ground: s.ground, bg: s.bg });
    await page.screenshot({ path: `${OUT}/${s.name}.png` });
    await page.close();
    console.log(`${OUT}/${s.name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
