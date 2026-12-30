# 작업 요령

## 모델

- 모델은 `src/art/model/<이름>.ts`에 코드로 적는다. `npm run model -- <이름>`이 Blockbench에 넣어 `.bbmodel`(Blockbench에서 열어 고칠 수 있다)과 `.gltf`(게임이 읽는다)로 뽑는다. 하나에 10초쯤.
- 처음 한 번은 Blockbench를 받아 빌드한다 (`.cache/blockbench`, 1~2분).
- 생김새만 고칠 때는 `MODEL_QUICK=1 npm run model -- lifir`가 빠르다 (동작을 찍지 않는다).
- "페이지 오류: Object"는 Blockbench가 내는 해 없는 메시지다.
- 새 모델은 `tools/model.ts`의 `MODELS`에 넣는다.
- 인물의 생김새는 `npm run shot -- rene-sheet`(앞·옆·뒤), `rene-turn`, `rene-bust`, `rene-face`, `rene-game`, `trio`(셋을 나란히)로 본다. 무기는 `flamberge`, `materia`.

## 눈으로 확인하기

- `npm run shot`이 모델을 보는 화면(`viewer.html`)을 열어 `records/shots/*.png`로 찍는다. `npm run shot -- face`처럼 이름 일부로 고른다.
- 찍을 것은 `tools/shot.mjs`의 `SHOTS`에 한 줄로 적는다: 칸마다 방향(`yaw`), 표정(`face`), 숨길 뼈(`hide`), 동작과 시각(`anim`, `time`).
- 사용자에게 보일 그림은 `SHOT_SCALE=2 npm run shot`으로 찍어 `docs/character/renders/`에 둔다.
- `yaw` 0은 정면, -90은 인물의 오른쪽에서, 180은 뒤다.

## 인물을 만드는 규칙 (alles의 규격)

- 3등신 반. 머리는 폭 10단위, 골반 12.8, 턱 23.6 (수리나의 뼈대). 텍스처는 1단위에 3픽셀이고 얼굴만 4픽셀, 검은 6픽셀.
- 몸과 옷, 장비를 작은 블록으로 쌓는다. 머리카락은 정수리의 층, 기울인 앞머리 가닥, 솟은 가닥으로 만든다 (`agent.ts`가 본보기다).
- 칠은 `kit.ts`의 것을 쓴다: 천 `silk`, 쇠 `steel`, 가죽 `leather`, 머리카락 `strands`.
- 얼굴은 `faces.ts`가 그린다. 표정 열한 가지가 `face_표정` 뼈로 들어가고 게임이 하나만 켠다. 눈동자의 고리는 `rings`, 무뚝뚝한 입은 `stern`.
- 동작은 `strides.ts`와 `moves.ts`의 것을 뼈 이름으로 그대로 받는다 (`heroAnims.map(flex(bones))`). 망토는 `mantleA`, `mantleB` 뼈면 저절로 흔들린다.
- 검은 `blade` 뼈다. 싸우지 않을 때는 숨긴다.
- 전투 동작은 `arts.ts`에 적는다. 틱마다의 자세(`Beat`)를 적으면 자세로 들어가는 빠르기(`ease`)를 넣어 1초에 60번으로 굽는다. 발이 바닥에 닿게 몸의 높이를 스스로 맞추고, 뜬 높이는 `up`으로 준다.
  이름이 같은 alles의 동작은 이것이 덮는다. 회전의 약속과 검이 가리키는 쪽을 셈하는 법은 그 파일의 머리에 있다.
- 다른 인물의 같은 이름 동작은 `SHOT_MODEL=rene SHOT_TICKS="0,3,5,8,9,11,15" node tools/shot.mjs strip-attack1`처럼 모델과 찍을 틱을 주어 찍는다.
- `npm run shot -- strip-attack3`처럼 찍으면 동작 하나를 틱마다 뒤와 옆에서 본다 (`tools/shot.mjs`의 틱 목록).

## 화면

- 모델은 조명을 받는다: 푸른 하늘빛과 따뜻한 해, 화면 쪽으로 고르게 편 명암, 1단위 굵기의 외곽선 (`src/render/models.ts`, `src/viewer/main.ts`). alles의 값이다.
- `npm run shot -- game`이 alles와 같은 각도(33도)로 땅 위에 세워 찍는다. 품질은 이 그림으로 본다.

