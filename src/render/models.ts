// 블록형 3D 모델(Blockbench에서 뽑은 .gltf)을 읽는다. alles(앞선 게임)의 src/render/models.ts에서 가져와 줄였다.
// 게임은 아티팩트 페이지에서도 돌아야 하므로 fetch를 쓰지 않는다 (data:, blob: 주소도 막힌다).
// 그래서 Blockbench가 뽑는 단순한 glTF(블록마다 메시 하나, 텍스처 한 장, 뼈대 없는 동작)만 직접 읽는다.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const OUTLINE_COLOR = "#0b0a10";

export interface Model {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  map: THREE.Texture;
  /** 뼈의 이름 → 마디. 이름에 붙은 번호는 뗐다. */
  bones: Map<string, THREE.Object3D>;
  /** 외곽선: 뼈마다 블록을 조금 부풀려 합친 것. 뒷면만 그린다. */
  hulls: THREE.Mesh[];
}

interface Gltf {
  scenes: { nodes: number[] }[];
  scene?: number;
  nodes: { name?: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[];
  buffers: { uri: string }[];
  images: { uri: string }[];
  animations?: { name: string; channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { input: number; output: number; interpolation?: string }[] }[];
}
const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function bytes(uri: string): Uint8Array {
  const raw = atob(uri.slice(uri.indexOf(",") + 1)), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** outline은 외곽선의 굵기 (게임의 길이 단위). */
export async function loadModel(gltf: string, outline: number): Promise<Model> {
  const g = JSON.parse(gltf) as Gltf, bufs = g.buffers.map((b) => bytes(b.uri));
  const read = (i: number): Float32Array | Uint16Array | Uint32Array => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView];
    const n = a.count * SIZE[a.type], T = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : a.componentType === 5125 ? Uint32Array : null;
    if (!T) throw new Error(`모델: 모르는 숫자 형식 ${a.componentType}`);
    if (v.byteStride && v.byteStride !== SIZE[a.type] * T.BYTES_PER_ELEMENT) throw new Error("모델: 섞어 담은 버퍼는 읽지 못한다");
    const from = bufs[v.buffer].byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new T((bufs[v.buffer].buffer as ArrayBuffer).slice(from, from + n * T.BYTES_PER_ELEMENT));
  };
  const img = new Image();
  await new Promise<void>((ok, fail) => {
    img.onload = () => ok();
    img.onerror = () => fail(new Error("모델의 텍스처를 읽지 못했다"));
    img.src = g.images[0].uri;
  });
  const map = new THREE.Texture(img);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;

  const geos = g.meshes.map((m) => {
    const p = m.primitives[0], geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(read(p.attributes.POSITION), 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(read(p.attributes.NORMAL), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(read(p.attributes.TEXCOORD_0), 2));
    geo.setIndex(new THREE.BufferAttribute(read(p.indices), 1));
    return geo;
  });
  const mat = new THREE.MeshBasicMaterial({ map });
  const bones = new Map<string, THREE.Object3D>();
  const nodes = g.nodes.map((n, i) => {
    const o: THREE.Object3D = n.mesh === undefined ? new THREE.Group() : new THREE.Mesh(geos[n.mesh], mat);
    // 동작이 이름으로 마디를 찾으므로 이름은 서로 달라야 한다
    o.name = THREE.PropertyBinding.sanitizeNodeName(n.name ?? "") + "_" + i;
    if (n.mesh === undefined && n.name) bones.set(n.name, o);
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  g.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c])));
  const scene = new THREE.Group();
  for (const i of g.scenes[g.scene ?? 0].nodes) scene.add(nodes[i]);

  const clips = (g.animations ?? []).map((a) => {
    const tracks = a.channels.flatMap((c) => {
      const s = a.samplers[c.sampler], times = read(s.input), values = read(s.output), name = nodes[c.target.node].name;
      const mode = s.interpolation === "STEP" ? THREE.InterpolateDiscrete : THREE.InterpolateLinear;
      if (c.target.path === "rotation") return [new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values, mode)];
      if (c.target.path === "translation") return [new THREE.VectorKeyframeTrack(`${name}.position`, times, values, mode)];
      if (c.target.path === "scale") return [new THREE.VectorKeyframeTrack(`${name}.scale`, times, values, mode)];
      return [];
    });
    return new THREE.AnimationClip(a.name, -1, tracks);
  });

  // 같은 뼈에 딸린 블록들을 하나로 합친다. 블록마다 따로 그리면 그리기 횟수가 몇 배가 된다
  const hulls: THREE.Mesh[] = [], line = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
  for (const bone of bones.values()) {
    const list = bone.children.filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh);
    if (!list.length) continue;
    const join = (inflate: number) =>
      mergeGeometries(
        list.map((q) => {
          const geo = q.geometry.clone(), p = geo.attributes.position as THREE.BufferAttribute;
          if (inflate) {
            // 블록의 모서리마다 바깥 대각선으로 밀어내면 고르게 부푼 상자가 된다
            geo.computeBoundingBox();
            const c = geo.boundingBox!.getCenter(new THREE.Vector3());
            for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + Math.sign(p.getX(i) - c.x) * inflate, p.getY(i) + Math.sign(p.getY(i) - c.y) * inflate, p.getZ(i) + Math.sign(p.getZ(i) - c.z) * inflate);
          }
          q.updateMatrix();
          return geo.applyMatrix4(q.matrix);
        }),
      );
    const body = new THREE.Mesh(join(0), mat);
    bone.remove(...list);
    bone.add(body);
    // 얼굴판처럼 살갗 위에 붙은 얇은 것(face_, flat_)에는 선을 두르지 않는다
    if (/^(face|flat)_/.test([...bones].find(([, b]) => b === bone)![0])) continue;
    const hull = new THREE.Mesh(join(outline), line);
    bone.add(hull);
    hulls.push(hull);
  }
  return { scene, clips, map, bones, hulls };
}
