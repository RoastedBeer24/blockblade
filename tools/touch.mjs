// 손가락으로 하는 조작을 휴대폰 크기의 화면에서 시험한다: node tools/touch.mjs
// 실제로 도는 게임(?shot이 아니다)에 손가락 사건을 넣고, 규칙의 상태가 바뀌는지 보고, 화면을 찍는다.
// 실제 기기의 속도와 손에 닿는 느낌은 여기서 알 수 없다.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");

const OUT = "records/touch";
const SIZES = { land: [844, 390], small: [667, 375], tall: [390, 844], tablet: [1180, 820] }, only = process.argv[2];
const server = await createServer({ server: { port: 4195, strictPort: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
mkdirSync(OUT, { recursive: true });
let bad = 0;
const check = (name, ok, note = "") => (console.log(`${ok ? "통과" : "실패"}  ${name}${note ? `  (${note})` : ""}`), ok || bad++);
try {
  for (const [name, [w, h]] of Object.entries(SIZES)) {
    if (only && name !== only) continue;
    // 큰 화면을 두 배로 그리면 이 환경(그래픽 장치가 없다)에서는 너무 느려서 조작의 때가 어긋난다
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w * h > 500000 ? 1 : 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => (console.log("페이지 오류:", String(e).slice(0, 300)), bad++));
    await page.goto(server.resolvedUrls.local[0] + "?probe&touch");
    await page.waitForFunction(() => !document.querySelector("#pick button").disabled, null, { timeout: 120000 });
    await page.screenshot({ path: `${OUT}/${name}-start.png` });
    await page.tap('#pick button[data-kind="lifir"]');
    const cdp = await ctx.newCDPSession(page), state = () => page.evaluate(() => { const h = window.__world.hero; return { x: h.x, z: h.z, mode: h.mode, move: h.move, speed: h.speed, y: h.y, armed: h.armed, dashes: h.dashes, cool: h.cool, lock: window.__world.lock }; });
    const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
    const center = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }, sel);
    const wait = (ms) => page.waitForTimeout(ms);
    await wait(600);
    // 훈련 기계에게 맞아서 시험이 흔들리지 않게 한다
    await page.evaluate(() => (window.__world.hero.safe = 999999));
    // 단추가 화면 안에 있고 서로 겹치지 않는가
    const boxes = await page.evaluate(() => [...document.querySelectorAll("#btns button")].map((b) => ((b.dataset.b === "fatal" || b.dataset.b === "use") && (b.style.display = "flex"), b)).map((b) => { const r = b.getBoundingClientRect(); return { n: b.dataset.b, x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 }; }));
    check(`${name}: 단추가 화면 안에 있다`, boxes.every((b) => b.x - b.r >= 0 && b.x + b.r <= w && b.y - b.r >= 0 && b.y + b.r <= h), boxes.map((b) => `${b.n} ${Math.round(b.r * 2)}`).join(", "));
    check(`${name}: 단추가 겹치지 않는다`, boxes.every((a, i) => boxes.every((b, j) => i >= j || Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r)));
    await page.evaluate(() => { for (const n of ["fatal", "use"]) document.querySelector(`[data-b="${n}"]`).style.display = ""; });
    check(`${name}: 가장 작은 단추도 34픽셀을 넘는다`, Math.min(...boxes.map((b) => b.r * 2)) >= 34);

    // 스틱: 조금 밀면 걷고, 끝까지 밀면 달린다 (앞으로)
    const sx = w * 0.16, sy = h * 0.74, before = await state();
    await touch("touchStart", [[sx, sy, 1]]);
    await touch("touchMove", [[sx, sy - 30, 1]]);
    await wait(900);
    const walk = await state();
    await page.screenshot({ path: `${OUT}/${name}-walk.png` });
    check(`${name}: 스틱을 조금 밀면 걷는다`, walk.z < before.z - 0.2 && walk.speed < 3.2, `z ${before.z.toFixed(2)} → ${walk.z.toFixed(2)}, 빠르기 ${walk.speed.toFixed(2)}`);
    await touch("touchMove", [[sx, sy - 70, 1]]);
    await wait(900);
    const run = await state();
    check(`${name}: 끝까지 밀면 달린다`, run.speed > 4.5, `빠르기 ${run.speed.toFixed(2)}`);
    // 스틱을 쥔 채 다른 손가락으로 대시
    const [dx, dy] = await center('[data-b="dash"]');
    await touch("touchStart", [[sx, sy - 70, 1], [dx, dy, 2]]);
    await wait(60);
    const dash = await state();
    await touch("touchEnd", [[sx, sy - 70, 1]]);
    check(`${name}: 달리며 대시 단추를 누르면 대시한다`, dash.mode === "dash" || dash.dashes < 2, `${dash.mode}, 남은 대시 ${dash.dashes}`);
    await touch("touchEnd", []);
    await wait(700);
    check(`${name}: 손을 떼면 선다`, (await state()).speed < 0.6);

    // 베기: 누르고 있으면 이어진다
    const [ax, ay] = await center('[data-b="attack"]');
    await touch("touchStart", [[ax, ay, 3]]);
    await wait(250);
    const cut = await state();
    await page.screenshot({ path: `${OUT}/${name}-attack.png` });
    await wait(1200);
    const more = await state();
    await touch("touchEnd", []);
    check(`${name}: 베기 단추를 누르면 벤다`, cut.mode === "attack", cut.mode);
    check(`${name}: 누르고 있으면 이어 벤다`, more.mode === "attack" && more.armed > 0, more.mode);
    await wait(1500);

    // 화면을 끌면 둘러본다 (오른쪽 위)
    const yaw = () => page.evaluate(() => window.__world.hero.yaw);
    const look = async () => { await touch("touchStart", [[w * 0.6, h * 0.3, 4]]); for (let k = 1; k <= 6; k++) await touch("touchMove", [[w * 0.6 + k * 20, h * 0.3, 4]]); await touch("touchEnd", []); };
    await look();
    // 돈 뒤 앞으로 걸으면 주인공이 새 방향으로 간다
    const p0 = await state();
    await touch("touchStart", [[sx, sy, 1]]);
    await touch("touchMove", [[sx, sy - 70, 1]]);
    await wait(700);
    await touch("touchEnd", []);
    const p1 = await state();
    check(`${name}: 화면을 끌면 시점이 돌고, 그쪽이 앞이 된다`, Math.abs(p1.x - p0.x) > 0.5, `x ${p0.x.toFixed(2)} → ${p1.x.toFixed(2)}`);
    void yaw;

    // 스틱을 옆으로 밀고 있으면 카메라가 따라 돈다 (끌어서 둘러본 직후에는 돌지 않는다)
    const cam = () => page.evaluate(() => window.__chase.yaw);
    // 한 손가락은 스틱을 옆으로, 다른 손가락은 화면을 조금 끈다. 끈 직후에는 돌지 않아야 한다
    await touch("touchStart", [[sx, sy, 1], [w * 0.6, h * 0.3, 4]]);
    await touch("touchMove", [[sx + 70, sy, 1], [w * 0.6, h * 0.3 + 2, 4]]);
    await touch("touchMove", [[sx + 70, sy, 1], [w * 0.6, h * 0.3, 4]]);
    const c0 = await cam();
    await wait(150);
    const c1 = await cam();
    await touch("touchEnd", [[w * 0.6, h * 0.3, 4]]);
    await wait(1200);
    const c15 = await cam();
    await wait(800);
    const c2 = await cam();
    await touch("touchEnd", []);
    check(`${name}: 둘러본 직후에는 카메라가 저절로 돌지 않는다`, Math.abs(c1 - c0) < 0.02, `${(c1 - c0).toFixed(3)}`);
    check(`${name}: 스틱을 옆으로 밀고 있으면 카메라가 그쪽으로 돈다`, c2 < c15 - 0.3, `0.8초에 ${(c2 - c15).toFixed(2)} 라디안`);
    // 점프, 받아치기, 강공격, 디솔루티오, 표적
    const tap = async (b, hold = 60) => { const [x, y] = await center(`[data-b="${b}"]`); await touch("touchStart", [[x, y, 5]]); await wait(hold); const s = await state(); await touch("touchEnd", []); return s; };
    await wait(400);
    const jump = await tap("jump", 180);
    check(`${name}: 점프`, jump.y > 0.05, `높이 ${jump.y.toFixed(2)}`);
    await wait(1200);
    check(`${name}: 받아치기`, (await tap("parry")).mode === "parry");
    await wait(900);
    const heavy = await tap("heavy");
    check(`${name}: 강공격`, heavy.mode === "attack" && heavy.move === "heavy", `${heavy.mode} ${heavy.move}`);
    await wait(2000);
    const skill = await tap("skill");
    check(`${name}: 디솔루티오`, skill.mode === "attack" && skill.move === "skill", `${skill.mode} ${skill.move}`);
    await wait(700);
    await page.screenshot({ path: `${OUT}/${name}-skill.png` });
    // 스킬2와 버스트 (게이지를 채워 두고 누른다)
    await wait(1500);
    const trans = await tap("skill2");
    check(`${name}: 트란스무타티오`, trans.mode === "attack" && trans.move === "trans", `${trans.mode} ${trans.move}`);
    await wait(1800);
    await page.evaluate(() => (window.__world.hero.burst = 100));
    await wait(100);
    const full = await page.evaluate(() => document.querySelector('[data-b="burst"]').classList.contains("full"));
    check(`${name}: 게이지가 차면 버스트 단추가 빛난다`, full);
    const burst = await tap("burst", 400);
    check(`${name}: 프로이엑티오`, burst.mode === "attack" && burst.move === "burst", `${burst.mode} ${burst.move}`);
    await wait(1200);
    await page.screenshot({ path: `${OUT}/${name}-burst.png` });
    await wait(2200);
    await wait(1500);
    // 표적: 허수아비 쪽을 보게 처음으로 되돌린 뒤 짧게 누르면 고정, 길게 누르면 해제
    await page.evaluate(() => Object.assign(window.__world.hero, { x: 0, z: 3.5 }));
    await page.evaluate(() => (window.__chase.yaw = 0));
    await wait(300);
    // 소프트웨어로 그리는 검사 환경에서는 한 장이 느려서, 누른 사이에 상태를 읽으면 그 동안에 '길게 누름'이 되어 버린다. 누르고 바로 뗀다
    { const [x, y] = await center('[data-b="lock"]'); await touch("touchStart", [[x, y, 5]]); await touch("touchEnd", []); }
    // 고정될 때까지 잠깐 기다린다
    for (let k = 0; k < 15 && (await state()).lock < 0; k++) await wait(100);
    const locked = await state();
    await page.screenshot({ path: `${OUT}/${name}-lock.png` });
    check(`${name}: 표적을 짧게 누르면 고정`, locked.lock >= 0, `표적 ${locked.lock}`);
    await tap("lock", 600);
    await wait(100);
    check(`${name}: 길게 누르면 해제`, (await state()).lock < 0);
    // 문: 훈련장의 문 앞에 서면 들어가기 단추가 나타나고, 누르면 본부 지구로 나간다. 지구에서는 싸움의 단추가 숨는다
    // (싸우는 중에는 문이 듣지 않는다. 기계를 제자리에 돌려놓고 본다)
    await page.evaluate(() => { for (const f of window.__world.foes) Object.assign(f, { mode: "idle", t: 0, keen: 0, x: f.homeX, z: f.homeZ }); window.__world.bolts.length = 0; });
    await page.evaluate(() => Object.assign(window.__world.hero, { x: 0, z: 9.4, mode: "free", t: 0 }));
    await wait(300);
    check(`${name}: 문 앞에서 들어가기 단추가 나타난다`, await page.evaluate(() => document.querySelector('[data-b="use"]').classList.contains("on")));
    await tap("use");
    await wait(1200);
    check(`${name}: 누르면 본부 지구로 나간다`, (await page.evaluate(() => window.__world.zone)) === "district");
    const shown = await page.evaluate(() => [...document.querySelectorAll("#btns button")].filter((b) => getComputedStyle(b).display !== "none").map((b) => b.dataset.b).sort().join(","));
    check(`${name}: 지구에서는 대시와 점프만 남는다`, shown === "dash,jump", shown);
    await page.evaluate(() => (window.__world.clock = 17.8));
    const from = await state();
    await touch("touchStart", [[sx, sy, 1]]);
    await touch("touchMove", [[sx, sy - 70, 1]]);
    await wait(1500);
    await touch("touchEnd", []);
    await page.screenshot({ path: `${OUT}/${name}-district.png` });
    check(`${name}: 지구에서 달린다`, Math.hypot((await state()).x - from.x, (await state()).z - from.z) > 2, `x ${(await state()).x.toFixed(1)}`);
    // 성장의 창
    await page.tap('#tops [data-t="grow"]');
    await wait(200);
    await page.screenshot({ path: `${OUT}/${name}-grow.png` });
    check(`${name}: 성장 단추로 창이 열린다`, await page.evaluate(() => document.getElementById("grow").classList.contains("on")));
    const fits = await page.evaluate(() => { const r = document.querySelector("#grow > div").getBoundingClientRect(); return r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight; });
    check(`${name}: 창이 화면 안에 든다`, fits);
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