## 화면 위의 표시 (UI, PC 기준)

- 표시는 `src/hud.ts`가 만든다 (`index.html`의 `#hud`는 비어 있다). `main.ts`는 장마다 지금의 상태(`HudState`)를 모아 `hud.paint`에 넘기기만 한다. 새 표시를 넣으려면 상태에 값을 더하고 `paint`에서 그린다.
- 모양은 `src/ui.css`. 크기는 모두 em이고 바탕 글자 크기가 `16px × --s`다. `--s`는 화면의 높이를 따라 0.9에서 1.5까지 `hud.layout()`이 정한다. 색은 맨 위의 변수(`--ink`, `--plate`, `--ether`, `--gold` …)를 쓴다.
- 글은 `.plate`(어두운 판) 위에 놓는다. 판 없이 놓는 글에는 `text-shadow: var(--ol)`(어두운 테두리)를 준다. 글쇠는 `<kbd>`로 적는다.
- 그림(스킬, 속성, 해와 달, 마우스, 자물쇠)은 `src/art/ui/icons.ts`에 있다. 르네의 스킬 그림은 이름 앞에 `r-`가 붙고(`r-skill1`), `node tools/play.mjs rene-icons`로 크게 늘어놓고 본다. 큰 것(24×24)은 pixelfx의 도구로 그리는 함수, 작은 것(12×12)은 글자로 찍은 무늬다. 화면에는 `<canvas class="ico" data-ico="이름" data-em="크기">`로 놓으면 `layout`이 그 크기에 들어가는 정수 배로 그린다.
- 가운데에 뜨는 글은 `toast(글, 갈래)`: gold(큰 알림), skill(스킬의 이름), good, bad, info(설명). 다른 곳으로 넘어갈 때는 `hud.banner(이름, 딸린 글)`.
- 초상은 `portrait(actor)`가 모델만 남기고 따로 찍는다 (`main.ts`). 시작할 때 두 사람을 찍어 두고, 왼쪽 아래와 캐릭터의 창과 시작 화면이 나눠 쓴다.
- 캐릭터의 창(Tab)의 스킬 목록은 `main.ts`의 `SLOTS`다 (그림, 갈래, 이름, 글쇠, 설명). 스킬을 더하거나 글쇠를 바꾸면 여기와 `src/hud.ts`의 `SLOTS`, `HELP`를 함께 고친다.
- 찍어 보기: `node tools/hud.mjs`가 훈련장, 싸움, 도움말, 캐릭터의 창, 지구, 시작 화면을 찍는다 (`SIZE=1280x720`처럼 크기를 바꿀 수 있다). `?shot`에서는 `__game.help()`, `__game.panel()`, `__game.tab("stages")`로 창을 연다.
- 손가락 조작의 표시는 그대로 두었지만 새로 맞추지 않는다 (사용자가 PC만 보라고 했다).

## 훈련장 (게임 화면)

