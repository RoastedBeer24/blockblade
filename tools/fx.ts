// 직접 그린 이펙트(src/art/fx)를 프레임마다 찍어 한 장으로 붙인다. 게임에 넣기 전에 꼴과 흐름을 본다.
//   npx tsx tools/fx.ts rock-spike '{"big":1}' 10   → records/fx/rock-spike.png (세 배로 키운 열 장)
import { mkdirSync, writeFileSync } from "node:fs";
import { clearFrame, createFrame, createFx, type FxModule } from "pixelfx";
// @ts-expect-error pixelfx의 도구에 든 PNG 쓰개 (형이 없다)
import { encodePNG } from "../node_modules/pixelfx/tools/lib/png.mjs";

async function main(): Promise<void> {
  const [, , name, optsJson, framesArg] = process.argv, mod = (await import(`../src/art/fx/${name}.ts`)) as FxModule;
  const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, n = Number(framesArg ?? 10), Z = 3, W = w * n * Z, H = h * Z, data = new Uint8Array(W * H * 4), bg = [70, 78, 96];
  for (let f = 0; f < n; f++) {
    const fx = createFx(mod, JSON.parse(optsJson || "{}")), frame = createFrame(w, h, -ox, -oy);
    clearFrame(frame);
    fx.update((f / n) * (mod.meta.duration ?? 1));
    fx.draw(frame);
    for (let y = 0; y < H; y++) for (let x = 0; x < w * Z; x++) {
      const i = Math.floor(y / Z) * w + Math.floor(x / Z), c = frame.color[i], l = frame.light[i], o = (y * W + f * w * Z + x) * 4, a = ((c >>> 24) & 255) / 255;
      for (let ch = 0; ch < 3; ch++) data[o + ch] = Math.min(255, bg[ch] * (1 - a) + ((c >>> (ch * 8)) & 255) * a + ((l >>> (ch * 8)) & 255));
      data[o + 3] = 255;
    }
  }
  mkdirSync("records/fx", { recursive: true });
  writeFileSync(`records/fx/${name}.png`, encodePNG(W, H, data));
  console.log(`records/fx/${name}.png`);
}
void main();
