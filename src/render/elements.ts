// 속성의 이름과 색. 화면에서 쓴다 (속성흔, 강화의 표시, 발생기).

import type { Element } from "../sim/types";

export const ELEMENTS: Record<Element, { name: string; buff: string; hot: string; mid: string; deep: string }> = {
  fire: { name: "불", buff: "피해 증가", hot: "#fff2c0", mid: "#ff8a3a", deep: "#8a2a10" },
  water: { name: "물", buff: "스킬 재사용 가속", hot: "#e0f0ff", mid: "#4a8cf2", deep: "#1c3a8c" },
  air: { name: "공기", buff: "이동·대시 가속", hot: "#f4fff0", mid: "#9ce8b0", deep: "#2c7a5a" },
  earth: { name: "흙", buff: "받는 피해 감소·강인도 깎기 증가", hot: "#fff0d0", mid: "#d0a060", deep: "#6a4420" },
  ether: { name: "에테르", buff: "스킬 피해 증가", hot: "#ffffff", mid: "#8cecff", deep: "#2b6a9c" },
};