- `npm run dev`로 열어 직접 해 본다. 규칙은 `src/sim/`(화면을 모르는 순수 로직, 1초에 30틱), 화면은 `src/render/`와 `src/main.ts`다.
- `npm test`가 규칙을 시험한다 (`tests/game.test.ts`).
- `npm run play`가 `?shot`으로 열어 규칙을 한 틱씩 돌리며 `records/play/*.png`로 찍는다. 장면은 `tools/play.mjs`의 `SCENES`에 적는다: 누구로, 어디서 어디를 보며, 무엇을 누르고, 몇 틱마다 찍는가. 동작은 이어지는 여러 장으로 본다.
- 소개 영상은 `node tools/intro.mjs rene`와 `node tools/intro.mjs prima`로 찍는다 (`records/intro/<누구>-intro.mp4`. 1080p 60장으로 한 편에 한 시간 안쪽이 걸린다. 둘을 함께 돌려도 된다. 포트를 달리 준다: `SHOT_PORT=4206`).
  고칠 때는 `INTRO_DRAFT=1 node tools/intro.mjs rene combo,heavy`처럼 초안(540p 30장)으로 그 컷만 찍는다. 컷마다 이어지는 장면 열다섯 장이 세 컷씩 `records/intro/sheet-<누구>-<컷+컷+컷>.png`에 모인다. 그것으로 구도와 때를 본다.
  초안은 차례의 끝마다 주인공과 기계의 상태(체력, 강인도, 균열)를 적는다. 일격이 닿았는지는 기계의 체력이 줄었는지로 본다 (빗나간 컷이 장면만 봐서는 안 보일 때가 있다).
  컷은 `RENE`와 `PRIMA`에 적는다: 찍기 전의 코드(`setup`. `await`를 쓸 수 있다: `await g.foes(["shield"])`), 차례(`beats`: [틱, 입력, 빠르기, 그 앞에 돌릴 코드]), 카메라(`cam`), 글(`text`).
  - **카메라**: `duo(h, f, 각도, 거리, 높이)`가 싸우는 두 사람을 잇는 줄을 기준으로 놓는다 (0은 주인공의 등 뒤, π/2는 옆, π에 가까우면 상대의 어깨 너머). 싸우는 컷은 거리 2.6~3.3이면 인물이 화면 높이의 절반쯤 든다. 4를 넘기면 작다.
    돌려주는 `cut`이 바뀌면 그 자리로 곧바로 옮기고, 같으면 부드럽게 따라간다. 딱지가 왼쪽 아래에 있어서 카메라를 왼쪽으로 조금 튼다 (`pan`. 인물을 가운데 두려면 `pan: 0`).
  - **기계**: 굳혀 두지 않는다. `fresh()`가 "칼을 들고 주인공을 보며 서 있되 먼저 휘두르지 않는" 상태로 되돌린다 (`rest`를 길게, 구역 밖에서도 돌아가지 않게 `keen`을 길게). 휘두르게 하려면 `rest = 0`과 `foe: true`(휘두르기 시작할 때까지 돌린 뒤부터 찍는다).
    강인도를 낮춰 두려면 `calm: 0`도 같이 준다 (안 주면 찍기 전에 되찬다).
  - **스스로 싸우는 컷**: `drive: { skill, team, seed }`와 차례의 입력 `"drive"`. `tools/bot.ts`의 봇이 규칙을 읽고 조작을 정한다. `w.seed`를 준비에서 정해 두면 몇 번을 찍어도 같은 싸움이 나온다.
  - **빛과 번짐**은 영상에만 얹는다 (`src/film.ts`. 개발 서버에서 `?shot`으로 열었을 때만 읽는다): 둘레는 어둡고 싸우는 자리에만 빛이 떨어진다, 먼 벽은 안개로 가라앉는다, 인물의 옆면을 그 사람의 색이 긁는다, 밝은 이펙트가 번진다. 값은 `LOOK`. 허수아비는 `g.props({ dummies: false })`로 치운다.
  - **잔상**(`blur: true`)은 한 장을 여덟 번 나눠 그려 겹친다. 그 컷은 찍는 시간이 일곱 배쯤 된다. 대시 컷에만 쓴다 (넷으로 겹치면 몸이 네 겹으로 끊겨 보인다).
  - 앞 컷의 먼지와 불꽃은 컷 사이에 흘려보낸다. 앞 컷과 이어지는 컷은 `keep: true`.
  - 찍는 동안에는 `src`를 고치지 않는다.
  기계가 휘두르는 컷은 `foe: true`로 적고 `beats`를 닿기까지 남은 틱을 받는 함수로 쓴다. 곁에 한 사람을 더 세우는 것은 `g.extra("lifir", x, z, yaw)`이고, 그 사람이 검을 꺼내는 것은 `g.extraArm()`이다.
  게임 쪽에는 찍는 모드의 손잡이(`__game.film`, `extra`, `extraArm`)와 카메라를 붙박는 `chase.fixed`만 더했다. **찍는 동안에는 `src`를 고치지 않는다.**
