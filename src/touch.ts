// 손가락으로 하는 조작 (휴대폰, 태블릿).
// 왼쪽 아래를 누르면 그 자리에 스틱이 생긴다. 조금 밀면 걷고 끝까지 밀면 달린다.
// 오른쪽 아래에 단추가 모여 있다. 엄지가 쉬는 자리에 베기가 있고, 나머지는 그 둘레에 부채꼴로 놓인다.
// 그 밖의 화면을 끌면 둘러보고, 두 손가락을 벌리고 오므리면 카메라가 다가가고 물러난다.

export interface Pad {
  /** 스틱: 오른쪽과 앞쪽. 길이는 0에서 1 (걷는 빠르기의 비율). */
  x: number;
  y: number;
  run: boolean;
  attack: boolean;
  jumpHeld: boolean;
  /** 마지막으로 화면을 끌어 둘러본 때 (performance.now). 그 뒤 한동안은 카메라가 저절로 돌지 않는다. */
  looked: number;
  /** 한 번 누른 것. 읽은 쪽이 지운다. */
  taps: { dodge: boolean; parry: boolean; jump: boolean; heavy: boolean; skill: boolean; fatal: boolean; skill2: boolean; burst: boolean; use: boolean };
  /** 단추에 지금의 상태를 그린다. */
  /** cool2는 스킬2가 다시 될 때까지의 초, burst는 버스트의 게이지(0..1). 아직 열리지 않았으면 -1이고 단추가 숨는다. */
  paint(s: { cool: number; dashes: number; charges: number; fatal: boolean; counter: boolean; locked: boolean; cool2: number; burst: number }): void;
  /** 짧게 떨린다 (되는 기기에서만). */
  buzz(ms: number): void;
  /** 본부 지구(검을 꺼낼 수 없는 곳)에서는 싸움의 단추를 숨긴다. */
  zone(peace: boolean): void;
  /** 문 앞에 서면 그 문을 쓰는 단추가 나타난다. 글이 비면 숨는다. */
  door(text: string): void;
}
export interface PadHooks {
  look(dx: number, dy: number): void;
  /** 손가락 사이가 벌어진 비율 (1보다 크면 다가간다). */
  pinch(ratio: number): void;
  /** 표적 단추를 짧게 눌렀다 뗐다 (다음 표적), 길게 눌렀다 (표적을 푼다). */
  lockTap(): void;
  unlock(): void;
  grow(): void;
  swap(): void;
}

/** 스틱의 반지름(픽셀), 이 안은 누르지 않은 것, 이만큼 밀면 걷는 빠르기가 다 나고, 이만큼부터 달린다. */
const R = 58, DEAD = 0.16, WALK = 0.45, RUN = 0.68;
/** 표적 단추를 이보다 길게 누르면 표적을 푼다 (초). */
const HOLD = 0.4;
/** 끌어서 둘러볼 때 마우스보다 이만큼 더 돈다. 엄지가 움직이는 거리는 짧다. */
const LOOK = 1.7;

type Name = "attack" | "dash" | "parry" | "skill" | "skill2" | "burst" | "jump" | "heavy" | "fatal" | "lock" | "use";
type Spots = Record<Name, [right: number, bottom: number, size: number]>;
const TEXT: Record<Name, string> = { attack: "베기", dash: "대시", parry: "받아치기", skill: "디솔루티오", skill2: "트란스무타", burst: "버스트", jump: "점프", heavy: "강공격", fatal: "치명", lock: "표적", use: "들어가기" };
/** 단추의 자리: 화면 오른쪽 아래에서 잰 가운데와 지름 (픽셀, 묶음 전체가 화면에 맞춰 줄고 는다).
 *  가로로 든 화면에서는 베기의 둘레에 옆으로 퍼지고, 세로로 든 화면에서는 스틱의 자리를 남기려고 위로 쌓는다. */
const WIDE: Spots = { attack: [74, 72, 94], dash: [184, 52, 66], parry: [160, 150, 66], skill: [80, 186, 66], skill2: [226, 198, 62], burst: [76, 274, 70], jump: [274, 44, 54], heavy: [254, 118, 56], fatal: [156, 254, 70], lock: [240, 270, 46], use: [332, 112, 70] };
const TALL: Spots = { attack: [72, 72, 94], skill: [76, 184, 64], skill2: [76, 256, 62], burst: [76, 332, 70], dash: [176, 54, 64], parry: [160, 136, 64], heavy: [176, 212, 56], jump: [176, 280, 54], lock: [176, 344, 46], fatal: [100, 414, 72], use: [176, 420, 66] };

