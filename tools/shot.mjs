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
  { name: "duo", size: [1800, 900], model: "lifir", cols: 2, ground: GRASS, bg: GRASS, tiles: [{ model: "lifir" }, { model: "lif" }].map((t) => still({ yaw: 22, pitch: 26, span: 1.5, at: 0.56, ...t })) },
  { name: "duo-front", size: [1800, 900], model: "lifir", cols: 2, tiles: [{ model: "lifir" }, { model: "lif" }].map((t) => still({ yaw: 0, span: 1.3, at: 0.6, ...t })) },
  { name: "prima", size: [1500, 800], model: "prima", cols: 3, tiles: [{ yaw: 90, span: 0.75, at: 0.25 }, { yaw: 0, span: 0.75, at: 0.25 }, { yaw: 60, pitch: 10, span: 0.75, at: 0.25 }] },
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