- 르네의 대검 몸놀림은 `node tools/play.mjs rene-parry`, `rene-hurt`, `rene-down`, `rene-plunge`, `rene-dash`, `rene-backstep`, `rene-jump`, `rene-dismiss`로 찍는다. 장면의 `pre`는 기계를 깨우기 전에 돌리는 코드다 (르네로 바꾸고 검을 들려 둔다).
- 르네와 교대의 장면은 `node tools/play.mjs rene-`와 `swap-`이다. 르네의 장면은 `js`에서 `g.step(1, { swap: 2 })`로 불러 낸 뒤에 찍는다. 강공격을 모으는 것은 입력에 `heavyHeld: true`를 넣고 있는 동안이다.
- 무기 스킬의 장면은 `node tools/play.mjs solve`(멀리서 전체), `replica`(앞에서 가까이), `replica-back`(게임의 카메라처럼 뒤에서), `solve-fire`(속성이 깃든 때)다. 스킬 칸과 "무기" 갈피는 `node tools/hud.mjs arm-live`, `arm-cool`, `sheet-arm`, `sheet-arm-detail`.
- 동작이 서로 닮았는지는 한 장에 모아 놓고 본다: `node tools/shot.mjs strip-<동작>`으로 하나씩 찍은 뒤 옆모습 줄만 잘라 세로로 쌓는다. 게임 안에서는 `node tools/play.mjs rush`(옆), `rush-back`(뒤), `foe-counter`(옆), `foe-counter-back`(뒤), `foe-counter-front`(앞), `trans`(옆), `trans-back`(뒤). 카메라의 yaw는 주인공의 yaw와 같을 때 뒤다.
- 스킬의 설명은 `src/skills.ts`에 있다 (요약 `sum`, 세부 `rows`, 피해의 갈래 `tags`). 세부의 숫자는 규칙의 값을 읽어 적으므로 규칙을 고치면 따라 바뀐다. 새 스킬을 넣으면 여기에 줄을 더한다. 화면은 `node tools/hud.mjs sheet-skills`, `sheet-skills-detail`로 본다 (`__game.detail(true)`가 세부를 켠다).
- 공격의 길이와 닿는 순간(`src/sim/rules.ts`)을 바꾸면 동작 길이도 따라 바뀌므로 `npm run model`로 리피르와 리프를 다시 뽑는다.
- 이펙트는 pixelfx다. `src/render/fx.ts`의 `REGISTRY`에 넣고 `fx.spawn("impacts/hit-spark", 자리)`로 띄운다. 카메라를 마주 보는 판에 그려진다. `follow`를 주면 움직이는 자리를 따라간다.
- 직접 그린 이펙트는 `src/art/fx/`에 있다: 검이 나타날 때(`summon`), 흩어질 때(`shards`), 칼의 궤적 무늬(`slash-trail`), 발밑 먼지(`dust-puff`, alles의 것), 르네의 솟는 바위(`rock-spike`), 균열이 터지는 돌 조각(`rubble`), 몸에 남는 금(`crack-mark`).
  게임에 넣기 전에 `npx tsx tools/fx.ts rock-spike '{"big":1}' 10`으로 프레임을 한 장에 늘어놓고 본다 (`records/fx/`). 몸에 붙어 있는 표식(`crack-mark`)은 `main.ts`의 `cracks`가 기계마다 쥐고 있다가 수가 바뀌면 다시 띄운다.
- 칼의 궤적은 `src/render/trail.ts`다. 공격마다 궤적이 남는 틱은 `rules.ts`의 `trail`에 적는다.
- 훈련장에 물건을 놓거나 옮길 때는 `src/sim/arena.ts`를 고친다. 화면(`stage.ts`)과 부딪힘(`BLOCKS`)이 그 값을 함께 쓴다.
- 한 팔에만 덮어씌우는 동작(검을 거두기 `dismiss`)은 `actor.ts`의 `LAYERS`에 이름을 넣는다. 걷고 달리는 동작에는 쓰지 않는다 (몸과 따로 논다). 검을 든 걷기와 달리기는 `walkArmed`, `runArmed`로 따로 있다.
- 속성의 이름과 색은 `src/render/elements.ts`, 강화의 숫자는 `rules.ts`의 `BUFF`, 속성흔은 `TRACE`, 용해는 `MELT`에 있다. 공격의 속성은 `Blow`의 `el`이다 (없으면 물리).
- 기계의 종류는 `rules.ts`의 `SORTS`(검 `sword`, 방패 `shield`: 강인도, 빠르기, 체력의 배수, 막는 정도, 공격 둘)이고, 여럿이 설 자리와 기다리는 거리는 `PACK`이다. `setFoes(world, ["sword", "sword", "shield"])`로 짠다 (`createWorld()`는 검 한 대다. 시험과 찍는 장면이 그 기준이다).
  화면은 `main.ts`의 `raiseFoes()`가 규칙의 기계에 맞춰 몸과 체력 띠를 다시 세운다. 찍을 때는 장면에 `pack: ["sword", "shield"]`를 적거나 `__game.foes([...])`를 부른다. `node tools/play.mjs pack`(여럿), `shield-`(방패 기계), 장면에 `hud: true`를 적으면 이어 찍는 장면에도 체력 띠와 쐐기가 남는다.
  방패 기계의 동작(`shieldbot.ts`)도 `SORTS.shield`의 값을 읽는다. 바꾸면 `npm run model -- shieldbot`.
