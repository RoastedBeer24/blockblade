// 화면 위의 표시 (PC 기준). 규칙의 상태를 받아 그리기만 한다.
// 짜임: 왼쪽 위에 있는 곳과 시각, 오른쪽 위에 지도(지구)나 훈련 기록(훈련장), 위 가운데에 고정한 표적,
// 왼쪽 아래에 주인공(초상, 버스트의 고리, 체력, 강화), 오른쪽 아래에 스킬의 칸, 아래 가운데에 그때그때의 안내.
// 글은 모두 어두운 판 위에 놓거나 굵은 테두리를 둘러, 밝은 낮의 지구에서도 어두운 훈련장에서도 읽힌다.
// 크기는 화면의 높이에 맞춰 통째로 줄고 는다 (--s). 픽셀 그림은 정수 배로만 키운다.

import { icon, paintIcon } from "./art/ui/icons";
import { ELEMENTS } from "./render/elements";
import { emblem } from "./render/stage";
import type { Element } from "./sim/types";

export type Tone = "gold" | "skill" | "good" | "bad" | "info";
export interface HudState {
  peace: boolean;
  place: string;
  region: string;
  clock: number;
  name: string;
  level: number;
  stage: string;
  /** 다음 레벨까지 찬 정도 (0..1). 끝까지 자랐으면 1. */
  xp: number;
  hp: number;
  hpMax: number;
  /** 버스트가 찬 정도 (0..1). 아직 열리지 않았으면 -1. tone은 지금 쓰면 나갈 속성. */
  burst: number;
  tone: Element;
  buffs: { el: Element; left: number; of: number; infused: boolean }[];
  dash: { have: number; max: number; fill: number };
  skill1: { left: number; of: number };
  /** locked는 열리는 단계의 이름 (열렸으면 null). */
  skill2: { left: number; of: number; locked: string | null };
  /** 무기 스킬. out은 조각이 나가 있는 동안 남은 정도 (0..1, 나가 있지 않으면 -1). 무기 스킬이 없는 사람이면 null. */
  weapon: { left: number; of: number; out: number; name: string } | null;
  /** 나와 있는 사람의 스킬 이름들 (버스트의 이름에는 지닌 속성이 붙어 온다). */
  names: { skill1: string; skill2: string; burst: string; fatal: string; counter: string };
  /** 스킬의 그림 (지금 나와 있는 인물의 것). */
  icons: { skill1: string; skill2: string; weapon: string };
  /** 팀: 숫자 글쇠, 이름, 체력(0..1), 나와 있는가, 속성. wait는 다시 교대할 수 있기까지 남은 정도 (0..1). */
  party: { id: string; key: string; name: string; hp: number; on: boolean; el: Element }[];
  swapWait: number;
  /** 강공격을 모으는 중이면: 찬 정도(0..1)와, 떼어야 하는 구간의 처음과 끝 (0..1). */
  charge: null | { v: number; from: number; to: number };
  /** 연계 스킬로 들어오는 순간에 화면을 가로지르는 띠: 누구(id는 얼굴), 스킬의 이름, 사람의 이름, 속성, 지나간 정도 (0..1). */
  cutin: null | { id: string; name: string; who: string; el: Element; u: number };
  /** 지금 교대하면 연계 스킬이 나가는가: 누를 글쇠와 스킬의 이름. */
  chain: null | { key: string; name: string };
  counter: boolean;
  fatal: boolean;
  door: { text: string; open: boolean } | null;
  /** 훈련 과제를 하는 중이면: 몇 번째 차례인가(1부터)와 모두 몇 차례인가, 흐른 시간(초), 남은 기계의 수, 다음 차례를 기다리는 중인가. */
  trial: null | { wave: number; of: number; time: number; left: number; gap: boolean };
  target: null | { name: string; level: number; hp: number; hpMax: number; poise: number; broken: boolean; stun: boolean; melt: number; crack: number; note: string };
  hits: number;
}

