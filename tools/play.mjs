// 훈련장을 열어 장면을 records/play/*.png로 찍는다. 화면이나 동작을 고치면 이걸 돌려 눈으로 확인한다.
//   node tools/play.mjs          전부
//   node tools/play.mjs slash    이름에 slash가 들어간 것만
// ?shot으로 열어 규칙을 한 틱씩 돌리며 찍는다. 동작은 이어지는 여러 장으로 본다.

import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = "records/play", only = process.argv[2], scale = Number(process.env.SHOT_SCALE ?? 1);
const FWD = { mz: -1 };
/** 장면: 누구로, 어디서 어디를 보며, 무엇을 차례로 누르고, 몇 틱마다 찍는가. */
const SCENES = [
  { name: "stand-lifir", kind: "lifir", look: [0, 0.3], run: [[10, {}]] },
  { name: "stand-lif", kind: "lif", look: [0, 0.3], run: [[10, {}]] },
  { name: "front", kind: "lifir", look: [Math.PI, 0.25], run: [[10, {}]] },
  { name: "run", kind: "lifir", look: [0.5, 0.32], run: [[12, FWD], [4, FWD, "a"], [4, FWD, "b"], [4, FWD, "c"]] },
  { name: "slash", kind: "lifir", look: [0.35, 0.3], at: [0.3, 0.35], run: [[1, { attack: true }], [3, {}, "03"], [3, {}, "06"], [3, {}, "09"], [3, {}, "12"], [3, { attack: true }, "15"], [3, {}, "18"], [3, {}, "21"], [3, {}, "24"], [3, { attack: true }, "27"], [4, {}, "31"], [4, {}, "35"], [4, {}, "39"], [4, {}, "43"], [4, {}, "47"], [5, {}, "52"]] },
  { name: "roll", kind: "lif", look: [0.6, 0.35], run: [[1, { dodge: true, mx: -1 }], [3, {}, "03"], [3, {}, "06"], [3, {}, "09"], [4, {}, "13"]] },
  { name: "wide", kind: "lif", look: [0.9, 0.5, 6], at: [3, 3], run: [[6, {}]] },
];

const server = await createServer({ server: { port: Number(process.env.SHOT_PORT ?? 4190), strictPort: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
mkdirSync(OUT, { recursive: true });
try {
  for (const s of SCENES) {
    if (only && !s.name.includes(only)) continue;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale });
    page.on("pageerror", (e) => console.log("페이지 오류:", String(e).slice(0, 300)));
    page.on("console", (m) => m.type() === "error" && console.log("콘솔:", m.text().slice(0, 300)));
    await page.goto(server.resolvedUrls.local[0] + "?shot");
    await page.waitForFunction(() => window.__game);
    await page.evaluate(() => window.__game.ready);
    await page.evaluate(({ kind, at }) => { const g = window.__game; if (at) Object.assign(g.world.hero, { x: at[0], z: at[1] }); g.pick(kind); }, s);
    const snap = async (tag) => {
      await page.evaluate((look) => window.__game.look(...look), s.look);
      const path = `${OUT}/${s.name}${tag ? "-" + tag : ""}.png`;
      await page.screenshot({ path });
      console.log(path);
    };
    for (const [n, input, tag] of s.run) {
      await page.evaluate(([n, input]) => window.__game.step(n, input), [n, input]);
      if (tag) await snap(tag);
    }
    if (!s.run.some((r) => r[2])) await snap("");
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
