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

const HEAD = { span: 0.62, at: 1.5 }, BUST = { span: 1.0, at: 1.3 }, NO_SWORD = ["blade"];
const SHOTS = [
  { name: "lifir-sheet", size: [1800, 1010], model: "lifir", cols: 3, tiles: [{ yaw: 0, anim: "idle", hide: NO_SWORD }, { yaw: -90, anim: "idle", hide: NO_SWORD }, { yaw: 180, anim: "idle", hide: NO_SWORD }] },
  { name: "lifir-turn", size: [2000, 1000], model: "lifir", cols: 4, tiles: [{ yaw: 35, pitch: 8, anim: "idle", hide: NO_SWORD }, { yaw: -40, pitch: 8, anim: "idle", hide: NO_SWORD }, { yaw: 145, pitch: 8, anim: "idle", hide: NO_SWORD }, { yaw: -150, pitch: 8, anim: "idle", hide: NO_SWORD }] },
  { name: "lifir-ready", size: [2000, 1000], model: "lifir", cols: 4, tiles: [{ yaw: 0, anim: "ready", span: 2.3, at: 0.8 }, { yaw: -50, pitch: 6, anim: "ready", span: 2.3, at: 0.8 }, { yaw: 180, anim: "ready", span: 2.3, at: 0.8 }, { yaw: 150, pitch: 14, anim: "ready", span: 2.3, at: 0.8 }] },
  { name: "lifir-face", size: [2000, 560], model: "lifir", cols: 4, tiles: [{ ...HEAD, face: "neutral" }, { ...HEAD, face: "smile" }, { ...HEAD, face: "angry" }, { ...HEAD, face: "blink" }].map((t) => ({ ...t, hide: NO_SWORD, anim: "idle" })) },
  { name: "lifir-bust", size: [1800, 900], model: "lifir", cols: 3, tiles: [{ ...BUST, yaw: 0 }, { ...BUST, yaw: 40, pitch: 5 }, { ...BUST, yaw: 180 }].map((t) => ({ ...t, hide: NO_SWORD, anim: "idle" })) },
  { name: "lifir-head", size: [2000, 500], model: "lifir", cols: 4, tiles: [{ ...HEAD, yaw: 90 }, { ...HEAD, yaw: -90 }, { ...HEAD, yaw: 180 }, { ...HEAD, yaw: 30, pitch: 25 }].map((t) => ({ ...t, hide: NO_SWORD, anim: "idle" })) },
  { name: "prima", size: [1500, 900], model: "prima", cols: 3, tiles: [{ yaw: 90, span: 1.3, at: 0.45 }, { yaw: 0, span: 1.3, at: 0.45 }, { yaw: 60, pitch: 10, span: 1.3, at: 0.45 }] },
  { name: "prima-hilt", size: [1200, 800], model: "prima", cols: 2, tiles: [{ yaw: 90, span: 0.5, at: 0.0 }, { yaw: 55, pitch: 15, span: 0.5, at: 0.0 }] },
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
    await page.evaluate((sheet) => window.__viewer.sheet(sheet), { model: s.model, cols: s.cols, tiles: s.tiles });
    await page.screenshot({ path: `${OUT}/${s.name}.png` });
    await page.close();
    console.log(`${OUT}/${s.name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
