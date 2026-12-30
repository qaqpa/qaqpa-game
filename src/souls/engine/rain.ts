// Дождь: короткие штрихи вокруг камеры. Одна сетка, движение считает видеокарта.
import * as THREE from 'three';
import { air } from './atmosphere';

export class Rain {
  readonly mesh: THREE.LineSegments;
  constructor(count: number, color: number) {
    const base = new Float32Array(count * 6), end = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = Math.random(), y = Math.random(), z = Math.random();
      base.set([x, y, z, x, y, z], i * 6);
      end.set([0, 1], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(base, 3));
    g.setAttribute('aE', new THREE.BufferAttribute(end, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...air, c: { value: new THREE.Color(color) } },
      vertexShader: `attribute float aE; uniform float uTime; uniform vec3 uWind; varying float vA;
        void main(){ vec3 B=vec3(26.,13.,26.); vec3 v=vec3(uWind.x*1.6,-17.,uWind.z*1.6); vec3 p=position*B+v*uTime; p=mod(p-cameraPosition+B*.5,B)-B*.5; float d=length(p.xz);
        vA=(1.-aE)*.5*smoothstep(13.,7.,d)*smoothstep(.6,2.,d); p+=cameraPosition; p-=v*aE*.028; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: 'uniform vec3 c; varying float vA; void main(){ gl_FragColor=vec4(c,vA); }',
    });
    this.mesh = new THREE.LineSegments(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
