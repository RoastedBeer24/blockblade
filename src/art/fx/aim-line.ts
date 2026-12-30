// 사격 기계의 조준선: 바닥에 깔리는 가는 띠의 무늬 한 마디. 가로로 길이를 따라 되풀이해 깐다 (src/render/shots.ts).
// 예고선이 화면을 차지하지 않게, 어두운 바탕을 옅게 깔고 가운데에 가는 점선만 둔다. 방향이 굳으면(locked) 점선이 이어진 한 줄이 되고 밝아진다.

import { hex, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Aim line",
  desc: "One repeatable segment of a thin aiming band for the floor: a faint dark bed with a fine dashed core that turns solid and bright once the aim is locked.",
  size: [16, 9],
  origin: [0, 4],
  duration: 1,
  loop: true,
  fps: 1,
  options: { mid: "#ffae35", hot: "#fff2c0", locked: 0 },
};

const BED = hex("#0a0c14");

export function draw(p: Painter, _t: number, o: { mid: string; hot: string; locked: number }): void {
  const MID = hex(o.mid), HOT = hex(o.hot);
  // 바탕: 가운데가 짙고 가장자리로 옅어진다
  for (let y = -3; y <= 3; y++) p.rect(0, y, 16, 1, BED, o.locked ? [0.4, 0.3, 0.2, 0.1][Math.abs(y)] : [0.26, 0.18, 0.1, 0.04][Math.abs(y)]);
  if (o.locked) {
    p.rect(0, 0, 16, 1, HOT, 1);
    p.rect(0, -1, 16, 1, MID, 0.5);
    p.rect(0, 1, 16, 1, MID, 0.5);
    for (let x = 0; x < 16; x += 2) p.light(x, 0, MID, 0.6);
  } else p.rect(1, 0, 9, 1, MID, 0.75);
}