- 훈련 과제의 차례는 `rules.ts`의 `TRIAL.waves`다. 규칙은 `game.ts`의 `startTrial`, `stopTrial`, `stepTrial`(기록을 세고 차례를 넘긴다)이고, 진행은 `world.trial`에 있다. 단말의 자리는 `arena.ts`의 `TERMINAL`이고 문처럼 `HALL_DOORS`에 들어 있다 (`act: "trial"`).
  화면은 `main.ts`의 `showResult`, `closeResult`와 `hud.ts`의 `#trial`이다. 찍을 때는 `__game.trial()`로 시작한다 (`node tools/play.mjs trial-`).
- 어려움은 `npm run bot`으로 잰다 (`tools/bot.ts`). `npm run bot -- trial 120`(훈련 과제 120판씩), `duel 60`(기계 한 대와의 맞대결), `dps`(가만히 선 기계에게 낸 피해). 기계의 숫자(`rules.ts`의 `FOE`, `SORTS`)나 과제의 짜임(`TRIAL.waves`)을 바꾸면 바꾸기 전과 뒤를 같은 판 수로 재서 견준다. 판 수가 100쯤이면 이긴 비율이 5%쯤 흔들린다.
  먼저 볼 것은 "실수 없음" 봇이 프리마만으로도 르네만으로도 다 깨는가다. 못 깨면 숫자를 만지기 전에 왜 맞는지를 센다 (맞는 틱의 주인공 상태를 적어 보면 드러난다).
  캐릭터의 숫자를 바꿀 때에는 `dps`와 `duel`도 같이 본다 (르네를 손볼 때의 기준: 낸 피해가 프리마의 85~90%, 보통 솜씨 혼자 40~60%). 하나씩 넣고 재야 무엇이 들었는지 안다.
  봇의 솜씨는 `SKILLS`(알아채는 확률 `see`, 손이 나가기까지의 틱 `lag`, 휘두른 뒤 쉬는 틱 `pause`)다. 새 캐릭터나 새 기계를 넣으면 `makeBot`의 `act`에 그것을 다루는 줄을 더한다.
