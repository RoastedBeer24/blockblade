// 사격 기계의 조준선과 탄의 궤적. 둘 다 세계에 놓인다 (카메라를 마주 보는 판이 아니다).
// 조준선은 바닥에 깔리는 가는 띠다. 겨누는 동안에는 옅은 점선이 주인공을 따라 돌고, 방향이 굳으면 이어진 밝은 줄이 된다 (이때가 비키거나 받아칠 때다).
// 탄의 알은 pixelfx의 이펙트(bolt)가 그리고, 여기서는 탄이 지나온 길에 짧은 띠를 남긴다.

import * as THREE from "three";
import { clearFrame, createFrame, createFx, type FxModule } from "pixelfx";
import * as pattern from "../art/fx/aim-line";
import { asTexture } from "./fx";
import { Trail } from "./trail";

const texOf = (locked: number): THREE.DataTexture => {
  const [w, h] = pattern.meta.size, frame = createFrame(w, h, 0, -pattern.meta.origin[1]), fx = createFx(pattern as FxModule, { locked });
  clearFrame(frame);
  fx.draw(frame);
  const t = asTexture(frame.color, w, h);
  t.wrapS = THREE.RepeatWrapping;
  return t;
};
/** 띠의 한 마디가 세계에서 차지하는 길이와 띠의 너비 (칸). */
const SEG = 0.5, WIDE = 0.28;

export class AimLines {
  readonly group = new THREE.Group();
  private loose = texOf(0);
  private tight = texOf(1);
  private lines: THREE.Mesh[] = [];
  private used = 0;

  /** 그리기 전에 부른다. 이번에 놓지 않은 띠는 숨는다. */
  begin(): void {
    this.used = 0;
  }
  /** (x, z)에서 yaw 쪽으로 len칸의 띠를 놓는다. locked면 방향이 굳은 것이다. k는 0..1로 차오르는 세기다. */
  put(x: number, z: number, yaw: number, len: number, locked: boolean, k: number, time: number): void {
    let m = this.lines[this.used];
    if (!m) {
      // 판은 +x로 길이가 1이고, 원점이 띠의 뿌리다
      const geo = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0).rotateX(-Math.PI / 2);
      // 띠마다 무늬를 따로 쥔다 (길이에 따라 되풀이하는 수가 다르다)
      const maps = [this.loose.clone(), this.tight.clone()];
      for (const t of maps) t.needsUpdate = true;
      m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: maps[0], transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.userData.maps = maps;
      m.renderOrder = 2;
      this.lines.push(m);
      this.group.add(m);
    }
    this.used++;
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.map = (m.userData.maps as THREE.DataTexture[])[locked ? 1 : 0];
    // 점선은 포구에서 과녁 쪽으로 천천히 흐른다
    mat.map!.repeat.set(len / SEG, 1);
    mat.map!.offset.set(locked ? 0 : -time * 1.6, 0);
    mat.opacity = Math.min(1, k) * (locked ? 1 : 0.8);
    m.visible = true;
    m.position.set(x, 0.03, z);
    // yaw 0은 -z를 본다. 판의 +x를 그쪽으로 돌린다
    m.rotation.y = yaw + Math.PI / 2;
    m.scale.set(len, 1, WIDE);
  }
  end(): void {
    for (let i = this.used; i < this.lines.length; i++) this.lines[i].visible = false;
  }
}

/** 탄 하나가 남기는 궤적: 세로로 선 짧은 띠가 지나온 길을 따라 남았다가 사라진다. */
export class BoltTrails {
  readonly group = new THREE.Group();
  private live = new Map<object, { trail: Trail; back: boolean }>();
  private fading: { trail: Trail; left: number }[] = [];

  /** 탄의 지금 자리를 잇는다. back이면 받아쳐져 되돌아가는 탄이다 (색이 다르다). */
  add(key: object, x: number, z: number, back: boolean): void {
    let it = this.live.get(key);
    if (it && it.back !== back) (this.drop(key), (it = undefined));
    if (!it) {
      const trail = new Trail(0.14, back ? { hot: "#ffffff", mid: "#bfe9ff", cool: "#6fb6ff", deep: "#2b4a9c" } : { hot: "#fff2c0", mid: "#ffae35", cool: "#f2701f", deep: "#7a2a10" });
      it = { trail, back };
      this.live.set(key, it);
      this.group.add(trail.mesh);
    }
    it.trail.add(new THREE.Vector3(x, 0.86, z), new THREE.Vector3(x, 0.64, z));
  }
  has(key: object): boolean {
    return this.live.has(key);
  }
  /** 탄이 사라졌다: 궤적은 남은 만큼 흐려진 뒤에 치운다. */
  drop(key: object): void {
    const it = this.live.get(key);
    if (!it) return;
    this.live.delete(key);
    this.fading.push({ trail: it.trail, left: 0.3 });
  }
  keys(): object[] {
    return [...this.live.keys()];
  }
  update(dt: number): void {
    for (const [, it] of this.live) it.trail.update(dt);
    this.fading = this.fading.filter((f) => {
      f.trail.update(dt);
      if ((f.left -= dt) > 0) return true;
      f.trail.mesh.removeFromParent();
      f.trail.mesh.geometry.dispose();
      return false;
    });
  }
}