const el = <T extends HTMLElement>(html: string): T => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
};
const key = (k: string) => `<kbd>${k}</kbd>`, num = (n: number) => Math.round(n).toLocaleString("en-US");
/** 글이 바뀔 때만 고친다 (매 장마다 DOM을 건드리지 않는다). */
const text = (e: HTMLElement, s: string) => void (e.textContent !== s && (e.textContent = s));
const pct = (e: HTMLElement, name: string, v: number) => {
  const s = (Math.max(0, Math.min(1, v)) * 100).toFixed(1);
  if (e.style.getPropertyValue(name) !== s) e.style.setProperty(name, s);
};

const SLOTS = [
  { id: "dash", ico: "dash", key: "Shift", name: "대시" },
  { id: "skill1", ico: "skill1", key: "E", name: "디솔루티오" },
  { id: "skill2", ico: "skill2", key: "G", name: "트란스무타티오" },
  { id: "weapon", ico: "armskill", key: "Alt+우클릭", name: "솔베" },
] as const;

const HELP: [string, [string, string][]][] = [
  ["움직임", [["W A S D", "걷기"], ["Shift", "대시 (두 번까지 모인다). 누르고 있으면 달린다"], ["Space", "뛰어오르기 (길게 누르면 높이)"], ["마우스", "둘러보기"], ["휠", "카메라의 거리"], ["← →", "마우스 없이 돌기"]]],
  ["싸움", [["좌클릭", "베기 (누르고 있으면 이어진다)"], ["Alt + 좌클릭", "강공격 (르네는 누르고 있는 동안 모으고, 칼날이 번쩍일 때 뗀다)"], ["우클릭", "받아치기 (신호가 번쩍인 뒤, 닿기 직전에)"], ["Q", "표적 고정 (길게 누르면 해제)"], ["F", "흐트러진 상대에게 치명 스킬"], ["대시 중 좌클릭", "대시 스킬"], ["받아친 뒤 좌클릭", "반격 스킬"]]],
  ["스킬", [["E", "스킬 1"], ["G", "스킬 2"], ["R", "버스트 (게이지가 다 차면)"], ["Alt + 우클릭", "무기 스킬 (나와 있는 사람의 무기에 달린 것)"]]],
  ["교대", [["1 ~ 4", "그 자리의 사람으로 바꾼다"], ["흐트러뜨린 직후", "교대하면 연계 스킬로 들어온다"], ["닿기 직전", "교대하면 받아치는 자세로 들어온다"]]],
  ["그 밖", [["F", "문과 단말 쓰기 (싸우는 중에는 듣지 않는다)"], ["Tab", "캐릭터 (능력치, 스킬, 승급)"], ["C", "리피르 ↔ 리프"], ["H", "이 도움말"], ["Alt + Enter", "전체 화면 (브라우저가 Esc와 Tab을 가져가지 않는다)"], ["Esc", "마우스 풀기"]]],
];
/** 도움말의 둘째 쪽: 싸움의 안내. 갈래마다 굵은 말과 풀이. */
const GUIDE: [string, [string, string][]][] = [
  ["기계", [
    ["검 기계", "가로로 휘두르고, 오래 준비해 내려친다. 눈이 번쩍인 뒤에 받아치거나 대시로 흘린다."],
    ["방패 기계", "앞에서 오는 가벼운 베기를 막는다. 강공격, 스킬, 옆과 뒤에서의 공격은 그대로 든다."],
    ["사격 기계", "거리를 두고 겨눈 뒤에 쏜다. 줄이 밝아지면 비키거나 받아친다. 받아친 탄은 쏜 기계에게 되돌아간다."],
    ["여럿일 때", "한 번에 한 대만 덤빈다. 차례가 아닌 기계는 한 걸음 밖에서 돈다. 쏘는 차례는 따로 온다."],
  ]],
  ["싸움의 흐름", [
    ["강인도", "때릴수록 깎이고, 받아치면 크게 깎인다. 다 깎이면 흐트러져서 치명 스킬(F)과 연계 스킬(교대)이 열린다."],
    ["받아치기와 흘리기", "받아치거나 대시로 흘린 직후의 베기는 반격 스킬이 된다."],
    ["전투 상태", "기계가 쫓아오는 동안에는 문과 단말을 쓸 수 없다. 기계의 구역(훈련장의 동쪽)을 벗어나 있으면 기계는 제자리로 돌아간다. 방금 맞은 기계는 조금 더 쫓아온다."],
  ]],
  ["훈련 과제", [
    ["시작", "남쪽 문 옆의 단말 앞에서 F. 팀의 체력이 차고 첫 차례가 나온다."],
    ["규칙", "네 차례의 기계를 모두 쓰러뜨리면 끝난다. 차례 사이에 체력은 차지 않고, 쓰러지면 진다. 신호를 보고 받아치거나 흘리면 혼자서도 깬다."],
    ["그만두기", "캐릭터 창(Tab)의 '과제 포기', 또는 차례 사이에 단말에서 F."],
  ]],
  ["캐릭터", [
    ["프리마", "속성 피해가 남긴 속성흔을 흡수해 강화를 얻고, 그 속성을 스킬 2와 버스트에 태운다."],
    ["르네", "묵직한 타격과 스킬로 균열을 쌓는다. 흐트러뜨리면 균열이 크게 터지고 버스트가 찬다. 무거운 수를 휘두르는 동안에는 가벼운 공격에 밀리지 않는다. 밀어차기는 방패를 연다."],
  ]],
];

