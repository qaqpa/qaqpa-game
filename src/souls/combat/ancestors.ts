// «Аруах»: призрачные воины-предки встают вокруг героя, бьют вместе с ним и тают. Облик — как у самого героя.
import * as THREE from 'three';
import { CLIPS, sample } from '../actors/clips';
import type { KitId } from '../actors/looks';
import { POSE_SIZE } from '../actors/pose';
import type { Materials } from '../engine/materials';
import { stoneStatue } from '../world/statues';

const COUNT = 5, LIFE = 1.7;

export class Ancestors {
  private mesh: THREE.InstancedMesh | null = null;
  private ring: THREE.Mesh;
  private mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uK: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN,vV; varying float vY; void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vV=normalize(cameraPosition-w.xyz); vY=position.y; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform float uK,uT; varying vec3 vN,vV; varying float vY; void main(){ float r=pow(1.-abs(dot(normalize(vN),vV)),1.6); float s=.75+.25*sin(vY*26.-uT*9.); gl_FragColor=vec4(mix(vec3(1.,.62,.22),vec3(1.,.9,.62),r)*(r*1.5+.1)*s*uK*smoothstep(-.1,.5,vY),1.); }',
  });
  private ringMat = new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  private t = LIFE;
  private at = new THREE.Vector3();
  private yaw = 0;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();

  constructor(private kit: KitId, private m: Materials, private scene: THREE.Scene) {
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 64).rotateX(-Math.PI / 2), this.ringMat);
    this.ring.visible = false;
    scene.add(this.ring);
  }

  /** Фигура лепится при первом призыве: загрузка уровня не удлиняется */
  private build() {
    const pose = new Float32Array(POSE_SIZE);
    sample(CLIPS.light3, 0.42, pose);
    const mesh = new THREE.InstancedMesh(stoneStatue(this.kit, pose, this.m), this.mat, COUNT);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  call(pos: THREE.Vector3, yaw: number) {
    this.mesh ??= this.build();
    this.at.copy(pos);
    this.yaw = yaw;
    this.t = 0;
  }

  update(dt: number) {
    if (!this.mesh) return;
    const on = this.t < LIFE;
    this.mesh.visible = this.ring.visible = on;
    if (!on) return;
    this.t += dt;
    const rise = Math.min(1, this.t / 0.55), hit = Math.max(0, this.t - 0.75), out = Math.min(1, hit / 0.35);
    this.mat.uniforms.uT.value = this.t;
    this.mat.uniforms.uK.value = rise * Math.max(0, 1 - Math.max(0, this.t - 1.1) / 0.6);
    for (let i = 0; i < COUNT; i++) {
      // полукругом впереди и по бокам — камеру не закрывают
      const a = this.yaw + (i / (COUNT - 1) - 0.5) * 3.9, r = 1.5 + out * 2.2;
      this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a);
      this.m4.compose(new THREE.Vector3(this.at.x + Math.sin(a) * r, this.at.y + (1 - rise) * -0.6 + out * 0.1, this.at.z + Math.cos(a) * r), this.q, new THREE.Vector3(1.12, 1.12, 1.12));
      this.mesh.setMatrixAt(i, this.m4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.ring.position.set(this.at.x, this.at.y + 0.12, this.at.z);
    this.ring.scale.setScalar(0.5 + Math.min(1, hit / 0.4) * 4.6);
    this.ringMat.opacity = hit > 0 ? Math.max(0, 1 - hit / 0.6) : 0;
  }

  dispose() {
    this.mesh?.removeFromParent();
    this.mesh?.geometry.dispose();
    this.mesh?.dispose();
    this.ring.removeFromParent();
    this.ring.geometry.dispose();
    this.mat.dispose();
    this.ringMat.dispose();
  }
}
