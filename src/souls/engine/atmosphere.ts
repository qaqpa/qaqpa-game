// Атмосфера: общий для всех материалов туман с высотным слоем и рассеянием света вокруг солнца, ветер, время.
import * as THREE from 'three';

/** Общие uniform-ы: материалы держат ссылки, поэтому меняем значения в одном месте */
export const air = {
  uTime: { value: 0 },
  uFogColor: { value: new THREE.Color(0x222233) },
  uFogSun: { value: new THREE.Color(0xffaa66) },
  uSunDir: { value: new THREE.Vector3(0.3, 0.4, 0.8).normalize() },
  /** x — плотность у земли, y — спад с высотой, z — базовая высота, w — равномерная дымка */
  uFog: { value: new THREE.Vector4(0.03, 0.12, 0, 0.004) },
  uWind: { value: new THREE.Vector3(1, 0, 0.4) },
  uHero: { value: new THREE.Vector3() },
};

export const FOG_PARS = /* glsl */ `
uniform vec3 uFogColor, uFogSun, uSunDir; uniform vec4 uFog;
float fogAmount(vec3 wp, out vec3 fc){
  vec3 v = wp - cameraPosition; float d = length(v); vec3 rd = v / max(d, 1e-3);
  float k = uFog.y; float ry = abs(rd.y) < 1e-3 ? 1e-3 : rd.y;
  float a = uFog.x * exp(-clamp((cameraPosition.y - uFog.z) * k, -4., 12.)) * (1. - exp(-clamp(d * ry * k, -30., 30.))) / (ry * k);
  float s = pow(max(dot(rd, uSunDir), 0.), 5.);
  fc = mix(uFogColor, uFogSun, s * .85);
  return 1. - exp(-max(a, 0.) - uFog.w * d);
}`;

export interface PatchOptions {
  /** объявления и функции до main() во фрагментном шейдере */
  fragPars?: string;
  /** замена #include <map_fragment> */
  color?: string;
  /** код после вычисления roughnessFactor / metalnessFactor */
  rough?: string;
  /** код, меняющий normal (пространство камеры) */
  normal?: string;
  /** добавка к свечению */
  emissive?: string;
  vertPars?: string;
  /** код, меняющий transformed (после скиннинга) */
  vertex?: string;
  uniforms?: Record<string, THREE.IUniform>;
  key: string;
}

/** Встраивает в стандартный материал three.js туман и (по желанию) свою поверхность */
export function patch<T extends THREE.Material>(mat: T, o: PatchOptions): T {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, air, o.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vWNor; varying vec3 vBind; varying vec3 vBindN;
uniform float uTime; uniform vec3 uWind, uHero;
${o.vertPars ?? ''}`)
      .replace('#include <project_vertex>', `
vBind = position; vBindN = normal;
${o.vertex ?? ''}
#include <project_vertex>
{ vec4 wp_ = vec4(transformed, 1.); vec3 wn_ = objectNormal;
#ifdef USE_INSTANCING
  wp_ = instanceMatrix * wp_; wn_ = mat3(instanceMatrix) * wn_;
#endif
  wp_ = modelMatrix * wp_; vWPos = wp_.xyz; vWNor = normalize(mat3(modelMatrix) * wn_); }`);
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vWNor; varying vec3 vBind; varying vec3 vBindN;
uniform float uTime;
${FOG_PARS}
${o.fragPars ?? ''}`)
      .replace('#include <fog_fragment>', `{ vec3 fc_; float fa_ = fogAmount(vWPos, fc_); gl_FragColor.rgb = mix(gl_FragColor.rgb, fc_, fa_); }`);
    if (o.color) f = f.replace('#include <map_fragment>', o.color);
    if (o.rough) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.rough}`);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', o.normal);
    if (o.emissive) f = f.replace('#include <emissivemap_fragment>', o.emissive);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => o.key;
  return mat;
}
