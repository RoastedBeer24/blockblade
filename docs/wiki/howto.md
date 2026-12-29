# 작업 요령

## 모델

- 모델은 `src/art/model/<이름>.ts`에 코드로 적는다. `npm run model -- <이름>`이 Blockbench에 넣어 `.bbmodel`(Blockbench에서 열어 고칠 수 있다)과 `.gltf`(게임이 읽는다)로 뽑는다. 하나에 10초쯤.
- 처음 한 번은 Blockbench를 받아 빌드한다 (`.cache/blockbench`, 1~2분).
- 생김새만 고칠 때는 `MODEL_QUICK=1 npm run model -- lifir`가 빠르다 (동작을 찍지 않는다).
- "페이지 오류: Object"는 Blockbench가 내는 해 없는 메시지다.
- 새 모델은 `tools/model.ts`의 `MODELS`에 넣는다.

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
- `npm run shot -- strip-attack3`처럼 찍으면 동작 하나를 틱마다 뒤와 옆에서 본다 (`tools/shot.mjs`의 틱 목록).

## 화면

- 모델은 조명을 받는다: 푸른 하늘빛과 따뜻한 해, 화면 쪽으로 고르게 편 명암, 1단위 굵기의 외곽선 (`src/render/models.ts`, `src/viewer/main.ts`). alles의 값이다.
- `npm run shot -- game`이 alles와 같은 각도(33도)로 땅 위에 세워 찍는다. 품질은 이 그림으로 본다.

## 훈련장 (게임 화면)

- `npm run dev`로 열어 직접 해 본다. 규칙은 `src/sim/`(화면을 모르는 순수 로직, 1초에 30틱), 화면은 `src/render/`와 `src/main.ts`다.
- `npm test`가 규칙을 시험한다 (`tests/game.test.ts`).
- `npm run play`가 `?shot`으로 열어 규칙을 한 틱씩 돌리며 `records/play/*.png`로 찍는다. 장면은 `tools/play.mjs`의 `SCENES`에 적는다: 누구로, 어디서 어디를 보며, 무엇을 누르고, 몇 틱마다 찍는가. 동작은 이어지는 여러 장으로 본다.
- 공격의 길이와 닿는 순간(`src/sim/rules.ts`)을 바꾸면 동작 길이도 따라 바뀌므로 `npm run model`로 리피르와 리프를 다시 뽑는다.
- 이펙트는 pixelfx다. `src/render/fx.ts`의 `REGISTRY`에 넣고 `fx.spawn("impacts/hit-spark", 자리)`로 띄운다. 카메라를 마주 보는 판에 그려진다. `follow`를 주면 움직이는 자리를 따라간다.
- 직접 그린 이펙트는 `src/art/fx/`에 있다: 검이 나타날 때(`summon`), 흩어질 때(`shards`), 칼의 궤적 무늬(`slash-trail`), 발밑 먼지(`dust-puff`, alles의 것).
- 칼의 궤적은 `src/render/trail.ts`다. 공격마다 궤적이 남는 틱은 `rules.ts`의 `trail`에 적는다.
- 훈련장에 물건을 놓거나 옮길 때는 `src/sim/arena.ts`를 고친다. 화면(`stage.ts`)과 부딪힘(`BLOCKS`)이 그 값을 함께 쓴다.
- 한 팔에만 덮어씌우는 동작(검을 거두기 `dismiss`)은 `actor.ts`의 `LAYERS`에 이름을 넣는다. 걷고 달리는 동작에는 쓰지 않는다 (몸과 따로 논다). 검을 든 걷기와 달리기는 `walkArmed`, `runArmed`로 따로 있다.
- 속성의 이름과 색은 `src/render/elements.ts`, 강화의 숫자는 `rules.ts`의 `BUFF`, 속성흔은 `TRACE`, 용해는 `MELT`에 있다. 공격의 속성은 `Blow`의 `el`이다 (없으면 물리).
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
- 찻길은 따로 놓지 않는다. 터를 놓고 남은 자리가 찻길이다. 터는 0.12칸 높고, `walk`에 적은 가장자리에 인도가 깔린다.
- 한 칸은 1미터로 잡는다: 층 3.2, 문 2.3, 창턱 0.95. 새 건물이나 소품을 만들 때 주인공(1.75칸)을 곁에 세워 본다.
- 소품은 `take(x, z, 반지름)`으로 자리를 잡는다. 터의 밖이거나 건물 속이거나 이미 놓인 것과 가까우면 놓이지 않는다. 그래서 놓는 차례가 중요하다: 가로등, 단말기, 화분, 벤치, 울타리, 나무의 차례다.
- `npm test`의 "배치가 어긋나지 않는다"가 터끼리, 건물끼리, 소품끼리 겹치는지와 문 앞이 막혔는지를 본다. 배치를 고치면 이것부터 돌린다.
- 터의 윗면은 조각마다 한 장의 그림이다 (`lotTexture`, 한 칸에 24픽셀). 풀밭을 깔고 `PAVED`를 테두리부터 얹어 칠한다. 무늬는 세계의 원점에 맞춰 깔리므로 터가 달라도 줄이 이어진다.
- 건물의 벽은 `wallTile`의 무늬(가로로 창 넷, 1층용과 위층용)를 벽의 너비에 꼭 맞게 되풀이한다. 겉모습은 `LOOKS`. 요철과 문은 `raise`와 그 아래에서 덩어리(`Batch`)로 붙인다. 판과 상자를 모아 재질마다 한 번에 그린다.
- 소품(나무, 가로등, 벤치, 단말기, 표지, 생울타리, 화분)은 `src/art/model/props.ts`의 Blockbench 모델이다. 화면이 같은 모델을 자리마다 한꺼번에 놓는다 (`scatter`). 고치면 `npm run model -- tree`처럼 다시 뽑고 `npm run shot -- prop-tree`로 본다.
- 하늘과 빛은 `src/render/sky.ts`다. 시각마다의 색과 밝기는 `TONES`에 적고 사이는 섞는다. 그림자는 주인공의 둘레 ±38칸에만 드리운다.
- 장소가 바뀌는 것은 규칙의 `travel`과 화면의 `applyZone`(`main.ts`)이다. 지구의 재질과 그림은 시작할 때 미리 올려 둔다 (처음 나설 때 멎지 않게).
- 찍기: `npm run play -- district`가 시각과 자리를 바꿔 가며 찍는다. `?shot`에서 `__game.go("district", x, z, yaw)`로 옮기고 `__game.clock(시)`로 시각을 맞춘다. `__game.info()`는 그리기 횟수와 삼각형 수다 (지금 108번, 십만 개쯤).
- **지구를 고치면 가까이서 돌며 본다.** 위에서 본 한 장으로는 문과 창의 겹침, 길의 이음매, 크기의 어긋남이 보이지 않는다. 건물의 문 앞, 길의 모퉁이, 건널목, 경계를 주인공의 카메라로 찍는다.

