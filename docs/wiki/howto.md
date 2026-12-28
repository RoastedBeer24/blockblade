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

## 인물을 만드는 규칙 (마인크래프트식)

- 몸은 머리 8×8×8, 몸통 8×12×4, 팔과 다리 4×12×4. 팔꿈치와 무릎에서만 나뉜다. 텍스처는 1단위에 8픽셀.
- 옷(재킷, 셔츠, 바지, 소매, 맨손, 세운 깃)은 몸의 텍스처로 그린다. 칠은 모델 공간의 자리(`t.x`, `t.y`)로 정한다.
- 장비(갑옷, 가죽띠, 허리띠, 장화, 망토, 검)는 몸보다 조금 큰 블록을 따로 놓는다.
- 얼굴은 `face.ts`가 64×64로 그린다. 표정마다 얇은 판 한 장(`face_표정` 뼈)이고 게임이 하나만 켠다. 표정을 더하려면 인물의 `moods`에 한 줄 적는다.
- 이름이 `face_`, `flat_`으로 시작하는 뼈에는 외곽선을 두르지 않는다.
- 검은 `blade` 뼈다. 싸우지 않을 때는 숨긴다.
