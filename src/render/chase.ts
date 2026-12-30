// 등 뒤에서 따라가는 카메라. 마우스로 둘레를 돌고, 휠로 거리를 바꾸고, 벽 밖으로 나가지 않는다.
// 주인공을 화면 가운데보다 조금 아래에 두고 머리 너머로 앞을 본다. 주인공의 키는 화면 높이의 4분의 1쯤이다.

import * as THREE from "three";

const FOV = 46;

export class Chase {
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  /** 보는 방향 (규칙의 yaw와 같은 약속: 0이면 -Z를 본다)과 내려다보는 각도, 떨어진 거리. */
  yaw = 0;
  pitch = 0.26;
  dist = 5.4;
  /** 카메라를 붙박아 둘 자리와 보는 곳, 화각 (영상을 찍을 때만 쓴다. 없으면 주인공을 따라간다). */
  fixed: { p: number[]; t: number[]; fov: number } | null = null;
  private at = new THREE.Vector3();
  private shake = 0;
  private punch = 0;
  private clock = 0;
  private reach = 5.4;

  private base = FOV;
  /** 화면의 가로세로 비율에 맞춘다. 세로로 긴 화면에서는 위아래로 더 넓게 봐서 좌우가 좁아지지 않게 한다. */
  fit(aspect: number): void {
    this.camera.aspect = aspect;
    this.base = aspect >= 1.3 ? FOV : Math.min(78, (Math.atan(Math.tan((FOV * Math.PI) / 360) * (1.3 / aspect)) * 360) / Math.PI);
    this.camera.fov = this.base;
    this.camera.updateProjectionMatrix();
  }
  /** 마우스가 움직인 만큼 돈다 (픽셀). */
  look(dx: number, dy: number): void {
    this.yaw -= dx * 0.0032;
    this.pitch = Math.max(-0.12, Math.min(1.15, this.pitch + dy * 0.0026));
  }
  /** 휠을 굴린 만큼 다가가거나 물러난다. */
  zoom(d: number): void {
    this.dist = Math.max(3, Math.min(9, this.dist * Math.exp(d * 0.0012)));
  }
  /** 잠깐 다가갔다가 천천히 물러난다 (연계 스킬로 들어오는 순간). */
  focus(): void {
    this.tight = 1;
  }
  private tight = 0;
  /** 타격의 순간 화면이 흔들린다. heavy면 화면이 살짝 당겨졌다 풀린다. */
  jolt(power: number, heavy = false): void {
    this.shake = Math.max(this.shake, power);
    if (heavy) this.punch = 1;
  }

  update(x: number, y: number, z: number, dt: number, bounds: { x0: number; x1: number; z0: number; z1: number }, snap = false, blocks: { x: number; z: number; hw: number; hd: number; top: number; base: number }[] = []): void {
    // 뛰어오를 때는 높이의 절반만 따라간다. 화면이 덜 출렁이고 뛴 높이가 보인다
    const want = new THREE.Vector3(x, 1.2 + y * 0.5, z);
    this.at.lerp(want, snap ? 1 : Math.min(1, dt * 11));
    const c = Math.cos(this.pitch), dir = new THREE.Vector3(-Math.sin(this.yaw) * c, -Math.sin(this.pitch), -Math.cos(this.yaw) * c);
    // 벽에 막히면 보는 방향은 그대로 두고 그만큼 다가간다
    this.tight *= Math.exp(-dt * 2.6);
    let far = this.dist * (1 - 0.24 * this.tight);
    const m = 0.35, back = dir.clone().negate();
    if (back.x > 1e-4) far = Math.min(far, (bounds.x1 + m - this.at.x) / back.x);
    if (back.x < -1e-4) far = Math.min(far, (bounds.x0 - m - this.at.x) / back.x);
    if (back.z > 1e-4) far = Math.min(far, (bounds.z1 + m - this.at.z) / back.z);
    if (back.z < -1e-4) far = Math.min(far, (bounds.z0 - m - this.at.z) / back.z);
    if (back.y < -1e-4) far = Math.min(far, (0.3 - this.at.y) / back.y);
    // 상자와 기둥 뒤로 들어가지 않는다: 주인공에게서 카메라로 가는 선이 덩어리에 닿으면 그 앞에서 멈춘다
    for (const b of blocks) {
      const g = 0.22, lo = [b.x - b.hw - g, b.base - g, b.z - b.hd - g], hi = [b.x + b.hw + g, b.top + g, b.z + b.hd + g], o = [this.at.x, this.at.y, this.at.z], d = [back.x, back.y, back.z];
      let t0 = 0, t1 = far;
      for (let k = 0; k < 3 && t0 <= t1; k++) {
        if (Math.abs(d[k]) < 1e-6) (o[k] < lo[k] || o[k] > hi[k]) && (t1 = -1);
        else {
          const a = (lo[k] - o[k]) / d[k], c2 = (hi[k] - o[k]) / d[k];
          t0 = Math.max(t0, Math.min(a, c2));
          t1 = Math.min(t1, Math.max(a, c2));
        }
      }
      // 보는 점이 이미 덩어리 안이면(덩어리에 바짝 붙었을 때) 그 덩어리는 넘긴다
      if (t0 <= t1 && t0 > 0.05) far = Math.min(far, t0);
    }
    // 다가갈 때는 곧바로, 물러날 때는 천천히. 벽을 스칠 때 화면이 튀지 않는다
    this.reach = snap || far < this.reach ? far : this.reach + (far - this.reach) * Math.min(1, dt * 6);
    const eye = this.at.clone().addScaledVector(back, Math.max(1.2, this.reach));
    // 벽이나 기둥에 밀려 바짝 붙었을 때는 머리 위로 올라가 내려다본다. 뒤통수가 화면을 가리지 않는다
    const squeeze = Math.max(0, Math.min(1, (2.4 - this.reach) / 1.2)), aim = this.at.clone();
    eye.y += squeeze * 0.55;
    aim.y += squeeze * 0.38;
    // 머리 위의 덮개(차양) 밑에 섰을 때는 덮개 위로 올라가지 않는다
    for (const b of blocks) if (b.base > this.at.y && Math.abs(eye.x - b.x) < b.hw + 0.3 && Math.abs(eye.z - b.z) < b.hd + 0.3 && eye.y > b.base - 0.3 && eye.y < b.top + 0.3) eye.y = b.base - 0.3;
    // 영상을 찍을 때(tools/intro.mjs)는 정해 준 자리에서 정해 준 곳을 본다. 흔들림과 당김은 그대로 얹힌다
    if (this.fixed) (eye.set(this.fixed.p[0], this.fixed.p[1], this.fixed.p[2]), aim.set(this.fixed.t[0], this.fixed.t[1], this.fixed.t[2]));
    this.clock += dt;
    this.shake *= Math.exp(-dt * 12);
    this.punch *= Math.exp(-dt * 7);
    const s = this.shake, t = this.clock * 70;
    this.camera.position.copy(eye);
    this.camera.lookAt(aim);
    // 흔들림은 화면의 옆과 위아래로만. 앞뒤로 흔들면 멀미가 난다
    this.camera.translateX(Math.sin(t * 1.3) * s);
    this.camera.translateY(Math.cos(t * 1.7) * s * 0.8);
    const fov = (this.fixed?.fov ?? this.base) - this.punch * (this.fixed ? 2.5 : 5);
    if (Math.abs(fov - this.camera.fov) > 0.01) (this.camera.fov = fov), this.camera.updateProjectionMatrix();
  }
}