## 손가락 조작 (휴대폰, 태블릿)

- `src/touch.ts`가 스틱과 단추를 만든다. 손가락만 있는 기기에서 열거나, 손가락이 처음 닿거나, 주소에 `?touch`를 붙이면 켜진다. 켜지면 `body`에 `touch`가 붙고 화면의 배치가 바뀐다 (`ui.css`의 `body.touch`).
- 단추의 자리와 크기는 `touch.ts`의 `WIDE`(가로)와 `TALL`(세로)이다. 화면 오른쪽 아래에서 잰 가운데와 지름이고, 묶음 전체가 화면 크기에 맞춰 줄고 는다 (`--k`).
- 스틱의 반지름, 걷기와 달리기가 갈리는 자리, 끌어서 도는 빠르기는 `touch.ts`의 맨 위, 스틱을 옆으로 밀 때 카메라가 따라 도는 빠르기는 `main.ts`의 `FOLLOW`다.
- `npm run touch`가 휴대폰 크기의 화면 넷(가로, 작은 가로, 세로, 태블릿)에서 실제로 도는 게임에 손가락 사건을 넣어 본다: 단추가 화면 안에 있고 겹치지 않는가, 스틱·단추·끌기가 규칙의 상태를 바꾸는가. 화면은 `records/touch/`에 찍힌다. `npm run touch -- tall`처럼 하나만 돌릴 수 있다.
- 이 시험은 그래픽 장치가 없는 곳에서 돌아 화면이 느리다. 손가락을 떼는 때에 기대는 판정(짧게 누르기)은 화면을 그리는 쪽이 아니라 사건의 시각으로 재야 시험도 실제 기기의 버벅임도 견딘다.
- 실제 기기에서의 속도와 손에 닿는 느낌은 이 환경에서 알 수 없다. 사용자가 해 보고 말해 준 것으로 맞춘다.

## 아티팩트 (사용자가 해 보는 페이지)

- `npx vite build`로 나온 `dist/`의 파일을 모두 올린다. 스크립트 이름은 빌드마다 바뀌므로 옛 파일은 지운다.
- 주소: https://claude.ai/artifact/89MyEpFbnb8D716sQqtHHi (slug `39dad801-4c11-4754-b1f1-bf0523f02161`). 비공개다. 올릴 때 `mode: "replace"`를 쓰면 옛 스크립트가 함께 지워진다.
- 그 페이지에서는 마우스를 잡지 못할 수 있다. 그때는 단추를 누른 채 끌거나 ←→로 돈다.