- 전투 상태는 `game.ts`의 `fighting(w)`다 (문과 단말이 이것을 본다). 기계의 구역은 `rules.ts`의 `DEN`(가운데, 반지름, 맞은 뒤에 더 쫓는 틱)이고, 돌아가는 기계의 상태는 `back`이다. 찍을 때 기계를 구역 밖까지 쫓게 하려면 `keen`을 크게 준다.
- 기계의 몸은 `main.ts`의 `spare`에 종류마다 쉬고 있다. `raiseFoes()`가 거기서 꺼내 쓰고 모자랄 때만 새로 읽는다.
- 도움말은 `hud.ts`의 `HELP`(조작)와 `GUIDE`(싸움의 안내)다. 새 종류의 적이나 규칙을 넣으면 `GUIDE`에 한 줄을 더한다. `node tools/hud.mjs`가 두 쪽을 다 찍는다 (`help.png`, `help-guide.png`).
- 사격 기계는 `SORTS.gun`이다 (`shot`: 지키는 거리, 방향이 굳는 때, 탄의 빠르기와 수명, 되돌아간 탄의 피해와 강인도). 탄은 `world.bolts`에 있고 `game.ts`의 `stepBolts`가 옮긴다. 화면은 `src/render/shots.ts`(조준선의 띠와 탄의 궤적), 탄의 알은 `src/art/fx/bolt.ts`, 조준선의 무늬는 `aim-line.ts`다. `node tools/play.mjs gun-`으로 찍는다. 동작(`gunbot.ts`)을 바꾸면 `npm run model -- gunbot`.
- 훈련 기계의 숫자(체력, 공격의 준비와 신호와 닿는 틱)는 `rules.ts`의 `FOE`에 있다. 동작(`sparbot.ts`)이 그 값을 읽으므로 바꾸면 `npm run model -- sparbot`으로 다시 뽑는다.
- 스킬2와 버스트의 숫자는 `rules.ts`의 `TRANS`, `BURST`다. 참격의 파동은 `src/render/wave.ts`(세계에 놓이는 띠), 솟구치는 빛기둥은 `src/art/fx/erupt.ts`다. `npm run play -- trans`, `burst`, `down`, `camera`로 찍는다.
- 받아친 직후의 동작(`deflect`)처럼 규칙에는 없고 화면에만 있는 동작은 `actor.ts`가 제 시계로 튼다 (`deflect()`를 부른 뒤 14틱).
- 능력치, 피해의 셈, 경험치, 승급으로 강해지는 것은 `src/sim/growth.ts`에 있다. 공격마다의 세기는 `rules.ts`의 `dmg`다 (공격력의 10분의 몇).
- 게임은 최대 단계(60레벨 루베도, 기계 60레벨)에서 시작한다 (`main.ts`의 `toMax`). 규칙의 `createWorld()`는 1레벨 니그레도이고 시험은 그 기준이다. 찍는 장면도 따로 맞추지 않으면 최대 단계다.
- `?shot`에서 `__game.grow(레벨, 단계, 기계의 레벨)`로 성장을 맞추고 `__game.panel()`로 성장의 창을 연다. `npm run play -- grow`, `numbers`가 그렇게 찍는다. 찍을 때는 피해의 숫자가 사라지지 않고 남는다.
- `npm run play -- foe`는 기계가 휘두르기 시작할 때까지 돌린 뒤, 맞는 장면, 받아치는 장면, 대시로 흘리는 장면을 찍는다.
- `npm test`에는 조작을 아무렇게나 넣어 보는 시험이 들어 있다. 규칙을 고치면 벽과 상자를 뚫는지, 숫자가 어긋나는지를 이것이 잡는다.
- 망토를 `mantleA`로 적으면 덜 들리게 줄여서 들어가고, `cloakA`로 적으면 적은 값 그대로 들어간다 (달리기, 대시).
- `npm run play -- side`는 이어 베기를 옆에서, `combo`는 게임의 카메라로 찍는다. 이어지는 장면은 한 장에 모인다 (왼쪽 위부터).
- 훈련장의 바닥과 벽은 `src/render/stage.ts`가 코드로 칠한다 (한 칸에 32픽셀).

## 본부 지구 (바깥)

- 배치는 `src/sim/district.ts` 한 곳에 있다: 터(`LOTS`), 포장한 바닥(`PAVED`), 건물(`BUILDINGS`: 덩어리와 문), 찻길의 가운뎃줄과 건널목, 소품의 자리, 부딪히는 덩어리. 규칙과 화면(`src/render/district.ts`)과 지도가 같은 값을 쓴다.
- 지구는 88×78칸이다 (`HX`, `HZ`). 찻길은 둘이고 그 자리는 `STREET`(동서)와 `AVENUE`(관문으로)에 있다. 터, 건널목, 나가는 자리, 바깥 도시의 빈자리가 이 값을 따른다.
- 찻길은 따로 놓지 않는다. 터를 놓고 남은 자리가 찻길이다. 터는 0.12칸 높고, `walk`에 적은 가장자리에 인도가 깔린다.
- 한 칸은 1미터로 잡는다: 층 3.2, 문 2.3, 창턱 0.95. 새 건물이나 소품을 만들 때 주인공(1.75칸)을 곁에 세워 본다.
- 소품은 `take(x, z, 반지름)`으로 자리를 잡는다. 터의 밖이거나 건물 속이거나 이미 놓인 것과 가까우면 놓이지 않는다. 그래서 놓는 차례가 중요하다: 가로등, 단말기, 화분, 벤치, 울타리, 나무의 차례다.
- `npm test`의 "배치가 어긋나지 않는다"가 터끼리, 건물끼리, 소품끼리 겹치는지와 문 앞이 막혔는지를 본다. 배치를 고치면 이것부터 돌린다.
- 터의 윗면은 조각마다 한 장의 그림이다 (`lotTexture`, 한 칸에 24픽셀). 풀밭을 깔고 `PAVED`를 테두리부터 얹어 칠한다. 무늬는 세계의 원점에 맞춰 깔리므로 터가 달라도 줄이 이어진다.
- 건물의 벽은 두 겹이다. 바탕은 창이 없는 맨벽의 무늬(`surface`: 벽돌, 골진 쇠판, 돌, 바른 벽)이고, 그 위에 창과 문을 하나씩 붙인다.
  - 무엇을 어디에 붙일지는 `plan(면)`이 정한다: 건물의 겉(`LOOKS`), 그 면이 앞(문이 난 쪽)인지 뒤인지 옆인지, 너비와 층수를 받아 `{무엇, 옆으로 얼마, 몇 층}`의 목록을 돌려준다. 건물의 창 배치를 고치려면 여기의 그 건물 대목을 고친다.
  - 붙일 것의 종류와 크기는 `SIZE`(창, 키 큰 창, 작은 창, 넓은 창, 띠창, 계단의 창, 체육관의 큰 창, 진열창, 유리벽, 발코니 문, 셔터, 뒷문, 환기구), 그림은 `drawEl`이다. 창 안의 모습(`look`)과 밤에 켜지는지는 자리마다 정해진다.
  - 그림은 `Atlas`가 한 장에 모은다 (낮의 그림과 밤의 불빛). 같은 그림은 한 번만 그린다. 모은 뒤에야 uv가 정해지므로 판을 만드는 일은 `jobs`에 미뤄 둔다.
  - 모서리에는 `Look.edge`만큼 맨벽을 남기고 그 사이를 `Look.bay` 너비의 칸으로 나눈다 (`grid`). 문이 난 벽은 칸의 수가 홀수다.
  - 요철(밑단, 띠, 처마, 기둥, 창턱, 발코니, 실외기, 홈통)과 문은 `raise`와 그 아래에서 덩어리(`Batch`)로 붙인다. 밑단은 문과 셔터의 자리에서 끊긴다.
  - 먼 도시(둘째 고리부터)는 `towerTile`의 무늬 한 장으로 그린다.