/** 검을 꺼내지 못하는 곳(본부 지구)에서는 단추가 셋뿐이다. 오른쪽 아래에 모아 화면의 가운데를 비운다. */
const CALM: Partial<Spots> = { dash: [62, 66, 80], jump: [150, 54, 58], use: [70, 164, 70] };
/** 손가락을 그 요소에 붙잡아 둔다. 밖으로 미끄러져도 떼는 순간을 놓치지 않는다. 거절되면 그냥 넘어간다. */
const hold = (el: Element, id: number): void => {
  try { el.setPointerCapture(id); } catch { /* 붙잡지 못해도 조작은 된다 */ }
};

export function mountTouch(canvas: HTMLCanvasElement, hooks: PadHooks): Pad {
  const root = document.createElement("div");
  root.id = "pad";
  const names = Object.keys(TEXT) as Name[];
  root.innerHTML = `<div id="stick"><i></i></div><div id="btns">${names.map((n) => `<button data-b="${n}"><span>${TEXT[n]}</span><em></em></button>`).join("")}</div><div id="tops"><button data-t="grow">성장</button><button data-t="swap">교체</button></div>`;
  document.body.append(root);
  const stick = root.querySelector<HTMLElement>("#stick")!, knob = stick.firstElementChild as HTMLElement, btns = root.querySelector<HTMLElement>("#btns")!;
  const el = Object.fromEntries(names.map((n) => [n, btns.querySelector<HTMLElement>(`[data-b="${n}"]`)!])) as Record<Name, HTMLElement>;
  const pad: Pad = {
    x: 0, y: 0, run: false, attack: false, jumpHeld: false, looked: -1e9,
    taps: { dodge: false, parry: false, jump: false, heavy: false, skill: false, fatal: false, skill2: false, burst: false, use: false },
    zone(peace) {
      btns.classList.toggle("peace", peace);
      fit();
    },
    door(text) {
      el.use.classList.toggle("on", !!text);
      if (text && el.use.firstElementChild!.textContent !== text) el.use.firstElementChild!.textContent = text;
    },
    paint(s) {
      const sec = s.cool > 0 ? String(Math.ceil(s.cool)) : "";
      if (el.skill.lastElementChild!.textContent !== sec) el.skill.lastElementChild!.textContent = sec;
      el.skill.classList.toggle("wait", s.cool > 0);
      const pips = "◆".repeat(s.dashes) + "◇".repeat(s.charges - s.dashes);
      if (el.dash.lastElementChild!.textContent !== pips) el.dash.lastElementChild!.textContent = pips;
      el.dash.classList.toggle("wait", s.dashes === 0);
      el.fatal.classList.toggle("on", s.fatal);
      // 반격이 나갈 수 있는 동안은 베기 단추가 그것을 알린다
      el.attack.classList.toggle("hot", s.counter);
      const text = s.counter ? "픽사티오" : TEXT.attack;
      if (el.attack.firstElementChild!.textContent !== text) el.attack.firstElementChild!.textContent = text;
      el.lock.classList.toggle("hot", s.locked);
      // 스킬2와 버스트는 열린 단계에서만 보인다. 버스트 단추는 게이지만큼 채워진다
      el.skill2.classList.toggle("off", s.cool2 < 0);
      const sec2 = s.cool2 > 0 ? String(Math.ceil(s.cool2)) : "";
      if (el.skill2.lastElementChild!.textContent !== sec2) el.skill2.lastElementChild!.textContent = sec2;
      el.skill2.classList.toggle("wait", s.cool2 > 0);
      el.burst.classList.toggle("off", s.burst < 0);
      el.burst.style.setProperty("--p", String(Math.round(Math.max(0, s.burst) * 100)));
      el.burst.classList.toggle("full", s.burst >= 1);
    },
    buzz(ms) {
      try { navigator.vibrate?.(ms); } catch { /* 막힌 곳에서는 떨리지 않는다 */ }
    },
  };

  // 화면의 크기에 단추 묶음을 맞춘다. 낮은 화면(가로로 든 작은 휴대폰)과 좁은 화면(세로)에서는 줄어든다
  const fit = (): void => {
    const tall = innerHeight > innerWidth, k = tall ? Math.max(0.8, Math.min(1.2, innerWidth / 400)) : Math.max(0.7, Math.min(1.2, Math.min(innerHeight / 400, innerWidth / 640)));
    root.style.setProperty("--k", String(k));
    root.classList.toggle("tall", tall);
    for (const n of names) {
      const [right, bottom, size] = (btns.classList.contains("peace") && CALM[n]) || (tall ? TALL : WIDE)[n];
      Object.assign(el[n].style, { right: `${right - size / 2}px`, bottom: `${bottom - size / 2}px`, width: `${size}px`, height: `${size}px` });
    }
  };
  fit();
  addEventListener("resize", fit);

  // ---- 단추
  const press = (n: Name, down: boolean): void => {
    el[n].classList.toggle("down", down);
    if (n === "attack") pad.attack = down;
    else if (n === "jump") ((pad.jumpHeld = down), down && (pad.taps.jump = true));
    else if (down && n !== "lock") {
      if (n === "dash") pad.taps.dodge = true;
      else pad.taps[n] = true;
    }
    if (down) pad.buzz(6);
  };
  for (const n of names) {
    const b = el[n];
    let id = -1, at = 0, timer = 0;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (id >= 0) return;
      id = e.pointerId;
      at = e.timeStamp;
      hold(b, id);
      press(n, true);
      // 표적: 누른 채로 있으면 푼다
      if (n === "lock") timer = window.setTimeout(() => hooks.unlock(), HOLD * 1000);
    });
    const up = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      id = -1;
      press(n, false);
      // 짧게 눌렀는지는 손가락이 닿고 떨어진 시각으로 잰다. 화면이 버벅여 사건이 늦게 와도 길게 누른 것이 되지 않는다
      if (n === "lock") (clearTimeout(timer), e.type === "pointerup" && e.timeStamp - at < HOLD * 1000 && hooks.lockTap());
    };
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
  }
  root.querySelector<HTMLElement>("#tops")!.addEventListener("pointerdown", (e) => {
    const t = (e.target as HTMLElement).dataset.t;
    e.preventDefault();
    if (t === "grow") hooks.grow();
    if (t === "swap") hooks.swap();
  });

  // ---- 스틱과 둘러보기: 단추가 아닌 화면을 누른 손가락
  let move = -1, ox = 0, oy = 0;
  const looks = new Map<number, { x: number; y: number }>();
  const setStick = (dx: number, dy: number): void => {
    const len = Math.hypot(dx, dy), t = Math.min(1, len / R), k = len > 0 ? Math.min(len, R) / len : 0;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    if (t < DEAD) return void ((pad.x = pad.y = 0), (pad.run = false), stick.classList.remove("run"));
    pad.run = t >= RUN;
    const speed = pad.run ? 1 : Math.min(1, t / WALK);
    pad.x = (dx / len) * speed;
    pad.y = (-dy / len) * speed;
    stick.classList.toggle("run", pad.run);
  };
  const rest = (): void => {
    move = -1;
    setStick(0, 0);
    stick.classList.remove("on");
    stick.style.left = stick.style.top = "";
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    e.preventDefault();
    hold(canvas, e.pointerId);
    // 왼쪽 아래를 누르면 그 자리가 스틱의 가운데다. 세로로 든 화면에서는 아래쪽 절반만 스틱이다
    const low = e.clientY > innerHeight * (innerHeight > innerWidth ? 0.55 : 0.3);
    if (move < 0 && low && e.clientX < innerWidth * 0.45) {
      move = e.pointerId;
      ox = Math.max(R + 8, e.clientX);
      oy = Math.min(innerHeight - R - 8, e.clientY);
      stick.style.left = `${ox}px`;
      stick.style.top = `${oy}px`;
      stick.classList.add("on");
      setStick(e.clientX - ox, e.clientY - oy);
    } else looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId === move) return setStick(e.clientX - ox, e.clientY - oy);
    const p = looks.get(e.pointerId);
    if (!p) return;
    pad.looked = performance.now();
    if (looks.size >= 2) {
      // 두 손가락: 사이가 벌어진 만큼 다가간다
      const [a, b] = [...looks.values()], before = Math.hypot(a.x - b.x, a.y - b.y);
      (p.x = e.clientX), (p.y = e.clientY);
      const after = Math.hypot(a.x - b.x, a.y - b.y);
      if (before > 20 && after > 20) hooks.pinch(after / before);
    } else {
      hooks.look((e.clientX - p.x) * LOOK, (e.clientY - p.y) * LOOK);
      (p.x = e.clientX), (p.y = e.clientY);
    }
  });
  const lift = (e: PointerEvent): void => {
    if (e.pointerId === move) rest();
    looks.delete(e.pointerId);
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  // 손가락을 뗀 뒤에 따라오는 마우스 사건(누르기, 길게 눌러 뜨는 메뉴)을 막는다
  for (const t of [canvas, root]) t.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  addEventListener("blur", () => {
    rest();
    looks.clear();
    for (const n of names) el[n].classList.contains("down") && press(n, false);
  });
  return pad;
}
