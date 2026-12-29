// 등 뒤에서 따라가는 카메라. 마우스로 둘레를 돌고, 벽 밖으로 나가지 않는다.

import * as THREE from "three";

export class Chase {
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  /** 보는 방향 (규칙의 yaw와 같은 약속: 0이면 -Z를 본다)과 내려다보는 각도. */
  yaw = 0;
  pitch = 0.3;
  dist = 3.3;
  private at = new THREE.Vector3();
  private kick = 0;

  /** 마우스가 움직인 만큼 돈다 (픽셀). */
  look(dx: number, dy: number): void {
    this.yaw -= dx * 0.0032;
    this.pitch = Math.max(-0.1, Math.min(1.1, this.pitch + dy * 0.0026));
  }
  /** 타격의 순간 화면이 조금 밀린다. */
  jolt(power: number): void {
    this.kick = Math.max(this.kick, power);
  }

  update(x: number, z: number, dt: number, bounds: { x0: number; x1: number; z0: number; z1: number }, snap = false): void {
    const want = new THREE.Vector3(x, 0.92, z);
    this.at.lerp(want, snap ? 1 : Math.min(1, dt * 12));
    const c = Math.cos(this.pitch), dir = new THREE.Vector3(-Math.sin(this.yaw) * c, -Math.sin(this.pitch), -Math.cos(this.yaw) * c);
    const eye = this.at.clone().addScaledVector(dir, -this.dist);
    // 벽 안쪽에 머문다
    eye.x = Math.max(bounds.x0 - 0.4, Math.min(bounds.x1 + 0.4, eye.x));
    eye.z = Math.max(bounds.z0 - 0.4, Math.min(bounds.z1 + 0.4, eye.z));
    eye.y = Math.max(0.25, eye.y);
    this.kick *= Math.exp(-dt * 14);
    eye.addScaledVector(dir, this.kick);
    this.camera.position.copy(eye);
    this.camera.lookAt(this.at);
  }
}