- 소품(나무, 가로등, 벤치, 단말기, 표지, 생울타리, 화분)은 `src/art/model/props.ts`의 Blockbench 모델이다. 화면이 같은 모델을 자리마다 한꺼번에 놓는다 (`scatter`). 고치면 `npm run model -- tree`처럼 다시 뽑고 `npm run shot -- prop-tree`로 본다.
- 하늘과 빛은 `src/render/sky.ts`다. 시각마다의 색과 밝기는 `TONES`에 적고 사이는 섞는다. 그림자는 지구 전체에 한 번에 드리운다 (`sky.cover`, 가운데는 움직이지 않는다). 휴대폰은 2048, 그 밖에는 4096 크기다.
- 지구의 그림은 `calm(텍스처)`를 거친다: 확대는 픽셀 그대로, 축소는 줄여 둔 그림을 섞는다. 새 그림을 만들면 이것을 거치게 한다. 벽에 붙이는 것들의 모음 그림은 칸 사이의 틈을 칸의 가장자리 색으로 메운다 (줄여 그릴 때 옆 칸이 번지지 않게).
- 머리 위를 덮은 것(차양, 현관)은 `COVERS`에 있다. 주인공은 그 밑을 지나고 카메라만 막힌다. 나무는 `district.see(카메라, 주인공의 머리)`가 사이에 든 것을 비쳐 보이게 한다.
- 주인공이 뚫고 지나가면 안 되는 것을 화면에 새로 세우면 `DISTRICT_BLOCKS`에도 넣는다. 자리의 값은 `src/sim/district.ts`에 두고 화면이 읽는다 (`PORTICO`, `CANOPY`, `AWNING`, `BOOTH`).
- 장소가 바뀌는 것은 규칙의 `travel`과 화면의 `applyZone`(`main.ts`)이다. 지구의 재질과 그림은 시작할 때 미리 올려 둔다 (처음 나설 때 멎지 않게).
- 찍기: `npm run play -- district`가 시각과 자리를 바꿔 가며 찍는다. `?shot`에서 `__game.go("district", x, z, yaw)`로 옮기고 `__game.clock(시)`로 시각을 맞춘다. `__game.info()`는 그리기 횟수와 삼각형 수다 (지금 99번, 칠만 사천 개).
- **지구를 고치면 가까이서 돌며 본다.** 위에서 본 한 장으로는 문과 창의 겹침, 길의 이음매, 크기의 어긋남이 보이지 않는다. 건물의 문 앞, 길의 모퉁이, 건널목, 경계를 주인공의 카메라로 찍는다. 건물은 앞만이 아니라 뒤와 옆도 찍는다. 찍는 자리가 다른 건물 속이면 그 건물의 요철이 화면에 떠 보이니 자리를 옮긴다.