export class Hud {
  readonly root = document.getElementById("hud")!;
  private q = <T extends HTMLElement = HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
  private help: HTMLElement;
  private shown = { buffs: "", prompts: "", chips: "", time: "", toneRing: "", party: "", cutin: "", burstFull: false, hp: -1, thp: -1 };
  private faces = new Map<string, CanvasImageSource>();
  private readyAt = 0;
  private wasCool: Record<string, boolean> = {};

  constructor() {
    this.root.innerHTML = `
      <div id="pain"></div>
      <div id="foebars"></div>
      <div id="edges"></div>
      <div id="cutin"><div class="band"></div><canvas width="384" height="384"></canvas><div class="say"><small>연계 스킬</small><b></b><span></span></div></div>
      <div id="charge"><i class="zone"></i><i class="fill"></i><span>번쩍일 때 뗀다</span></div>
      <div id="pops"></div>
      <div id="loc" class="plate">
        <canvas class="crest" width="44" height="44"></canvas>
        <div class="where"><b></b><span></span></div>
        <div class="time"><canvas class="ico" data-ico="sun" data-em="1.5"></canvas><span></span></div>
      </div>
      <div id="side">
        <div id="mapbox" class="plate"><header><span>본부 지구</span><em>N ▲</em></header><canvas id="map"></canvas><footer><i class="me"></i>나 <i class="go"></i>들어갈 수 있는 곳</footer></div>
        <div id="tally" class="plate"><span>명중</span><b>0</b></div>
        <div id="trial" class="plate"><header>훈련 과제</header><div><b></b><span class="time"></span></div><footer></footer></div>
      </div>
      <div id="target" class="plate">
        <div class="row"><b class="tname"></b><span class="tlv"></span><span class="chips"></span></div>
        <div class="thp"><i class="lag"></i><i class="fill"></i><span></span></div>
        <div class="tpoise"><label>강인도</label><div><i></i></div></div>
      </div>
      <div id="banner"><b></b><span></span></div>
      <div id="toast"></div>
      <div id="prompts"></div>
      <div id="me">
        <div class="buffs"></div>
        <div class="mine">
        <div class="card plate">
          <div class="portrait"><div class="ring"></div><canvas id="face" width="192" height="192"></canvas><kbd class="rkey">R</kbd></div>
          <div class="vitals">
            <div class="who"><b class="name"></b><span class="lv"></span><span class="stage"></span></div>
            <div class="hp"><i class="lag"></i><i class="fill"></i><span></span></div>
            <div class="xp"><i></i></div>
            <div class="burstline"><span class="blabel">프로이엑티오</span><span class="bval"></span></div>
          </div>
        </div>
        <div class="party"></div>
        </div>
        <div id="hint">${key("H")} 도움말 ${key("Tab")} 캐릭터 ${key("1")}${key("2")} 교대</div>
      </div>
      <div id="bar">
        <div class="basics">
          <span><canvas class="ico" data-ico="mouseL" data-em="1.5"></canvas>베기</span>
          <span><canvas class="ico" data-ico="mouseR" data-em="1.5"></canvas>받아치기</span>
          <span>${key("Alt")}<canvas class="ico" data-ico="mouseL" data-em="1.5"></canvas>강공격</span>
          <span>${key("Space")}점프</span>
          <span>${key("Q")}표적</span>
        </div>
        <div class="slots">${SLOTS.map((s) => `<div class="slot" data-slot="${s.id}"><canvas class="ico" data-ico="${s.ico}" data-em="5"></canvas><i class="sweep"></i><b class="cd"></b>${s.id === "dash" ? '<span class="pips"><i></i><i></i></span>' : ""}<canvas class="ico lockico" data-ico="lock" data-em="1.5"></canvas>${key(s.key)}<label>${s.name}</label></div>`).join("")}</div>
      </div>`;
    const keysOf = (k: string) => k.split(" + ").map((part) => (/[가-힣] [가-힣]/.test(part) ? `<em>${part}</em>` : part.split(" ").map(key).join(""))).join("<i>+</i>");
    this.help = el(`<div id="help"><div class="plate">
      <h2><nav><b data-page="0">조작</b><b data-page="1">싸움의 안내</b></nav><span>${key("H")} 다음 쪽 · 닫기 ${key("Esc")}</span></h2>
      <div class="page" data-page="0"><div class="cols">${HELP.map(([title, rows]) => `<section><h3>${title}</h3>${rows.map(([k, d]) => `<p><span class="keys">${keysOf(k)}</span><span>${d}</span></p>`).join("")}</section>`).join("")}</div><p class="foot">스킬로 낸 피해와 용해의 불은 <b>속성흔</b>을 남긴다. 다가가면 흡수되어 그 속성의 강화가 걸린다. 훈련장 왼쪽의 기둥 셋은 물·공기·흙의 훈련용 발생기다.</p></div>
      <div class="page guide" data-page="1"><div class="cols">${GUIDE.map(([title, rows]) => `<section><h3>${title}</h3>${rows.map(([k, d]) => `<p><b>${k}</b><span>${d}</span></p>`).join("")}</section>`).join("")}</div></div>
    </div></div>`);
    document.body.append(this.help);
    // 기구의 문장
    const crest = this.q<HTMLCanvasElement>(".crest"), g = crest.getContext("2d")!;
    g.fillStyle = "#6e1523";
    g.beginPath(), g.arc(22, 22, 21, 0, 7), g.fill();
    emblem(g, 22, 22, 15, "#f2cf7a");
    addEventListener("resize", () => this.layout());
    this.layout();
  }

