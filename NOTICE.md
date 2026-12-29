# 고지

## alles

같은 사용자의 앞선 게임 `RoastedBeer24/alles`에서 제작 도구를 가져와 고쳤다:
`tools/model.ts`, `src/render/models.ts`, `src/render/fx.ts`, `src/types/pixelfx.d.ts`, `src/art/model/`의 `types.ts`, `kit.ts`, `faces.ts`, `strides.ts`, `moves.ts`.
리피르의 모델(`lifir.ts`)은 alles의 `surina.ts`와 `hero.ts`의 짜임을 바탕으로 했다.

## pixelfx

https://github.com/patch-gg/pixelfx — MIT License. Copyright (c) 2026 Patch. Copyright (c) 2026 Hugo Duprez.
타격 이펙트에 쓴다. 저장소의 Patch Pixel 글꼴은 MIT 라이선스 대상이 아니므로 쓰지 않는다. 라이선스 전문은 `node_modules/pixelfx/LICENSE`와 `NOTICE.md`에 있다.

## three.js

https://github.com/mrdoob/three.js — MIT License. Copyright (c) 2010-2026 three.js authors.

## Blockbench

https://github.com/JannisX11/blockbench — GPL-3.0.
3D 모델을 조립해 뽑는 도구로만 쓴다 (`npm run model`이 소스를 받아 `.cache/blockbench`에 빌드한다).
Blockbench의 코드는 이 저장소에도, 게임에도 들어가지 않는다. 뽑힌 모델(`src/art/model/*.bbmodel`, `*.gltf`)은 이 프로젝트의 것이다.
