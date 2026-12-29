// 모델을 게임과 같은 방식(텍스처 그대로, 외곽선)으로 세워 보는 화면. tools/shot.mjs가 이 화면을 찍는다.
// 한 화면을 여러 칸으로 나눠, 칸마다 방향, 표정, 자세를 달리해 그린다.
//   __viewer.sheet({ model: "lifir", cols: 3, tiles: [{ yaw: 0 }, { yaw: 90 }, { yaw: 180 }] })

import * as THREE from "three";
import { loadModel, type Model } from "../render/models";

const sources = import.meta.glob("../art/model/*.gltf", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;
/** 외곽선의 굵기: 모델의 0.7단위. alles는 1단위였는데, 이 게임은 카메라가 더 가까워 조금 가늘게 했다. */
const OUTLINE = 0.7 / 32;

interface Tile {
  /** 보는 방향(도). 0은 정면, 90은 인물의 왼쪽에서, 180은 뒤. */
  yaw?: number;
  pitch?: number;
  /** 화면의 세로에 담기는 높이(미터)와 그 가운데의 높이. */
  span?: number;
  at?: number;
  /** 가운데의 좌우 자리 (미터, 화면 기준). */
  shift?: number;
  face?: string;
  /** 이 칸에만 세울 다른 모델. */
  model?: string;
  /** 숨길 뼈. */
  hide?: string[];
  anim?: string;
  time?: number;
}
interface Sheet { model: string; cols: number; tiles: Tile[]; bg?: string; line?: boolean; ground?: string }

const canvas = document.getElementById("view") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, stencil: true });
const cache = new Map<string, Promise<Model>>();
const open = (name: string) => {
  let m = cache.get(name);
  if (!m) cache.set(name, (m = sources[`../art/model/${name}.gltf`]().then((s) => loadModel(s, OUTLINE))));
  return m;
};

async function sheet(s: Sheet): Promise<void> {
  // 칸마다 다른 모델을 세울 수 있다 (tile.model). 모두 장면에 올려 두고 그 칸의 것만 켠다
  const names = [...new Set([s.model, ...s.tiles.map((t) => t.model ?? s.model)])], all = new Map<string, Model>();
  for (const n of names) all.set(n, remember(await open(n)));
  const scene = new THREE.Scene(), W = window.innerWidth, H = window.innerHeight;
  for (const q of all.values()) scene.add(q.scene);
  // 푸른 하늘빛과 조금 따뜻한 해. 해는 늘 화면의 왼쪽 위 앞에서 온다. alles의 해질녘 빛보다 희게 해서 쇠와 검은 옷의 제 색이 보인다
  const sun = new THREE.DirectionalLight("#ffe9cf", 3.0);
  scene.add(new THREE.HemisphereLight("#b4c0ee", "#4a4258", 2.0), sun, sun.target);
  if (s.ground) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ color: s.ground }));
    g.rotation.x = -Math.PI / 2;
    scene.add(g);
    // 발밑의 그림자
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.24 }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.004;
    scene.add(blob);
  }
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(W, H);
  renderer.setScissorTest(true);
  const rows = Math.ceil(s.tiles.length / s.cols), w = W / s.cols, h = H / rows;
  renderer.setClearColor(s.bg ?? "#e9ebee");
  s.tiles.forEach((t, i) => {
    const m = all.get(t.model ?? s.model)!, mixer = new THREE.AnimationMixer(m.scene);
    for (const q of all.values()) q.scene.visible = q === m;
    for (const hull of m.hulls) hull.visible = s.line !== false;
    for (const [name, bone] of m.bones) bone.visible = !(name.startsWith("face_") && name !== `face_${t.face ?? "calm"}`) && !t.hide?.includes(name);
    const clip = t.anim && m.clips.find((c) => c.name === t.anim);
    if (clip) {
      mixer.clipAction(clip).play();
      mixer.setTime(t.time ?? 0);
    } else for (const bone of m.bones.values()) if (bone.userData.rest) (bone.quaternion.copy(bone.userData.rest.q), bone.position.copy(bone.userData.rest.p));
    const span = t.span ?? 1.45, at = t.at ?? 0.6, yaw = ((t.yaw ?? 0) * Math.PI) / 180, pitch = ((t.pitch ?? 0) * Math.PI) / 180, dist = 40;
    // 멀리서 좁은 화각으로 보아 설정화처럼 원근 왜곡이 거의 없다
    const cam = new THREE.PerspectiveCamera((2 * Math.atan(span / 2 / dist) * 180) / Math.PI, w / h, 1, 200);
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(t.shift ?? 0), target = new THREE.Vector3(0, at, 0).add(side);
    cam.position.set(-Math.sin(yaw) * Math.cos(pitch) * dist, at + Math.sin(pitch) * dist, -Math.cos(yaw) * Math.cos(pitch) * dist).add(side);
    cam.lookAt(target);
    const back = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    // 화면의 왼쪽은 (cos, 0, -sin)이다
    sun.position.copy(target).addScaledVector(side.set(Math.cos(yaw), 0, -Math.sin(yaw)), 12).addScaledVector(back, 8).add(new THREE.Vector3(0, 11, 0));
    sun.target.position.copy(target);
    sun.target.updateMatrixWorld();
    const x = (i % s.cols) * w, y = H - (Math.floor(i / s.cols) + 1) * h;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.clear(true, true, true);
    renderer.render(scene, cam);
  });
}
// 동작을 끄면 처음 자세로 돌아가도록 적어 둔다
const remember = (m: Model) => { for (const b of m.bones.values()) b.userData.rest = { q: b.quaternion.clone(), p: b.position.clone() }; return m; };
(window as unknown as { __viewer: unknown }).__viewer = { sheet: async (s: Sheet) => (remember(await open(s.model)), sheet(s)) };
const q = new URLSearchParams(location.search);
if (q.get("model")) void (window as unknown as { __viewer: { sheet: (s: Sheet) => Promise<void> } }).__viewer.sheet({ model: q.get("model")!, cols: 4, tiles: [{ yaw: 0 }, { yaw: 90 }, { yaw: 180 }, { yaw: 35, pitch: 10 }] });