  /** 화면의 높이에 맞춰 통째로 줄이고 늘린다. 픽셀 그림은 그 크기에 들어가는 정수 배로 다시 그린다. */
  layout(): void {
    const s = Math.max(0.9, Math.min(1.5, Math.round(Math.min(innerWidth / 1600, innerHeight / 900) * 20) / 20));
    document.documentElement.style.setProperty("--s", String(s));
    for (const cv of document.querySelectorAll<HTMLCanvasElement>("canvas.ico[data-ico]")) this.ico(cv, cv.dataset.ico!, s);
  }
  private ico(cv: HTMLCanvasElement, name: string, s = Number(getComputedStyle(document.documentElement).getPropertyValue("--s")) || 1, o: { mid?: string; deep?: string } = {}): void {
    const px = Math.floor(Number(cv.dataset.em ?? 1.5) * 16 * s), want = `${name}|${o.mid ?? ""}|${px}`;
    cv.dataset.ico = name;
    if (cv.dataset.icon !== want) paintIcon(cv, name, px, o);
  }

  /** 초상: 주인공의 모델을 찍은 그림을 받아 넣는다. */
  face(img: CanvasImageSource): void {
    const cv = this.q<HTMLCanvasElement>("#face"), g = cv.getContext("2d")!;
    g.clearRect(0, 0, cv.width, cv.height);
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, cv.width, cv.height);
  }
  /** 팀의 칸에 넣을 얼굴 (id는 HudState.party의 id). */
  setFace(id: string, img: CanvasImageSource): void {
    this.faces.set(id, img);
    this.shown.party = "";
  }
  /** 화면 가운데에 잠깐 뜨는 글. gold는 큰 알림, skill은 스킬의 이름, good은 잘 받아냈을 때, bad는 나쁜 일, info는 설명. */
  toast(s: string, tone: Tone = "gold"): void {
    const t = this.q("#toast");
    t.textContent = s;
    t.className = "";
    void t.offsetWidth;
    t.className = `on ${tone}`;
  }
  /** 다른 곳으로 넘어갔을 때 크게 뜨는 곳의 이름. */
  banner(title: string, sub: string): void {
    const b = this.q("#banner");
    b.children[0].textContent = title;
    b.children[1].textContent = sub;
    b.className = "";
    void b.offsetWidth;
    b.className = "on";
  }
  /** 도움말을 넘긴다: 닫혀 있으면 첫 쪽, 첫 쪽이면 둘째 쪽, 둘째 쪽이면 닫는다. on을 주면 그대로 열거나(첫 쪽) 닫는다. */
  toggleHelp(on?: boolean): void {
    const open = this.help.classList.contains("on"), page = Number(this.help.dataset.page ?? 0), next = on === undefined ? (!open ? 0 : page === 0 ? 1 : -1) : on ? 0 : -1;
    this.help.classList.toggle("on", next >= 0);
    if (next >= 0) this.help.dataset.page = String(next);
    for (const e of this.help.querySelectorAll<HTMLElement>("[data-page]")) e.classList.toggle("on", e.dataset.page === String(Math.max(0, next)));
  }
  get helping(): boolean {
    return this.help.classList.contains("on");
  }

  paint(s: HudState, now: number): void {
    const root = this.root;
    root.classList.toggle("peace", s.peace);
    // ---- 있는 곳과 시각
    text(this.q("#loc .where b"), s.place);
    text(this.q("#loc .where span"), s.region);
    const hh = Math.floor(s.clock), mm = Math.floor((s.clock % 1) * 60), time = `${hh < 12 ? "오전" : "오후"} ${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")}`;
    if (this.shown.time !== time) {
      this.shown.time = time;
      text(this.q("#loc .time span"), time);
      this.ico(this.q<HTMLCanvasElement>("#loc .time canvas"), s.clock >= 6 && s.clock < 19 ? "sun" : "moon");
    }
    text(this.q("#tally b"), String(s.hits));

    // ---- 주인공
    text(this.q("#me .name"), s.name);
    text(this.q("#me .lv"), `Lv.${s.level}`);
    text(this.q("#me .stage"), s.stage);
    const hp = s.hp / s.hpMax, hpBox = this.q("#me .hp");
    pct(hpBox, "--v", hp);
    // 깎인 만큼은 잠깐 흰 띠로 남았다가 따라 줄어든다
    if (this.shown.hp < 0 || hp > this.shown.hp) this.shown.hp = hp;
    else this.shown.hp += (hp - this.shown.hp) * 0.06;
    pct(hpBox, "--lag", this.shown.hp);
    hpBox.classList.toggle("low", hp < 0.3);
    text(hpBox.querySelector("span")!, `${num(s.hp)} / ${num(s.hpMax)}`);
    pct(this.q("#me .xp"), "--v", s.xp);
    // 버스트: 초상을 두른 고리. 다 차면 빛나고 R이 뜬다. 지닌 속성이 있으면 그 색이다
    const card = this.q("#me .card"), full = s.burst >= 1, c = ELEMENTS[s.tone], toneKey = `${s.tone}`;
    card.classList.toggle("noburst", s.burst < 0);
    pct(card, "--b", Math.max(0, s.burst));
    if (this.shown.toneRing !== toneKey) ((this.shown.toneRing = toneKey), card.style.setProperty("--tone", s.tone === "ether" ? "#b79cff" : c.mid), card.style.setProperty("--tone-hot", s.tone === "ether" ? "#efe6ff" : c.hot));
    card.classList.toggle("full", full);
    text(this.q("#me .blabel"), s.names.burst);
    text(this.q("#me .bval"), s.burst < 0 ? "" : full ? "준비됨" : `${Math.floor(s.burst * 100)}%`);
    if (full && !this.shown.burstFull) this.readyAt = now;
    this.shown.burstFull = full;
    // 걸려 있는 강화: 속성의 그림, 효과, 남은 시간. 검에 깃든 속성(버스트가 따를 속성)은 테두리가 밝다
    const bk = s.buffs.map((b) => `${b.el}${b.infused ? "!" : ""}`).join(",");
    const box = this.q("#me .buffs");
    if (this.shown.buffs !== bk) {
      this.shown.buffs = bk;
      box.innerHTML = s.buffs.map((b) => `<div class="buff${b.infused ? " infused" : ""}" data-el="${b.el}" style="--c:${ELEMENTS[b.el].mid}"><canvas class="ico" data-ico="${b.el}" data-em="1.5"></canvas><span><b>${ELEMENTS[b.el].name}</b>${ELEMENTS[b.el].buff}</span><em></em><i></i></div>`).join("");
      for (const cv of box.querySelectorAll<HTMLCanvasElement>("canvas")) this.ico(cv, cv.dataset.ico!);
    }
    s.buffs.forEach((b, k) => {
      const e = box.children[k] as HTMLElement;
      text(e.querySelector("em")!, String(Math.ceil(b.left)));
      pct(e, "--v", b.left / b.of);
    });

    // ---- 팀: 얼굴, 숫자 글쇠, 체력. 나와 있는 사람은 밝고, 교대를 기다리는 동안에는 물러난 사람의 칸이 어둡게 덮였다가 걷힌다
    const pk = s.party.map((m) => `${m.id}${m.on ? "!" : ""}`).join(","), pbox = this.q("#me .party");
    if (this.shown.party !== pk) {
      this.shown.party = pk;
      pbox.innerHTML = s.party.map((m) => `<div class="mate${m.on ? " on" : ""}" style="--c:${ELEMENTS[m.el].mid}"><canvas width="96" height="96"></canvas>${key(m.key)}<b>${m.name}</b><i class="mhp"><i></i></i><u></u></div>`).join("");
      s.party.forEach((m, k) => {
        const img = this.faces.get(m.id), g = (pbox.children[k].firstElementChild as HTMLCanvasElement).getContext("2d")!;
        if (img) ((g.imageSmoothingQuality = "high"), g.drawImage(img, 0, 0, 96, 96));
      });
    }
    s.party.forEach((m, k) => {
      const e = pbox.children[k] as HTMLElement;
      pct(e, "--v", m.hp);
      pct(e, "--w", m.on ? 0 : s.swapWait);
      e.classList.toggle("low", m.hp < 0.3);
    });
    // ---- 연계 스킬의 띠: 왼쪽에서 밀려 들어와 잠깐 머물다 사라진다. 움직임은 넘겨받은 u로만 정한다 (맞는 순간의 멈춤 동안에도 흐르고, 찍을 때도 같은 그림이 나온다)
    const ci = this.q("#cutin");
    ci.classList.toggle("on", !!s.cutin);
    if (s.cutin) {
      const c = s.cutin, come = 1 - (1 - Math.min(1, c.u / 0.16)) ** 3, go = Math.max(0, (c.u - 0.8) / 0.2), cv = ci.querySelector("canvas")!, say = ci.querySelector<HTMLElement>(".say")!;
      if (this.shown.cutin !== c.id + c.name) {
        this.shown.cutin = c.id + c.name;
        const g = cv.getContext("2d")!, img = this.faces.get(c.id);
        g.clearRect(0, 0, cv.width, cv.height);
        // 얼굴을 크게: 초상의 가운데 위쪽을 잘라 쓴다
        if (img) ((g.imageSmoothingQuality = "high"), g.drawImage(img, 70, 34, 244, 244, 0, 0, cv.width, cv.height));
        text(say.querySelector("b")!, c.name);
        text(say.querySelector("span")!, c.who);
        ci.style.setProperty("--c", ELEMENTS[c.el].mid);
        ci.style.setProperty("--hot", ELEMENTS[c.el].hot);
      }
      ci.style.opacity = (1 - go).toFixed(3);
      ci.style.setProperty("--w", (come * 100).toFixed(1));
      cv.style.transform = `translateX(${((1 - come) * -16 + c.u * 1.4 + go * 5).toFixed(2)}em)`;
      say.style.transform = `translate(${((1 - come) * 12 - c.u * 0.9).toFixed(2)}em, -50%)`;
    } else this.shown.cutin = "";
    // ---- 강공격을 모으는 띠: 차오르는 띠가 밝은 구간에 들었을 때 뗀다
    const ch = this.q("#charge");
    ch.classList.toggle("on", !!s.charge);
    if (s.charge) (pct(ch, "--v", s.charge.v), pct(ch, "--a", s.charge.from), pct(ch, "--z", s.charge.to - s.charge.from), ch.classList.toggle("hit", s.charge.v >= s.charge.from && s.charge.v <= s.charge.to));

    // ---- 스킬의 칸
    const slot = (id: string) => this.q(`#bar [data-slot="${id}"]`);
    const cool = (id: string, left: number, of: number) => {
      const e = slot(id), wait = left > 0;
      e.classList.toggle("wait", wait);
      pct(e, "--c", wait ? left / of : 0);
      text(e.querySelector(".cd")!, wait ? (left < 10 ? left.toFixed(1) : String(Math.ceil(left))) : "");
      // 다시 쓸 수 있게 된 순간 한 번 번쩍인다
      if (this.wasCool[id] && !wait) (e.classList.remove("flash"), void e.offsetWidth, e.classList.add("flash"));
      this.wasCool[id] = wait;
    };
    cool("skill1", s.skill1.left, s.skill1.of);
    for (const k of ["skill1", "skill2", "weapon"] as const) {
      const cv = slot(k).querySelector<HTMLCanvasElement>("canvas.ico")!;
      if (cv.dataset.ico !== s.icons[k]) this.ico(cv, s.icons[k]);
    }
    text(slot("skill1").querySelector("label")!, s.names.skill1);
    const s2 = slot("skill2");
    s2.classList.toggle("locked", !!s.skill2.locked);
    text(s2.querySelector("label")!, s.skill2.locked ? `${s.skill2.locked}에서 열림` : s.names.skill2);
    if (!s.skill2.locked) cool("skill2", s.skill2.left, s.skill2.of);
    // 무기 스킬: 조각이 나가 있는 동안은 되모을 수 있다 (남은 시간이 테두리를 돈다). 돌아온 뒤에야 다시 쓰기까지의 시간이 보인다
    const wp = slot("weapon"), live = !!s.weapon && s.weapon.out >= 0;
    wp.classList.toggle("none", !s.weapon);
    wp.classList.toggle("live", live);
    pct(wp, "--o", live ? s.weapon!.out : 0);
    text(wp.querySelector("label")!, s.weapon?.name ?? "");
    if (live) (wp.classList.remove("wait"), pct(wp, "--c", 0), text(wp.querySelector(".cd")!, ""), (this.wasCool.weapon = false));
    else if (s.weapon) cool("weapon", s.weapon.left, s.weapon.of);
    const d = slot("dash"), pips = d.querySelectorAll<HTMLElement>(".pips i");
    pips.forEach((p, k) => p.classList.toggle("on", k < s.dash.have));
    d.classList.toggle("wait", s.dash.have === 0);
    pct(d, "--c", s.dash.have === 0 ? 1 - s.dash.fill : 0);
    pct(d, "--n", s.dash.have < s.dash.max ? s.dash.fill : 0);

    // ---- 그때그때의 안내: 문, 반격, 치명, 다 찬 버스트 (찬 뒤 몇 초만)
    const list: string[] = [];
    if (!s.peace && s.fatal) list.push(`<div class="prompt fatal">${key("F")}<b>${s.names.fatal}</b><span>흐트러진 상대를 끝낸다</span></div>`);
    if (!s.peace && s.chain) list.push(`<div class="prompt chain">${key(s.chain.key)}<b>${s.chain.name}</b><span>지금 교대하면 연계 스킬로 들어온다</span></div>`);
    if (!s.peace && s.counter) list.push(`<div class="prompt counter"><canvas class="ico" data-ico="mouseL" data-em="1.5"></canvas><b>${s.names.counter}</b><span>지금 베면 반격이 나간다</span></div>`);
    if (!s.peace && full && now - this.readyAt < 4) list.push(`<div class="prompt burst" style="--c:${s.tone === "ether" ? "#b79cff" : c.mid}">${key("R")}<b>${s.names.burst}</b><span>게이지가 다 찼다</span></div>`);
    if (s.door) list.push(`<div class="prompt door${s.door.open ? "" : " shut"}">${key("F")}<b>${s.door.text}</b></div>`);
    const html = list.join(""), pr = this.q("#prompts");
    if (this.shown.prompts !== html) {
      this.shown.prompts = html;
      pr.innerHTML = html;
      for (const cv of pr.querySelectorAll<HTMLCanvasElement>("canvas")) this.ico(cv, cv.dataset.ico!);
    }

    // ---- 훈련 과제의 진행
    const tr = this.q("#trial");
    tr.classList.toggle("on", !!s.trial);
    if (s.trial) {
      const m = Math.floor(s.trial.time / 60), sec = Math.floor(s.trial.time % 60);
      text(tr.querySelector("b")!, `차례 ${s.trial.wave} / ${s.trial.of}`);
      text(tr.querySelector(".time")!, `${m}:${String(sec).padStart(2, "0")}`);
      text(tr.querySelector("footer")!, s.trial.gap ? "다음 차례가 온다" : `남은 기계 ${s.trial.left}`);
    }

    // ---- 고정한 표적
    const t = s.target, box2 = this.q("#target");
    box2.classList.toggle("on", !!t);
    if (t) {
      text(this.q("#target .tname"), t.name);
      text(this.q("#target .tlv"), t.level ? `Lv.${t.level}` : "");
      box2.classList.toggle("bare", t.hpMax <= 0);
      const v = t.hpMax > 0 ? t.hp / t.hpMax : 1, bar = this.q("#target .thp");
      pct(bar, "--v", v);
      if (this.shown.thp < 0 || v > this.shown.thp) this.shown.thp = v;
      else this.shown.thp += (v - this.shown.thp) * 0.06;
      pct(bar, "--lag", this.shown.thp);
      text(bar.querySelector("span")!, t.hpMax > 0 ? `${num(t.hp)} / ${num(t.hpMax)}` : t.note);
      const po = this.q("#target .tpoise");
      pct(po, "--v", t.poise);
      po.classList.toggle("broken", t.broken);
      text(po.querySelector("label")!, t.broken ? "흐트러짐" : "강인도");
      const chips = [t.broken ? '<i class="c-broken">흐트러짐</i>' : "", t.stun ? '<i class="c-stun">굳음</i>' : "", t.melt > 0 ? `<i class="c-melt">용해 ${Math.ceil(t.melt)}</i>` : "", t.crack > 0 ? `<i class="c-crack">균열 ${t.crack}</i>` : ""].join("");
      if (this.shown.chips !== chips) ((this.shown.chips = chips), (this.q("#target .chips").innerHTML = chips));
    } else this.shown.thp = -1;
  }
}
export { icon };