## 손가락 조작 (휴대폰, 태블릿)

- `src/touch.ts`가 스틱과 단추를 만든다. 손가락만 있는 기기에서 열거나, 손가락이 처음 닿거나, 주소에 `?touch`를 붙이면 켜진다. 켜지면 `body`에 `touch`가 붙고 화면의 배치가 바뀐다 (`ui.css`의 `body.touch`).
- 단추의 자리와 크기는 `touch.ts`의 `WIDE`(가로)와 `TALL`(세로)이다. 화면 오른쪽 아래에서 잰 가운데와 지름이고, 묶음 전체가 화면 크기에 맞춰 줄고 는다 (`--k`).
- 스틱의 반지름, 걷기와 달리기가 갈리는 자리, 끌어서 도는 빠르기는 `touch.ts`의 맨 위, 스틱을 옆으로 밀 때 카메라가 따라 도는 빠르기는 `main.ts`의 `FOLLOW`다.
- `npm run touch`가 휴대폰 크기의 화면 넷(가로, 작은 가로, 세로, 태블릿)에서 실제로 도는 게임에 손가락 사건을 넣어 본다: 단추가 화면 안에 있고 겹치지 않는가, 스틱·단추·끌기가 규칙의 상태를 바꾸는가. 화면은 `records/touch/`에 찍힌다. `npm run touch -- tall`처럼 하나만 돌릴 수 있다.
- 이 시험은 그래픽 장치가 없는 곳에서 돌아 화면이 느리다. 손가락을 떼는 때에 기대는 판정(짧게 누르기)은 화면을 그리는 쪽이 아니라 사건의 시각으로 재야 시험도 실제 기기의 버벅임도 견딘다.
- 실제 기기에서의 속도와 손에 닿는 느낌은 이 환경에서 알 수 없다. 사용자가 해 보고 말해 준 것으로 맞춘다.

## 웹 주소 (사용자가 해 보는 곳)

- 주소: https://roastedbeer24.github.io/blockblade/ (GitHub Pages. 저장소가 공개이므로 주소를 아는 사람은 누구나 열 수 있다).
- `main`이나 `claude/brief-decisions`에 푸시하면 `.github/workflows/pages.yml`이 시험과 빌드를 돌리고 `dist/`를 `gh-pages` 가지에 올린다. 2~3분 뒤에 주소가 바뀐다. 문서와 렌더만 고친 푸시에는 돌지 않는다.
- 저장소 설정에서 켜 두었다 (사용자가 켰다. 이 환경에서는 그 설정을 바꿀 수 없다): Settings → Pages → Source "Deploy from a branch" → `gh-pages` / `(root)`.
- 빌드의 주소는 상대 경로다 (`vite.config.ts`의 `base: "./"`). 하위 주소(`/blockblade/`)에서도 그대로 열린다.
- **전체 화면**은 Alt + Enter나 시작 화면의 단추다 (`main.ts`의 `toggleFull`). 전체 화면에서는 글쇠를 붙잡아(`navigator.keyboard.lock`. Chrome과 Edge) Esc, Tab, Alt, Ctrl+W가 브라우저로 가지 않는다. 그동안 Esc는 마우스만 놓는다. 나가려면 Alt + Enter를 다시 누르거나 Esc를 길게 누른다.
- 탭 하나에서 열었을 때처럼 시험하려면 `dist/`를 `blockblade/`라는 폴더에 넣어 `python3 -m http.server`로 띄우고 연다 (전체 화면, 마우스 잡기, 빠진 파일이 없는지).

## 아티팩트 (전에 쓰던 페이지. 더는 갱신하지 않는다)

- `npx vite build`로 나온 `dist/`의 파일을 모두 올린다. 스크립트 이름은 빌드마다 바뀌므로 옛 파일은 지운다.
- 주소: https://claude.ai/artifact/89MyEpFbnb8D716sQqtHHi (slug `39dad801-4c11-4754-b1f1-bf0523f02161`). 비공개다. 올릴 때 `mode: "replace"`를 쓰면 옛 스크립트가 함께 지워진다.
- 그 페이지에서는 마우스를 잡지 못할 수 있다. 그때는 단추를 누른 채 끌거나 ←→로 돈다.
